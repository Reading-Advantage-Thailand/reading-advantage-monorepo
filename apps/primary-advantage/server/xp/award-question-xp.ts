import {
  db,
  eq,
  and,
  or,
  isNull,
  sql,
} from '@reading-advantage/db';
import {
  userActivity,
  users,
  xpLogs,
} from '@reading-advantage/db';
import { grantGpForXp } from "@reading-advantage/domain/primary-avatar";
import { calculateLevelAndCefrLevel } from "@/lib/utils";
import { isQuizXpPaid, lockLessonStudent } from "@reading-advantage/domain/primary-lesson-attempts";

/** A drizzle transaction of the app database, as passed to `db.transaction`. */
export type QuestionXpTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Input of `awardQuestionXp`: who answered what, with which details and award. */
export type AwardQuestionXpInput = {
  /** The student id. */
  userId: string;
  /** The school scope for the GP grant (null grants no GP). */
  schoolId: string | null;
  /** The activity type (an `ActivityType` value, article or `STORIES_*`). */
  activityType: string;
  /** The article or chapter id. */
  targetId: string;
  /** Seconds on the quiz, when measured. */
  timer?: number;
  /** The activity details (question, answers, score, feedback). */
  details: Record<string, unknown>;
  /** The XP award, derived server-side; the caller cannot set XP. */
  xpEarned: number;
  /**
   * Fresh details when the activity row already exists and is complete. A chapter MCQ
   * retake resubmit shows the new score through this path and pays no second XP.
   * When absent, an existing complete row is left as it is.
   */
  refreshDetails?: Record<string, unknown>;
};

/**
 * Saves one question answer and pays its XP in a single transaction: the activity row
 * (inserted once on the unique key of user, type, and target), the XP log, the GP grant,
 * and the user XP, level, and CEFR. The transaction takes the lock of a lesson close first, so
 * a close and this award run one after the other. A migrated `completed = false` row becomes complete.
 * An already complete row (a double click) stays as it is and pays no second XP; with
 * `refreshDetails` its details are refreshed (a chapter MCQ retake resubmit shows the new
 * score) still with no second XP. A row that already has its XP log (a resubmit after a
 * retake) saves the new details and pays no second XP. So does a quiz that a restarted lesson
 * attempt already paid.
 * @param tx The drizzle transaction.
 * @param input The user, the activity, the details, and the server-side award.
 * @returns The saved activity row id and the XP delta this call added, `already-complete`
 * with a zero XP delta for an existing complete row, or null when the user is gone.
 */
export async function awardQuestionXp(
  tx: QuestionXpTx,
  input: AwardQuestionXpInput,
): Promise<
  | { status: "saved"; activityId: string; xpDelta: number }
  | { status: "already-complete"; xpDelta: number }
  | null
> {
  if (!(await lockLessonStudent(tx, input.userId))) return null;

  const [userActivityRow] = await tx.insert(userActivity).values({
    userId: input.userId,
    activityType: input.activityType,
    targetId: input.targetId,
    timer: input.timer,
    details: input.details,
    completed: true,
  }).onConflictDoUpdate({
    target: [userActivity.userId, userActivity.activityType, userActivity.targetId],
    // A reopened row counts on the day of its resubmit.
    set: { details: input.details, timer: input.timer, completed: true, createdAt: new Date(), updatedAt: new Date() },
    setWhere: or(eq(userActivity.completed, false), isNull(userActivity.completed)),
  }).returning();

  // Already complete (a double click): success, with no second XP log and no XP.
  if (!userActivityRow) {
    if (input.refreshDetails) {
      await tx.update(userActivity)
        .set({ details: input.refreshDetails, timer: input.timer, updatedAt: new Date() })
        .where(
          and(
            eq(userActivity.userId, input.userId),
            eq(userActivity.activityType, input.activityType),
            eq(userActivity.targetId, input.targetId),
          ),
        );
    }
    return { status: "already-complete", xpDelta: 0 };
  }


  if (await isQuizXpPaid(tx, { schoolId: input.schoolId, studentId: input.userId, articleId: input.targetId, activityType: input.activityType })) {
    return { status: "saved", activityId: userActivityRow.id, xpDelta: 0 };
  }

  // The XP log is unique on the user, the row, and the type. A retake keeps the log on the
  // reopened row, so a resubmit finds it and pays nothing.
  const [xpLog] = await tx.insert(xpLogs).values({
    userId: input.userId,
    xpEarned: input.xpEarned,
    activityId: userActivityRow.id,
    activityType: input.activityType,
  }).onConflictDoNothing().returning({ id: xpLogs.id });
  if (!xpLog) return { status: "saved", activityId: userActivityRow.id, xpDelta: 0 };

  await grantGpForXp({ tx, schoolId: input.schoolId, userId: input.userId, sourceKey: `xp:${userActivityRow.id}`, activityType: input.activityType, xpEarned: input.xpEarned });

  // The XP total is added in SQL so a parallel award is not lost. The update locks the row, so
  // the level that follows the returned total is the level of this transaction's total.
  const [updated] = await tx.update(users)
    .set({ xp: sql`${users.xp} + ${input.xpEarned}` })
    .where(eq(users.id, input.userId))
    .returning({ xp: users.xp });
  const { raLevel, cefrLevel } = calculateLevelAndCefrLevel(0, Number(updated?.xp ?? input.xpEarned));
  await tx.update(users)
    .set({ level: raLevel, cefrLevel })
    .where(eq(users.id, input.userId));

  return { status: "saved", activityId: userActivityRow.id, xpDelta: input.xpEarned };
}
