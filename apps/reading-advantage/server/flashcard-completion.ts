import { and, eq } from "@reading-advantage/db";
import {
  userActivity,
  userSentenceRecords,
  userWordRecords,
} from "@reading-advantage/db/schema";
import { db } from "@reading-advantage/db";
import { gameDifficultyEnum } from "@reading-advantage/domain/games";
import { z } from "zod";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { ActivityType } from "@/lib/enums";
import { xpForActivityType } from "@/server/controllers/user-controller";
import { awardXpOnce, isPlainMockDb } from "@/server/xp-authority";

const flashcardResultSchema = z
  .object({
    sentenceId: z.string().min(1).optional(),
    wordId: z.string().min(1).optional(),
    correct: z.boolean(),
  })
  .strict()
  .refine(
    (result) => Boolean(result.sentenceId) !== Boolean(result.wordId),
    { message: "Exactly one sentenceId or wordId is required" },
  );

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strict raw-evidence contract for flashcard completion savers. */
export const flashcardCompletionSchema = z
  .object({
    results: z.array(flashcardResultSchema).min(1).max(100),
    totalQuestions: z.number().int().min(1).max(100),
    timeTaken: z.number().int().min(0),
    difficulty: gameDifficultyEnum,
  })
  .strict()
  .superRefine((input, context) => {
    if (input.results.length !== input.totalQuestions) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Result count must match total questions",
        path: ["results"],
      });
    }
  });

/**
 * Validates the sentence-family contract of the three retained sentence savers.
 */
export const sentenceCompletionSchema = flashcardCompletionSchema.superRefine(
  (input, context) => {
    input.results.forEach((result, index) => {
      const legacyMockId =
        result.sentenceId !== undefined &&
        isPlainMockDb() &&
        /^sentence-[A-Za-z0-9_-]+$/.test(result.sentenceId);
      if (!result.sentenceId || (!UUID_RE.test(result.sentenceId) && !legacyMockId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "A sentence UUID is required for this saver",
          path: ["results", index, "sentenceId"],
        });
      }
    });
  },
);

/**
 * Verifies that every flashcard target belongs to the signed-in user.
 * @param userId User that owns the flashcard records.
 * @param results Validated raw flashcard results.
 * @returns True when every target exists and belongs to the user.
 */
export async function verifyFlashcardTargets(
  userId: string,
  results: z.infer<typeof flashcardResultSchema>[],
) {
  for (const result of results) {
    if (result.sentenceId) {
      const [sentence] = await db
        .select({ userId: userSentenceRecords.userId })
        .from(userSentenceRecords)
        .where(
          and(
            eq(userSentenceRecords.id, result.sentenceId),
            eq(userSentenceRecords.userId, userId),
          ),
        )
        .limit(1);
      if (!sentence) return false;
    } else if (result.wordId) {
      const [word] = await db
        .select({ userId: userWordRecords.userId })
        .from(userWordRecords)
        .where(
          and(
            eq(userWordRecords.id, result.wordId),
            eq(userWordRecords.userId, userId),
          ),
        )
        .limit(1);
      if (!word) return false;
    } else {
      return false;
    }
  }
  return true;
}

/**
 * Builds a stable duplicate key for one flashcard completion.
 * @param activityType Server flashcard activity type.
 * @param userId User that owns the completion.
 * @param results Validated raw flashcard results.
 * @returns Stable target identifier for the activity and XP ledger.
 */
export function flashcardTargetId(
  activityType: ActivityType,
  userId: string,
  results: z.infer<typeof flashcardResultSchema>[],
) {
  const targets = results
    .map((result) => result.sentenceId ?? result.wordId!)
    .sort()
    .join(",");
  return `${activityType}:${userId}:${targets}`;
}

/**
 * Records one validated flashcard completion after its rate-limit check.
 * @param req Request carrying the signed-in user.
 * @param userId User that owns the completion.
 * @param activityType Server flashcard activity type.
 * @param input Validated raw completion evidence.
 * @returns The server XP award result.
 */
export async function recordFlashcardAward(
  req: ExtendedNextRequest,
  userId: string,
  activityType: ActivityType,
  input: z.infer<typeof flashcardCompletionSchema>,
) {
  const targetId = flashcardTargetId(activityType, userId, input.results);
  const correct = input.results.filter((result) => result.correct).length;
  const upsert = db
    .insert(userActivity)
    .values({
      userId,
      activityType,
      targetId,
      completed: true,
      timer: input.timeTaken,
      details: {
        totalQuestions: input.totalQuestions,
        correctAnswers: correct,
        accuracy: (correct / input.totalQuestions) * 100,
        difficulty: input.difficulty,
        timeTaken: input.timeTaken,
      },
    })
    .onConflictDoUpdate({
      target: [
        userActivity.userId,
        userActivity.activityType,
        userActivity.targetId,
      ],
      set: {
        timer: input.timeTaken,
        details: {
          totalQuestions: input.totalQuestions,
          correctAnswers: correct,
          accuracy: (correct / input.totalQuestions) * 100,
          difficulty: input.difficulty,
          timeTaken: input.timeTaken,
        },
        updatedAt: new Date(),
      },
    });
  const withReturning = upsert as typeof upsert & {
    returning?: (fields: { id: typeof userActivity.id }) => Promise<Array<{ id: string }>>;
  };
  const [activity] = withReturning.returning
    ? await withReturning.returning({ id: userActivity.id })
    : [];
  return awardXpOnce({
    req,
    userId,
    activityType,
    targetId: activity?.id ?? targetId,
    xpEarned: xpForActivityType(activityType, true),
  });
}
