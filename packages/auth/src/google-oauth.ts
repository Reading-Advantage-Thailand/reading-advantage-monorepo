import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { accounts, users, verificationTokens, type DB } from "@reading-advantage/db";
import type { Role } from "./roles.js";

/** Cookie that carries the OAuth CSRF `state` between the start and the callback. */
export const GOOGLE_STATE_COOKIE = "oauth_state";

/** Cookie that carries the PKCE code verifier between the start and the callback. */
export const GOOGLE_VERIFIER_COOKIE = "oauth_code_verifier";

/** Provider id stored in `accounts.provider_id` for a Google link. */
export const GOOGLE_PROVIDER_ID = "google";

/** Path of the Google callback route, identical to the legacy NextAuth callback path. */
export const GOOGLE_CALLBACK_PATH = "/api/auth/callback/google";

const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

/** Role given to a first-time Google user. The legacy default `USER` has no monorepo role; STUDENT is the least privilege. */
const NEW_GOOGLE_USER_ROLE: Role = "STUDENT";

/** Google OAuth client settings. The secret never leaves this adapter and is never logged. */
export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** Authorization request parts: the redirect URL plus the two values the callback must see again. */
export interface GoogleAuthorizationRequest {
  url: string;
  state: string;
  codeVerifier: string;
}

const tokenResponseSchema = z.object({ access_token: z.string().min(1) });

const profileSchema = z.object({
  sub: z.string().min(1),
  email: z.string().min(1).optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

/** Google user profile fields the sign-in uses. */
export type GoogleProfile = z.infer<typeof profileSchema>;

/**
 * Derives the Google redirect URI from the public base URL.
 * @param baseUrl Public origin of the app, for example `https://reading-advantage.com`.
 * @returns The absolute callback URL registered with the Google OAuth client.
 */
export function googleRedirectUri(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}${GOOGLE_CALLBACK_PATH}`;
}

/**
 * Builds a Google authorization request with a random `state` and an S256 PKCE challenge.
 * @param config Google OAuth client settings.
 * @returns The consent URL, the state, and the code verifier to keep in HttpOnly cookies.
 */
export function createGoogleAuthorization(config: GoogleOAuthConfig): GoogleAuthorizationRequest {
  const state = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(codeVerifier).digest("base64url");
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return { url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}`, state, codeVerifier };
}

/** `verification_tokens.identifier` for a used OAuth state. */
const GOOGLE_STATE_IDENTIFIER = "google_oauth_state";

/** How long a used state stays on record, in milliseconds. Equal to the cookie lifetime. */
const GOOGLE_STATE_TTL_MS = 10 * 60 * 1000;

/**
 * Consumes an OAuth `state` once. The insert is the claim: the unique key on
 * (identifier, token) refuses a second claim, so a replayed state with the same cookie fails.
 * Expired records are removed on the way.
 * @param db Database client.
 * @param state The `state` value that already matched the cookie.
 * @returns True for the first use of the state, false for a replay.
 */
export async function consumeOAuthState(db: DB, state: string): Promise<boolean> {
  const now = new Date();
  await db
    .delete(verificationTokens)
    .where(
      and(eq(verificationTokens.identifier, GOOGLE_STATE_IDENTIFIER), lt(verificationTokens.expires, now)),
    );
  const claimed = await db
    .insert(verificationTokens)
    .values({
      identifier: GOOGLE_STATE_IDENTIFIER,
      token: state,
      expires: new Date(now.getTime() + GOOGLE_STATE_TTL_MS),
    })
    .onConflictDoNothing()
    .returning({ token: verificationTokens.token });
  return claimed.length === 1;
}

/**
 * Compares the callback `state` with the cookie value in constant time.
 * @param queryState The `state` query parameter, if any.
 * @param cookieState The `oauth_state` cookie value, if any.
 * @returns True only when both values exist and are equal.
 */
export function isMatchingOAuthState(
  queryState: string | null | undefined,
  cookieState: string | null | undefined,
): boolean {
  if (!queryState || !cookieState) return false;
  const a = Buffer.from(queryState);
  const b = Buffer.from(cookieState);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Exchanges an authorization code for an access token and reads the Google profile.
 * @param config Google OAuth client settings.
 * @param code Authorization code from the callback.
 * @param codeVerifier PKCE verifier from the `oauth_code_verifier` cookie.
 * @returns The validated Google profile.
 * @throws When Google rejects the code or returns an unexpected body. The message holds no secret.
 */
export async function fetchGoogleProfile(
  config: GoogleOAuthConfig,
  code: string,
  codeVerifier: string,
): Promise<GoogleProfile> {
  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      code_verifier: codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: config.redirectUri,
    }),
  });
  if (!tokenRes.ok) throw new Error(`Google token exchange failed (${tokenRes.status})`);
  const token = tokenResponseSchema.parse(await tokenRes.json());

  const infoRes = await fetch(GOOGLE_USERINFO_URL, {
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  if (!infoRes.ok) throw new Error(`Google userinfo failed (${infoRes.status})`);
  return profileSchema.parse(await infoRes.json());
}

/** User fields the sign-in route needs to open a session. */
export interface GoogleSignInUser {
  id: string;
  username: string;
  name: string | null;
  role: Role;
  schoolId: string | null;
}

/** How a Google sign-in found its user. */
export type GoogleSignInOrigin = "linked" | "migrated_link" | "email_link" | "created";

/** Why a Google sign-in was refused. */
export type GoogleSignInRefusal =
  | "email_unverified"
  | "email_ambiguous"
  | "subject_conflict"
  | "user_missing";

/** Outcome of `resolveGoogleSignIn`. */
export type GoogleSignInResult =
  | { kind: "signed_in"; user: GoogleSignInUser; origin: GoogleSignInOrigin }
  | { kind: "refused"; reason: GoogleSignInRefusal };

/**
 * Builds the `accounts.id` for a Google link. The id holds the Google subject, because
 * `accounts` has no provider account id column.
 * @param sub Google subject identifier.
 * @returns The account row id.
 */
export function googleAccountId(sub: string): string {
  return `${GOOGLE_PROVIDER_ID}_${sub}`;
}

/** Derives a unique lowercase username from the email local part, else `user-<id prefix>`. */
async function deriveUsername(db: DB, email: string, userId: string): Promise<string> {
  const local = (email.split("@")[0] ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 60);
  const fallback = `user-${userId.slice(0, 8)}`;
  if (!local) return fallback;
  const taken = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = ${local} or lower(${users.displayUsername}) = ${local}`)
    .limit(1);
  return taken.length > 0 ? fallback : local;
}

/** Read at call time: a consumer may mock the schema module without the `users` table. */
function userColumns() {
  return {
    id: users.id,
    username: users.username,
    name: users.name,
    role: users.role,
    schoolId: users.schoolId,
  };
}

/**
 * Resolves a Google profile to a user. The profile needs a verified email in every case.
 * Order: the account row bound to this Google subject (`accounts.id` = `google_<sub>`), then a
 * unique verified email match (which binds the subject to that user), then a new user.
 * An ambiguous email, a different subject already bound to the user, or a binding owned by
 * another user refuses the sign-in. The caller opens the session and writes the audit events.
 * @param db Database client.
 * @param profile Google profile returned by `fetchGoogleProfile`.
 * @returns The user and how it was found, or a refusal.
 */
export async function resolveGoogleSignIn(
  db: DB,
  profile: GoogleProfile,
): Promise<GoogleSignInResult> {
  if (!profile.email || profile.email_verified !== true) {
    return { kind: "refused", reason: "email_unverified" };
  }
  const email = profile.email.toLowerCase();
  const accountId = googleAccountId(profile.sub);

  const [linked] = await db
    .select({ userId: accounts.userId })
    .from(accounts)
    .where(and(eq(accounts.id, accountId), eq(accounts.providerId, GOOGLE_PROVIDER_ID)))
    .limit(1);
  if (linked) {
    const [user] = await db.select(userColumns()).from(users).where(eq(users.id, linked.userId)).limit(1);
    return user ? { kind: "signed_in", user, origin: "linked" } : { kind: "refused", reason: "user_missing" };
  }

  // users.email is not unique: more than one match means no safe owner.
  const matches = await db
    .select(userColumns())
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(2);
  if (matches.length > 1) return { kind: "refused", reason: "email_ambiguous" };
  const existing = matches[0];

  if (existing) {
    const [userGoogle] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, existing.id), eq(accounts.providerId, GOOGLE_PROVIDER_ID)))
      .limit(1);
    // A different Google subject is already bound to this user.
    if (userGoogle && userGoogle.id.startsWith(`${GOOGLE_PROVIDER_ID}_`)) {
      return { kind: "refused", reason: "subject_conflict" };
    }
    if (userGoogle) {
      // A migrated legacy row has a random id and no subject: bind this subject to it.
      const rebound = await db
        .update(accounts)
        .set({ id: accountId })
        .where(and(eq(accounts.id, userGoogle.id), eq(accounts.userId, existing.id)))
        .returning({ id: accounts.id });
      if (rebound.length !== 1) return { kind: "refused", reason: "subject_conflict" };
      return { kind: "signed_in", user: existing, origin: "email_link" };
    }
    const inserted = await db
      .insert(accounts)
      .values({ id: accountId, userId: existing.id, providerId: GOOGLE_PROVIDER_ID })
      .onConflictDoNothing()
      .returning({ id: accounts.id });
    if (inserted.length !== 1) {
      // A conflict: read the persisted owner of this subject and require it to be this user.
      const [owner] = await db
        .select({ userId: accounts.userId })
        .from(accounts)
        .where(and(eq(accounts.id, accountId), eq(accounts.providerId, GOOGLE_PROVIDER_ID)))
        .limit(1);
      if (owner?.userId !== existing.id) return { kind: "refused", reason: "subject_conflict" };
    }
    return { kind: "signed_in", user: existing, origin: "email_link" };
  }

  const userId = randomUUID();
  const username = await deriveUsername(db, email, userId);
  const created = await db.transaction(async (transaction) => {
    const tx = transaction as unknown as DB;
    await tx.insert(users).values({
      id: userId,
      username,
      displayUsername: username,
      name: profile.name ?? null,
      email,
      image: profile.picture ?? null,
      emailVerified: new Date(),
      role: NEW_GOOGLE_USER_ROLE,
      schoolId: null,
    });
    await tx.insert(accounts).values({ id: accountId, userId, providerId: GOOGLE_PROVIDER_ID });
    return {
      id: userId,
      username,
      name: profile.name ?? null,
      role: NEW_GOOGLE_USER_ROLE,
      schoolId: null,
    } satisfies GoogleSignInUser;
  });
  return { kind: "signed_in", user: created, origin: "created" };
}
