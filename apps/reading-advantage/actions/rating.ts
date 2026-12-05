"use server";

import { db, and, eq } from "@reading-advantage/db";
import { articles, userActivity } from "@reading-advantage/db/schema";
import { ActivityType } from "@/lib/enums";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { xpForActivityType } from "@/server/controllers/user-controller";
import {
  awardXpOnce,
  consumeXpRateLimit,
  hasLegacyArticleRatingAward,
  isUniqueViolation,
  withAwardLock,
  type XpAwardResult,
} from "@/server/xp-authority";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads the server-stored article row a rating targets.
 * The client-supplied article argument never establishes existence: only a
 * row read from the server database counts, and every stored detail is built
 * from that row.
 * @param articleId Rated article id.
 * @returns The stored article row, or null when the id is malformed or absent.
 */
async function readServerArticle(articleId: string) {
  if (typeof articleId !== "string" || !UUID_RE.test(articleId)) return null;
  const [row] = await db
    .select()
    .from(articles)
    .where(eq(articles.id, articleId))
    .limit(1);
  return row ?? null;
}

/**
 * Records a 1-to-5 article rating and awards the server-owned rating XP once
 * per user and article. The article must exist on the server, the rating must
 * be an integer from 1 to 5, the shared XP rate limit applies before any
 * write, and the rating write, the read-activity write, and the XP award run
 * in one transaction. One upsert on the unique key completes any
 * popup-created row and rates it, and idempotency keeps one award. The
 * ledger key is the persisted
 * rating row id, shared with the activity-log route. A unique-violation race
 * with a parallel submit maps to a normal duplicate result.
 * @param userId Owner of the rating; must match the signed-in user.
 * @param articleId Rated article id; checked against the server database.
 * @param rating Integer rating from 1 to 5.
 * @param article Client-supplied article object; ignored for existence and XP.
 * @returns Success with the awarded XP and average, or a zero-XP failure.
 */
export async function submitRating(userId: string, articleId: string, rating: number, article: any) {
  void article;
  // Reject unauthenticated callers — server actions must enforce a real session.
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return { success: false, error: "Unauthorized", xpEarned: 0 };
  }

  // The session user must match the supplied userId to prevent arbitrary
  // XP/rating writes to other users' accounts.
  if (sessionUser.id !== userId) {
    return { success: false, error: "Forbidden - cannot rate for another user", xpEarned: 0 };
  }

  // Ratings outside 1 to 5 are refused without writes.
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { success: false, error: "Rating must be an integer from 1 to 5", xpEarned: 0 };
  }

  // A nonexistent article returns an error with no activity or XP write.
  const serverArticle = await readServerArticle(articleId);
  if (!serverArticle) {
    return { success: false, error: "Article not found", xpEarned: 0 };
  }
  // The stored row id is canonical: a case-variant input must not mint a
  // second rating row, ledger row, or path.
  const canonicalId = serverArticle.id;

  // Shared XP rate limit (5 attempts per 15 minutes) before any write.
  const xpRequest = { session: { user: sessionUser } } as unknown as ExtendedNextRequest;
  const limited = await consumeXpRateLimit(xpRequest, ActivityType.ARTICLE_RATING);
  if (limited) {
    return { success: false, error: "Rate limit exceeded", xpEarned: 0 };
  }

  try {
    // One submit per user at a time: a test double without a pooled driver
    // cannot serialize concurrent awards itself, and a real database
    // serializes them on the user row lock. The lock is taken before the
    // transaction reserves its connection, so no path waits for a
    // JavaScript lock while holding a pooled connection.
    const award = await withAwardLock(userId, () =>
      // The transaction client carries the award writes; type it as the
      // database client the same way game-completion.ts does, so the award
      // authority accepts it.
      (db.transaction as unknown as (
        fn: (tx: typeof db) => Promise<XpAwardResult>,
      ) => Promise<XpAwardResult>)(async (tx) => {
      // Check the stored rating to merge its details into the upsert.
      const [oldRatingActivity] = await tx
        .select({ details: userActivity.details })
        .from(userActivity)
        .where(
          and(
            eq(userActivity.userId, userId),
            eq(userActivity.activityType, "ARTICLE_RATING"),
            eq(userActivity.targetId, canonicalId)
          )
        )
        .limit(1);

      // The XP key is the persisted rating row id, shared with the
      // activity-log route: both routes reuse the one unique
      // (user, type, canonical target) row and its single ledger key.
      // One upsert on the unique key: a popup-created in-progress row is
      // completed and rated here instead of conflicting with the insert.
      const ratingDetails = {
        ...((oldRatingActivity?.details as Record<string, unknown> | null) ?? {}),
        title: serverArticle.title,
        raLevel: serverArticle.raLevel,
        cefr_level: serverArticle.cefrLevel,
        rating,
      };
      const [created] = await tx
        .insert(userActivity)
        .values({
          userId,
          activityType: ActivityType.ARTICLE_RATING,
          targetId: canonicalId,
          completed: true,
          details: ratingDetails,
        })
        .onConflictDoUpdate({
          target: [
            userActivity.userId,
            userActivity.activityType,
            userActivity.targetId,
          ],
          set: { completed: true, details: ratingDetails, updatedAt: new Date() },
        })
        .returning({ id: userActivity.id });
      if (!created) throw new Error("Rating activity was not stored");
      const ratingRowId = created.id;

      // The read activity is conflict-safe: a page view may already own the
      // unique key, so merge with it instead of inserting twice.
      const [existingRead] = await tx
        .select({ details: userActivity.details })
        .from(userActivity)
        .where(
          and(
            eq(userActivity.userId, userId),
            eq(userActivity.activityType, "ARTICLE_READ"),
            eq(userActivity.targetId, canonicalId)
          )
        )
        .limit(1);
      const readDetails = {
        ...((existingRead?.details as Record<string, unknown> | null) ?? {}),
        title: serverArticle.title,
        level: serverArticle.raLevel,
        cefr_level: serverArticle.cefrLevel,
        type: serverArticle.type,
        genre: serverArticle.genre,
        subgenre: serverArticle.subGenre,
      };
      await tx
        .insert(userActivity)
        .values({
          userId,
          activityType: ActivityType.ARTICLE_READ,
          targetId: canonicalId,
          completed: true,
          details: readDetails,
        })
        .onConflictDoUpdate({
          target: [
            userActivity.userId,
            userActivity.activityType,
            userActivity.targetId,
          ],
          set: { completed: true, details: readDetails, updatedAt: new Date() },
        });

      // Server-owned XP through the atomic award authority: the first
      // submit pays, a re-rating recovers an absent award, and idempotency
      // keeps one award. The key is the persisted rating row id, shared
      // with the activity-log route. A migrated article-keyed award counts
      // as paid and awards nothing more.
      if (await hasLegacyArticleRatingAward(userId, canonicalId, tx)) {
        return { duplicate: true, xpEarned: 0, userXp: null };
      }
      return awardXpOnce({
        req: xpRequest,
        userId,
        activityType: ActivityType.ARTICLE_RATING,
        targetId: ratingRowId,
        xpEarned: xpForActivityType(ActivityType.ARTICLE_RATING, true),
        tx,
      });
      }),
    );

    // Revalidate the path to update average rating
    revalidatePath(`/[locale]/student/read/${canonicalId}`);

    const averageRating = await computeAverageRating(canonicalId);

    return { success: true, xpEarned: award.xpEarned, averageRating };
  } catch (error) {
    // A parallel submit may have won the race; report success only when
    // the rating row is actually stored. Any other failure still throws
    // so a rolled-back attempt never reports success.
    if (!isUniqueViolation(error)) throw error;
    const [stored] = await db
      .select({ id: userActivity.id })
      .from(userActivity)
      .where(
        and(
          eq(userActivity.userId, userId),
          eq(userActivity.activityType, "ARTICLE_RATING"),
          eq(userActivity.targetId, canonicalId)
        )
      )
      .limit(1);
    if (!stored) {
      return { success: false, error: "Rating was not stored", xpEarned: 0 };
    }
    const averageRating = await computeAverageRating(canonicalId);
    return { success: true, xpEarned: 0, averageRating };
  }
}

/**
 * Recomputes the article average from every stored article rating.
 * Only integers from 1 to 5 count; a stored outlier cannot skew the mean.
 * @param articleId The rated article id.
 * @returns The mean of all valid ratings, or 0 when none exist.
 */
async function computeAverageRating(articleId: string): Promise<number> {
  const rows = await db
    .select({ details: userActivity.details })
    .from(userActivity)
    .where(
      and(
        eq(userActivity.targetId, articleId),
        eq(userActivity.activityType, "ARTICLE_RATING")
      )
    );

  const ratings = rows
    .map((row) => (row.details as { rating?: unknown } | null)?.rating)
    .filter(
      (rating): rating is number =>
        typeof rating === "number" &&
        Number.isInteger(rating) &&
        rating >= 1 &&
        rating <= 5
    );

  if (ratings.length === 0) return 0;
  return ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
}
