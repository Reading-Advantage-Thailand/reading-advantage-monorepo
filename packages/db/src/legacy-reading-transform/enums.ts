import { LegacyTransformError } from "./errors.js";

/** The legacy enum label lists. The target stores every label as it was (lowercase labels are not used). */
export const LEGACY_ENUM_LABELS: Readonly<Record<string, readonly string[]>> = {
  Role: ["USER", "STUDENT", "TEACHER", "ADMIN", "SYSTEM"],
  ActivityType: [
    "ARTICLE_RATING", "ARTICLE_READ", "STORIES_RATING", "STORIES_READ", "CHAPTER_RATING", "CHAPTER_READ",
    "LEVEL_TEST", "MC_QUESTION", "SA_QUESTION", "LA_QUESTION", "SENTENCE_FLASHCARDS", "SENTENCE_MATCHING",
    "SENTENCE_ORDERING", "SENTENCE_WORD_ORDERING", "SENTENCE_CLOZE_TEST", "VOCABULARY_FLASHCARDS",
    "VOCABULARY_MATCHING", "LESSON_FLASHCARD", "LESSON_SENTENCE_FLASHCARDS", "DRAGON_FLIGHT", "MAGIC_DEFENSE",
    "RPG_BATTLE", "RUNE_MATCH", "WIZARD_ZOMBIE", "CASTLE_DEFENSE", "POTION_RUSH", "ENCHANTED_LIBRARY",
    "DRAGON_RIDER",
  ],
  GameType: [
    "DRAGON_FLIGHT", "MAGIC_DEFENSE", "RPG_BATTLE", "RUNE_MATCH", "WIZARD_VS_ZOMBIE", "CASTLE_DEFENSE",
    "POTION_RUSH", "ENCHANTED_LIBRARY", "DRAGON_RIDER",
  ],
  LicenseType: ["BASIC", "PREMIUM", "ENTERPRISE"],
  QuizStatus: ["READ", "COMPLETED", "COMPLETED_MCQ", "COMPLETED_SAQ", "COMPLETED_LAQ"],
  Status: ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"],
  TeacherRole: ["OWNER", "CO_TEACHER"],
  GoalType: ["XP_TOTAL", "XP_DAILY", "XP_WEEKLY", "ARTICLES_READ", "READING_TIME", "VOCABULARY", "STREAK", "CEFR_LEVEL", "CUSTOM"],
  GoalStatus: ["ACTIVE", "COMPLETED", "PAUSED", "CANCELLED", "EXPIRED"],
  GoalPriority: ["LOW", "MEDIUM", "HIGH"],
  RecurringPeriod: ["DAILY", "WEEKLY", "MONTHLY"],
  AIInsightType: ["TREND", "ALERT", "RECOMMENDATION", "ACHIEVEMENT", "WARNING"],
  AIInsightScope: ["STUDENT", "TEACHER", "CLASSROOM", "LICENSE", "SYSTEM"],
  AIInsightPriority: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
  AnswerStatus: ["UNANSWERED", "CORRECT", "INCORRECT"],
};

/**
 * Maps a legacy enum label to the target label. Every known label maps to itself.
 * @param enumName Legacy enum name, for example `Role`.
 * @param label Stored label.
 * @returns The target label.
 * @throws LegacyTransformError when the enum or the label is unknown (fail closed).
 */
export function mapEnumLabel(enumName: string, label: string): string {
  const labels = LEGACY_ENUM_LABELS[enumName];
  if (!labels) throw new LegacyTransformError(`unknown legacy enum ${enumName}`);
  if (!labels.includes(label)) {
    throw new LegacyTransformError(`unknown label for enum ${enumName}`);
  }
  return label;
}

/**
 * Maps a legacy label that may belong to any of several enums. Legacy `chapter_trackings.status`
 * is typed `QuizStatus`, while the P5.2 fixture also uses a `Status` label there, so the transform
 * accepts the union and still fails closed on every other label.
 * @param enumNames Candidate legacy enum names.
 * @param label Stored label.
 * @returns The target label.
 * @throws LegacyTransformError when no candidate enum holds the label.
 */
export function mapEnumLabelOneOf(enumNames: readonly string[], label: string): string {
  for (const name of enumNames) {
    if (LEGACY_ENUM_LABELS[name]?.includes(label)) return label;
  }
  throw new LegacyTransformError(`unknown label for enums ${enumNames.join(" or ")}`);
}
