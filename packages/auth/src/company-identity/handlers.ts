/**
 * The company sign-in routes on the web `Request` and `Response` types. An application route
 * only calls these handlers.
 */
import {
  COMPANY_ORGANIZATION_KEY,
  findCompanyApplication,
} from "./applications.js";
import {
  createCompanyOidcClient,
  parseCompanyOidcReturnTo,
  type CompanyOidcClient,
} from "./client.js";
import { COMPANY_SESSION_PREFIX, readCompanySignInConfig } from "./company-session.js";
import { readRequestCookie } from "./cookies.js";
import type { CompanyIdentityServiceAuthConfig } from "./environment.js";
import {
  ensureCompanyStaffUser,
  revokeCompanyStaffPrincipal,
  type StaffDatabase,
} from "./staff.js";

// The value of SESSION_COOKIE_NAME. `server.js` is not imported: it loads the database client.
const SESSION_COOKIE = "session_token";
const TRANSACTION_COOKIE = "company_oidc_transaction";

/** The two company sign-in routes of an application. */
export interface CompanySignInHandlers {
  /**
   * Starts the sign-in at Accounts.
   * @param request The browser request, with an optional `returnTo` path.
   * @returns A redirect to Accounts, or 404 when the sign-in is not configured.
   */
  start(request: Request): Promise<Response>;
  /**
   * Completes the sign-in after Accounts sends the browser back.
   * @param request The callback request with the code, the state, and the transaction cookie.
   * @returns A redirect with the session cookie, or a redirect to the sign-in page.
   */
  callback(request: Request): Promise<Response>;
}

/** Resolves the transaction cookie name, with the host-only prefix in production. */
function transactionCookieName(): string {
  return process.env.NODE_ENV === "production" ? `__Host-${TRANSACTION_COOKIE}` : TRANSACTION_COOKIE;
}

/** Builds a host-only cookie header. */
function cookie(name: string, value: string, lifetime: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; ${lifetime}${secure}`;
}

/** Builds a redirect that sets the given cookies. */
function redirect(location: string, cookies: readonly string[] = []): Response {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const value of cookies) headers.append("Set-Cookie", value);
  return new Response(null, { status: 302, headers });
}

/**
 * Creates the company sign-in handlers of one application. The application is the configured
 * token audience.
 * @param input Optional database, configuration, and fetch. The defaults are the database client
 * of the application, the process environment, and the global fetch.
 * @returns The start and callback handlers.
 */
export function createCompanySignInHandlers(input: {
  readonly db?: StaffDatabase;
  readonly config?: CompanyIdentityServiceAuthConfig | null;
  readonly fetch?: typeof fetch;
} = {}): CompanySignInHandlers {
  let client: CompanyOidcClient | undefined;

  function settings() {
    const config = input.config === undefined ? readCompanySignInConfig() : input.config;
    const application = config && findCompanyApplication(config.expectedAudience);
    if (!config || !application) return null;
    client ??= createCompanyOidcClient({
      config,
      fetch: input.fetch ?? ((url, init) => globalThis.fetch(url, init)),
    });
    // The redirect URI names the public origin. The request URL can name an internal host.
    const origin = new URL(config.redirectUri).origin;
    return { application, client, origin, errorUrl: `${origin}/auth/signin?reason=error` };
  }

  return Object.freeze({
    async start(request: Request) {
      const current = settings();
      if (!current) return new Response(null, { status: 404 });
      let returnTo = "/";
      try {
        returnTo = parseCompanyOidcReturnTo(new URL(request.url).searchParams.get("returnTo") ?? "/");
      } catch {
        // A path that can leave this origin is replaced by the start page.
      }
      try {
        const started = await current.client.start(returnTo);
        return redirect(started.authorizationUrl, [
          cookie(transactionCookieName(), started.sealedTransaction, "Max-Age=600"),
        ]);
      } catch {
        console.warn(JSON.stringify({ level: "warn", event: "company_sign_in_start_failed" }));
        return redirect(current.errorUrl);
      }
    },

    async callback(request: Request) {
      const clear = cookie(transactionCookieName(), "", "Max-Age=0");
      const current = settings();
      if (!current) return new Response(null, { status: 404, headers: { "Set-Cookie": clear } });
      const { application, origin } = current;
      const query = new URL(request.url).searchParams;
      const code = query.get("code");
      const state = query.get("state");
      const sealedTransaction = readRequestCookie(request, transactionCookieName());
      if (!code || !state || !sealedTransaction) return redirect(current.errorUrl, [clear]);

      let accessToken: string | undefined;
      try {
        const session = await current.client.exchange({ code, state, sealedTransaction });
        accessToken = session.accessToken;
        const { identity } = session;
        if (identity.organizationKey !== COMPANY_ORGANIZATION_KEY) {
          throw new Error("COMPANY_SIGN_IN_ORGANIZATION_REFUSED");
        }
        // Loaded only here, so an import of this module creates no database client.
        const db = input.db ?? (await import("../session.js")).companySignInDatabase();
        const account = {
          applicationKey: application.applicationKey,
          companyAccountId: identity.sub,
        };
        if (!identity.roles.includes(application.companyRole)) {
          await revokeCompanyStaffPrincipal(db, account);
          throw new Error("COMPANY_SIGN_IN_ROLE_REFUSED");
        }
        await ensureCompanyStaffUser(db, {
          ...account,
          companyOrganizationId: identity.organizationId,
          mappedRole: application.localRole,
          displayName: identity.displayName,
        });
        return redirect(new URL(session.returnTo, origin).toString(), [
          clear,
          cookie(
            SESSION_COOKIE,
            `${COMPANY_SESSION_PREFIX}${accessToken}`,
            `Expires=${new Date(session.expiresAt).toUTCString()}`,
          ),
        ]);
      } catch {
        // The Accounts session is not used, so it ends now.
        if (accessToken) await current.client.logout(accessToken).catch(() => false);
        console.warn(JSON.stringify({ level: "warn", event: "company_sign_in_refused" }));
        return redirect(current.errorUrl, [clear]);
      }
    },
  });
}
