/**
 * P5.2 Red: per-table legacy-row mapping.
 *
 * Each behavior test loads the missing module first and fails on the
 * labeled presence assertion. Fixtures come from
 * legacy-transform-fixtures.ts (full legacy rows). Pipeline order in
 * tests mirrors the runner order: schools, users, licenses, classrooms,
 * content, questions, assignments, activity, xp.
 */
import { describe, expect, it } from "vitest";
import {
  expectTable,
  expectTransformLoaded,
  fakeHashPassword,
  findTable,
  loadTransform,
  type LegacyRow,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function setupCtx(api: TransformApi): TransformContext {
  return api.createTransformContext({ hashPassword: fakeHashPassword });
}

async function mapRow(
  api: TransformApi,
  legacyTable: string,
  row: LegacyRow,
  ctx: TransformContext,
): Promise<Record<string, unknown>> {
  const table = expectTable(api, legacyTable);
  const out: unknown = await table.mapRow(row, ctx);
  expect(out !== null && typeof out === "object" ? 1 : 0).toBe(1);
  return out as Record<string, unknown>;
}

/** Pre-maps every shared fixture id so FKs resolve in mapRow tests. */
function premapSharedIds(api: TransformApi, ctx: TransformContext): void {
  const ids: Array<[string, string]> = [
    ["schools", F.IDS.school1],
    ["schools", F.IDS.schoolUuid],
    ["users", F.IDS.user1],
    ["users", F.IDS.user2],
    ["users", F.IDS.user3],
    ["licenses", F.IDS.license1],
    ["classrooms", F.IDS.classroom1],
    ["articles", F.IDS.article1],
    ["stories", F.IDS.story1],
    ["chapters", F.IDS.chapter1],
    ["multiple_choice_questions", F.IDS.mcq1],
    ["assignments", F.IDS.assignment1],
    ["user_activity", F.IDS.activity1],
  ];
  expect(ids.length >= 10 ? 1 : 0).toBe(1);
  for (const [table, id] of ids) ctx.mapId(table, id);
}

describe("P5.2 transform registry", () => {
  it("RED: the transform module maps every legacy app table except sessions", async () => {
    const api = await setupApi();
    const names = api.tables.map((t) => t.legacyTable);
    expect(names.length >= 35 ? 1 : 0).toBe(1);
    expect(names.includes("sessions") ? 1 : 0).toBe(0);
    expect(names.includes("_prisma_migrations") ? 1 : 0).toBe(0);
    const renamed = [
      "LongAnswerQuestion",
      "MultipleChoiceQuestion",
      "ShortAnswerQuestion",
      "UserActivity",
      "XPLogs",
      "article",
      "classroomStudents",
      "classroomTeachers",
    ];
    expect(renamed.length).toBe(8);
    for (const name of renamed) {
      expect(names.includes(name) ? 1 : 0).toBe(1);
    }
  });

  it("RED: the runner script exists and exports the run function", async () => {
    const { loadRunner } = await import("./legacy-transform-contract.js");
    const runner = await loadRunner();
    const runner_present = runner === null ? 0 : 1;
    expect(runner_present).toBe(1);
  });
});

describe("P5.2 users, accounts, and auth-adjacent tables", () => {
  it("RED: users keep the text id, derive the username, drop onborda", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    ctx.mapId("schools", F.IDS.school1);
    const out = await mapRow(api, "users", F.userRow(), ctx);
    expect(out["id"]).toBe(F.IDS.user1);
    expect(out["username"]).toBe("p52t1");
    expect(out["displayUsername"]).toBe("p52t1");
    expect(out["email"]).toBe("p52t1@example.com");
    expect(out["role"]).toBe("TEACHER");
    expect("onborda" in out ? 0 : 1).toBe(1);
    expect(typeof out["password"] === "string" ? 1 : 0).toBe(1);
    expect((out["password"] as string).startsWith("$argon2id$")).toBe(true);
  });

  it("RED: text ids feed uuid columns by cast or mint", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const school = await mapRow(api, "schools", F.schoolRow(), ctx);
    const schoolId = school["id"];
    expect(typeof schoolId === "string" ? 1 : 0).toBe(1);
    expect(UUID_RE.test(schoolId as string) ? 1 : 0).toBe(1);
    expect(schoolId === F.IDS.school1 ? 0 : 1).toBe(1);
    const uuidSchool = await mapRow(
      api,
      "schools",
      F.schoolRow({ id: F.IDS.schoolUuid, name: "Uuid School" }),
      ctx,
    );
    expect(uuidSchool["id"]).toBe(F.IDS.schoolUuid);
    const user = await mapRow(api, "users", F.userRow(), ctx);
    expect(user["schoolId"]).toBe(schoolId);
  });

  it("RED: Google accounts bind the subject in the row id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const out = await mapRow(api, "accounts", F.googleAccountRow(), ctx);
    expect(out["id"]).toBe("google_goog-sub-123");
    expect(out["providerId"]).toBe("google");
    expect(out["userId"]).toBe(F.IDS.user1);
    expect("provider_account_id" in out ? 0 : 1).toBe(1);
    expect("session_state" in out ? 0 : 1).toBe(1);
  });

  it("RED: non-Google accounts keep a mapped id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const out = await mapRow(api, "accounts", F.credentialAccountRow(), ctx);
    expect(out["id"]).toBe("acc-c1");
    expect(out["providerId"]).toBe("credential");
  });

  it("RED: licenses map every column with the enum and date derivations", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const out = await mapRow(api, "licenses", F.licenseRow(), ctx);
    expect(out["key"]).toBe("LIC-KEY-1");
    expect(out["maxUsers"]).toBe(30);
    expect(out["licenseType"]).toBe("PREMIUM");
    expect(out["schoolName"]).toBe("P52 School");
    expect(typeof out["id"] === "string" ? 1 : 0).toBe(1);
    expect(UUID_RE.test(out["id"] as string) ? 1 : 0).toBe(1);
  });

  it("RED: license_on_users keeps the text user id with the mapped license", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const license = await mapRow(api, "licenses", F.licenseRow(), ctx);
    const out = await mapRow(api, "license_on_users", F.licenseOnUsersRow(), ctx);
    expect(out["userId"]).toBe(F.IDS.user1);
    expect(out["licenseId"]).toBe(license["id"]);
  });

  it("RED: verification tokens copy every row", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    const out = await mapRow(
      api,
      "verification_tokens",
      F.verificationTokenRow(),
      ctx,
    );
    expect(out["identifier"]).toBe("p52t1@example.com");
    expect(out["token"]).toBe("token-1");
  });
});

describe("P5.2 classrooms and content", () => {
  it("RED: classrooms rename classroom_name to name", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const out = await mapRow(api, "classrooms", F.classroomRow(), ctx);
    expect(out["name"]).toBe("Math 1");
    expect("classroom_name" in out ? 0 : 1).toBe(1);
    expect(out["teacherId"]).toBe(F.IDS.user1);
  });

  it("RED: classroomStudents rename createdAt to joined_at", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const classroom = await mapRow(api, "classrooms", F.classroomRow(), ctx);
    const out = await mapRow(
      api,
      "classroomStudents",
      F.classroomStudentsRow(),
      ctx,
    );
    expect(out["joinedAt"]).toBe(F.TS);
    expect(out["classroomId"]).toBe(classroom["id"]);
    expect(out["studentId"]).toBe(F.IDS.user1);
    expect("createdAt" in out ? 0 : 1).toBe(1);
  });

  it("RED: articles derive content from passage and publish flags", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const out = await mapRow(api, "article", F.articleRow(), ctx);
    expect(out["title"]).toBe("P52 Article");
    expect(out["content"]).toBe("Once upon a time in a classroom.");
    expect(out["published"]).toBe(true);
    expect(out["isPublished"]).toBe(true);
    expect(out["authorId"]).toBe(F.IDS.user1);
  });

  it("RED: questions map with the correct-answer index and order default", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const article = await mapRow(api, "article", F.articleRow(), ctx);
    const mcq = await mapRow(api, "MultipleChoiceQuestion", F.mcqRow(), ctx);
    expect(mcq["articleId"]).toBe(article["id"]);
    expect(mcq["options"]).toEqual(["opt-a", "opt-b", "opt-c"]);
    expect(mcq["correctAnswer"]).toBe(1);
    expect(mcq["order"]).toBe(0);
    const saq = await mapRow(api, "ShortAnswerQuestion", F.saqRow(), ctx);
    expect(saq["order"]).toBe(0);
    const laq = await mapRow(api, "LongAnswerQuestion", F.laqRow(), ctx);
    expect(laq["articleId"]).toBe(article["id"]);
  });

  it("RED: stories and chapters keep the parent link", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const story = await mapRow(api, "stories", F.storyRow(), ctx);
    expect(story["title"]).toBe("P52 Story");
    const chapter = await mapRow(api, "chapters", F.chapterRow(), ctx);
    expect(chapter["storyId"]).toBe(story["id"]);
  });

  it("RED: story child tables map with stable parent ids", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const story = await mapRow(api, "stories", F.storyRow(), ctx);
    for (const legacy of [
      "story_timepoints",
      "story_records",
      "chapter_trackings",
      "story_assignments",
      "lesson_records",
      "assignment_notifications",
    ]) {
      expect(findTable(api, legacy) === undefined ? 0 : 1).toBe(1);
    }
    const tp = await mapRow(api, "story_timepoints", F.storyTimepointsRow(), ctx);
    expect(tp["storyId"]).toBe(story["id"]);
    const rec = await mapRow(api, "story_records", F.storyRecordRow(), ctx);
    expect(rec["userId"]).toBe(F.IDS.user1);
    expect(rec["storyId"]).toBe(story["id"]);
    const lr = await mapRow(api, "lesson_records", F.lessonRecordRow(), ctx);
    expect((lr["phase1"] as Record<string, unknown>)["done"]).toBe(true);
  });

  it("RED: assignments derive the teacher from the classroom", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    await mapRow(api, "users", F.userRow(), ctx);
    await mapRow(api, "classrooms", F.classroomRow(), ctx);
    ctx.linkClassroomTeacher(F.IDS.classroom1, F.IDS.user1, "P52 Teacher");
    await mapRow(api, "article", F.articleRow(), ctx);
    const out = await mapRow(api, "assignments", F.assignmentRow(), ctx);
    expect(out["teacherId"]).toBe(F.IDS.user1);
    expect(out["teacherName"]).toBe("P52 Teacher");
    expect(out["type"]).toBe("article");
  });

  it("RED: student assignments derive completion from status", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const done = await mapRow(
      api,
      "student_assignments",
      F.studentAssignmentRow(),
      ctx,
    );
    expect(done["completed"]).toBe(true);
    const open = await mapRow(
      api,
      "student_assignments",
      F.studentAssignmentRow({
        id: "san-2",
        status: "IN_PROGRESS",
        completed_at: null,
      }),
      ctx,
    );
    expect(open["completed"]).toBe(false);
  });
});

describe("P5.2 activity, xp, and records", () => {
  it("RED: user_activity backfills xp_earned from the ledger sums", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    await mapRow(api, "xp_logs", F.xpLogRow(), ctx);
    await mapRow(
      api,
      "xp_logs",
      F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5 }),
      ctx,
    );
    const out = await mapRow(api, "UserActivity", F.userActivityRow(), ctx);
    expect(out["activityType"]).toBe("ARTICLE_READ");
    expect(out["xpEarned"]).toBe(15);
  });

  it("RED: xp_logs keep the text keys with minted row ids", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const out = await mapRow(api, "XPLogs", F.xpLogRow(), ctx);
    expect(out["userId"]).toBe(F.IDS.user1);
    expect(out["activityId"]).toBe(F.IDS.activity1);
    expect(out["xpEarned"]).toBe(10);
    expect(UUID_RE.test(out["id"] as string) ? 1 : 0).toBe(1);
  });

  it("RED: game rankings carry the kept game labels", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const out = await mapRow(api, "game_rankings", F.gameRankingRow(), ctx);
    expect(out["gameType"]).toBe("DRAGON_FLIGHT");
    expect(out["userId"]).toBe(F.IDS.user1);
    expect(out["totalXp"]).toBe(40);
  });

  it("RED: word and sentence records keep the learner data", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const word = await mapRow(api, "user_word_records", F.wordRecordRow(), ctx);
    expect(word["userId"]).toBe(F.IDS.user1);
    expect((word["word"] as Record<string, unknown>)["vocabulary"]).toBe(
      "classroom",
    );
    const sentence = await mapRow(
      api,
      "user_sentence_records",
      F.sentenceRecordRow(),
      ctx,
    );
    expect(sentence["sentence"]).toBe("Once upon a time.");
  });

  it("RED: goals, milestones, and progress logs keep the enum labels", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const goal = await mapRow(api, "learning_goals", F.learningGoalRow(), ctx);
    expect(goal["goalType"]).toBe("XP_TOTAL");
    expect(goal["status"]).toBe("ACTIVE");
    const ms = await mapRow(api, "goal_milestones", F.goalMilestoneRow(), ctx);
    expect(ms["goalId"]).toBe(goal["id"]);
    const pl = await mapRow(api, "goal_progress_logs", F.goalProgressRow(), ctx);
    expect(pl["goalId"]).toBe(goal["id"]);
  });

  it("RED: ai insights keep labels and the confidence value", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premapSharedIds(api, ctx);
    const insight = await mapRow(api, "ai_insights", F.aiInsightRow(), ctx);
    expect(insight["insightType"]).toBe("TREND");
    expect(insight["scope"]).toBe("CLASSROOM");
    expect(insight["confidence"]).toBe(0.8);
    const cached = await mapRow(
      api,
      "ai_insight_cache",
      F.aiInsightCacheRow(),
      ctx,
    );
    expect(cached["cacheKey"]).toBe("key-1");
  });

  it("RED: taxonomy tables map unchanged", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    const ga = await mapRow(
      api,
      "genre_adjacencies",
      F.genreAdjacencyRow(),
      ctx,
    );
    expect(ga["primaryGenre"]).toBe("Fantasy");
    const ra = await mapRow(api, "ra_cefr_mappings", F.raCefrRow(), ctx);
    expect(ra["cefrLevel"]).toBe("A2");
  });
});
