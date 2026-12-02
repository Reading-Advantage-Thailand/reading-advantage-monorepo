/**
 * P5.3 Red correction (Review A r2 F1): composite story activity keys
 * use the mapped story id.
 *
 * Documented composite key forms (built by the readers with the NEW
 * story id, i.e. the mapped uuid for a non-UUID legacy story id):
 * - `${storyId}_${chapterNumber}`: chapter tracking (stories-question-
 *   controller.ts:666 SA answer, :1051 CHAPTER_RATING, stories-
 *   controller.ts:174-207 CHAPTER_READ upsert).
 * - `${storyId}_${chapterNumber}_mcq_${questionNumber}`: MCQ answers
 *   (stories-question-controller.ts:886 detailsPayload).
 * - details `{storyId, chapterNumber, questionNumber, questionId}` with
 *   the mapped question and story ids (stories-question-controller
 *   detailsPayload; question-controller details.articleId/questionId).
 * - ledger rows keyed by the activity id or the raw target id
 *   (question-controller.ts:295-322,338-340; user-controller.ts:477-507).
 * - goal_progress_logs.activity_id naming a mapped activity row.
 *
 * Fixtures use the non-UUID legacy story id `story-1`, so any kept
 * legacy text fails the assertions.
 */
import { describe, expect, it } from "vitest";
import {
  expectTable,
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type LegacyRow,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

/** The reader's chapter key format (stories-question-controller:666). */
function chapterKey(storyId: string, chapterNumber: number): string {
  return `${storyId}_${chapterNumber}`;
}

/** The reader's MCQ key format (stories-question-controller:886). */
function mcqKey(storyId: string, chapterNumber: number, questionNumber: number): string {
  return `${storyId}_${chapterNumber}_mcq_${questionNumber}`;
}

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function setupCtx(api: TransformApi): TransformContext {
  return api.createTransformContext({ hashPassword: fakeHashPassword });
}

async function mapped(
  api: TransformApi,
  legacyTable: string,
  row: LegacyRow,
  ctx: TransformContext,
): Promise<Record<string, unknown>> {
  const out: unknown = await expectTable(api, legacyTable).mapRow(row, ctx);
  expect(out !== null && typeof out === "object" ? 1 : 0).toBe(1);
  return out as Record<string, unknown>;
}

describe("P5.3 F1 composite activity keys", () => {
  it("RED: chapter target ids carry the mapped story id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapped(api, "stories", F.storyRow(), ctx);
    const storyId = story["id"];
    expect(typeof storyId === "string" ? 1 : 0).toBe(1);
    const out = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({ target_id: "story-1_3" }),
      ctx,
    );
    expect(out["targetId"]).toBe(chapterKey(storyId as string, 3));
  });

  it("RED: mcq target ids carry the mapped story id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapped(api, "stories", F.storyRow(), ctx);
    const storyId = story["id"];
    expect(typeof storyId === "string" ? 1 : 0).toBe(1);
    const out = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({ target_id: "story-1_3_mcq_2" }),
      ctx,
    );
    expect(out["targetId"]).toBe(mcqKey(storyId as string, 3, 2));
  });

  it("RED: details story and question ids reference mapped rows", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapped(api, "stories", F.storyRow(), ctx);
    const mcq = await mapped(api, "MultipleChoiceQuestion", F.mcqRow(), ctx);
    const out = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({
        target_id: "story-1_3_mcq_2",
        details: { storyId: "story-1", chapterNumber: 3, questionNumber: 2, questionId: "mcq-1" },
      }),
      ctx,
    );
    const details = out["details"] as Record<string, unknown>;
    expect(details["storyId"]).toBe(story["id"]);
    expect(details["questionId"]).toBe(mcq["id"]);
    expect(details["chapterNumber"]).toBe(3);
    expect(details["questionNumber"]).toBe(2);
  });

  it("RED: ledger rows reference the mapped composite key", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapped(
      api,
      "UserActivity",
      F.userActivityRow({ target_id: "story-1_3" }),
      ctx,
    );
    const story = await mapped(api, "stories", F.storyRow(), ctx);
    const out = (await expectTable(api, "XPLogs").mapRow(
      F.xpLogRow({ activity_id: "story-1_3" }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe(chapterKey(story["id"] as string, 3));
  });

  it("RED: ledger rows keep game ids that name no mapped row", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = (await expectTable(api, "XPLogs").mapRow(
      F.xpLogRow({ id: "xp-game-1", activity_id: "DRAGON_FLIGHT" }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe("DRAGON_FLIGHT");
  });
});

describe("P5.3 F1 goal activity references", () => {
  it("RED: goal progress activity ids reference mapped activities", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const activity = await mapped(api, "UserActivity", F.userActivityRow(), ctx);
    const out = (await expectTable(api, "goal_progress_logs").mapRow(
      F.goalProgressRow(),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe(activity["id"]);
  });

  it("RED: a null goal activity id stays null", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = (await expectTable(api, "goal_progress_logs").mapRow(
      F.goalProgressRow({ activity_id: null, activity_type: null }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe(null);
  });
});

describe("P5.3 F1 ambiguous references fail closed", () => {
  it("RED: one legacy id mapped in two tables rejects instead of first-matching", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    ctx.mapId("stories", "dup-1");
    ctx.mapId("articles", "dup-1");
    expect(() =>
      ctx.resolveReference(["stories", "articles"], "dup-1"),
    ).toThrow();
  });

  it("RED: a single-table match still resolves", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapped(api, "stories", F.storyRow(), ctx);
    expect(ctx.resolveReference(["stories", "articles"], F.IDS.story1)).toBe(
      story["id"],
    );
  });
});
