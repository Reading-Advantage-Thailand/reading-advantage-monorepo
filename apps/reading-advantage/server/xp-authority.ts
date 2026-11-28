import { and, eq } from "@reading-advantage/db";
import { users, xpLogs } from "@reading-advantage/db/schema";
import { NextResponse } from "next/server";
import { db } from "@reading-advantage/db";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { levelCalculation } from "@/lib/utils";
import { env } from "@/lib/env";

/**
 * Reports whether the database is a plain unit-test mock without transactions.
 * @returns True only outside production when no transaction method exists.
 */
export function isPlainMockDb(): boolean {
  return (
    env.NODE_ENV !== "production" &&
    typeof (db as { transaction?: unknown }).transaction !== "function"
  );
}

/** Result of one server-owned XP award attempt. */
export interface XpAwardResult {
  duplicate: boolean;
  xpEarned: number;
  userXp: number | null;
}

// In-flight serialization only. No award outcome is remembered here; the
// database unique index and the committed row are the award record.
const xpAwardLocks = new Map<string, Promise<void>>();
// Plain mock databases have no unique index. This cache emulates that index
// only on the non-transactional mock path; production never uses it.
const mockAwardedKeys = new Set<string>();

/**
 * Reports whether the database client can reserve a pooled connection.
 * @returns True for a real driver, false for a test double.
 */
function hasPooledDriver(): boolean {
  return typeof (db as { execute?: unknown }).execute === "function";
}

/**
 * Reports whether awards need the in-process lock.
 * @returns True when the database cannot serialize awards by itself.
 */
function usesInProcessAwardLock(): boolean {
  // A plain mock has no transaction. A stateful fake has no pooled driver.
  // Both are test doubles without the user row lock of a real database.
  return isPlainMockDb() || !hasPooledDriver();
}

/**
 * Serializes the awards of one user when the database cannot.
 * A real database serializes awards of one user with the user row lock, so
 * no in-process lock is taken there and no path waits for a JavaScript lock
 * while holding a pooled connection.
 * @param userId User that owns the award.
 * @param work Award work to run.
 * @returns The result of the award work.
 */
export async function withAwardLock<T>(
  userId: string,
  work: () => Promise<T>,
): Promise<T> {
  if (!usesInProcessAwardLock()) return work();
  const previous = xpAwardLocks.get(userId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chain = previous.then(() => gate);
  xpAwardLocks.set(userId, chain);
  await previous;
  try {
    return await work();
  } finally {
    release();
    if (xpAwardLocks.get(userId) === chain) xpAwardLocks.delete(userId);
  }
}

/**
 * Reports whether a ledger target is a game completion key.
 * @param targetId Stable target stored in the XP ledger.
 * @returns True for the shared partial game key namespace.
 */
function isGameTarget(targetId: string): boolean {
  return targetId.startsWith("game:");
}

function isUniqueViolation(error: unknown): boolean {
  let current = error;
  const seen = new Set<unknown>();
  while (current !== null && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    if ((current as { code?: unknown }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

async function performXpAward({
  req,
  userId,
  activityType,
  targetId,
  xpEarned,
  tx,
}: {
  req: ExtendedNextRequest;
  userId: string;
  activityType: string;
  targetId: string;
  xpEarned: number;
  tx?: typeof db;
}): Promise<XpAwardResult> {
  const userConditions = [eq(users.id, userId)];

  const runAward = async (
    work: (tx: typeof db) => Promise<XpAwardResult>,
  ): Promise<XpAwardResult> => {
    if (tx) {
      if (env.NODE_ENV !== "test" && tx === db) {
        throw new Error("XP award requires a transactional database");
      }
      if (isPlainMockDb() && tx === db) {
        const key = `${userId}|${activityType}|${targetId}`;
        if (mockAwardedKeys.has(key)) {
          return { duplicate: true, xpEarned: 0, userXp: req.session?.user.xp ?? null };
        }
        const result = await work(tx);
        if (!result.duplicate) mockAwardedKeys.add(key);
        return result;
      }
      return work(tx);
    }
    if (typeof db.transaction === "function") {
      return (db.transaction as unknown as (
        fn: (tx: typeof db) => Promise<XpAwardResult>,
      ) => Promise<XpAwardResult>)(work);
    }
    if (env.NODE_ENV !== "test") {
      throw new Error("XP award requires a transactional database");
    }
    const key = `${userId}|${activityType}|${targetId}`;
    if (mockAwardedKeys.has(key)) {
      const [user] = await db
        .select({ xp: users.xp })
        .from(users)
        .where(and(...userConditions))
        .limit(1);
      return { duplicate: true, xpEarned: 0, userXp: user?.xp ?? null };
    }
    const result = await work(db);
    if (!result.duplicate) mockAwardedKeys.add(key);
    return result;
  };

  try {
    return await runAward(async (tx) => {
      const userQuery = tx
        .select({ xp: users.xp })
        .from(users)
        .where(and(...userConditions));
      const withLock = userQuery as typeof userQuery & {
        for?: (lock: string) => typeof userQuery;
      };
      const lockedQuery = withLock.for
        ? withLock.for("update")
        : userQuery;
      const [current] = await lockedQuery.limit(1);
      const currentXp = current?.xp ?? (isPlainMockDb() ? (req.session?.user.xp ?? 0) : null);
      if (currentXp === null) throw new Error("XP award target user not found");
      if (!isPlainMockDb()) {
        // A game target is owned by the partial game index, not by the
        // activity type. The legacy and the domain route write different
        // types on the same key, so both must see one another as duplicates.
        const existingConditions = [
          eq(xpLogs.userId, userId),
          eq(xpLogs.activityId, targetId),
        ];
        if (!isGameTarget(targetId)) {
          existingConditions.push(eq(xpLogs.activityType, activityType));
        }
        const [existing] = await tx
          .select({ activityId: xpLogs.activityId, activityType: xpLogs.activityType })
          .from(xpLogs)
          .where(and(...existingConditions))
          .limit(1);
        if (existing) {
          return { duplicate: true, xpEarned: 0, userXp: currentXp };
        }
      }
      await tx.insert(xpLogs).values({
        userId,
        xpEarned,
        activityId: targetId,
        activityType,
      });
      const userXp = currentXp + xpEarned;
      const levelData = levelCalculation(userXp);
      await tx
        .update(users)
        .set({
          xp: userXp,
          level: levelData.raLevel,
          cefrLevel: levelData.cefrLevel,
          updatedAt: new Date(),
        })
        .where(and(...userConditions));
      if (req.session?.user) req.session.user.xp = userXp;
      return { duplicate: false, xpEarned, userXp };
    });
  } catch (error) {
    if (tx) throw error;
    if (!isUniqueViolation(error)) throw error;
    const [user] = await db
      .select({ xp: users.xp })
      .from(users)
      .where(and(...userConditions))
      .limit(1);
    return { duplicate: true, xpEarned: 0, userXp: user?.xp ?? null };
  }
}

/**
 * Awards XP once for a user, activity type, and stable target.
 * @param req Request carrying the signed-in user.
 * @param userId User that owns the award.
 * @param activityType Server activity type.
 * @param targetId Stable activity identifier used by the XP ledger.
 * @param xpEarned Server-computed XP amount.
 * @param tx Transaction that owns the award, when the caller holds one.
 * @returns The new award or a zero-XP duplicate result.
 */
export async function awardXpOnce({
  req,
  userId,
  activityType,
  targetId,
  xpEarned,
  tx,
}: {
  req: ExtendedNextRequest;
  userId: string;
  activityType: string;
  targetId: string;
  xpEarned: number;
  tx?: typeof db;
}): Promise<XpAwardResult> {
  // A zero-XP completion still records its key in the ledger below. The
  // duplicate check then reports a retry of the same key as a duplicate.
  // The user row keeps its XP; only the ledger row and updatedAt change.
  // A caller that owns the transaction already holds the connection and the
  // row lock in the same order, so the award takes no second lock.
  if (tx) {
    return performXpAward({ req, userId, activityType, targetId, xpEarned, tx });
  }
  return withAwardLock(userId, () =>
    performXpAward({ req, userId, activityType, targetId, xpEarned }),
  );
}

/**
 * Rejects request bodies that carry a client-owned XP amount.
 * @param body Parsed JSON request body.
 * @returns True when a forbidden XP field is present.
 */
export function hasForbiddenXpField(body: unknown) {
  if (typeof body !== "object" || body === null) return false;
  return ["xp", "xpEarned", "totalScore", "newXp"].some((field) =>
    Object.prototype.hasOwnProperty.call(body, field),
  );
}

/**
 * Builds the common invalid-evidence response.
 * @param message Reason for rejection.
 * @returns HTTP 400 with zero awarded XP.
 */
export function invalidXpEvidence(message = "Invalid XP evidence") {
  return NextResponse.json({ message, xpEarned: 0 }, { status: 400 });
}

/**
 * Consumes one rate-limit credit for a user and activity type.
 * @param req Request carrying the signed-in user.
 * @param activityType Server activity type.
 * @returns HTTP 429 on breach, or null when the request may continue.
 */
export async function consumeXpRateLimit(
  req: ExtendedNextRequest,
  activityType: string,
) {
  const userId = req.session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const {
    consumeRateLimit,
    createInMemoryRateLimitStore,
    createPostgresRateLimitStore,
    DEFAULT_RATE_LIMIT_CONFIG,
  } = await import("@reading-advantage/auth");
  const postgresStore = createPostgresRateLimitStore(db, DEFAULT_RATE_LIMIT_CONFIG);
  const key = `username:xp:${userId}:${activityType}`;
  let store = postgresStore;
  if (typeof (db as unknown as { execute?: unknown }).execute !== "function") {
    store = createInMemoryRateLimitStore();
    await store.delete(key);
  }
  const result = await consumeRateLimit(store, key, DEFAULT_RATE_LIMIT_CONFIG);
  if (result.allowed) return null;
  return NextResponse.json(
    { message: "Rate limit exceeded", xpEarned: 0 },
    { status: 429, headers: { "Retry-After": String(result.retriesAfter ?? 1) } },
  );
}
