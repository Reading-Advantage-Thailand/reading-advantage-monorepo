/**
 * P5.2 Red: the map open-point defaults.
 *
 * MCQ correct_answer is the index of answer in options (fail closed when
 * absent); options stay a JSON array. Assignments derive teacher_id from
 * the linked classroom teacher and teacher_name from that teacher, with
 * type defaulting to article and a missing classroom failing closed.
 * user_activity.xp_earned backfills from the xp_logs sums per
 * (user, activity), else 0. game_completions backfills one row per
 * game_rankings row with activity_id `game:<gameType>:cutover-<id>` and
 * the user school, or the reserved school when the user has none.
 */
import { describe, expect, it } from "vitest";
import {
  expectTable,
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function setupCtx(api: TransformApi): TransformContext {
  return api.createTransformContext({ hashPassword: fakeHashPassword });
}

function premap(api: TransformApi, ctx: TransformContext): void {
  const ids: Array<[string, string]> = [
    ["schools", F.IDS.school1],
    ["users", F.IDS.user1],
    ["licenses", F.IDS.license1],
    ["classrooms", F.IDS.classroom1],
    ["articles", F.IDS.article1],
    ["assignments", F.IDS.assignment1],
    ["user_activity", F.IDS.activity1],
  ];
  expect(ids.length).toBe(7);
  for (const [table, id] of ids) ctx.mapId(table, id);
}

describe("P5.2 MCQ correct_answer", () => {
  it("RED: the answer index derives from options, absent fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premap(api, ctx);
    const table = expectTable(api, "MultipleChoiceQuestion");
    const out = (await table.mapRow(F.mcqRow(), ctx)) as Record<string, unknown>;
    expect(out["correctAnswer"]).toBe(1);
    expect(out["options"]).toEqual(["opt-a", "opt-b", "opt-c"]);
    expect(Array.isArray(out["options"]) ? 1 : 0).toBe(1);
    await expect(
      table.mapRow(F.mcqRow({ answer: "opt-zzz" }), ctx),
    ).rejects.toThrow();
  });
});

describe("P5.2 assignment teacher fields", () => {
  it("RED: teacher derives from the classroom with the type default", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premap(api, ctx);
    await expectTable(api, "users").mapRow(F.userRow(), ctx);
    await expectTable(api, "classrooms").mapRow(F.classroomRow(), ctx);
    ctx.linkClassroomTeacher(F.IDS.classroom1, F.IDS.user1, "P52 Teacher");
    await expectTable(api, "article").mapRow(F.articleRow(), ctx);
    const out = (await expectTable(api, "assignments").mapRow(
      F.assignmentRow(),
      ctx,
    )) as Record<string, unknown>;
    expect(out["teacherId"]).toBe(F.IDS.user1);
    expect(out["teacherName"]).toBe("P52 Teacher");
    expect(out["type"]).toBe("article");
  });

  it("RED: a missing classroom fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premap(api, ctx);
    await expect(
      expectTable(api, "assignments").mapRow(
        F.assignmentRow({ classroom_id: "ghost-class" }),
        ctx,
      ),
    ).rejects.toThrow();
  });
});

describe("P5.2 xp_earned backfill", () => {
  it("RED: sums group by user and activity, missing sums to zero", async () => {
    const api = await setupApi();
    expectTransformLoaded(api);
    const sums = api.sumXpByUserActivity([
      F.xpLogRow(),
      F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5 }),
      F.xpLogRow({
        id: "xp-3",
        user_id: F.IDS.user2,
        activity_id: "activity-9",
        xp_earned: 7,
      }),
    ]);
    expect(sums.size).toBe(2);
    const user1Sum = sums.get(`${F.IDS.user1}|${F.IDS.activity1}`);
    expect(user1Sum).toBe(15);
    expect(sums.get(`${F.IDS.user2}|activity-9`)).toBe(7);
  });

  it("RED: user_activity reads the backfilled sum, else zero", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premap(api, ctx);
    await expectTable(api, "xp_logs").mapRow(F.xpLogRow(), ctx);
    await expectTable(api, "xp_logs").mapRow(
      F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5 }),
      ctx,
    );
    const filled = (await expectTable(api, "UserActivity").mapRow(
      F.userActivityRow(),
      ctx,
    )) as Record<string, unknown>;
    expect(filled["xpEarned"]).toBe(15);
    const empty = (await expectTable(api, "UserActivity").mapRow(
      F.userActivityRow({ id: "activity-2" }),
      ctx,
    )) as Record<string, unknown>;
    expect(empty["xpEarned"]).toBe(0);
  });
});

describe("P5.2 game_completions backfill", () => {
  it("RED: one row per ranking with the cutover activity id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    premap(api, ctx);
    await expectTable(api, "users").mapRow(F.userRow(), ctx);
    await expectTable(api, "game_rankings").mapRow(F.gameRankingRow(), ctx);
    const table = expectTable(api, "game_completions");
    const out = (await table.mapRow(F.gameRankingRow(), ctx)) as Record<
      string,
      unknown
    >;
    expect(out["activityId"]).toBe(
      `game:DRAGON_FLIGHT:cutover-${F.IDS.ranking1}`,
    );
    expect(out["userId"]).toBe(F.IDS.user1);
    expect(typeof out["schoolId"] === "string" ? 1 : 0).toBe(1);
  });

  it("RED: a user without a school falls back to the reserved school", async () => {
    const api = await setupApi();
    const reserved = "reserved-school-id";
    const ctx = api.createTransformContext({
      hashPassword: fakeHashPassword,
      reservedSchoolId: reserved,
    });
    expectTransformLoaded(api);
    ctx.mapId("game_rankings", F.IDS.ranking1);
    const out = (await expectTable(api, "game_completions").mapRow(
      F.gameRankingRow({ user_id: "ghost-user" }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["schoolId"]).toBe(reserved);
  });
});
