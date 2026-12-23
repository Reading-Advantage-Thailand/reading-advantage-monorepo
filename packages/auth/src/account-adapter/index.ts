import { createSession, deleteSession, revokeAllUserSessions, validateSession } from "../session.js";
import { studentSessionOptions, type StudentSessionOptions } from "../student-session-policy.js";
import {
  AccountAdapterError,
  accountAdapterDepsSchema,
  accountChangePasswordRequestSchema,
  accountCurrentUserRequestSchema,
  accountCurrentUserResultSchema,
  accountLoginRequestSchema,
  accountLoginResultSchema,
  accountLogoutRequestSchema,
  accountLogoutResultSchema,
  accountPasswordLoginRequestSchema,
  accountRequireRoleRequestSchema,
  accountTemporaryPasswordChangeRequestSchema,
  accountTemporaryPasswordChangeResultSchema,
  accountStoreEnvSchema,
  accountStoreSchema,
  parseAccountRequest,
  parseLocalRequest,
  type AccountAdapter,
  type AccountAdapterDeps,
  type AccountCookie,
  type AccountCurrentUser,
  type AccountDirectoryDeps,
  type AccountExecutor,
  type AccountLocalContext,
  type AccountLocalDeps,
  type AccountLoginRequest,
  type AccountLoginResult,
  type AccountStore,
} from "./contracts.js";
import {
  createDirectoryCookieMembers,
  createLocalCookieMembers,
  resolveSessionCookie as resolveSessionCookieOfMode,
} from "./cookie.js";
import { createAuditMembers } from "./audit.js";
import {
  createDirectoryCredentialMembers,
  createLocalCredentialMembers,
} from "./credentials.js";
import {
  createDirectorySessionMembers,
  createLocalSessionMembers,
  SESSION_LIFETIME_DAYS,
  toCurrentUser,
} from "./session.js";
import { createDirectoryRequestMembers } from "./directory-auth.js";
import type { DirectoryPort } from "./port.js";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { accounts, users } from "@reading-advantage/db/schema";

export { AccountAdapterError, NotImplementedError } from "./contracts.js";
export type {
  AccountAdapter,
  AccountAdapterDeps,
  AccountAudit,
  AccountAuditEvent,
  AccountCookie,
  AccountCurrentUser,
  AccountExecutor,
  AccountLocalContext,
  AccountLocalDeps,
  AccountLoginRequest,
  AccountLoginResult,
  AccountRateLimit,
  AccountRateLimitCheck,
  AccountRateLimitRequest,
  AccountStore,
} from "./contracts.js";
export type { DirectoryAuditAppendEntry, DirectoryPort } from "./port.js";
export { SESSION_COOKIE_NAMES } from "./cookie.js";
export { createLoginRateLimit } from "./rate-limit.js";

/**
 * Selects the account store from the environment (FR-2).
 * @param env The environment with `AUTH_ACCOUNT_STORE`.
 * @returns The store, `local` by default.
 * @throws {AccountAdapterError} When the setting is neither `local` nor `directory`.
 */
export function resolveAccountStore(env: { AUTH_ACCOUNT_STORE?: string }): AccountStore {
  const parsed = accountStoreEnvSchema.parse(env);
  const value = parsed.AUTH_ACCOUNT_STORE;
  if (value === undefined) return "local";
  const result = accountStoreSchema.safeParse(value);
  if (!result.success) {
    throw new AccountAdapterError(500, "INVALID_ACCOUNT_STORE");
  }
  return result.data;
}

/**
 * Resolves the session cookie name and options of a mode (FR-3).
 * @param store The account store.
 * @param env The environment with `production`.
 * @returns The cookie of the mode.
 */
export function resolveSessionCookie(
  store: AccountStore,
  env: { production: boolean },
): AccountCookie {
  return resolveSessionCookieOfMode(store, env);
}

/**
 * Returns the directory pool size of a process kind (SES-9).
 * @param process `learner` or `job`.
 * @returns The pool size: 2 for a learner process and 1 for a job process.
 */
export function directoryPoolMax(process: "learner" | "job"): number {
  return process === "learner" ? 2 : 1;
}

/**
 * Consumes one rate bucket and maps a store error to 503 (SES-16).
 * @param context The local context.
 * @param kind The bucket kind.
 * @param key The bare key of the bucket.
 * @returns The check of the bucket.
 * @throws {AccountAdapterError} With code 503 when the store fails.
 */
async function consumeBucket(
  context: AccountLocalContext,
  kind: "username" | "ip",
  key: string,
) {
  try {
    return await context.deps.rateLimit.consume({ kind, key });
  } catch {
    throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  }
}

/**
 * Checks the username and IP buckets before a password check (SES-16).
 * @param context The local context.
 * @param username The canonical username key.
 * @param ip The optional client IP.
 * @param includeCaptcha Whether the 429 refusal carries the bucket captcha flag.
 * @returns The captcha flag of the username bucket when both buckets allow the attempt.
 * @throws {AccountAdapterError} With code 429 when a bucket is full, or 503 when the store fails.
 */
async function checkLoginBuckets(
  context: AccountLocalContext,
  username: string,
  ip: string | undefined,
  includeCaptcha: boolean,
): Promise<boolean> {
  const usernameCheck = await consumeBucket(context, "username", username);
  if (!usernameCheck.allowed) {
    throw new AccountAdapterError(
      429,
      "RATE_LIMITED",
      usernameCheck.retry_after_seconds ?? 60,
      includeCaptcha ? usernameCheck.captchaRequired : undefined,
    );
  }
  if (ip) {
    const ipCheck = await consumeBucket(context, "ip", ip);
    if (!ipCheck.allowed) {
      throw new AccountAdapterError(
        429,
        "RATE_LIMITED",
        ipCheck.retry_after_seconds ?? 60,
        includeCaptcha ? ipCheck.captchaRequired : undefined,
      );
    }
  }
  return usernameCheck.captchaRequired === true;
}

/**
 * Records one failed attempt in the username buckets and the IP bucket (SES-16).
 * @param context The local context.
 * @param accountKey The canonical username key.
 * @param lowerUsername The lowercased identifier of the request.
 * @param ip The optional client IP.
 * @returns Resolves when the failures are recorded.
 */
async function recordLoginFailure(
  context: AccountLocalContext,
  accountKey: string,
  lowerUsername: string,
  ip: string | undefined,
): Promise<void> {
  await context.deps.rateLimit.recordFailure({ kind: "username", key: accountKey });
  if (accountKey !== lowerUsername) {
    await context.deps.rateLimit.recordFailure({ kind: "username", key: lowerUsername });
  }
  if (ip) {
    await context.deps.rateLimit.recordFailure({ kind: "ip", key: ip });
  }
}

/**
 * Resets the username and IP buckets after a successful sign-in (D32).
 * @param context The local context.
 * @param accountKey The canonical username key.
 * @param lowerUsername The lowercased identifier of the request.
 * @param ip The optional client IP.
 * @returns Resolves when the buckets are reset.
 */
async function resetLoginLimit(
  context: AccountLocalContext,
  accountKey: string,
  lowerUsername: string,
  ip: string | undefined,
): Promise<void> {
  const limiter = context.deps.rateLimit;
  if (!limiter.resetLimit) return;
  await limiter.resetLimit({ username: accountKey, ...(ip ? { ip } : {}) });
  if (accountKey !== lowerUsername) {
    await limiter.resetLimit({ username: lowerUsername, ...(ip ? { ip } : {}) });
  }
}

/**
 * Reports an account operation failure (SEC-4).
 * @param operation The adapter operation that failed.
 * @param error The caught error.
 * @returns Nothing.
 */
function logAdapterFailure(operation: string, error: unknown): void {
  const name =
    error instanceof Error && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(error.name) ? error.name : "Unknown";
  console.error(`account-adapter ${operation} failed: ${name}`);
}

/**
 * Writes one audit row of a sign-in through the deps audit writer (SEC-4).
 * @param context The local context.
 * @param action The audit action.
 * @param actor The actor of the row, or null.
 * @param ip The optional client IP.
 * @param userAgent The optional client user agent.
 * @returns Resolves when the audit writer settles.
 */
async function auditLogin(
  context: AccountLocalContext,
  action: string,
  actor: { id: string; role: string; schoolId: string | null } | null,
  ip: string | undefined,
  userAgent: string | undefined,
): Promise<void> {
  try {
    await context.deps.audit.record({
      action,
      actorPersonId: actor?.id ?? null,
      actorStaffId: null,
      actorRole: actor?.role ?? null,
      schoolId: actor?.schoolId ?? null,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });
  } catch (error) {
    // An audit failure does not block a sign-in (login.ts).
    logAdapterFailure("audit.record", error);
  }
}

/**
 * Runs the local password sign-in flow (FR-1, D34).
 * @param request The sign-in request.
 * @param context The local context.
 * @param credentials The local credential members.
 * @returns The sign-in result.
 */
async function localPasswordLogin(
  request: AccountLoginRequest,
  context: AccountLocalContext,
  credentials: AccountAdapter["credentials"],
): Promise<AccountLoginResult> {
  const parsedRequest = parseAccountRequest(accountLoginRequestSchema, request);
  if (!("username" in parsedRequest) || typeof parsedRequest.username !== "string") {
    throw new AccountAdapterError(400, "UNSUPPORTED_LOGIN_METHOD");
  }
  const parsed = parseLocalRequest(accountPasswordLoginRequestSchema, parsedRequest);
  const executor = context.executorFor(parsed);
  const lowerUsername = parsed.username.toLowerCase();

  const captchaRequired = await checkLoginBuckets(context, lowerUsername, parsed.ip, true);

  let user: typeof users.$inferSelect | undefined;
  try {
    const rows = await executor
      .select()
      .from(users)
      .where(eq(users.username, lowerUsername))
      .limit(1);
    user = rows[0];
    if (!user && lowerUsername.includes("@")) {
      const byEmail = await executor
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${lowerUsername}`)
        .limit(2);
      user = byEmail.length === 1 ? byEmail[0] : undefined;
    }
  } catch (error) {
    logAdapterFailure("login.find-user", error);
    throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  }

  let accountKey = lowerUsername;
  if (user && user.username.toLowerCase() !== lowerUsername) {
    accountKey = user.username.toLowerCase();
    await checkLoginBuckets(context, accountKey, undefined, true);
  }

  if (!user) {
    try {
      await credentials.dummyLookup({ executor });
      const dummy = await credentials.dummyHash({ executor });
      await credentials.verify({ password: parsed.password, hash: dummy.hash, executor });
    } catch {
      // The dummy work only equalizes timing.
    }
    await recordLoginFailure(context, accountKey, lowerUsername, parsed.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS", null, captchaRequired);
  }

  let account: { password: string | null; temporaryPasswordIssuedAt: string | null } | null;
  try {
    account = await credentials.get({ userId: user.id, executor });
  } catch (error) {
    logAdapterFailure("login.read-credential", error);
    throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  }

  let storedHash: string | null = account?.password ?? null;
  let adoptLegacyHash = false;
  if (!storedHash && context.deps.legacyUsersPasswordFallback && user.password) {
    storedHash = user.password;
    adoptLegacyHash = true;
  }

  if (!storedHash) {
    try {
      const dummy = await credentials.dummyHash({ executor });
      await credentials.verify({ password: parsed.password, hash: dummy.hash, executor });
    } catch {
      // The dummy work only equalizes timing.
    }
    await recordLoginFailure(context, accountKey, lowerUsername, parsed.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS", null, captchaRequired);
  }

  let valid: boolean;
  try {
    valid = (
      await credentials.verify({ password: parsed.password, hash: storedHash, executor })
    ).valid;
  } catch {
    // A verify exception counts as a failed sign-in.
    await recordLoginFailure(context, accountKey, lowerUsername, parsed.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS", null, captchaRequired);
  }
  if (!valid) {
    await auditLogin(context, "auth:login_failed", user, parsed.ip, parsed.userAgent);
    await recordLoginFailure(context, accountKey, lowerUsername, parsed.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS", null, captchaRequired);
  }

  if (
    context.deps.temporaryPasswordChange &&
    !adoptLegacyHash &&
    account?.temporaryPasswordIssuedAt
  ) {
    await resetLoginLimit(context, accountKey, lowerUsername, parsed.ip);
    throw new AccountAdapterError(403, "PASSWORD_CHANGE_REQUIRED");
  }

  if (adoptLegacyHash) {
    try {
      const adopted = (
        await credentials.adoptLegacy({
          userId: user.id,
          password: parsed.password,
          legacyHash: storedHash,
          executor,
        })
      ).adopted;
      if (!adopted) {
        await recordLoginFailure(context, accountKey, lowerUsername, parsed.ip);
        throw new AccountAdapterError(401, "INVALID_CREDENTIALS", null, captchaRequired);
      }
    } catch (error) {
      if (error instanceof AccountAdapterError) throw error;
      // A rehash or adoption failure does not block the sign-in (login.ts).
      logAdapterFailure("login.adopt-legacy", error);
    }
  } else {
    try {
      await credentials.rehash({
        userId: user.id,
        password: parsed.password,
        storedHash,
        executor,
      });
    } catch (error) {
      // A rehash failure does not block the sign-in (login.ts).
      logAdapterFailure("login.rehash", error);
    }
  }

  await resetLoginLimit(context, accountKey, lowerUsername, parsed.ip);

  const now = context.deps.now();
  const studentPolicy: StudentSessionOptions | undefined =
    context.deps.studentSessionPolicy && user.role === "STUDENT"
      ? studentSessionOptions(now)
      : undefined;
  const expiresAt =
    studentPolicy?.expiresAt ??
    new Date(now.getTime() + SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000);

  const created = await createSession(executor, user.id, {
    expiresAt,
    idleTimeoutSeconds: studentPolicy?.idleTimeoutSeconds,
    singleDevice: studentPolicy?.singleDevice,
    ipAddress: parsed.ip,
    userAgent: parsed.userAgent,
  });

  await auditLogin(context, "auth:login", user, parsed.ip, parsed.userAgent);

  const cookie = {
    ...resolveSessionCookieOfMode("local", { production: context.deps.production }),
    value: created.token,
    ...(studentPolicy
      ? { expires: created.expiresAt.toISOString() }
      : {
          maxAge: Math.max(
            0,
            Math.floor((created.expiresAt.getTime() - now.getTime()) / 1000),
          ),
        }),
  };

  return accountLoginResultSchema.parse({
    token: created.token,
    expiresAt: created.expiresAt.toISOString(),
    authStrength: created.authStrength ?? "full",
    user: toCurrentUser(created),
    schoolChoiceRequired: false,
    cookie,
  });
}

/**
 * Reads the current user of a local session (FR-1).
 * @param request The request with the token.
 * @param context The local context.
 * @returns The user, or null when the session is not live.
 */
async function localCurrentUser(
  request: Parameters<AccountAdapter["getCurrentUser"]>[0],
  context: AccountLocalContext,
): Promise<AccountCurrentUser | null> {
  const parsed = parseLocalRequest(accountCurrentUserRequestSchema, request);
  const executor = context.executorFor(parsed);
  const session = await validateSession(executor, parsed.token);
  return session
    ? accountCurrentUserResultSchema.parse(toCurrentUser(session))
    : null;
}

/**
 * Runs the local sign-out (FR-1, FR-6).
 * @param request The sign-out request.
 * @param context The local context.
 * @returns The cleared cookie.
 */
async function localLogout(
  request: Parameters<AccountAdapter["logout"]>[0],
  context: AccountLocalContext,
): Promise<{ cookie: AccountCookie }> {
  const parsed = parseLocalRequest(accountLogoutRequestSchema, request);
  const executor = context.executorFor(parsed);
  if (parsed.token) {
    await deleteSession(executor, parsed.token);
  }
  return accountLogoutResultSchema.parse({
    cookie: {
      ...resolveSessionCookieOfMode("local", { production: context.deps.production }),
      value: null,
      maxAge: 0,
    },
  });
}

/**
 * Runs the local password change (FR-1).
 * @param request The change request.
 * @param context The local context.
 * @param credentials The local credential members.
 * @returns Resolves when the password is replaced.
 */
async function localChangePassword(
  request: Parameters<AccountAdapter["changePassword"]>[0],
  context: AccountLocalContext,
  credentials: AccountAdapter["credentials"],
): Promise<void> {
  const parsed = parseLocalRequest(accountChangePasswordRequestSchema, request);
  const executor = context.executorFor(parsed);
  const session = await validateSession(executor, parsed.token);
  if (!session) throw new AccountAdapterError(401, "UNAUTHENTICATED");
  const account = await credentials.get({ userId: session.userId, executor });
  if (!account?.password) throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  const verified = await credentials.verify({
    password: parsed.currentPassword,
    hash: account.password,
    executor,
  });
  if (!verified.valid) throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  const hashed = await credentials.hash({ password: parsed.newPassword, executor });
  await credentials.replace({ userId: session.userId, passwordHash: hashed.hash, executor });
  try {
    await context.deps.audit.record({
      action: "auth:password_changed",
      actorPersonId: session.userId,
      actorStaffId: null,
      actorRole: session.user.role,
      schoolId: session.user.schoolId,
      targetType: "user",
      targetId: session.userId,
    });
  } catch {
    // An audit failure does not fail a password change that already wrote (temporary-password.ts).
  }
}

/**
 * Runs the local temporary-password change (FR-1, D34).
 * @param request The change request.
 * @param context The local context.
 * @param credentials The local credential members.
 * @returns The success result.
 */
async function localTemporaryPasswordChange(
  request: Parameters<AccountAdapter["temporaryPassword"]["change"]>[0],
  context: AccountLocalContext,
  credentials: AccountAdapter["credentials"],
): Promise<{ success: true }> {
  const parsed = parseLocalRequest(accountTemporaryPasswordChangeRequestSchema, request);
  const executor = context.executorFor(parsed);
  const lowerUsername = parsed.username.toLowerCase();

  await checkLoginBuckets(context, lowerUsername, parsed.ip, false);

  let user: typeof users.$inferSelect | undefined;
  let account: typeof accounts.$inferSelect | undefined;
  try {
    const userRows = await executor
      .select()
      .from(users)
      .where(eq(users.username, lowerUsername))
      .limit(1);
    user = userRows[0];
    if (user) {
      const accountRows = await executor
        .select()
        .from(accounts)
        .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, "credential")))
        .limit(1);
      account = accountRows[0];
    }
  } catch {
    throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  }

  const pending =
    account?.password && account.temporaryPasswordIssuedAt ? account.password : null;
  const dummy = await credentials.dummyHash({ executor });
  let valid = false;
  try {
    valid = (
      await credentials.verify({
        password: parsed.password,
        hash: pending ?? dummy.hash,
        executor,
      })
    ).valid;
  } catch {
    // A verify exception counts as a wrong password.
    valid = false;
  }

  if (!user || !pending || !valid) {
    await recordLoginFailure(context, lowerUsername, lowerUsername, parsed.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }

  const hashed = await credentials.hash({ password: parsed.newPassword, executor });
  const now = context.deps.now();
  const updated = await executor
    .update(accounts)
    .set({ password: hashed.hash, temporaryPasswordIssuedAt: null, updatedAt: now })
    .where(
      and(
        eq(accounts.userId, user.id),
        eq(accounts.providerId, "credential"),
        isNotNull(accounts.temporaryPasswordIssuedAt),
      ),
    )
    .returning({ id: accounts.id });
  if (updated.length === 0) {
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }

  await revokeAllUserSessions(executor, user.id);

  if (context.deps.rateLimit.resetLimit) {
    await context.deps.rateLimit.resetLimit({
      username: lowerUsername,
      ...(parsed.ip ? { ip: parsed.ip } : {}),
    });
  }

  try {
    await context.deps.audit.record({
      action: "auth:password_changed",
      actorPersonId: user.id,
      actorStaffId: null,
      actorRole: user.role,
      schoolId: user.schoolId ?? null,
      targetType: "user",
      targetId: user.id,
      ipAddress: parsed.ip ?? null,
      userAgent: parsed.userAgent ?? null,
    });
  } catch {
    // An audit failure does not fail a password change that already wrote (temporary-password.ts).
  }

  return accountTemporaryPasswordChangeResultSchema.parse({ success: true });
}

/**
 * Builds the adapter of mode `local` (FR-1, D25).
 * @param deps The resolved dependencies of mode local.
 * @returns The adapter surface.
 */
function buildLocalAdapter(deps: AccountLocalDeps): AccountAdapter {
  const context: AccountLocalContext = {
    deps,
    executorFor: (request) => {
      if (!request.executor) throw new AccountAdapterError(500, "EXECUTOR_REQUIRED");
      return request.executor;
    },
  };
  const sessionMembers = createLocalSessionMembers(context);
  const credentialMembers = createLocalCredentialMembers(context);
  const cookieMembers = createLocalCookieMembers(
    { production: deps.production },
    deps.now,
  );
  const auditMembers = createAuditMembers({ audit: deps.audit });

  return {
    login: (request) => localPasswordLogin(request, context, credentialMembers),
    logout: (request) => localLogout(request, context),
    getCurrentUser: (request) => localCurrentUser(request, context),
    requireUser: async (request) => {
      const user = await localCurrentUser(request, context);
      if (!user) throw new AccountAdapterError(401, "UNAUTHENTICATED");
      return user;
    },
    requireRole: async (request) => {
      const parsed = parseLocalRequest(accountRequireRoleRequestSchema, request);
      const user = await localCurrentUser(parsed, context);
      if (!user) throw new AccountAdapterError(401, "UNAUTHENTICATED");
      // A local session is always in the chosen state, so the role is set here.
      if (user.schoolChoiceRequired || !parsed.roles.includes(user.role)) {
        throw new AccountAdapterError(403, "FORBIDDEN");
      }
      return user;
    },
    changePassword: (request) => localChangePassword(request, context, credentialMembers),
    temporaryPassword: {
      change: (request) => localTemporaryPasswordChange(request, context, credentialMembers),
    },
    readSessionCookie: cookieMembers.readSessionCookie,
    setSessionCookie: cookieMembers.setSessionCookie,
    clearSessionCookie: cookieMembers.clearSessionCookie,
    session: sessionMembers,
    credentials: credentialMembers,
    audit: auditMembers,
  };
}

/**
 * Builds the adapter of mode `directory` (FR-1, FR-5 to FR-8, FR-15).
 * @param deps The dependencies of mode directory.
 * @returns The adapter surface.
 */
function buildDirectoryAdapter(deps: AccountDirectoryDeps): AccountAdapter {
  const context = { deps };
  const sessionMembers = createDirectorySessionMembers(context);
  const credentialMembers = createDirectoryCredentialMembers(context);
  const cookieMembers = createDirectoryCookieMembers(
    { production: deps.production },
    deps.now,
  );
  const auditMembers = createAuditMembers({ audit: deps.audit });
  const requestMembers = createDirectoryRequestMembers(
    context,
    sessionMembers,
    async () => (await credentialMembers.dummyHash({})).hash,
  );
  return {
    ...requestMembers,
    readSessionCookie: cookieMembers.readSessionCookie,
    setSessionCookie: cookieMembers.setSessionCookie,
    clearSessionCookie: cookieMembers.clearSessionCookie,
    session: sessionMembers,
    credentials: credentialMembers,
    audit: auditMembers,
  };
}

/**
 * Builds the account adapter of the selected store (FR-1, FR-2).
 * @param deps The mode local or mode directory dependencies.
 * @returns The adapter surface.
 * @throws {AccountAdapterError} When the dependencies do not match the store.
 */
export function createAccountAdapter(deps: AccountAdapterDeps): AccountAdapter {
  const parsed = accountAdapterDepsSchema.parse(deps);
  const audit = deps.audit;
  const rateLimit = deps.rateLimit;
  const now = deps.now;

  if (parsed.store === "local") {
    const db = parsed.db;
    if (typeof db !== "object" || db === null) {
      throw new AccountAdapterError(500, "ACCOUNT_ADAPTER_MISCONFIGURED");
    }
    const localDeps: AccountLocalDeps = {
      store: "local",
      db: db as AccountExecutor,
      audit,
      rateLimit,
      production: parsed.production,
      now,
      legacyUsersPasswordFallback: parsed.legacyUsersPasswordFallback ?? false,
      studentSessionPolicy: parsed.studentSessionPolicy ?? false,
      temporaryPasswordChange: parsed.temporaryPasswordChange ?? false,
    };
    return buildLocalAdapter(localDeps);
  }

  const port = parsed.port;
  if (typeof port !== "object" || port === null) {
    throw new AccountAdapterError(500, "ACCOUNT_ADAPTER_MISCONFIGURED");
  }
  return buildDirectoryAdapter({
    store: "directory",
    port: port as DirectoryPort,
    audit,
    rateLimit,
    production: parsed.production,
    now,
  });
}
