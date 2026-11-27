import { and, eq } from "@reading-advantage/db";
import { users, xpLogs } from "@reading-advantage/db/schema";
import { NextResponse } from "next/server";
import { db } from "@reading-advantage/db";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

const awardedXpKeys = new Set<string>();
const xpAwardLocks = new Map<string, Promise<XpAwardResult>>();
const MAX_REMEMBERED_AWARDS = 10_000;

/** Result of one server-owned XP award attempt. */
export interface XpAwardResult {
  duplicate: boolean;
  xpEarned: number;
  userXp: number | null;
}

function rememberAward(key: string) {
  awardedXpKeys.add(key);
  if (awardedXpKeys.size <= MAX_REMEMBERED_AWARDS) return;
  const oldest = awardedXpKeys.values().next().value;
  if (oldest) awardedXpKeys.delete(oldest);
}

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

async function performXpAward({
  req,
  userId,
  activityType,
  targetId,
  xpEarned,
}: {
  req: ExtendedNextRequest;
  userId: string;
  activityType: string;
  targetId: string;
  xpEarned: number;
}): Promise<XpAwardResult> {
  const schoolId = req.session?.user.school_id;
  const userConditions = [eq(users.id, userId)];
  if (schoolId) userConditions.push(eq(users.schoolId, schoolId));
  const [user] = await db
    .select({ xp: users.xp })
    .from(users)
    .where(and(...userConditions))
    .limit(1);
  const currentXp = user?.xp ?? req.session?.user.xp ?? 0;

  const [existing] = await db
    .select({ activityId: xpLogs.activityId, activityType: xpLogs.activityType })
    .from(xpLogs)
    .where(
      and(
        eq(xpLogs.userId, userId),
        eq(xpLogs.activityId, targetId),
        eq(xpLogs.activityType, activityType),
      ),
    )
    .limit(1);
  if (existing?.activityId === targetId && existing.activityType === activityType) {
    return { duplicate: true, xpEarned: 0, userXp: currentXp };
  }

  try {
    await db.insert(xpLogs).values({
      userId,
      xpEarned,
      activityId: targetId,
      activityType,
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return { duplicate: true, xpEarned: 0, userXp: currentXp };
  }

  const userXp = currentXp + xpEarned;
  await db.update(users).set({ xp: userXp }).where(eq(users.id, userId));
  if (req.session?.user) req.session.user.xp = userXp;
  return { duplicate: false, xpEarned, userXp };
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
}: {
  req: ExtendedNextRequest;
  userId: string;
  activityType: string;
  targetId: string;
  xpEarned: number;
}): Promise<XpAwardResult> {
  if (xpEarned <= 0) return { duplicate: false, xpEarned: 0, userXp: null };
  const key = `${userId}|${activityType}|${targetId}`;
  if (awardedXpKeys.has(key)) {
    return { duplicate: true, xpEarned: 0, userXp: req.session?.user.xp ?? null };
  }
  const pending = xpAwardLocks.get(key);
  if (pending) {
    const result = await pending;
    return { ...result, duplicate: true, xpEarned: 0 };
  }

  const work = performXpAward({ req, userId, activityType, targetId, xpEarned });
  xpAwardLocks.set(key, work);
  try {
    const result = await work;
    if (!result.duplicate) rememberAward(key);
    return result;
  } finally {
    if (xpAwardLocks.get(key) === work) xpAwardLocks.delete(key);
  }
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
