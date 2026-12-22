import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@reading-advantage/db";
import {
  boundAccountRequestMeta,
  hashPassword,
  PASSWORD_MAX_LENGTH,
  configurePostgresRateLimiter,
} from "@reading-advantage/auth";
import { AccountAdapterError } from "@reading-advantage/auth/account-adapter";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createApiAccountAdapter } from "../../account-adapter.js";
import { enrichAuthUser } from "./enrich.js";
import { getClientIp } from "./client-ip.js";

// Production rate limiting uses Postgres-backed durable state. The in-memory
// fast-path is dev-only and opt-in via RATE_LIMIT_INMEMORY_FASTPATH=true.
configurePostgresRateLimiter(db);

let dummyHashPromise: Promise<string> | undefined;

/**
 * Returns a valid Argon2id hash of random bytes, built once and cached.
 * Login verifies against it for unknown users so that timing matches a real verify.
 * @returns The cached dummy hash, made with the production Argon2id parameters.
 */
export function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword(randomBytes(32).toString("hex")).catch((err) => {
    dummyHashPromise = undefined;
    throw err;
  });
  return dummyHashPromise;
}

/** The login program of the shared api route. Mode local reads no program row. */
const SHARED_API_PROGRAM = "shared-api";

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  // Login keeps min(1) so legacy passwords shorter than the set-password minimum still work.
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

/** Options for `createLoginHandler`. */
export interface LoginHandlerOptions {
  /**
   * When true, a user with no credential password may log in with the legacy
   * `users.password` hash, which is then adopted into the credential account.
   * Only Primary Advantage enables this. The default is false.
   */
  legacyUsersPasswordFallback?: boolean;
  /**
   * When true, a STUDENT session ends at the end of the school day (Asia/Bangkok), after
   * 30 minutes idle, and when the student signs in on another device (FR-9).
   * Other roles keep the 7-day session. Only Primary Advantage enables this. The default is false.
   */
  studentSessionPolicy?: boolean;
  /**
   * When true, a correct temporary password (`accounts.temporary_password_issued_at` set) gives
   * no session: the response is 403 with `code: PASSWORD_CHANGE_REQUIRED`, and the user sets a new
   * password through `createTemporaryPasswordChangeHandler` first (Primary cutover, FR-5).
   * Only Primary Advantage enables this. The default is false.
   */
  temporaryPasswordChange?: boolean;
}

/** The login response code for a correct temporary password that must be changed first. */
export const PASSWORD_CHANGE_REQUIRED = "PASSWORD_CHANGE_REQUIRED";

/** The adapter of the default handler, built with no per-app login option (FR-1). */
const defaultAdapter = createApiAccountAdapter();

/**
 * Handles user login with an email-or-username identifier and a password.
 * The sign-in runs in the account adapter (rate check, credential verify,
 * session creation, audit row); this handler parses, enriches, and responds.
 *
 * @param request - The Next.js request object containing username and password in body
 * @returns NextResponse with user data and session cookie on success
 */
export function handleLogin(request: NextRequest) {
  return loginWithOptions(request, defaultAdapter);
}

/**
 * Builds a login handler with the given options.
 * @param options - Login options, such as the opt-in legacy password fallback.
 * @returns A route handler with the same behavior as `handleLogin` plus the options.
 */
export function createLoginHandler(options: LoginHandlerOptions) {
  const adapter = createApiAccountAdapter(options);
  return (request: NextRequest) => loginWithOptions(request, adapter);
}

/**
 * Maps an adapter refusal to the login response of the mode (D34).
 * @param error The refusal of the adapter.
 * @returns The login refusal response.
 */
function refusalResponse(error: AccountAdapterError) {
  if (error.statusCode === 429) {
    const retryAfter = error.retryAfterSeconds ?? 60;
    return NextResponse.json(
      {
        message: `Too many attempts. Try again in ${retryAfter} seconds.`,
        ...(error.captchaRequired ? { captchaRequired: true } : {}),
      },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }
  if (error.statusCode === 503) {
    return NextResponse.json(
      { message: "Service temporarily unavailable" },
      { status: 503 },
    );
  }
  if (error.code === "PASSWORD_CHANGE_REQUIRED") {
    return NextResponse.json(
      { message: "Set a new password to continue", code: error.code },
      { status: 403 },
    );
  }
  return NextResponse.json(
    {
      message: "Invalid username or password",
      ...(error.captchaRequired ? { captchaRequired: true } : {}),
    },
    { status: error.statusCode },
  );
}

/** Shared login implementation behind `handleLogin` and `createLoginHandler`. */
async function loginWithOptions(request: NextRequest, adapter: typeof defaultAdapter) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Invalid input" },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const clientIp = getClientIp(request);
    const userAgent = request.headers.get("user-agent") ?? undefined;
    const requestMeta = boundAccountRequestMeta({ ip: clientIp, userAgent });

    try {
      const result = await adapter.login({
        method: "password",
        username,
        password,
        program: SHARED_API_PROGRAM,
        ...requestMeta,
        executor: db,
      });

      // FR-12: return full AuthUser shape
      const enrichedUser = await enrichAuthUser(db, {
        id: result.user.id,
        username: result.user.username,
        name: result.user.name ?? null,
        role: result.user.role ?? "STUDENT",
        schoolId: result.user.schoolId,
      });

      const response = NextResponse.json({
        success: true,
        user: enrichedUser,
      });

      response.cookies.set(result.cookie.name, result.cookie.value ?? "", {
        httpOnly: result.cookie.httpOnly,
        secure: result.cookie.secure,
        sameSite: "lax",
        path: result.cookie.path,
        ...(result.cookie.maxAge !== undefined ? { maxAge: result.cookie.maxAge } : {}),
        ...(result.cookie.expires ? { expires: new Date(result.cookie.expires) } : {}),
        ...(result.cookie.domain ? { domain: result.cookie.domain } : {}),
      });
      return response;
    } catch (error) {
      if (error instanceof AccountAdapterError) {
        return refusalResponse(error);
      }
      throw error;
    }
  } catch (error) {
    console.error("Login error:", error instanceof Error ? error.message : "Unknown");
    if (error instanceof Error && "cause" in error) {
      console.error("Login error cause:", error.cause);
    }
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
