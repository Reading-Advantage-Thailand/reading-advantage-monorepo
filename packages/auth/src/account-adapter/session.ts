import { randomBytes } from "node:crypto";
import { inArray } from "drizzle-orm";
import { sessions } from "@reading-advantage/db/schema";
import type { DirectoryClassLoginSessionSummary } from "@reading-advantage/types/directory";
import {
  createSession,
  deleteSession,
  revokeAllUserSessions,
  validateSession,
  type Session,
} from "../session.js";
import {
  AccountAdapterError,
  accountCurrentUserRequestSchema,
  accountCurrentUserResultSchema,
  accountDirectorySessionCreateRequestSchema,
  accountLiveSessionsRequestSchema,
  accountLiveSessionsResultSchema,
  accountLogoutResultSchema,
  accountSessionChooseSchoolRequestSchema,
  accountSessionCloseClassLoginRequestSchema,
  accountSessionCreateRequestSchema,
  accountSessionCreateResultSchema,
  accountSessionDeleteRequestSchema,
  accountSessionRevokeAllRequestSchema,
  accountSessionRevokeAllResultSchema,
  accountSessionValidateRequestSchema,
  parseAccountRequest,
  parseLocalRequest,
  type AccountAdapter,
  type AccountCookie,
  type AccountCurrentUser,
  type AccountDirectoryContext,
  type AccountLocalContext,
} from "./contracts.js";
import { buildSessionCookie } from "./cookie.js";
import { sha256Hex } from "./token-hash.js";

/**
 * The session calls of the adapter (FR-1, FR-6, D25).
 *
 * Mode `local` keeps today's behavior: the session row keeps the hash of the
 * token, the validation reads the session and then the user, and every write
 * runs on the executor of the request.
 */

/** The lifetime of a session without a policy (FR-5). */
export const SESSION_LIFETIME_DAYS = 7;

/** The lifetime of a session without a policy in milliseconds (FR-5). */
const SESSION_LIFETIME_MS = SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000;

/** The maximum live sessions of a teacher or a school admin (SES-4). */
export const STAFF_SESSION_CAP = 10;

/** The normalized inputs of one directory user decision (D35, FR-5). */
export interface DirectoryUserDecisionInput {
  /** The person of the request. */
  person: { id: string; username: string; name: string | null };
  /** The school of the session, or null in the choice state. */
  activeSchoolId: string | null;
  /** The membership role at the active school for the program, or null. */
  role: string | null;
  /** True when a live membership resolves at the active school for the program. */
  hasLiveMembership: boolean;
  /** The access decision flag, or null with no program context. */
  accessAllowed: boolean | null;
  /** The strength of the session. */
  authStrength: "full" | "code_only";
  /** The class id of a code-only session. */
  classId?: string | null;
}

/**
 * Decides the user and the refusal of one directory request.
 * Login and getCurrentUser use this one rule so a method cannot drift (D35, FR-5).
 * @param input The normalized decision inputs.
 * @returns The parsed user and whether access is denied.
 */
export function decideDirectoryUser(input: DirectoryUserDecisionInput): {
  user: AccountCurrentUser;
  refused: boolean;
} {
  const schoolChoiceRequired = !input.hasLiveMembership || input.activeSchoolId === null;
  const refused = !schoolChoiceRequired && input.accessAllowed === false;
  const user = accountCurrentUserResultSchema.parse({
    id: input.person.id,
    username: input.person.username,
    name: input.person.name ?? null,
    role: schoolChoiceRequired ? null : input.role,
    schoolId: schoolChoiceRequired ? null : input.activeSchoolId,
    authStrength: input.authStrength,
    schoolChoiceRequired,
    ...(input.classId ? { classId: input.classId } : {}),
  });
  return { user, refused };
}

/**
 * Builds the user of a session (FR-1).
 * @param session The session of the request.
 * @returns The user of the session.
 */
export function toCurrentUser(session: Session): AccountCurrentUser {
  return {
    id: session.user.id,
    username: session.user.username,
    name: session.user.name,
    role: session.user.role,
    schoolId: session.user.schoolId,
    xp: session.user.xp,
    level: session.user.level,
    cefrLevel: session.user.cefrLevel,
    authStrength: session.authStrength ?? "full",
    schoolChoiceRequired: false,
  };
}

/**
 * Builds the session calls of mode `local` (FR-1, FR-6).
 * @param context The dependencies and executor of mode local.
 * @returns The session calls of the adapter.
 */
export function createLocalSessionMembers(
  context: AccountLocalContext,
): AccountAdapter["session"] {
  return {
    create: async (request) => {
      const parsed = parseLocalRequest(accountSessionCreateRequestSchema, request);
      const executor = context.executorFor(parsed);
      const now = context.deps.now();
      const expiresAt = parsed.expiresAt
        ? new Date(parsed.expiresAt)
        : new Date(now.getTime() + SESSION_LIFETIME_MS);

      const created = await createSession(executor, parsed.userId, {
        expiresAt,
        idleTimeoutSeconds: parsed.idleTimeoutSeconds,
        singleDevice: parsed.singleDevice,
        authStrength: parsed.authStrength,
        ipAddress: parsed.ipAddress,
        userAgent: parsed.userAgent,
      });

      return accountSessionCreateResultSchema.parse({
        id: created.id,
        token: created.token,
        expiresAt: created.expiresAt.toISOString(),
        authStrength: created.authStrength ?? "full",
        cookie: buildSessionCookie(
          "local",
          { production: context.deps.production },
          {
            value: created.token,
            maxAge: Math.max(
              0,
              Math.floor((created.expiresAt.getTime() - now.getTime()) / 1000),
            ),
          },
        ),
      });
    },

    validate: async (request) => {
      const parsed = parseLocalRequest(accountSessionValidateRequestSchema, request);
      const executor = context.executorFor(parsed);
      const session = await validateSession(executor, parsed.token);
      return session
        ? accountCurrentUserResultSchema.parse(toCurrentUser(session))
        : null;
    },

    delete: async (request) => {
      const parsed = parseLocalRequest(accountSessionDeleteRequestSchema, request);
      const executor = context.executorFor(parsed);
      await deleteSession(executor, parsed.token);
    },

    chooseSchool: async (request) => {
      parseLocalRequest(accountSessionChooseSchoolRequestSchema, request);
      // `users.schoolId` is the tenant key of mode local. A school choice
      // belongs to the directory memberships only (ACC-5).
      throw new AccountAdapterError(403, "SCHOOL_CHOICE_NOT_SUPPORTED");
    },

    closeClassLogin: async (request) => {
      parseAccountRequest(accountSessionCloseClassLoginRequestSchema, request);
      throw new AccountAdapterError(501, "NOT_SUPPORTED_IN_MODE");
    },

    revokeAll: async (request) => {
      const parsed = parseLocalRequest(accountSessionRevokeAllRequestSchema, request);
      const executor = context.executorFor(parsed);
      const result = await revokeAllUserSessions(executor, parsed.userId);
      return accountSessionRevokeAllResultSchema.parse({ revoked: result.revoked });
    },

    liveForPeople: async (request) => {
      const parsed = parseLocalRequest(accountLiveSessionsRequestSchema, request);
      const executor = context.executorFor(parsed);
      const now = parsed.now ? new Date(parsed.now) : context.deps.now();

      const rows = await executor
        .select({
          id: sessions.id,
          userId: sessions.userId,
          createdAt: sessions.createdAt,
          lastSeenAt: sessions.lastSeenAt,
          expiresAt: sessions.expiresAt,
          idleTimeoutSeconds: sessions.idleTimeoutSeconds,
        })
        .from(sessions)
        .where(inArray(sessions.userId, parsed.personIds));

      return accountLiveSessionsResultSchema.parse({
        sessions: rows
          .filter(
            (row) =>
              parsed.personIds.includes(row.userId) &&
              new Date(row.expiresAt).getTime() > now.getTime(),
          )
          .map((row) => ({
            personId: row.userId,
            sessionId: row.id,
            createdAt: new Date(row.createdAt).toISOString(),
            lastSeenAt: row.lastSeenAt ? new Date(row.lastSeenAt).toISOString() : null,
            expiresAt: new Date(row.expiresAt).toISOString(),
            idleTimeoutSeconds: row.idleTimeoutSeconds ?? null,
          })),
      });
    },
  };
}

/** The throttling interval of `last_seen_at` writes in milliseconds (SES-15). */
const TOUCH_INTERVAL_MS = 60 * 1000;

/** The page fields that a `code_only` session checks (SES-5, SES-14). */
interface CodeOnlyPage {
  allowCodeOnly?: boolean;
  classId?: string;
}

/**
 * Tells whether a validated directory session has ended (SES-3, SES-15, FR-6).
 *
 * A session ends when `expires_at` is before the request clock, or when it
 * holds an idle limit and the time since `last_seen_at` (or `created_at`) is
 * above that limit. `readDirectoryUser` and `directoryChangePassword` run this
 * one rule, so both refuse an ended session the same way.
 * @param session The validated session summary.
 * @param nowMs The request clock in milliseconds.
 * @returns True when the session has ended.
 */
export function directorySessionEnded(
  session: {
    expires_at: string;
    idle_timeout_seconds: number | null;
    last_seen_at: string | null;
    created_at: string;
  },
  nowMs: number,
): boolean {
  if (Date.parse(session.expires_at) < nowMs) return true;
  if (session.idle_timeout_seconds !== null && session.idle_timeout_seconds !== undefined) {
    const lastMs = Date.parse(session.last_seen_at ?? session.created_at);
    if (nowMs - lastMs > session.idle_timeout_seconds * 1000) return true;
  }
  return false;
}

/**
 * Reads and checks one directory session for a request (SES-5, SES-6, SES-7, SES-15, ACC-5).
 *
 * The read runs once per request and keeps no cache. Any port error fails
 * closed. An expired or idle session is deleted lazily. `last_seen_at` is
 * written only when it is at least 60 seconds old.
 * @param request The request with the raw token, program and page.
 * @param context The dependencies of mode directory.
 * @returns The current user and the refusal kind when there is no live user.
 */
export async function readDirectoryUser(
  request: Parameters<AccountAdapter["getCurrentUser"]>[0],
  context: AccountDirectoryContext,
): Promise<{
  user: AccountCurrentUser | null;
  refusal: "none" | "unauthenticated" | "access_denied" | "code_only_scope";
}> {
  const parsed = parseAccountRequest(accountCurrentUserRequestSchema, request);
  const { port } = context.deps;
  const now = context.deps.now();
  const nowMs = now.getTime();

  let validation: Awaited<ReturnType<typeof port.validateSession>>;
  try {
    validation = await port.validateSession({
      tokenHash: sha256Hex(parsed.token),
      ...(parsed.program ? { program: parsed.program as never } : {}),
      now: now.toISOString(),
    });
  } catch {
    return { user: null, refusal: "unauthenticated" };
  }
  if (!validation) return { user: null, refusal: "unauthenticated" };

  const { session } = validation;
  if (directorySessionEnded(session, nowMs)) {
    await port.deleteExpiredSession({ sessionId: session.id });
    return { user: null, refusal: "unauthenticated" };
  }

  if (session.auth_strength === "code_only") {
    if (!session.class_id || !session.class_login_session_id || !session.origin_program) {
      return { user: null, refusal: "unauthenticated" };
    }
    if (parsed.program && parsed.program !== session.origin_program) {
      return { user: null, refusal: "code_only_scope" };
    }
    const classLogin = validation.classLogin as DirectoryClassLoginSessionSummary | null;
    if (
      !classLogin ||
      classLogin.id !== session.class_login_session_id ||
      classLogin.closed_at !== null ||
      Date.parse(classLogin.expires_at) < nowMs
    ) {
      return { user: null, refusal: "unauthenticated" };
    }
    const page = parsed.page as CodeOnlyPage | undefined;
    if (!page?.allowCodeOnly || page.classId !== session.class_id) {
      return { user: null, refusal: "code_only_scope" };
    }
  }

  const access = validation.access as { allowed?: boolean } | null;
  const { user, refused } = decideDirectoryUser({
    person: validation.person,
    activeSchoolId: session.school_id,
    role: validation.role,
    hasLiveMembership: validation.liveMembershipForActiveSchool,
    accessAllowed: access?.allowed ?? null,
    authStrength: session.auth_strength as "full" | "code_only",
    classId: session.class_id,
  });
  if (refused) return { user: null, refusal: "access_denied" };

  if (
    !session.last_seen_at ||
    nowMs - Date.parse(session.last_seen_at) >= TOUCH_INTERVAL_MS
  ) {
    await port.touchSession({ sessionId: session.id, lastSeenAt: now });
  }

  return { user, refusal: "none" };
}

/**
 * Reads the current user of a directory request (SES-7).
 * @param request The request with the raw token.
 * @param context The dependencies of mode directory.
 * @returns The current user, or null.
 */
export async function directoryCurrentUser(
  request: Parameters<AccountAdapter["getCurrentUser"]>[0],
  context: AccountDirectoryContext,
): Promise<AccountCurrentUser | null> {
  return (await readDirectoryUser(request, context)).user;
}

/**
 * Builds the session calls of mode `directory` (FR-1, FR-5, FR-6).
 * `create` runs the person lock, the one-device rule and the cap of live
 * sessions in one transaction (SES-3, SES-4, LCK-1).
 * `chooseSchool` writes the active school and records its audit event in one
 * transaction; the role is null when no membership resolves for the program.
 * @param context The dependencies of mode directory.
 * @returns The session calls of the adapter.
 */
export function createDirectorySessionMembers(
  context: AccountDirectoryContext,
): AccountAdapter["session"] {
  const { port } = context.deps;
  const env = { production: context.deps.production };

  return {
    create: async (request) => {
      const parsed = parseAccountRequest(accountDirectorySessionCreateRequestSchema, request);
      const requestedAt = context.deps.now();
      const signIn = await port.resolveSignIn({
        personId: parsed.userId,
        program: parsed.program as never,
        now: requestedAt.toISOString(),
      });
      const id = randomBytes(16).toString("hex");
      const token = randomBytes(32).toString("hex");
      const expiresAt =
        parsed.expiresAt ?? new Date(requestedAt.getTime() + SESSION_LIFETIME_MS).toISOString();
      const authStrength = parsed.authStrength ?? "full";
      const activeSchoolId =
        parsed.activeSchoolId !== undefined
          ? parsed.activeSchoolId
          : (signIn?.activeSchoolId ?? null);

      // SES-3, SES-4, LCK-1, FR-5: one transaction under the person lock for
      // every role. A `singleDevice` request ends the other sessions of the
      // person first; every other request keeps the cap of live sessions and
      // ends the oldest first.
      await port.transaction(async (inner) => {
        await inner.lockPerson({ personId: parsed.userId });
        if (parsed.singleDevice) {
          await inner.deleteOtherSessions({ personId: parsed.userId });
        } else {
          const now = context.deps.now();
          const live = await inner.countLiveSessions({ personId: parsed.userId, now });
          if (live >= STAFF_SESSION_CAP) {
            await inner.deleteOldestSessions({
              personId: parsed.userId,
              keep: STAFF_SESSION_CAP - 1,
              now,
            });
          }
        }
        await inner.createSession({
          id,
          token_hash: sha256Hex(token),
          person_id: parsed.userId,
          expires_at: expiresAt,
          auth_strength: authStrength,
          idle_timeout_seconds: parsed.idleTimeoutSeconds ?? null,
          origin_program: (parsed.originProgram ?? parsed.program) as never,
          active_school_id: activeSchoolId,
          class_id: parsed.classId ?? null,
          class_login_session_id: parsed.classLoginSessionId ?? null,
          ip_address: parsed.ipAddress ?? null,
          user_agent: parsed.userAgent ?? null,
        });
      });

      return accountSessionCreateResultSchema.parse({
        id,
        token,
        expiresAt,
        authStrength,
        cookie: buildSessionCookie("directory", env, { value: token, expires: expiresAt }),
      });
    },

    validate: async (request) => directoryCurrentUser(request, context),

    delete: async (request) => {
      const parsed = parseAccountRequest(accountSessionDeleteRequestSchema, request);
      await port.transaction(async (inner) => {
        await inner.deleteSessionByTokenHash({ tokenHash: sha256Hex(parsed.token) });
      });
    },

    chooseSchool: async (request) => {
      const parsed = parseAccountRequest(accountSessionChooseSchoolRequestSchema, request);
      const nowIso = context.deps.now().toISOString();
      // SES-7: one validation per request. The role comes from the same read as
      // the write and the audit, bound to the chosen school, not from a second
      // validation after the commit.
      const validation = await port.validateSession({
        tokenHash: sha256Hex(parsed.token),
        ...(parsed.program ? { program: parsed.program as never } : {}),
        now: nowIso,
      });
      if (!validation) throw new AccountAdapterError(401, "UNAUTHENTICATED");
      // ACC-5: a code_only session keeps the school of its class, so it
      // cannot choose another school. The refusal runs before any write.
      if (validation.session.auth_strength === "code_only") {
        throw new AccountAdapterError(403, "FORBIDDEN");
      }
      // a request without a program uses the program of the session that
      // opened the choice, so the event role agrees with getCurrentUser.
      const program = parsed.program ?? validation.session.origin_program;

      await port.transaction(async (inner) => {
        // Serialize overlapping choices of one person under the person lock.
        await inner.lockPerson({ personId: validation.session.person_id });
        const signIn = await inner.resolveSignIn({
          personId: validation.session.person_id,
          ...(program ? { program: program as never } : {}),
          now: nowIso,
        });
        const chosen = signIn.schools.find((school) => school.school_id === parsed.schoolId);
        if (!chosen) throw new AccountAdapterError(403, "SCHOOL_CHOICE_REFUSED");
        const updated = await inner.setActiveSchool({
          sessionId: validation.session.id,
          schoolId: parsed.schoolId,
        });
        // a concurrent sign-out leaves no session to update. The row count
        // re-checks the session under the person lock and refuses before the audit.
        if (updated === 0) throw new AccountAdapterError(401, "UNAUTHENTICATED");
        // The write and its event share one transaction. The writer gets the
        // handle, so an audit failure rolls the choice back and a commit failure
        // drops the event. No catch hides either failure.
        await context.deps.audit.record(
          {
            action: "auth.school_chosen",
            actorPersonId: validation.session.person_id,
            actorStaffId: null,
            actorRole: chosen.role ?? null,
            schoolId: parsed.schoolId,
            targetType: "session",
            targetId: validation.session.id,
          },
          inner,
        );
      });
    },

    closeClassLogin: async (request) => {
      const parsed = parseAccountRequest(accountSessionCloseClassLoginRequestSchema, request);
      const nowIso = parsed.now ?? context.deps.now().toISOString();
      await port.transaction(async (inner) => {
        await inner.closeClassLogin({
          classLoginSessionId: parsed.classLoginSessionId,
          now: nowIso,
        });
        await inner.deleteSessionsByClassLogin({
          classLoginSessionId: parsed.classLoginSessionId,
        });
      });
    },

    revokeAll: async (request) => {
      const parsed = parseAccountRequest(accountSessionRevokeAllRequestSchema, request);
      const now = context.deps.now();
      const revoked = await port.transaction(async (inner) => {
        const count = await inner.countLiveSessions({
          personId: parsed.userId,
          now,
        });
        await inner.deleteOtherSessions({ personId: parsed.userId });
        return count;
      });
      return accountSessionRevokeAllResultSchema.parse({ revoked });
    },

    liveForPeople: async (request) => {
      const parsed = parseAccountRequest(accountLiveSessionsRequestSchema, request);
      const result = await port.liveSessionsForPeople({
        personIds: parsed.personIds,
        now: parsed.now ?? context.deps.now().toISOString(),
      });
      return accountLiveSessionsResultSchema.parse(result);
    },
  };
}

/**
 * Builds the cleared cookie of a directory sign-out (SES-6, SES-15).
 * @param context The dependencies of mode directory.
 * @returns The cleared cookie result.
 */
export function directoryLogoutResult(
  context: AccountDirectoryContext,
): { cookie: AccountCookie } {
  return accountLogoutResultSchema.parse({
    cookie: buildSessionCookie(
      "directory",
      { production: context.deps.production },
      { value: null, maxAge: 0 },
    ),
  });
}
