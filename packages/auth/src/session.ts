
import { createHash } from "node:crypto";
import {
  companyStaffStore,
  count,
  db as productDb,
  eq,
  and,
  gt,
  inArray,
  type PostgresJsDatabase,
} from "@reading-advantage/db";
import { sessions, users } from "@reading-advantage/db/schema";
import type * as schema from "@reading-advantage/db/schema";
import {
  deleteCompanySession,
  isCompanySessionToken,
  validateCompanySession,
} from "./company-identity/company-session.js";
import type { UserContext } from "./tenant.js";

type Db = PostgresJsDatabase<typeof schema>;

function sha256Hex(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/**
 * Gives the company sign-in handlers the product database of this process.
 * @returns The database access of the staff rules.
 */
export function companySignInDatabase() {
  return companyStaffStore(productDb);
}

/** How strongly the session proved identity. NULL in storage means `full`. */
export type SessionAuthStrength = "full" | "code_only";

/** Maps a stored value to a strength; fails closed: only NULL and "full" map to `full`. */
function toAuthStrength(value: string | null | undefined): SessionAuthStrength {
  return value == null || value === "full" ? "full" : "code_only";
}

/** Minimum time between two "last seen" writes of one idle-tracked session. */
const LAST_SEEN_WRITE_INTERVAL_MS = 60 * 1000;

export interface Session {
  id: string;
  userId: string;
  expiresAt: Date;
  /**
   * `full` unless the session was created with weaker proof such as a class code only.
   * `validateSession` and `createSession` always set it. It is optional in the type so
   * other apps that build Session objects keep compiling.
   */
  authStrength?: SessionAuthStrength;
  /** True for a company sign-in. Such a session has no `sessions` row. */
  companyStaff?: boolean;
  user: UserContext;
}

export interface CreateSessionResult extends Session {
  /** Raw token for cookie wiring — never stored in DB */
  token: string;
}

/**
 * Creates a new session for a user.
 * @param db - Database client
 * @param userId - The user ID to create session for
 * @param opts - Optional metadata (ipAddress, userAgent), `authStrength` (default `full`, stored as NULL),
 * and the student policy: `expiresAt` (default 7 days), `idleTimeoutSeconds` (idle expiry, default none),
 * and `singleDevice` (ends all other sessions of the user first)
 * @returns The created session object including raw token for cookie wiring (expires in 7 days unless `expiresAt` is set)
 * @throws {Error} Throws if user not found after creation
 */
export async function createSession(
  db: Db,
  userId: string,
  opts?: {
    ipAddress?: string;
    userAgent?: string;
    authStrength?: SessionAuthStrength;
    expiresAt?: Date;
    idleTimeoutSeconds?: number;
    singleDevice?: boolean;
  }
): Promise<CreateSessionResult> {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  const tokenHash = sha256Hex(token);
  const expiresAt = opts?.expiresAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  // FR-10: Cap active sessions at 10 per user (count only non-expired).
  // The count, eviction, and insert are wrapped in a transaction so
  // concurrent logins cannot race past the cap.
  const session = await db.transaction(async (tx) => {
    const now = new Date();
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    // FR-9: a new student login ends the sessions of the same user on other devices.
    if (opts?.singleDevice) {
      await tx.delete(sessions).where(eq(sessions.userId, userId));
    }
    const countResult = await tx
      .select({ value: count() })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)));
    const sessionCount = Number(countResult[0]?.value ?? 0);
    if (sessionCount >= 10) {
      const oldestRows = await tx
        .select({ id: sessions.id })
        .from(sessions)
        .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)))
        .orderBy(sessions.createdAt)
        .limit(sessionCount - 9);
      if (oldestRows.length > 0) {
        await tx
          .delete(sessions)
          .where(inArray(sessions.id, oldestRows.map((row) => row.id)));
      }
    }

    // FR-1: store tokenHash only, not the raw token
    const [inserted] = await tx
      .insert(sessions)
      .values({
        id: crypto.randomUUID(),
        tokenHash,
        userId,
        expiresAt,
        ...(opts?.ipAddress ? { ipAddress: opts.ipAddress } : {}),
        ...(opts?.userAgent ? { userAgent: opts.userAgent } : {}),
        ...(opts?.authStrength === "code_only" ? { authStrength: "code_only" } : {}),
        ...(opts?.idleTimeoutSeconds ? { idleTimeoutSeconds: opts.idleTimeoutSeconds, lastSeenAt: now } : {}),
      })
      .returning();

    return inserted;
  });

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      role: users.role,
      schoolId: users.schoolId,
      xp: users.xp,
      level: users.level,
      cefrLevel: users.cefrLevel,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new Error("User not found after session creation");
  }

  return {
    id: session.id,
    token,
    userId: session.userId,
    expiresAt: session.expiresAt,
    authStrength: toAuthStrength(session.authStrength),
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      schoolId: user.schoolId,
      xp: user.xp,
      level: user.level,
      cefrLevel: user.cefrLevel,
    },
  };
}

/**
 * Deletes a session by token.
 * @param db - Database client
 * @param token - The session token to delete
 * @returns Resolves when the deletion attempt is complete
 */
export async function deleteSession(
  db: Db,
  token: string
): Promise<void> {
  if (isCompanySessionToken(token)) return deleteCompanySession(token);
  // FR-1: hash the incoming token before deletion
  const tokenHash = sha256Hex(token);
  const deleted = await db
    .delete(sessions)
    .where(eq(sessions.tokenHash, tokenHash))
    .returning();
  // If no rows matched, the session was already deleted or never existed — safe to ignore.
  // Real DB errors (connection, constraint) propagate naturally.
}

/**
 * Validates a session token and returns the session if valid.
 * @param db - Database client
 * @param token - The session token to validate
 * @returns The session object if valid, null otherwise (includes cleanup of expired sessions)
 */
export async function validateSession(
  db: Db,
  token: string
): Promise<Session | null> {
  if (isCompanySessionToken(token)) return validateCompanySession(companyStaffStore(db), token);
  // FR-1: hash the incoming token before lookup
  const tokenHash = sha256Hex(token);
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  if (!session) {
    return null;
  }

  // Lazy cleanup: delete expired sessions
  const now = new Date();
  if (session.expiresAt < now) {
    await db.delete(sessions).where(eq(sessions.id, session.id));
    return null;
  }

  // FR-9: idle expiry applies only to sessions created with `idleTimeoutSeconds` (students).
  if (session.idleTimeoutSeconds != null) {
    const lastSeen = (session.lastSeenAt ?? session.createdAt).getTime();
    if (now.getTime() - lastSeen > session.idleTimeoutSeconds * 1000) {
      await db.delete(sessions).where(eq(sessions.id, session.id));
      return null;
    }
    // Throttled "last seen" write: at most one per minute. It also feeds the teacher live roster.
    if (now.getTime() - lastSeen >= LAST_SEEN_WRITE_INTERVAL_MS) {
      await db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, session.id));
    }
  }

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      role: users.role,
      schoolId: users.schoolId,
      xp: users.xp,
      level: users.level,
      cefrLevel: users.cefrLevel,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) {
    return null;
  }

  return {
    id: session.id,
    userId: session.userId,
    expiresAt: session.expiresAt,
    authStrength: toAuthStrength(session.authStrength),
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      schoolId: user.schoolId,
      xp: user.xp,
      level: user.level,
      cefrLevel: user.cefrLevel,
    },
  };
}

/**
 * Revokes all sessions for a user.
 * @param db - Database client
 * @param userId - The user ID whose sessions to revoke
 * @returns Object with count of revoked sessions
 */
export async function revokeAllUserSessions(
  db: Db,
  userId: string
): Promise<{ revoked: number }> {
  const deleted = await db
    .delete(sessions)
    .where(eq(sessions.userId, userId))
    .returning();
  return { revoked: deleted.length };
}
