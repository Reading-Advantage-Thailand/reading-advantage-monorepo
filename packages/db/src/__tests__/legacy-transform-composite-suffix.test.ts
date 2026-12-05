/**
 * P5.3 Red correction (Review A r3 F1a): composite story keys parse from
 * the suffix, not the first underscore.
 *
 * Readers build `<storyId>_<chapterNumber>` and
 * `<storyId>_<chapterNumber>_mcq_<questionNumber>` with the mapped story
 * id (stories-question-controller.ts:666,886,1051;
 * stories-controller.ts:174-207). A story id may itself contain
 * underscore-plus-digits (`story_2_label`, `a_1`, `x_2_3`), so the parse
 * must strip the chapter suffix (and the mcq suffix) from the right. The
 * story part must be a mapped story, else fail closed. When the whole key
 * is also a mapped story id (bare reference vs composite), fail closed
 * instead of picking one.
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

async function mapStory(
  api: TransformApi,
  ctx: TransformContext,
  legacyId: string,
): Promise<Record<string, unknown>> {
  return mapped(api, "stories", F.storyRow({ id: legacyId, title: legacyId }), ctx);
}

describe("P5.3 F1a suffix-aware composite keys", () => {
  it("RED: underscore-digit story ids remap in chapter keys", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    for (const legacyId of ["story_2_label", "a_1", "x_2_3"]) {
      const story = await mapStory(api, ctx, legacyId);
      const out = await mapped(
        api,
        "UserActivity",
        F.userActivityRow({
          target_id: `${legacyId}_3`,
          activity_type: "CHAPTER_READ",
        }),
        ctx,
      );
      expect(out["targetId"]).toBe(`${story["id"]}_3`);
    }
  });

  it("RED: underscore-digit story ids remap in mcq keys", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapStory(api, ctx, "story_2_label");
    const out = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({
        target_id: "story_2_label_3_mcq_1",
        activity_type: "MC_QUESTION",
      }),
      ctx,
    );
    expect(out["targetId"]).toBe(`${story["id"]}_3_mcq_1`);
  });

  it("RED: an unmapped story part fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await expect(
      expectTable(api, "UserActivity").mapRow(
        F.userActivityRow({ target_id: "ghost_9", activity_type: "CHAPTER_READ" }),
        ctx,
      ),
    ).rejects.toThrow();
  });

  it("RED: a bare story id that also reads as a composite fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapStory(api, ctx, "a_1");
    await mapStory(api, ctx, "a_1_2");
    await expect(
      expectTable(api, "UserActivity").mapRow(
        F.userActivityRow({ target_id: "a_1_2", activity_type: "CHAPTER_READ" }),
        ctx,
      ),
    ).rejects.toThrow();
  });
});
