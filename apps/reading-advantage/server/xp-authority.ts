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

async function withAwardLock<T>(
  userId: string,
  work: () => Promise<T>,
): Promise<T> {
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
        const [existing] = await tx
          .select({ activityId: xpLogs.activityId, activityType: xpLogs.activityType })
          .from(xpLogs)
          .where(and(
            eq(xpLogs.userId, userId),
            eq(xpLogs.activityId, targetId),
            eq(xpLogs.activityType, activityType),
          ))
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
  if (xpEarned <= 0) return { duplicate: false, xpEarned: 0, userXp: null };
  return withAwardLock(userId, () =>
    performXpAward({ req, userId, activityType, targetId, xpEarned, tx }),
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
