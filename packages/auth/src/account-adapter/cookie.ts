import { DIRECTORY_COOKIE_DOMAIN } from "@reading-advantage/types/directory";
import {
  accountClearSessionCookieRequestSchema,
  accountClearSessionCookieResultSchema,
  accountReadSessionCookieRequestSchema,
  accountReadSessionCookieResultSchema,
  accountSetSessionCookieRequestSchema,
  accountSetSessionCookieResultSchema,
  parseAccountRequest,
  type AccountAdapter,
  type AccountCookie,
  type AccountStore,
} from "./contracts.js";

/**
 * The cookie calls of the adapter (FR-1, FR-2, FR-3).
 *
 * Mode `local` keeps the cookie of today: the name `session_token`, no
 * `Domain`, and no `Secure` outside production. Mode `directory` uses the
 * names of the constant below and the parent domain in production.
 */

/** The two session cookie names (FR-3). */
export const SESSION_COOKIE_NAMES = {
  production: "__Secure-ra_session",
  development: "ra_session",
} as const;

/** The cookie name of mode local (FR-2). */
export const LOCAL_SESSION_COOKIE_NAME = "session_token";

/** The path of the session cookie (FR-3). */
export const SESSION_COOKIE_PATH = "/";

/**
 * Resolves the cookie name and the options of a mode (FR-3).
 * @param store The store of the adapter.
 * @param env The environment with `production`.
 * @returns The cookie of the mode.
 */
export function resolveSessionCookie(
  store: AccountStore,
  env: { production: boolean },
): AccountCookie {
  if (store === "local") {
    return {
      name: LOCAL_SESSION_COOKIE_NAME,
      value: null,
      domain: null,
      path: SESSION_COOKIE_PATH,
      httpOnly: true,
      secure: env.production,
      sameSite: "Lax",
    };
  }
  return {
    name: env.production ? SESSION_COOKIE_NAMES.production : SESSION_COOKIE_NAMES.development,
    value: null,
    domain: env.production ? DIRECTORY_COOKIE_DOMAIN : null,
    path: SESSION_COOKIE_PATH,
    httpOnly: true,
    secure: env.production,
    sameSite: "Lax",
  };
}

/**
 * Builds the cookie of a mode with its value and its lifetime (FR-3).
 * @param store The store of the adapter.
 * @param env The environment with `production`.
 * @param options The value, the `Max-Age` in seconds and the expiry of the cookie.
 * @returns The cookie of the mode.
 */
export function buildSessionCookie(
  store: AccountStore,
  env: { production: boolean },
  options: { value?: string | null; maxAge?: number; expires?: string } = {},
): AccountCookie {
  const base = resolveSessionCookie(store, env);
  return {
    ...base,
    value: options.value ?? null,
    ...(options.maxAge === undefined ? {} : { maxAge: options.maxAge }),
    ...(options.expires === undefined ? {} : { expires: options.expires }),
  };
}

/**
 * Reads one cookie value from a cookie header (FR-1).
 * @param cookieHeader The raw `Cookie` header of the request.
 * @param name The name of the cookie to read.
 * @returns The value of the cookie, or null when the header holds no such cookie.
 */
export function readCookieValue(
  cookieHeader: string | null | undefined,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    return part.slice(separator + 1).trim();
  }
  return null;
}

/** The cookie members of the FR-1 surface table. */
export type CookieMembers = Pick<
  AccountAdapter,
  "readSessionCookie" | "setSessionCookie" | "clearSessionCookie"
>;

/**
 * Builds the cookie members of mode `local` (FR-1, FR-3).
 * @param env The environment with `production`.
 * @param now The clock of the adapter.
 * @returns The cookie members of the adapter.
 */
export function createLocalCookieMembers(
  env: { production: boolean },
  now: () => Date,
): CookieMembers {
  const base = resolveSessionCookie("local", env);
  return {
    readSessionCookie: (request) => {
      const parsed = parseAccountRequest(accountReadSessionCookieRequestSchema, request ?? {});
      return accountReadSessionCookieResultSchema.parse({
        name: base.name,
        value: readCookieValue(parsed.cookieHeader, base.name),
      });
    },
    setSessionCookie: (request) => {
      const parsed = parseAccountRequest(accountSetSessionCookieRequestSchema, request);
      const maxAge = Math.max(
        0,
        Math.floor((new Date(parsed.expiresAt).getTime() - now().getTime()) / 1000),
      );
      return accountSetSessionCookieResultSchema.parse({
        cookie: buildSessionCookie("local", env, {
          value: parsed.token,
          maxAge,
        }),
      });
    },
    clearSessionCookie: (request) => {
      parseAccountRequest(accountClearSessionCookieRequestSchema, request ?? {});
      return accountClearSessionCookieResultSchema.parse({
        cookie: buildSessionCookie("local", env, { value: null, maxAge: 0 }),
      });
    },
  };
}

/**
 * Builds the cookie members of mode `directory` (FR-1, FR-3).
 * @param env The environment with `production`.
 * @param now The clock of the adapter.
 * @returns The cookie members of the adapter.
 */
export function createDirectoryCookieMembers(
  env: { production: boolean },
  now: () => Date,
): CookieMembers {
  const base = resolveSessionCookie("directory", env);
  return {
    readSessionCookie: (request) => {
      const parsed = parseAccountRequest(accountReadSessionCookieRequestSchema, request ?? {});
      return accountReadSessionCookieResultSchema.parse({
        name: base.name,
        value: readCookieValue(parsed.cookieHeader, base.name),
      });
    },
    setSessionCookie: (request) => {
      const parsed = parseAccountRequest(accountSetSessionCookieRequestSchema, request);
      const maxAge = Math.max(
        0,
        Math.floor((new Date(parsed.expiresAt).getTime() - now().getTime()) / 1000),
      );
      return accountSetSessionCookieResultSchema.parse({
        cookie: buildSessionCookie("directory", env, {
          value: parsed.token,
          maxAge,
        }),
      });
    },
    clearSessionCookie: (request) => {
      parseAccountRequest(accountClearSessionCookieRequestSchema, request ?? {});
      return accountClearSessionCookieResultSchema.parse({
        cookie: buildSessionCookie("directory", env, { value: null, maxAge: 0 }),
      });
    },
  };
}
