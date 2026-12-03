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
import { isPlainMockDb } from "@/server/xp-authority";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

async function canonicalArticleId(targetId: string): Promise<string | null> {
  if (!isUuid(targetId)) {
    return (
      isPlainMockDb() && /^article-[A-Za-z0-9_-]+$/.test(targetId)
    ) ? targetId : null;
  }
  const [row] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(eq(articles.id, targetId))
    .limit(1);
  return row?.id ?? null;
}

async function canonicalChapterTarget(targetId: string): Promise<string | null> {
  const separator = targetId.lastIndexOf("_");
  if (separator <= 0) return null;
  const storyId = targetId.slice(0, separator);
  const chapterNumber = Number(targetId.slice(separator + 1));
  if (!isUuid(storyId) || !Number.isInteger(chapterNumber)) return null;
  const [chapter] = await db
    .select({ storyId: chapters.storyId, chapterNumber: chapters.chapterNumber })
    .from(chapters)
    .where(and(
      eq(chapters.storyId, storyId),
      eq(chapters.chapterNumber, chapterNumber),
    ))
    .limit(1);
  if (!chapter) return null;
  return `${chapter.storyId}_${chapter.chapterNumber}`;
}

async function articleExists(targetId: string) {
  if (!isUuid(targetId)) {
    return (
      isPlainMockDb() && /^article-[A-Za-z0-9_-]+$/.test(targetId)
    );
  }
  const [row] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(eq(articles.id, targetId))
    .limit(1);
  return Boolean(row);
}

async function chapterExists(targetId: string) {
  const separator = targetId.lastIndexOf("_");
  if (separator > 0) {
    const storyId = targetId.slice(0, separator);
    const chapterNumber = Number(targetId.slice(separator + 1));
    if (!isUuid(storyId) || !Number.isInteger(chapterNumber)) return false;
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
  if (!isUuid(targetId)) return false;
  const [row] = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(eq(chapters.id, targetId))
    .limit(1);
  return Boolean(row);
}

/**
 * Resolves an accepted activity target to its canonical server id.
 * Mirrors verifyActivityTarget branch for branch, but returns the stored id
 * instead of a boolean: article, story, question, and card rows contribute
 * their stored row id, and a chapter composite contributes its stored story
 * id with its chapter number. Callers store the canonical id and key awards
 * on the persisted activity row, so a case-variant input reuses one row.
 * @param activityType Validated activity type.
 * @param targetId Resolved activity target identifier.
 * @param userId Signed-in user id.
 * @returns The canonical server id, or null when the target is unknown.
 */
export async function resolveCanonicalActivityTarget(
  activityType: ActivityType,
  targetId: string,
  userId: string,
) {
  const matches = (values: readonly string[]) => values.includes(activityType);
  if (
    matches([ActivityType.ARTICLE_READ, ActivityType.ARTICLE_RATING]) ||
    (activityType as string) === "LESSON_READ" ||
    activityType === ActivityType.LESSON_FLASHCARD
  ) {
    return canonicalArticleId(targetId);
  }
  if (
    matches([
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
      ActivityType.LESSON_SENTENCE_FLASHCARDS,
    ])
  ) {
    const asArticle = await canonicalArticleId(targetId);
    if (asArticle) return asArticle;
  }
  if (matches([ActivityType.STORIES_READ, ActivityType.STORIES_RATING])) {
    if (!isUuid(targetId)) return null;
    const [row] = await db
      .select({ id: stories.id })
      .from(stories)
      .where(eq(stories.id, targetId))
      .limit(1);
    return row?.id ?? null;
  }
  if (
    matches([ActivityType.CHAPTER_READ, ActivityType.CHAPTER_RATING])
  ) {
    return canonicalChapterTarget(targetId);
  }
  if (
    matches([
      ActivityType.VOCABULARY_FLASHCARDS,
      ActivityType.VOCABULARY_MATCHING,
    ])
  ) {
    if (!isUuid(targetId)) return null;
    const [row] = await db
      .select({ id: userWordRecords.id })
      .from(userWordRecords)
      .where(and(
        eq(userWordRecords.id, targetId),
        eq(userWordRecords.userId, userId),
      ))
      .limit(1);
    return row?.id ?? null;
  }
  if (
    matches([
      ActivityType.SENTENCE_FLASHCARDS,
      ActivityType.SENTENCE_MATCHING,
      ActivityType.SENTENCE_ORDERING,
      ActivityType.SENTENCE_WORD_ORDERING,
      ActivityType.SENTENCE_CLOZE_TEST,
      ActivityType.LESSON_SENTENCE_FLASHCARDS,
    ])
  ) {
    if (!isUuid(targetId)) return null;
    const [row] = await db
      .select({ id: userSentenceRecords.id })
      .from(userSentenceRecords)
      .where(and(
        eq(userSentenceRecords.id, targetId),
        eq(userSentenceRecords.userId, userId),
      ))
      .limit(1);
    return row?.id ?? null;
  }
  if (activityType === ActivityType.MC_QUESTION) {
    if (!isUuid(targetId)) return null;
    const [row] = await db
      .select({ id: multipleChoiceQuestions.id })
      .from(multipleChoiceQuestions)
      .where(eq(multipleChoiceQuestions.id, targetId))
      .limit(1);
    return row?.id ?? null;
  }
  if (activityType === ActivityType.SA_QUESTION) {
    if (!isUuid(targetId)) return null;
    const [row] = await db
      .select({ id: shortAnswerQuestions.id })
      .from(shortAnswerQuestions)
      .where(eq(shortAnswerQuestions.id, targetId))
      .limit(1);
    return row?.id ?? null;
  }
  if (activityType === ActivityType.LA_QUESTION) {
    if (!isUuid(targetId)) return null;
    const [row] = await db
      .select({ id: longAnswerQuestions.id })
      .from(longAnswerQuestions)
      .where(eq(longAnswerQuestions.id, targetId))
      .limit(1);
    return row?.id ?? null;
  }
  return null;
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
  const matches = (values: readonly string[]) => values.includes(activityType);
  if (
    matches([ActivityType.ARTICLE_READ, ActivityType.ARTICLE_RATING]) ||
    (activityType as string) === "LESSON_READ"
  ) {
    return articleExists(targetId);
  }
  if (matches([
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
  ])) {
    if (await articleExists(targetId)) return true;
  }
  if (matches([ActivityType.STORIES_READ, ActivityType.STORIES_RATING])) {
    if (!isUuid(targetId)) return false;
    const [row] = await db
      .select({ id: stories.id })
      .from(stories)
      .where(eq(stories.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  if (matches([ActivityType.CHAPTER_READ, ActivityType.CHAPTER_RATING])) {
    return chapterExists(targetId);
  }
  if (matches([
    ActivityType.VOCABULARY_FLASHCARDS,
    ActivityType.VOCABULARY_MATCHING,
  ])) {
    if (!isUuid(targetId)) return false;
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
  if (matches([
    ActivityType.SENTENCE_FLASHCARDS,
    ActivityType.SENTENCE_MATCHING,
    ActivityType.SENTENCE_ORDERING,
    ActivityType.SENTENCE_WORD_ORDERING,
    ActivityType.SENTENCE_CLOZE_TEST,
    ActivityType.LESSON_SENTENCE_FLASHCARDS,
  ])) {
    if (!isUuid(targetId)) return false;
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
    if (!isUuid(targetId)) return false;
    const [row] = await db
      .select({ id: multipleChoiceQuestions.id })
      .from(multipleChoiceQuestions)
      .where(eq(multipleChoiceQuestions.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  if (activityType === ActivityType.SA_QUESTION) {
    if (!isUuid(targetId)) return false;
    const [row] = await db
      .select({ id: shortAnswerQuestions.id })
      .from(shortAnswerQuestions)
      .where(eq(shortAnswerQuestions.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  if (activityType === ActivityType.LA_QUESTION) {
    if (!isUuid(targetId)) return false;
    const [row] = await db
      .select({ id: longAnswerQuestions.id })
      .from(longAnswerQuestions)
      .where(eq(longAnswerQuestions.id, targetId))
      .limit(1);
    return Boolean(row);
  }
  return false;
}
