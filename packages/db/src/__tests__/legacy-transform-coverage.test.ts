/**
 * P5.2 Red: no silent drop.
 *
 * The legacy column lists below are copied from
 * /home/daniebo/review-p48/prodcheck/cols-reading_advantage.txt. The test
 * proves every legacy column is either read by its table mapRow (tracked
 * through a Proxy that records get/has/ownKeys access) or named in that
 * table's explicit drops list, and that the drops match the map exactly.
 * sessions and _prisma_migrations are the only excluded tables, each with
 * a recorded reason.
 */
import { describe, expect, it } from "vitest";
import {
  expectTable,
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type LegacyRow,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

const LEGACY_COLUMNS: Record<string, string[]> = {
  LongAnswerQuestion: ["article_id", "chapter_id", "createdAt", "id", "question", "updatedAt"],
  MultipleChoiceQuestion: ["answer", "article_id", "chapter_id", "createdAt", "id", "options", "question", "textual_evidence", "updatedAt"],
  ShortAnswerQuestion: ["answer", "article_id", "chapter_id", "createdAt", "id", "question", "updatedAt"],
  UserActivity: ["activity_type", "completed", "createdAt", "details", "id", "target_id", "timer", "updatedAt", "user_id"],
  XPLogs: ["activity_id", "activity_type", "createdAt", "id", "updatedAt", "user_id", "xp_earned"],
  accounts: ["access_token", "expires_at", "id", "id_token", "provider", "provider_account_id", "refresh_token", "scope", "session_state", "token_type", "type", "user_id"],
  ai_insight_cache: ["cache_key", "created_at", "expires_at", "id", "insights", "metrics", "scope", "updated_at"],
  ai_insights: ["action_taken", "classroom_id", "confidence", "created_at", "data", "description", "dismissed", "dismissed_at", "generated_by", "id", "insight_type", "license_id", "model_version", "priority", "scope", "title", "updated_at", "user_id", "valid_until"],
  article: ["audio_url", "audio_word_url", "author_id", "cefr_level", "createdAt", "genre", "id", "image_description", "is_public", "passage", "ra_level", "rating", "sentences", "sub_genre", "summary", "title", "translated_passage", "translated_summary", "type", "updatedAt", "words"],
  assignment_notifications: ["assignment_id", "created_at", "id", "is_noticed", "student_id", "teacher_id", "updated_at"],
  assignments: ["article_id", "classroom_id", "createdAt", "description", "due_date", "id", "title", "updatedAt"],
  chapter_trackings: ["chapter_number", "created_at", "id", "level", "rated", "scores", "status", "story_id", "title", "updated_at", "user_id"],
  chapters: ["audio_url", "audio_word_url", "author_id", "cefr_level", "chapter_number", "created_at", "genre", "id", "image_description", "is_public", "passage", "ra_level", "rating", "sentences", "story_id", "sub_genre", "summary", "title", "translated_passage", "translated_summary", "type", "updated_at", "user_rating_count", "word_count", "words"],
  classroomStudents: ["classroom_id", "createdAt", "id", "student_id"],
  classroomTeachers: ["classroom_id", "createdAt", "id", "role", "teacher_id"],
  classrooms: ["archived", "class_code", "classroom_name", "code_expires_at", "createdAt", "created_by", "grade", "id", "school_id", "teacher_id", "updatedAt"],
  game_rankings: ["created_at", "difficulty", "game_type", "id", "total_xp", "updated_at", "user_id"],
  genre_adjacencies: ["adjacent_genre", "created_at", "id", "primary_genre", "updated_at", "weight"],
  goal_milestones: ["achieved_at", "created_at", "description", "goal_id", "id", "order", "target_value", "title"],
  goal_progress_logs: ["activity_id", "activity_type", "created_at", "goal_id", "new_value", "note", "previous_value", "value"],
  learning_goals: ["completed_at", "created_at", "current_value", "description", "goal_type", "id", "is_recurring", "metadata", "priority", "recurring_period", "start_date", "status", "target_date", "target_value", "title", "unit", "updated_at", "user_id"],
  lesson_records: ["article_id", "created_at", "id", "phase1", "phase10", "phase11", "phase12", "phase13", "phase14", "phase2", "phase3", "phase4", "phase5", "phase6", "phase7", "phase8", "phase9", "updated_at", "user_id"],
  license_on_users: ["activateAt", "licenseId", "userId"],
  licenses: ["createdAt", "expiresAt", "feature_flags", "id", "key", "licenseType", "maxUsers", "owner_user_id", "schoolName", "school_id", "updatedAt", "used_licenses"],
  ra_cefr_mappings: ["cefr_level", "created_at", "id", "ra_level", "updated_at"],
  schools: ["country", "created_at", "district", "id", "name", "province", "updated_at"],
  stories: ["author_id", "average_rating", "cefr_level", "created_at", "genre", "id", "image_description", "is_public", "ra_level", "rating", "story_bible", "subgenre", "summary", "title", "translated_summary", "type", "updated_at"],
  story_assignments: ["article_id", "classroom_id", "created_at", "description", "due_date", "id", "status", "story_id", "title", "updated_at", "user_id"],
  story_records: ["created_at", "id", "level", "rated", "score", "status", "story_id", "title", "updated_at", "user_id"],
  story_timepoints: ["chapter_number", "created_at", "id", "story_id", "timepoints", "updated_at"],
  student_assignments: ["assignment_id", "completed_at", "createdAt", "id", "score", "started_at", "status", "student_id", "updatedAt"],
  user_sentence_records: ["article_id", "audio_url", "chapter_number", "created_at", "difficulty", "due", "elapsed_days", "end_timepoint", "id", "lapses", "reps", "save_to_flashcard", "scheduled_days", "sentence", "sn", "stability", "state", "story_id", "timepoint", "translation", "update_score", "updated_at", "user_id"],
  user_word_records: ["article_id", "chapter_number", "created_at", "difficulty", "due", "elapsed_days", "id", "lapses", "reps", "save_to_flashcard", "scheduled_days", "stability", "state", "story_id", "updated_at", "user_id", "word"],
  users: ["cefr_level", "createdAt", "email", "email_verified", "expired_date", "id", "image", "level", "license_id", "name", "onborda", "password", "role", "school_id", "updatedAt", "xp"],
  verification_tokens: ["expires", "identifier", "token"],
};

const EXPECTED_DROPS: Record<string, string[]> = {
  users: ["onborda"],
  accounts: ["id_token", "scope", "session_state", "token_type", "type"],
};

const EXCLUDED_TABLES: Record<string, string> = {
  sessions: "sessions do not carry; users sign in once again",
  _prisma_migrations: "the ledger stays in the legacy DB",
};

const FULL_ROWS: Record<string, () => LegacyRow> = {
  LongAnswerQuestion: () => F.laqRow(),
  MultipleChoiceQuestion: () => F.mcqRow(),
  ShortAnswerQuestion: () => F.saqRow(),
  UserActivity: () => F.userActivityRow(),
  XPLogs: () => F.xpLogRow(),
  accounts: () => F.googleAccountRow(),
  ai_insight_cache: () => F.aiInsightCacheRow(),
  ai_insights: () => F.aiInsightRow(),
  article: () => F.articleRow(),
  assignment_notifications: () => F.assignmentNotificationRow(),
  assignments: () => F.assignmentRow(),
  chapter_trackings: () => F.chapterTrackingRow(),
  chapters: () => F.chapterRow(),
  classroomStudents: () => F.classroomStudentsRow(),
  classroomTeachers: () => F.classroomTeachersRow(),
  classrooms: () => F.classroomRow(),
  game_rankings: () => F.gameRankingRow(),
  genre_adjacencies: () => F.genreAdjacencyRow(),
  goal_milestones: () => F.goalMilestoneRow(),
  goal_progress_logs: () => F.goalProgressRow(),
  learning_goals: () => F.learningGoalRow(),
  lesson_records: () => F.lessonRecordRow(),
  license_on_users: () => F.licenseOnUsersRow(),
  licenses: () => F.licenseRow(),
  ra_cefr_mappings: () => F.raCefrRow(),
  schools: () => F.schoolRow(),
  stories: () => F.storyRow(),
  story_assignments: () => F.storyAssignmentRow(),
  story_records: () => F.storyRecordRow(),
  story_timepoints: () => F.storyTimepointsRow(),
  student_assignments: () => F.studentAssignmentRow(),
  user_sentence_records: () => F.sentenceRecordRow(),
  user_word_records: () => F.wordRecordRow(),
  users: () => F.userRow(),
  verification_tokens: () => F.verificationTokenRow(),
};

function trackedRow(row: LegacyRow, seen: Set<string>): LegacyRow {
  return new Proxy(row, {
    get(target, prop, receiver) {
      if (typeof prop === "string") seen.add(prop);
      return Reflect.get(target, prop, receiver);
    },
    has(target, prop) {
      if (typeof prop === "string") seen.add(prop);
      return Reflect.has(target, prop);
    },
    ownKeys(target) {
      for (const key of Reflect.ownKeys(target)) {
        if (typeof key === "string") seen.add(key);
      }
      return Reflect.ownKeys(target);
    },
  });
}

describe("P5.2 no silent drop", () => {
  it("RED: every legacy app table is mapped except the two excluded ones", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const names = api.tables.map((t) => t.legacyTable);
    const expectedTables = Object.keys(LEGACY_COLUMNS);
    expect(expectedTables.length).toBe(35);
    for (const name of expectedTables) {
      expect(names.includes(name) ? 1 : 0).toBe(1);
    }
    const excluded = Object.keys(EXCLUDED_TABLES);
    expect(excluded.length).toBe(2);
    for (const name of excluded) {
      expect(names.includes(name) ? 0 : 1).toBe(1);
    }
  });

  it("RED: every legacy column is read or explicitly dropped", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const ctx: TransformContext = api.createTransformContext({
      hashPassword: fakeHashPassword,
    });
    for (const legacy of Object.keys(FULL_ROWS)) ctx.mapId(legacy, "pre-map");
    ctx.mapId("schools", F.IDS.school1);
    ctx.mapId("users", F.IDS.user1);
    ctx.mapId("classrooms", F.IDS.classroom1);
    ctx.mapId("articles", F.IDS.article1);
    ctx.mapId("stories", F.IDS.story1);
    ctx.mapId("licenses", F.IDS.license1);
    ctx.mapId("assignments", F.IDS.assignment1);
    ctx.mapId("user_activity", F.IDS.activity1);
    ctx.linkClassroomTeacher(F.IDS.classroom1, F.IDS.user1, "P52 Teacher");
    const usersTable = expectTable(api, "users");
    await usersTable.mapRow(F.userRow(), ctx);
    const uncovered: string[] = [];
    const phantomDrops: string[] = [];
    for (const [legacy, cols] of Object.entries(LEGACY_COLUMNS)) {
      expect(cols.length >= 1 ? 1 : 0).toBe(1);
      const table = expectTable(api, legacy);
      const seen = new Set<string>();
      const row = trackedRow(FULL_ROWS[legacy](), seen);
      await table.mapRow(row, ctx);
      const drops = table.drops;
      for (const drop of drops) {
        if (!cols.includes(drop)) phantomDrops.push(`${legacy}.${drop}`);
      }
      const expected = EXPECTED_DROPS[legacy] ?? [];
      expect(drops.length).toBe(expected.length);
      for (const drop of expected) {
        expect(drops.includes(drop) ? 1 : 0).toBe(1);
      }
      for (const col of cols) {
        if (!seen.has(col) && !drops.includes(col)) {
          uncovered.push(`${legacy}.${col}`);
        }
      }
    }
    expect(`phantom_drops=${phantomDrops.length}`).toBe("phantom_drops=0");
    expect(`uncovered_columns=${uncovered.length}`).toBe("uncovered_columns=0");
  });
});
