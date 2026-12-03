"use server";

import { db, and, eq } from "@reading-advantage/db";
import { articles, userActivity } from "@reading-advantage/db/schema";
import { ActivityType } from "@/lib/enums";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { xpForActivityType } from "@/server/controllers/user-controller";
import { awardXpOnce, consumeXpRateLimit } from "@/server/xp-authority";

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
 * write, and the XP goes through the atomic award authority.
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

  // Shared XP rate limit (5 attempts per 15 minutes) before any write.
  const xpRequest = { session: { user: sessionUser } } as unknown as ExtendedNextRequest;
  const limited = await consumeXpRateLimit(xpRequest, ActivityType.ARTICLE_RATING);
  if (limited) {
    return { success: false, error: "Rate limit exceeded", xpEarned: 0 };
  }

  // Check if user has already rated
  const [oldRatingActivity] = await db
    .select({ details: userActivity.details })
    .from(userActivity)
    .where(
      and(
        eq(userActivity.userId, userId),
        eq(userActivity.activityType, "ARTICLE_RATING"),
        eq(userActivity.targetId, articleId)
      )
    )
    .limit(1);

  const hasOldRating = (oldRatingActivity?.details as any)?.rating > 0;

  if (!hasOldRating) {
    // Create rating activity from the server article row only.
    await db.insert(userActivity).values({
      userId,
      activityType: ActivityType.ARTICLE_RATING,
      targetId: articleId,
      completed: true,
      details: {
        title: serverArticle.title,
        raLevel: serverArticle.raLevel,
        cefr_level: serverArticle.cefrLevel,
        rating,
      },
    });

    // Server-owned XP through the atomic award authority: idempotent per
    // user and article, and the only writer of the XP ledger row.
    const award = await awardXpOnce({
      req: xpRequest,
      userId,
      activityType: ActivityType.ARTICLE_RATING,
      targetId: articleId,
      xpEarned: xpForActivityType(ActivityType.ARTICLE_RATING, true),
    });

    // Create read activity from the server article row only.
    await db.insert(userActivity).values({
      userId,
      activityType: ActivityType.ARTICLE_READ,
      targetId: articleId,
      completed: true,
      details: {
        title: serverArticle.title,
        level: serverArticle.raLevel,
        cefr_level: serverArticle.cefrLevel,
        type: serverArticle.type,
        genre: serverArticle.genre,
        subgenre: serverArticle.subGenre,
      },
    });

    // Revalidate the path to update average rating
    revalidatePath(`/[locale]/student/read/${articleId}`);

    const averageRating = await computeAverageRating(articleId);

    return { success: true, xpEarned: award.xpEarned, averageRating };
  } else {
    // Update existing rating
    if (!oldRatingActivity) {
      throw new Error("Rating activity not found");
    }
    await db
      .update(userActivity)
      .set({
        details: {
          ...(oldRatingActivity.details as object || {}),
          rating,
        },
      })
      .where(
        and(
          eq(userActivity.userId, userId),
          eq(userActivity.activityType, "ARTICLE_RATING"),
          eq(userActivity.targetId, articleId)
        )
      );

    const averageRating = await computeAverageRating(articleId);

    return { success: true, xpEarned: 0, averageRating };
  }
}

/**
 * Recomputes the article average from every stored article rating.
 * @param articleId The rated article id.
 * @returns The mean of all positive ratings, or 0 when none exist.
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
        typeof rating === "number" && rating > 0
    );

  if (ratings.length === 0) return 0;
  return ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
}
