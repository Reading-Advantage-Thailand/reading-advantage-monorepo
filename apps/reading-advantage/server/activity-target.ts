import { and, eq } from "@reading-advantage/db";
import { db } from "@reading-advantage/db";
import {
  articles,
  chapters,
  longAnswerQuestions,
  multipleChoiceQuestions,
  shortAnswerQuestions,
  stories,
  userSentenceRecords,
  userWordRecords,
} from "@reading-advantage/db/schema";
import { ActivityType } from "@/lib/enums";

async function articleExists(targetId: string) {
  const [row] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(eq(articles.id, targetId))
    .limit(1);
  return Boolean(row);
}

async function chapterExists(targetId: string) {
  const [row] = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(eq(chapters.id, targetId))
    .limit(1);
  if (row) return true;
  const separator = targetId.lastIndexOf("_");
  if (separator <= 0) return false;
  const storyId = targetId.slice(0, separator);
  const chapterNumber = Number(targetId.slice(separator + 1));
  if (!Number.isInteger(chapterNumber)) return false;
  const [chapter] = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(and(
      eq(chapters.storyId, storyId),
      eq(chapters.chapterNumber, chapterNumber),
    ))
    .limit(1);
  return Boolean(chapter);
}

/**
 * Verifies an activity-log target against stored content or user-owned cards.
 * @param activityType Validated activity type.
 * @param targetId Resolved target identifier.
 * @param userId Signed-in user id.
 * @returns True when the target exists in its supported namespace.
 */
export async function verifyActivityTarget(
  activityType: ActivityType,
  targetId: string,
  userId: string,
) {
  if ([ActivityType.ARTICLE_READ, ActivityType.ARTICLE_RATING].includes(activityType)) {
    return articleExists(targetId);
  }
  if ([
    ActivityType.MC_QUESTION,
    ActivityType.SA_QUESTION,
    ActivityType.LA_QUESTION,
    ActivityType.VOCABULARY_FLASHCARDS,
    ActivityType.VOCABULARY_MATCHING,
    ActivityType.SENTENCE_FLASHCARDS,
    ActivityType.SENTENCE_MATCHING,
    ActivityType.SENTENCE_ORDERING,
    ActivityType.SENTENCE_WORD_ORDERING,
    ActivityType.SENTENCE_CLOZE_TEST,
    ActivityType.LESSON_FLASHCARD,
    ActivityType.LESSON_SENTENCE_FLASHCARDS,
  ].includes(activityType)) {
    if (await articleExists(targetId)) return true;
  }
  if ([ActivityType.STORIES_READ, ActivityType.STORIES_RATING].includes(activityType)) {
    const [row] = await db
      .select({ id: stories.id })
      .from(stories)
      .where(eq(stories.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  if ([ActivityType.CHAPTER_READ, ActivityType.CHAPTER_RATING].includes(activityType)) {
    return chapterExists(targetId);
  }
  if (activityType === ActivityType.VOCABULARY_FLASHCARDS) {
    const [row] = await db
      .select({ id: userWordRecords.id })
      .from(userWordRecords)
      .where(and(
        eq(userWordRecords.id, targetId),
        eq(userWordRecords.userId, userId),
      ))
      .limit(1);
    return Boolean(row);
  }
  if ([
    ActivityType.SENTENCE_FLASHCARDS,
    ActivityType.SENTENCE_MATCHING,
    ActivityType.SENTENCE_ORDERING,
    ActivityType.SENTENCE_WORD_ORDERING,
    ActivityType.SENTENCE_CLOZE_TEST,
    ActivityType.LESSON_SENTENCE_FLASHCARDS,
  ].includes(activityType)) {
    const [row] = await db
      .select({ id: userSentenceRecords.id })
      .from(userSentenceRecords)
      .where(and(
        eq(userSentenceRecords.id, targetId),
        eq(userSentenceRecords.userId, userId),
      ))
      .limit(1);
    return Boolean(row);
  }
  if (activityType === ActivityType.MC_QUESTION) {
    const [row] = await db
      .select({ id: multipleChoiceQuestions.id })
      .from(multipleChoiceQuestions)
      .where(eq(multipleChoiceQuestions.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  if (activityType === ActivityType.SA_QUESTION) {
    const [row] = await db
      .select({ id: shortAnswerQuestions.id })
      .from(shortAnswerQuestions)
      .where(eq(shortAnswerQuestions.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  if (activityType === ActivityType.LA_QUESTION) {
    const [row] = await db
      .select({ id: longAnswerQuestions.id })
      .from(longAnswerQuestions)
      .where(eq(longAnswerQuestions.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  return false;
}
