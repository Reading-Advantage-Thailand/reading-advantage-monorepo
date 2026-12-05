/**
 * P5.5 Red (rehearsal finding F-A): a story id is an accepted activity
 * target for the three question types.
 *
 * 182 legacy ledger rows of type MC_QUESTION, SA_QUESTION, and LA_QUESTION
 * carry a story id as activity_id (the raw target the story question
 * readers write). The transform maps it through the story id map. The
 * activity-row-id-first rule and the ambiguity rule stay: a mapped
 * activity row still wins, and two valid readings still fail closed.
 * Fixtures use non-UUID legacy ids where the legacy dump does.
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

const STORY_ID = "story-9";
const QUESTION_TYPES = ["MC_QUESTION", "SA_QUESTION", "LA_QUESTION"] as const;

describe("P5.5 F-A story ids as question activity targets", () => {
  it("RED: a story id maps through the story id map for question types", async () => {
    const api = await setupApi();
    expect(QUESTION_TYPES.length).toBe(3);
    for (const activityType of QUESTION_TYPES) {
      const ctx = setupCtx(api);
      await F.mapStandardParents(api, ctx);
      const story = await mapped(
        api,
        "stories",
        F.storyRow({ id: STORY_ID, title: STORY_ID }),
        ctx,
      );
      const out = (await expectTable(api, "XPLogs").mapRow(
        F.xpLogRow({
          id: `xp-story-${activityType}`,
          activity_id: STORY_ID,
          activity_type: activityType,
        }),
        ctx,
      )) as Record<string, unknown>;
      expect(out["activityId"]).toBe(story["id"]);
    }
  });

  it("RED: a story id maps for goal activity references", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapped(
      api,
      "stories",
      F.storyRow({ id: "story-8", title: "story-8" }),
      ctx,
    );
    const out = (await expectTable(api, "goal_progress_logs").mapRow(
      F.goalProgressRow({ activity_id: "story-8", activity_type: "LA_QUESTION" }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe(story["id"]);
  });

  it("RED: an activity row id still wins over the story id", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapped(
      api,
      "stories",
      F.storyRow({ id: "shared-9", title: "Shared Nine" }),
      ctx,
    );
    const activity = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({ id: "shared-9", activity_type: "MC_QUESTION" }),
      ctx,
    );
    const out = (await expectTable(api, "XPLogs").mapRow(
      F.xpLogRow({
        id: "xp-shared-9",
        activity_id: "shared-9",
        activity_type: "MC_QUESTION",
      }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe(activity["id"]);
    expect(out["activityId"]).not.toBe(story["id"]);
  });

  it("RED: an ambiguous story-or-question id still fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapped(
      api,
      "MultipleChoiceQuestion",
      F.mcqRow({ id: "dup-story-q", question: "Dup?" }),
      ctx,
    );
    await mapped(
      api,
      "stories",
      F.storyRow({ id: "dup-story-q", title: "Dup?" }),
      ctx,
    );
    await expect(
      expectTable(api, "XPLogs").mapRow(
        F.xpLogRow({
          id: "xp-dup",
          activity_id: "dup-story-q",
          activity_type: "MC_QUESTION",
        }),
        ctx,
      ),
    ).rejects.toThrow();
  });
});
