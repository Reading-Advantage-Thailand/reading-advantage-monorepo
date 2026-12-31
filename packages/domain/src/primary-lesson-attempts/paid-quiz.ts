import { and, eq, sql } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import { primaryLessonAttempts, xpLogs } from "@reading-advantage/db/schema";
import { createTenantDB } from "../db-contract.js";
import { quizXpPaidInput, type QuizXpPaidInput } from "./contracts.js";

/**
 * Tells whether a closed attempt of the student already paid the XP of this article quiz. A close
 * moves the activity rows into the attempt history and keeps their XP logs. A teacher's "Teach
 * again" opens one new award, so only the attempts after the last one count, and activities that a
 * later "Teach again" marked as reopened do not count. A student without a school cannot close an
 * attempt, so nothing was paid before. The caller gives the signed-in student.
 * @param tx The open award transaction. Call `lockLessonStudent` first, then write the activity row, then call this.
 * @param input The student's school, the student, the article, and the quiz type.
 * @returns True when the quiz was paid in an earlier attempt.
 */
export async function isQuizXpPaid(tx: Pick<DB, "select">, input: QuizXpPaidInput): Promise<boolean> {
  const parsed = quizXpPaidInput.safeParse(input);
  if (!parsed.success) return false;
  const { schoolId, studentId, articleId, activityType } = parsed.data;
  const raw = createTenantDB(tx as DB, { schoolId }).unscoped("xp_logs is REFERENTIAL; the join reads the attempts of one student in the school");
  const [paid] = await raw
    .select({ id: xpLogs.id })
    .from(xpLogs)
    .innerJoin(
      primaryLessonAttempts,
      and(
        eq(primaryLessonAttempts.studentId, xpLogs.userId),
        sql`${primaryLessonAttempts.activities} @> jsonb_build_array(jsonb_build_object('id', ${xpLogs.activityId}, 'activityType', ${xpLogs.activityType}))`,
      ),
    )
    .where(
      and(
        eq(primaryLessonAttempts.schoolId, schoolId),
        eq(xpLogs.userId, studentId),
        eq(xpLogs.activityType, activityType),
        eq(primaryLessonAttempts.articleId, articleId),
        sql`${primaryLessonAttempts.attemptNumber} > coalesce((select max(t.attempt_number) from primary_lesson_attempts t where t.student_id = ${studentId} and t.article_id = ${articleId} and t.close_reason = 'teacher_teach_again'), 0)`,
        sql`not ${primaryLessonAttempts.activities} @> jsonb_build_array(jsonb_build_object('id', ${xpLogs.activityId}, 'quizReopened', true))`,
      ),
    )
    .limit(1);
  return !!paid;
}
