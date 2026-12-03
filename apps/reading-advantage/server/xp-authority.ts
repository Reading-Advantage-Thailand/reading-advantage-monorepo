import { and, eq } from "@reading-advantage/db";
import { users, userActivity, xpLogs } from "@reading-advantage/db/schema";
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

/**
 * Reports whether an error is a unique-constraint violation.
 * The Drizzle wrapper leaves the outer code undefined and carries the
 * SQLSTATE on the cause chain, so walk the chain for `23505`.
 * @param error The caught error.
 * @returns True when the error signals a unique violation.
 */
export function isUniqueViolation(error: unknown): boolean {
  let current = error;
  const seen = new Set<unknown>();
  while (current !== null && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    if ((current as { code?: unknown }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Reports whether a prior award or completion already holds a game key.
 * This check serves only the game route through the recordZero option: a
 * zero-XP game completion writes no ledger row, so a retry is found by the
 * completion row the controller writes after the award. The check only
 * reads; it records nothing and consumes no key.
 * @param userId User that owns the award.
 * @param activityType Server activity type.
 * @param targetId Stable activity identifier used by the XP ledger.
 * @param tx Transaction that owns the award, when the caller holds one.
 * @returns True when a ledger row or a completed game row holds the key.
 */
async function hasPriorAward(
  userId: string,
  activityType: string,
  targetId: string,
  tx?: typeof db,
): Promise<boolean> {
  const key = `${userId}|${activityType}|${targetId}`;
  // The plain mock has no unique index. Its cache only answers here; a
  // zero-XP event never consumes the key, so a later paid completion of
  // the same key still awards.
  if (isPlainMockDb()) return mockAwardedKeys.has(key);
  const store = tx ?? db;
  const ledgerConditions = [
    eq(xpLogs.userId, userId),
    eq(xpLogs.activityId, targetId),
  ];
  if (!isGameTarget(targetId)) {
    ledgerConditions.push(eq(xpLogs.activityType, activityType));
  }
  const [ledger] = await store
    .select({ activityId: xpLogs.activityId })
    .from(xpLogs)
    .where(and(...ledgerConditions))
    .limit(1);
  if (ledger) return true;
  // A zero-XP game completion writes no ledger row. The game controller
  // writes its completion row after the award, so a retry finds the prior
  // attempt here. The game key ignores the activity type: the legacy and
  // the domain route write different types on the same key.
  if (isGameTarget(targetId)) {
    const [completion] = await store
      .select({ id: userActivity.id })
      .from(userActivity)
      .where(
        and(
          eq(userActivity.userId, userId),
          eq(userActivity.targetId, targetId),
          eq(userActivity.completed, true),
        ),
      )
      .limit(1);
    if (completion) return true;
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
 * @param recordZero Game-only zero-XP key check. The game controller writes
 * its completion row after the award, so a zero-XP game completion checks
 * for that row and reports a retry as a duplicate. Every other caller
 * leaves this false.
 * @returns The new award or a zero-XP duplicate result.
 * @throws When xpEarned is negative. No caller passes a negative amount.
 */
export async function awardXpOnce({
  req,
  userId,
  activityType,
  targetId,
  xpEarned,
  tx,
  recordZero = false,
}: {
  req: ExtendedNextRequest;
  userId: string;
  activityType: string;
  targetId: string;
  xpEarned: number;
  tx?: typeof db;
  recordZero?: boolean;
}): Promise<XpAwardResult> {
  if (xpEarned < 0) throw new Error("XP award amount must not be negative");
  // A zero-XP event records nothing and consumes no key, so a later paid
  // completion of the same key still awards. Only the game route checks a
  // zero-XP key, against the completion row it writes after the award.
  // A caller that owns the transaction already holds the connection and the
  // row lock in the same order, so the award takes no second lock.
  if (xpEarned === 0 && !recordZero) {
    return { duplicate: false, xpEarned: 0, userXp: null };
  }
  if (xpEarned === 0) {
    const duplicate = await hasPriorAward(userId, activityType, targetId, tx);
    return { duplicate, xpEarned: 0, userXp: null };
  }
  if (tx) {
    return performXpAward({ req, userId, activityType, targetId, xpEarned, tx });
  }
  return withAwardLock(userId, () =>
    performXpAward({ req, userId, activityType, targetId, xpEarned }),
  );
}

/**
 * Reports whether a migrated article-keyed rating award already paid.
 * Legacy rows key the ledger on the canonical article id instead of the
 * persisted activity row id. Either rating route treats such a row as paid
 * and awards nothing more for the user and article.
 * @param userId User that owns the award.
 * @param articleId Canonical article id.
 * @param store Database client or transaction that owns the read.
 * @returns True when an article-keyed rating award exists.
 */
export async function hasLegacyArticleRatingAward(
  userId: string,
  articleId: string,
  store: typeof db = db,
): Promise<boolean> {
  const [row] = await store
    .select({ activityId: xpLogs.activityId })
    .from(xpLogs)
    .where(
      and(
        eq(xpLogs.userId, userId),
        eq(xpLogs.activityType, "ARTICLE_RATING"),
        eq(xpLogs.activityId, articleId),
      ),
    )
    .limit(1);
  return Boolean(row);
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
