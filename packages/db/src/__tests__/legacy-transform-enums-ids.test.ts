/**
 * P5.2 Red: enum label maps and the text-id to uuid map.
 *
 * Label lists are copied from
 * /home/daniebo/review-p48/prodcheck/enums-reading_advantage.txt. Per the
 * map, every legacy label maps (identity: the v2 target holds all five
 * Role labels including USER, ActivityType and GameType labels are kept
 * as stored, the rest map label for label) and any unknown label fails
 * closed. The id map casts when the value parses as UUID, else mints and
 * memoizes; an FK to a missing parent fails closed.
 */
import { describe, expect, it } from "vitest";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ENUM_LABELS: Record<string, string[]> = {
  Role: ["USER", "STUDENT", "TEACHER", "ADMIN", "SYSTEM"],
  ActivityType: ["ARTICLE_RATING", "ARTICLE_READ", "STORIES_RATING", "STORIES_READ", "CHAPTER_RATING", "CHAPTER_READ", "LEVEL_TEST", "MC_QUESTION", "SA_QUESTION", "LA_QUESTION", "SENTENCE_FLASHCARDS", "SENTENCE_MATCHING", "SENTENCE_ORDERING", "SENTENCE_WORD_ORDERING", "SENTENCE_CLOZE_TEST", "VOCABULARY_FLASHCARDS", "VOCABULARY_MATCHING", "LESSON_FLASHCARD", "LESSON_SENTENCE_FLASHCARDS", "DRAGON_FLIGHT", "MAGIC_DEFENSE", "RPG_BATTLE", "RUNE_MATCH", "WIZARD_ZOMBIE", "CASTLE_DEFENSE", "POTION_RUSH", "ENCHANTED_LIBRARY", "DRAGON_RIDER"],
  GameType: ["DRAGON_FLIGHT", "MAGIC_DEFENSE", "RPG_BATTLE", "RUNE_MATCH", "WIZARD_VS_ZOMBIE", "CASTLE_DEFENSE", "POTION_RUSH", "ENCHANTED_LIBRARY", "DRAGON_RIDER"],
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

const EXPECTED_COUNTS: Record<string, number> = {
  Role: 5,
  ActivityType: 28,
  GameType: 9,
  LicenseType: 3,
  QuizStatus: 5,
  Status: 3,
  TeacherRole: 2,
  GoalType: 9,
  GoalStatus: 5,
  GoalPriority: 3,
  RecurringPeriod: 3,
  AIInsightType: 5,
  AIInsightScope: 5,
  AIInsightPriority: 4,
  AnswerStatus: 3,
};

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

describe("P5.2 enum label maps", () => {
  it("RED: every legacy label maps, including USER and WIZARD_VS_ZOMBIE", async () => {
    const api = await setupApi();
    const names = Object.keys(ENUM_LABELS);
    expect(names.length).toBe(15);
    let mapped_labels = 0;
    for (const name of names) {
      const labels = ENUM_LABELS[name] ?? [];
      expect(labels.length).toBe(EXPECTED_COUNTS[name]);
      for (const label of labels) {
        expect(api.mapEnumLabel(name, label)).toBe(label);
        mapped_labels += 1;
      }
    }
    expect(mapped_labels).toBe(92);
  });

  it("RED: an unknown label fails closed", async () => {
    const api = await setupApi();
    const cases: Array<[string, string]> = [
      ["Role", "SUPERADMIN"],
      ["ActivityType", "nope"],
      ["GameType", "CHESS"],
      ["Status", ""],
      ["NoSuchEnum", "ACTIVE"],
    ];
    expect(cases.length).toBe(5);
    for (const [name, label] of cases) {
      expect(() => api.mapEnumLabel(name, label)).toThrow();
    }
  });
});

describe("P5.2 text id to uuid", () => {
  it("RED: cast-if-uuid else mint, stable across FKs", async () => {
    const api = await setupApi();
    const ctx: TransformContext = api.createTransformContext({
      hashPassword: fakeHashPassword,
    });
    const uuidIn = "123e4567-e89b-12d3-a456-426614174000";
    expect(ctx.mapId("schools", uuidIn)).toBe(uuidIn);
    const minted = ctx.mapId("schools", "school-1");
    expect(UUID_RE.test(minted) ? 1 : 0).toBe(1);
    expect(minted === "school-1" ? 0 : 1).toBe(1);
    expect(ctx.mapId("schools", "school-1")).toBe(minted);
    expect(ctx.mapId("classrooms", "school-1")).not.toBe(minted);
  });

  it("RED: an FK to a missing parent fails closed", async () => {
    const api = await setupApi();
    const ctx: TransformContext = api.createTransformContext({
      hashPassword: fakeHashPassword,
    });
    expect(() => ctx.requireMapped("schools", "ghost-school")).toThrow();
    ctx.mapId("schools", "school-1");
    expect(ctx.requireMapped("schools", "school-1")).toBe(
      ctx.mapId("schools", "school-1"),
    );
  });
});
