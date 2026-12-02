import { z } from "zod";
import { db } from "@reading-advantage/db";
import {
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  createGoogleAuthorization,
  consumeOAuthState,
  createSession,
  fetchGoogleProfile,
  googleRedirectUri,
  isMatchingOAuthState,
  recordAuditEvent,
  resolveGoogleSignIn,
  SESSION_COOKIE_NAME,
  type GoogleOAuthConfig,
  type GoogleSignInOrigin,
  type GoogleSignInUser,
} from "@reading-advantage/auth";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getClientIp } from "./client-ip.js";

/** Settings the app reads through its env schema and passes in. Names only, never logged. */
export interface GoogleSignInEnv {
  /** `AUTH_GOOGLE_ID`. */
  clientId?: string;
  /** `AUTH_GOOGLE_SECRET`, from the secret `ra-web-auth-google-secret`. */
  clientSecret?: string;
  /** `NEXT_PUBLIC_BASE_URL`. The request origin is the fallback. */
  baseUrl?: string;
}

const SIGN_IN_ERROR = "Google sign-in failed. Try again, or sign in with your email and password.";

/** Fixed diagnostic codes. A log line never holds an exception message from Google, the database, or the audit call. */
type GoogleFailureCode =
  | "not_configured"
  | "state_store"
  | "token_exchange"
  | "resolve_user"
  | "create_session"
  | "audit_write";

/** Logs a fixed code only. */
function logGoogleFailure(code: GoogleFailureCode): void {
  console.error(`google_signin_failure code=${code}`);
}

/** Google client settings and the one trusted origin used for every redirect. */
interface GoogleRuntimeConfig {
  oauth: GoogleOAuthConfig;
  origin: string;
}

const OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  // Lax: the browser must send the cookie on the top-level redirect back from Google.
  sameSite: "lax" as const,
  maxAge: 10 * 60,
  path: "/",
};

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 7 * 24 * 60 * 60,
  path: "/",
};

const callbackQuerySchema = z.object({
  code: z.string().min(1).max(2048),
  state: z.string().min(1).max(512),
});

/**
 * Reads the Google settings and the trusted origin. The origin comes from the configured
 * base URL only: a request-derived origin is never trusted.
 * @returns The settings, or null when the client id, the secret, or a valid base URL is missing.
 */
function readConfig(env: GoogleSignInEnv): GoogleRuntimeConfig | null {
  if (!env.clientId || !env.clientSecret || !env.baseUrl) return null;
  let origin: string;
  try {
    const url = new URL(env.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    origin = url.origin;
  } catch {
    return null;
  }
  return {
    oauth: {
      clientId: env.clientId,
      clientSecret: env.clientSecret,
      redirectUri: googleRedirectUri(origin),
    },
    origin,
  };
}

/** Safe response for a missing configuration: no redirect, no detail. */
function unavailableResponse(): NextResponse {
  logGoogleFailure("not_configured");
  return NextResponse.json({ message: "Google sign-in is not available" }, { status: 503 });
}

function signInErrorRedirect(origin: string): NextResponse {
  const url = new URL("/auth/signin", origin);
  url.searchParams.set("error", SIGN_IN_ERROR);
  const response = NextResponse.redirect(url, 302);
  clearOAuthCookies(response);
  return response;
}

function clearOAuthCookies(response: NextResponse): void {
  response.cookies.set(GOOGLE_STATE_COOKIE, "", { ...OAUTH_COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(GOOGLE_VERIFIER_COOKIE, "", { ...OAUTH_COOKIE_OPTIONS, maxAge: 0 });
}

/**
 * Builds the Google sign-in start handler. It sets the `oauth_state` and
 * `oauth_code_verifier` HttpOnly cookies and redirects to the Google consent page.
 * Without a configured client and base URL it returns a 503 and redirects nowhere.
 * @param getEnv Reads the Google settings from the app env schema on each request.
 * @returns A GET route handler.
 */
export function createGoogleStartHandler(getEnv: () => GoogleSignInEnv) {
  return function handleGoogleStart(): NextResponse {
    const config = readConfig(getEnv());
    if (!config) return unavailableResponse();
    const authorization = createGoogleAuthorization(config.oauth);
    const response = NextResponse.redirect(authorization.url, 302);
    response.cookies.set(GOOGLE_STATE_COOKIE, authorization.state, OAUTH_COOKIE_OPTIONS);
    response.cookies.set(GOOGLE_VERIFIER_COOKIE, authorization.codeVerifier, OAUTH_COOKIE_OPTIONS);
    return response;
  };
}

/** Writes the audit events for a Google sign-in; failures log a fixed code and never block the sign-in. */
function auditGoogleSignIn(
  request: NextRequest,
  user: GoogleSignInUser,
  origin: GoogleSignInOrigin,
): void {
  const ctx = {
    actorUserId: user.id,
    actorRole: user.role,
    ipAddress: getClientIp(request) ?? null,
    userAgent: request.headers.get("user-agent") ?? null,
  };
  const events: Array<{ action: string; metadata: Record<string, unknown> }> = [];
  if (origin === "email_link") {
    events.push({ action: "auth:account_linked", metadata: { provider: "google", link: true } });
  } else if (origin === "created") {
    events.push({ action: "auth:account_created", metadata: { provider: "google", link: true } });
  }
  events.push({ action: "auth:login", metadata: { provider: "google", origin } });
  for (const event of events) {
    recordAuditEvent(ctx, { ...event, targetType: "user", targetId: user.id }).catch(() => {
      logGoogleFailure("audit_write");
    });
  }
}

/**
 * Builds the Google callback handler for `/api/auth/callback/google`. It applies the
 * configuration guard, checks the CSRF state and the PKCE verifier, reads the Google profile,
 * resolves the user through the auth adapter, opens a PostgreSQL session, and records the
 * audit events. Every redirect goes to the configured origin. A log line holds a fixed code only.
 * @param getEnv Reads the Google settings from the app env schema on each request.
 * @returns A GET route handler.
 */
export function createGoogleCallbackHandler(getEnv: () => GoogleSignInEnv) {
  return async function handleGoogleCallback(request: NextRequest): Promise<NextResponse> {
    const config = readConfig(getEnv());
    if (!config) return unavailableResponse();

    const query = callbackQuerySchema.safeParse({
      code: request.nextUrl.searchParams.get("code") ?? undefined,
      state: request.nextUrl.searchParams.get("state") ?? undefined,
    });
    const cookieState = request.cookies.get(GOOGLE_STATE_COOKIE)?.value;
    const codeVerifier = request.cookies.get(GOOGLE_VERIFIER_COOKIE)?.value;
    if (!query.success || !codeVerifier || !isMatchingOAuthState(query.data.state, cookieState)) {
      return signInErrorRedirect(config.origin);
    }

    // One use: claim the state before any provider call. A replay finds the claim and fails.
    try {
      if (!(await consumeOAuthState(db, query.data.state))) return signInErrorRedirect(config.origin);
    } catch {
      logGoogleFailure("state_store");
      return signInErrorRedirect(config.origin);
    }

    let profile;
    try {
      profile = await fetchGoogleProfile(config.oauth, query.data.code, codeVerifier);
    } catch {
      logGoogleFailure("token_exchange");
      return signInErrorRedirect(config.origin);
    }

    let result;
    try {
      result = await resolveGoogleSignIn(db, profile);
    } catch {
      logGoogleFailure("resolve_user");
      return signInErrorRedirect(config.origin);
    }
    if (result.kind === "refused") return signInErrorRedirect(config.origin);

    let session;
    try {
      session = await createSession(db, result.user.id, {
        ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      });
    } catch {
      logGoogleFailure("create_session");
      return signInErrorRedirect(config.origin);
    }
    auditGoogleSignIn(request, result.user, result.origin);

    const response = NextResponse.redirect(new URL("/", config.origin), 302);
    response.cookies.set(SESSION_COOKIE_NAME, session.token, SESSION_COOKIE_OPTIONS);
    clearOAuthCookies(response);
    return response;
  };
}
