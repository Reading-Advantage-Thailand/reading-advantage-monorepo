"use server";

import { grantGpForXp } from "@reading-advantage/domain/primary-avatar";
import { currentUser } from "@/lib/session";
import { guardStudentAction } from "@/lib/student-view";
import {
  db,
  eq,
  and,
} from '@reading-advantage/db';
import {
  users,
  userActivity,
  articleActivityLogs,
  xpLogs,
} from '@reading-advantage/db';
import { ActivityType } from "@/types/enum";
import { calculateLevelAndCefrLevel } from "@/lib/utils";
import { resolveXpAward } from "@/lib/authorization";
import { z } from "zod";

/** Quiz types. Only the quiz actions save them and award their XP, after they grade the answers. */
const QUIZ_TYPES: ReadonlySet<ActivityType> = new Set([
  ActivityType.MC_QUESTION,
  ActivityType.SA_QUESTION,
  ActivityType.LA_QUESTION,
  ActivityType.STORIES_MC_QUESTION,
  ActivityType.STORIES_SA_QUESTION,
  ActivityType.STORIES_LA_QUESTION,
]);

const activityTypeSchema = z.nativeEnum(ActivityType).refine((type) => !QUIZ_TYPES.has(type));

/**
 * Records one completed activity that is not a quiz, with a server-derived XP award.
 * @param articleId The article the activity belongs to.
 * @param type The completed activity type driving the award.
 * @param timer The elapsed study time in seconds.
 * @param data The optional score and details payload.
 * @returns The write result; an error for a quiz type or an unknown type.
 */
export async function updateUserActivity(
  articleId: string,
  type: ActivityType,
  timer: number,
  data: {
    score?: number;
    details?: Record<string, any>;
  } = {},
) {
  const user = await currentUser();

  if (!user) {
    return { error: "User not found" };
  }

  const preview = guardStudentAction(user, "update_user_activity");
  if (preview) return preview;

  if (!activityTypeSchema.safeParse(type).success) {
    return { error: "Invalid activity type" };
  }

  const [userData] = await db.select({ xp: users.xp })
    .from(users)
    .where(eq(users.id, user.id as string))
    .limit(1);

  if (!userData) {
    return { error: "User not found" };
  }

  const isCompleted = {};

  // The award comes from the server XP table; callers cannot set XP.
  const xpEarned = resolveXpAward(type);

  // Create user activity first
  const [userActivityRow] = await db.insert(userActivity).values({
    userId: user.id as string,
    activityType: type,
    targetId: articleId,
    timer: timer,
    details: data,
    completed: true,
  }).returning();

  const { newXp, raLevel, cefrLevel } = calculateLevelAndCefrLevel(
    xpEarned,
    userData.xp as number,
  );

  const [activityLog] = await db.select({ id: articleActivityLogs.id })
    .from(articleActivityLogs)
    .where(
      and(
        eq(articleActivityLogs.articleId, articleId as string),
        eq(articleActivityLogs.userId, user.id as string),
      ),
    )
    .limit(1);

  if (activityLog) {
    await db.update(articleActivityLogs)
      .set({ ...isCompleted })
      .where(eq(articleActivityLogs.id, activityLog.id));
  } else {
    await db.insert(articleActivityLogs).values({
      articleId: articleId as string,
      userId: user.id as string,
      ...isCompleted,
    });
  }

  // Run the two writes in a Drizzle transaction (replaces Prisma $transaction([...]).
  await db.transaction(async (tx) => {
    await tx.insert(xpLogs).values({
      userId: user.id as string,
      xpEarned: xpEarned,
      activityId: userActivityRow.id,
      activityType: type,
    });
    await grantGpForXp({ tx, schoolId: user.schoolId ?? null, userId: user.id as string, sourceKey: `xp:${userActivityRow.id}`, activityType: type, xpEarned: xpEarned });

    await tx.update(users)
      .set({
        xp: newXp,
        level: raLevel,
        cefrLevel: cefrLevel,
      })
      .where(eq(users.id, user.id as string));
  });

  return { success: true };
}
