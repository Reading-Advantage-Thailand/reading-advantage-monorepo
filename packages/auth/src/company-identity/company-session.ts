/**
 * The check of a company session. The session cookie holds `co.` plus the Accounts application
 * token. Every function takes the database access as a parameter.
 */
import type { Session } from "../session.js";
import {
  COMPANY_ORGANIZATION_KEY,
  findCompanyApplication,
  type CompanyApplication,
} from "./applications.js";
import {
  createCompanyOidcClient,
  type CompanyOidcClient,
  type CompanyOidcIdentity,
} from "./client.js";
import {
  createCompanyIdentityServiceAuthConfig,
  type CompanyIdentityServiceAuthConfig,
} from "./environment.js";
import {
  COMPANY_STAFF_USERNAME_PREFIX,
  revokeCompanyStaffPrincipal,
  type StaffDatabase,
} from "./staff.js";

/** The prefix that marks a company session token. */
export const COMPANY_SESSION_PREFIX = "co.";

/** The database access of the session check, such as `companyStaffStore` of the database package. */
export interface CompanySessionStore extends StaffDatabase {
  findSessionUser(
    applicationKey: string,
    companyAccountId: string,
  ): Promise<{
    readonly localUserId: string;
    readonly user?: {
      readonly username: string;
      readonly name: string | null;
      readonly xp: number;
      readonly level: number;
      readonly cefrLevel: string;
    };
  } | null>;
}

const CACHE_LIFETIME_MS = 60_000;
const CACHE_MAX_ENTRIES = 1_000;

interface CachedCheck {
  readonly identity: CompanyOidcIdentity;
  readonly expiresAt: Date;
  readonly validUntil: number;
}

/** Positive Accounts answers, oldest inserted first. */
const cache = new Map<string, CachedCheck>();
/** Grows with each sign-out, so a check that overlaps a sign-out does not fill the cache. */
let signOutCount = 0;
let sharedClient: CompanyOidcClient | undefined;

/** Parses the company variables of this process with the given redirect URI. */
function readConfig(redirectUri: string | undefined): CompanyIdentityServiceAuthConfig | null {
  try {
    return createCompanyIdentityServiceAuthConfig({
      NODE_ENV: process.env.NODE_ENV,
      COMPANY_AUTH_ISSUER_URL: process.env.COMPANY_AUTH_ISSUER_URL,
      COMPANY_AUTH_OIDC_CLIENT_ID: process.env.COMPANY_AUTH_OIDC_CLIENT_ID,
      COMPANY_AUTH_OIDC_CLIENT_SECRET: process.env.COMPANY_AUTH_OIDC_CLIENT_SECRET,
      COMPANY_AUTH_OIDC_REDIRECT_URI: redirectUri,
      COMPANY_AUTH_EXPECTED_AUDIENCE: process.env.COMPANY_AUTH_EXPECTED_AUDIENCE,
      COMPANY_AUTH_CLOCK_SKEW_SECONDS: process.env.COMPANY_AUTH_CLOCK_SKEW_SECONDS,
    });
  } catch {
    return null;
  }
}

/**
 * Reads the company sign-in configuration of this process.
 * @returns The configuration, or null when it is absent, partial, or invalid.
 */
export function readCompanySignInConfig(): CompanyIdentityServiceAuthConfig | null {
  return readConfig(process.env.COMPANY_AUTH_OIDC_REDIRECT_URI);
}

/**
 * Reads the configuration of the session check. The check and the sign-out send no redirect URI,
 * so they work without one. The issuer URL fills the unused field.
 */
function readSessionConfig(): CompanyIdentityServiceAuthConfig | null {
  return readConfig(
    process.env.COMPANY_AUTH_OIDC_REDIRECT_URI ?? process.env.COMPANY_AUTH_ISSUER_URL,
  );
}

/** Returns the one client of this process, so that discovery runs one time. */
function companyClient(config: CompanyIdentityServiceAuthConfig): CompanyOidcClient {
  sharedClient ??= createCompanyOidcClient({
    config,
    fetch: (input, init) => globalThis.fetch(input, init),
  });
  return sharedClient;
}

/**
 * Checks whether a session token is a company session token.
 * @param token The session token.
 * @returns True for a token with the company prefix.
 */
export function isCompanySessionToken(token: string): boolean {
  return token.startsWith(COMPANY_SESSION_PREFIX);
}

/** Keeps a positive answer for 60 seconds at most, first in, first out. */
function remember(token: string, check: CachedCheck): void {
  if (cache.size >= CACHE_MAX_ENTRIES && !cache.has(token)) {
    cache.delete(cache.keys().next().value as string);
  }
  cache.set(token, check);
}

/** Builds the session of a verified identity from its local staff row. */
async function companySession(
  store: CompanySessionStore,
  application: CompanyApplication,
  { identity, expiresAt }: CachedCheck,
): Promise<Session> {
  const row = await store.findSessionUser(application.applicationKey, identity.sub);
  const userId = row?.localUserId ?? `${application.applicationKey}:${identity.sub}`;
  const user = row?.user;
  return {
    id: identity.sid,
    userId,
    expiresAt,
    authStrength: "full",
    companyStaff: true,
    user: {
      id: userId,
      username: user?.username ?? `${COMPANY_STAFF_USERNAME_PREFIX}${identity.sub}`,
      name: user?.name ?? identity.displayName,
      role: application.localRole,
      schoolId: null,
      xp: user?.xp ?? 0,
      level: user?.level ?? 1,
      cefrLevel: user?.cefrLevel ?? "A1-",
    },
  };
}

/** Asks Accounts about a token and returns the answer only when it gives access. */
async function introspect(
  store: CompanySessionStore,
  config: CompanyIdentityServiceAuthConfig,
  application: CompanyApplication,
  token: string,
): Promise<CachedCheck | null> {
  const signOutsBefore = signOutCount;
  const checkedAt = Date.now();
  const result = await companyClient(config).introspect(token.slice(COMPANY_SESSION_PREFIX.length));
  if (!result || result.identity.organizationKey !== COMPANY_ORGANIZATION_KEY) return null;
  const expiresAt = new Date(result.expiresAt);
  if (expiresAt.getTime() <= Date.now()) return null;
  if (!result.identity.roles.includes(application.companyRole)) {
    await revokeCompanyStaffPrincipal(store, {
      applicationKey: application.applicationKey,
      companyAccountId: result.identity.sub,
    });
    return null;
  }
  const check = {
    identity: result.identity,
    expiresAt,
    validUntil: Math.min(checkedAt + CACHE_LIFETIME_MS, expiresAt.getTime()),
  };
  if (signOutsBefore === signOutCount) remember(token, check);
  return check;
}

/**
 * Validates a company session token.
 * @param store The database access of the session check.
 * @param token The session token with the company prefix.
 * @returns The session, or null when the application or Accounts gives no access.
 */
export async function validateCompanySession(
  store: CompanySessionStore,
  token: string,
): Promise<Session | null> {
  const config = readSessionConfig();
  const application = config && findCompanyApplication(config.expectedAudience);
  if (!config || !application) return null;
  try {
    const cached = cache.get(token);
    let check = cached && Date.now() < cached.validUntil ? cached : null;
    if (!check) {
      cache.delete(token);
      check = await introspect(store, config, application, token);
    }
    return check ? await companySession(store, application, check) : null;
  } catch {
    console.warn(JSON.stringify({ level: "warn", event: "company_session_check_failed" }));
    return null;
  }
}

/**
 * Ends a company session in Accounts and in this process. A failure does not stop the caller.
 * @param token The session token with the company prefix.
 * @returns Nothing.
 */
export async function deleteCompanySession(token: string): Promise<void> {
  signOutCount += 1;
  cache.delete(token);
  const config = readSessionConfig();
  if (!config) return;
  try {
    const accepted = await companyClient(config).logout(token.slice(COMPANY_SESSION_PREFIX.length));
    if (!accepted) throw new Error("COMPANY_SIGN_OUT_REFUSED");
  } catch {
    console.warn(JSON.stringify({ level: "warn", event: "company_sign_out_failed" }));
  } finally {
    signOutCount += 1;
    cache.delete(token);
  }
}
