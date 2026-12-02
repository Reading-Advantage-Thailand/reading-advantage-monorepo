import { z } from "zod";
import { db } from "@reading-advantage/db";
import {
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  createGoogleAuthorization,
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

function buildConfig(env: GoogleSignInEnv, request: NextRequest): GoogleOAuthConfig {
  const base = env.baseUrl && env.baseUrl.length > 0 ? env.baseUrl : request.nextUrl.origin;
  return {
    clientId: env.clientId ?? "",
    clientSecret: env.clientSecret ?? "",
    redirectUri: googleRedirectUri(base),
  };
}

function signInErrorRedirect(request: NextRequest, env: GoogleSignInEnv): NextResponse {
  const base = env.baseUrl && env.baseUrl.length > 0 ? env.baseUrl : request.nextUrl.origin;
  const url = new URL("/auth/signin", base);
  url.searchParams.set("error", SIGN_IN_ERROR);
  const response = NextResponse.redirect(url, 302);
  response.cookies.set(GOOGLE_STATE_COOKIE, "", { ...OAUTH_COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(GOOGLE_VERIFIER_COOKIE, "", { ...OAUTH_COOKIE_OPTIONS, maxAge: 0 });
  return response;
}

/**
 * Builds the Google sign-in start handler. It sets the `oauth_state` and
 * `oauth_code_verifier` HttpOnly cookies and redirects to the Google consent page.
 * @param getEnv Reads the Google settings from the app env schema on each request.
 * @returns A GET route handler.
 */
export function createGoogleStartHandler(getEnv: () => GoogleSignInEnv) {
  return function handleGoogleStart(request: NextRequest): NextResponse {
    const env = getEnv();
    if (!env.clientId || !env.clientSecret) {
      console.error("Google sign-in is not configured");
      return signInErrorRedirect(request, env);
    }
    const authorization = createGoogleAuthorization(buildConfig(env, request));
    const response = NextResponse.redirect(authorization.url, 302);
    response.cookies.set(GOOGLE_STATE_COOKIE, authorization.state, OAUTH_COOKIE_OPTIONS);
    response.cookies.set(GOOGLE_VERIFIER_COOKIE, authorization.codeVerifier, OAUTH_COOKIE_OPTIONS);
    return response;
  };
}

/** Writes the audit events for a Google sign-in; failures are logged and never block the sign-in. */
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
    recordAuditEvent(ctx, { ...event, targetType: "user", targetId: user.id }).catch((err) => {
      console.error(`Audit event ${event.action} failed:`, err instanceof Error ? err.message : "Unknown");
    });
  }
}

/**
 * Builds the Google callback handler for `/api/auth/callback/google`. It checks the CSRF
 * state and the PKCE verifier, reads the Google profile, resolves the user through the
 * auth adapter, opens a PostgreSQL session, and records the audit events.
 * @param getEnv Reads the Google settings from the app env schema on each request.
 * @returns A GET route handler.
 */
export function createGoogleCallbackHandler(getEnv: () => GoogleSignInEnv) {
  return async function handleGoogleCallback(request: NextRequest): Promise<NextResponse> {
    const env = getEnv();
    const query = callbackQuerySchema.safeParse({
      code: request.nextUrl.searchParams.get("code") ?? undefined,
      state: request.nextUrl.searchParams.get("state") ?? undefined,
    });
    const cookieState = request.cookies.get(GOOGLE_STATE_COOKIE)?.value;
    const codeVerifier = request.cookies.get(GOOGLE_VERIFIER_COOKIE)?.value;
    if (!query.success || !codeVerifier || !isMatchingOAuthState(query.data.state, cookieState)) {
      return signInErrorRedirect(request, env);
    }

    try {
      const profile = await fetchGoogleProfile(
        buildConfig(env, request),
        query.data.code,
        codeVerifier,
      );
      const result = await resolveGoogleSignIn(db, profile);
      if (result.kind === "refused") return signInErrorRedirect(request, env);

      const session = await createSession(db, result.user.id, {
        ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      });
      auditGoogleSignIn(request, result.user, result.origin);

      const base = env.baseUrl && env.baseUrl.length > 0 ? env.baseUrl : request.nextUrl.origin;
      const response = NextResponse.redirect(new URL("/", base), 302);
      response.cookies.set(SESSION_COOKIE_NAME, session.token, SESSION_COOKIE_OPTIONS);
      response.cookies.set(GOOGLE_STATE_COOKIE, "", { ...OAUTH_COOKIE_OPTIONS, maxAge: 0 });
      response.cookies.set(GOOGLE_VERIFIER_COOKIE, "", { ...OAUTH_COOKIE_OPTIONS, maxAge: 0 });
      return response;
    } catch (error) {
      console.error("Google sign-in error:", error instanceof Error ? error.message : "Unknown");
      return signInErrorRedirect(request, env);
    }
  };
}
