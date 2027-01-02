"use server";

import type { EvidenceMode, QuestionAnswer } from "@reading-advantage/domain/primary-mastery";
import { enqueuePrimaryEvidenceJob } from "@/lib/primary-evidence-queue";
import {
  db,
  eq,
  and,
} from '@reading-advantage/db';
import {
  userActivity,
  articleActivityLogs,
  multipleChoiceQuestions,
  xpLogs,
} from '@reading-advantage/db';
import { z } from "zod";
import { currentUser } from "@/lib/session";
import { guardStudentAction } from "@/lib/student-view";
import { gradeMcResponses, resolveQuestionXpAward } from "@/lib/authorization";
import { takeAiAllowance } from "@/lib/ai/usage-limits";
import { feedbackRequestSchema } from "@/lib/zod";
import { awardQuestionXp } from "@/server/xp/award-question-xp";
import { getLaqFeedback, getSaqFeedback } from "@/server/utils/assistant";
import { ActivityType } from "@/types/enum";

/** A retake reopens one article quiz; other activity types have no retake. */
const retakeSchema = z.object({
  articleId: z.string().uuid(),
  type: z.enum([ActivityType.MC_QUESTION, ActivityType.SA_QUESTION, ActivityType.LA_QUESTION]),
});

/**
 * Reopens the caller's article quiz for a retake. The activity row is marked not complete
 * under a new id, and its XP log moves with it. A resubmit so saves new evidence and pays
 * no second XP.
 * @param articleId The article id.
 * @param type The quiz type: MC, SA, or LA.
 * @returns Success; a preview refusal for staff; or an error.
 */
export async function retakeQuiz(articleId: string, type: ActivityType) {
  try {
    const user = await currentUser();

    if (!user) {
      return { error: "User not found" };
    }

    const preview = guardStudentAction(user, "retake_quiz");
    if (preview) return preview;

    if (!retakeSchema.safeParse({ articleId, type }).success) {
      return { error: "Invalid retake" };
    }

    const [userActivityRow] = await db.select({ id: userActivity.id })
      .from(userActivity)
      .where(
        and(
          eq(userActivity.targetId, articleId),
          eq(userActivity.activityType, type),
          eq(userActivity.userId, user.id as string),
        ),
      )
      .limit(1);

    if (!userActivityRow) {
      return { error: "User activity not found" };
    }

    const nextId = crypto.randomUUID();
    const reopened = await db.transaction(async (tx) => {
      const rows = await tx.update(userActivity)
        .set({ id: nextId, completed: false, updatedAt: new Date() })
        .where(eq(userActivity.id, userActivityRow.id))
        .returning({ id: userActivity.id });
      if (!rows.length) return false;
      await tx.update(xpLogs)
        .set({ activityId: nextId })
        .where(and(eq(xpLogs.userId, user.id as string), eq(xpLogs.activityId, userActivityRow.id)));
      return true;
    });

    if (!reopened) {
      return { error: "Failed to reopen user activity" };
    }

    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Failed to retake quiz" };
  }
}

export async function finishQuiz(
  articleId: string,
  data: {
    question?: string;
    suggestedAnswer?: string;
    feedback?: string;
    yourAnswer?: string;
    score?: number;
    responses?: string[];
    timer?: number;
    /** The evidence keys (track primary_mastery_evidence_20261006): one entry per answered question. */
    questions?: QuestionAnswer[];
    mode?: EvidenceMode;
    hintUsed?: boolean;
    audioPlayed?: boolean;
  },
  type: ActivityType,
) {
  const user = await currentUser();

  if (!user) {
    return { error: "User not found" };
  }

  const preview = guardStudentAction(user, "finish_quiz");
  if (preview) return preview;

  // MC answers are graded against the stored key; the client's own key is ignored.
  if (type === ActivityType.MC_QUESTION && Array.isArray(data.responses) && data.responses.length) {
    // A non-uuid id has no stored questions, so it grades against an empty key.
    const keyRows = !z.string().uuid().safeParse(articleId).success ? [] : await db.select({
      question: multipleChoiceQuestions.question,
      answer: multipleChoiceQuestions.answer,
      options: multipleChoiceQuestions.options,
      correctAnswer: multipleChoiceQuestions.correctAnswer,
    })
      .from(multipleChoiceQuestions)
      .where(eq(multipleChoiceQuestions.articleId, articleId));
    data = { ...data, responses: gradeMcResponses(data.responses, keyRows) as unknown as string[] };
  }

  // The award is derived server-side from the submission; callers cannot set XP.
  const xpEarned = resolveQuestionXpAward(type, data);

  let isCompleted = {};

  // Mark the completed question type on the article activity log.
  switch (type) {
    case ActivityType.SA_QUESTION:
      isCompleted = { isShortAnswerQuestionCompleted: true };
      break;
    case ActivityType.LA_QUESTION:
      isCompleted = { isLongAnswerQuestionCompleted: true };
      break;
    case ActivityType.MC_QUESTION:
      isCompleted = { isMultipleChoiceQuestionCompleted: true };
      break;
    default:
      isCompleted = {};
  }

  const details = {
    question: data.question,
    suggestedAnswer: data.suggestedAnswer,
    feedback: data.feedback as string,
    yourAnswer: data.yourAnswer,
    score: data.score,
    responses: data.responses,
    // The evidence keys ride beside the legacy ones; the evidence job reads them.
    ...(data.questions ? { questions: data.questions, mode: data.mode ?? "independent", hintUsed: data.hintUsed, audioPlayed: data.audioPlayed } : {}),
  };

  // One transaction: the activity row, the article log, the XP log, the GP grant, and the user XP.
  const outcome = await db.transaction(async (tx) => {
    const saved = await awardQuestionXp(tx, {
      userId: user.id as string,
      schoolId: user.schoolId ?? null,
      activityType: type,
      targetId: articleId,
      timer: data.timer,
      details,
      xpEarned,
    });
    if (!saved) return null;

    // Already complete (a double click): success, with no second XP log and no XP.
    if (saved.status !== "saved") return { changedRowId: null, xpDelta: saved.xpDelta };

    const [activityLog] = await tx.select({ id: articleActivityLogs.id })
      .from(articleActivityLogs)
      .where(
        and(
          eq(articleActivityLogs.articleId, articleId as string),
          eq(articleActivityLogs.userId, user.id as string),
        ),
      )
      .limit(1);

    if (activityLog) {
      await tx.update(articleActivityLogs)
        .set({ ...isCompleted })
        .where(eq(articleActivityLogs.id, activityLog.id));
    } else {
      await tx.insert(articleActivityLogs).values({
        articleId: articleId as string,
        userId: user.id as string,
        ...isCompleted,
      });
    }

    return { changedRowId: saved.activityId, xpDelta: saved.xpDelta };
  });

  if (outcome === null) {
    return { error: "User not found" };
  }

  // Off the request path: the worker resolves the objectives and commits the evidence.
  // Only a changed row needs it.
  if (outcome.changedRowId) {
    await enqueuePrimaryEvidenceJob({ sourceTable: "user_activity", rowId: outcome.changedRowId }, user.schoolId);
  }

  return { success: true, xpDelta: outcome.xpDelta };
}

/**
 * Asks the AI for SAQ or LAQ feedback on an article answer, without saving.
 * @param value The answer request and its activity type.
 * @returns The AI feedback; `{ error: "invalid" }` for a bad or oversized request;
 * `{ error: "rate_limited" }` over the per-user limit; or an error when signed out.
 */
export async function getFeedback(value: {
  data: {
    articleId: string;
    question: string;
    answer: string;
    suggestedResponse?: string;
    preferredLanguage: string;
  };
  activityType: ActivityType;
}) {
  const user = await currentUser();

  if (!user) {
    return { error: "User not found" };
  }

  if (!feedbackRequestSchema.safeParse(value?.data).success) {
    return { error: "invalid" };
  }

  if (!(await takeAiAllowance("feedback", user.id as string))) {
    return { error: "rate_limited" };
  }

  if (value.activityType === ActivityType.LA_QUESTION) {
    const feedback = await getLaqFeedback(value);
    return feedback;
  }

  if (value.activityType === ActivityType.SA_QUESTION) {
    const feedback = await getSaqFeedback(value);
    return feedback;
  }
}