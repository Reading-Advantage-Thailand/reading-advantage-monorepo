/**
 * The one rule for a page request to a company application: open the page, sign in at
 * Accounts without a click, or show a page that needs the person.
 */
import { readRequestCookie } from "./cookies.js";

/** What an application knows about the session that a browser presents. */
export type CompanyApplicationSessionState = "live" | "no-role" | "ended";

/** What an application does with a page request. */
export type CompanyPageEntryKind =
  | "not-a-page"
  | "signed-in"
  | "no-access"
  | "sign-in"
  | "show-page";

/** The decision for one page request and the cookies that its response must set. */
export interface CompanyPageEntry {
  readonly kind: CompanyPageEntryKind;
  readonly setCookies: readonly string[];
}

// The absolute lifetime of an Accounts session. An older sign-out has no session to reuse.
const SIGNED_OUT_SECONDS = 604_800;
const SIGNED_IN_SECONDS = 60;

/** Resolves a cookie name, with the host-only prefix in production. */
function hostName(name: string): string {
  return process.env.NODE_ENV === "production" ? `__Host-${name}` : name;
}

/** Builds a host-only cookie header. An empty value deletes the cookie. */
function hostCookie(name: string, value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

/**
 * Names the two marker cookies of one application.
 * @param applicationKey The application, such as `sales`.
 * @returns The sign-out marker and the finished-sign-in marker.
 */
export function companyPageEntryCookies(applicationKey: string): {
  readonly signedOut: string;
  readonly signedIn: string;
} {
  return {
    signedOut: hostName(`ra_${applicationKey}_signed_out`),
    signedIn: hostName(`ra_${applicationKey}_signed_in`),
  };
}

/**
 * Builds the cookie that stops an automatic sign-in after a person signs out.
 * @param applicationKey The application that the person signed out of.
 * @returns One `Set-Cookie` value.
 */
export function companySignedOutCookie(applicationKey: string): string {
  return hostCookie(companyPageEntryCookies(applicationKey).signedOut, "1", SIGNED_OUT_SECONDS);
}

/**
 * Builds the cookies of a successful callback. The short marker stops a redirect loop when the
 * browser comes back without a usable session.
 * @param applicationKey The application that completed the sign-in.
 * @returns Two `Set-Cookie` values.
 */
export function companySignedInCookies(applicationKey: string): readonly string[] {
  const { signedIn, signedOut } = companyPageEntryCookies(applicationKey);
  return [hostCookie(signedIn, "1", SIGNED_IN_SECONDS), hostCookie(signedOut, "", 0)];
}

/**
 * Tells a top-level page load from a script, prefetch, release check, or form post. Only a
 * browser sends this header, so a release check keeps the answer that it expects.
 */
function isPageLoad(request: Request): boolean {
  return request.method === "GET" && request.headers.get("sec-fetch-dest") === "document";
}

/**
 * Decides what a company application does with a page request.
 * @param input The application, its session cookie name, the request, and a session check.
 * A check that throws means that Accounts did not answer.
 * @returns The decision and the cookies to set.
 */
export async function resolveCompanyPageEntry(input: {
  readonly applicationKey: string;
  readonly sessionCookieName: string;
  readonly request: Request;
  readonly checkSession: (token: string) => Promise<CompanyApplicationSessionState>;
}): Promise<CompanyPageEntry> {
  const { request, sessionCookieName } = input;
  if (!isPageLoad(request)) return { kind: "not-a-page", setCookies: [] };
  if (new URL(request.url).searchParams.has("error")) {
    return { kind: "show-page", setCookies: [] };
  }
  const markers = companyPageEntryCookies(input.applicationKey);
  const setCookies: string[] = [];
  const token = readRequestCookie(request, sessionCookieName);
  if (token) {
    let state: CompanyApplicationSessionState;
    try {
      state = await input.checkSession(token);
    } catch {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "company_page_session_check_failed",
          application: input.applicationKey,
        }),
      );
      return { kind: "show-page", setCookies };
    }
    if (state === "no-role") return { kind: "no-access", setCookies };
    if (state === "live") {
      for (const name of [markers.signedOut, markers.signedIn]) {
        if (readRequestCookie(request, name)) setCookies.push(hostCookie(name, "", 0));
      }
      return { kind: "signed-in", setCookies };
    }
    setCookies.push(hostCookie(sessionCookieName, "", 0));
  }
  const held =
    readRequestCookie(request, markers.signedOut) || readRequestCookie(request, markers.signedIn);
  return { kind: held ? "show-page" : "sign-in", setCookies };
}
