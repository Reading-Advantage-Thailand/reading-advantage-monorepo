/**
 * P5.3 Red correction (Review A r3 F1b): an existing activity row id is
 * authoritative even when the XP type differs, before any type-specific
 * target; unresolved ambiguity fails closed.
 *
 * The reader resolves a ledger row to its activity row id first and only
 * falls back to the type-plus-target pair (user-controller.ts:487-507:
 * activityById.get(xpLog.activityId) ?? type-and-target find). The
 * transform must check the mapped activity row before the tables the
 * activity type points at, and must throw instead of falling back to a
 * different table's row.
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

describe("P5.3 F1b activity row precedence", () => {
  it("RED: a ledger id naming an activity row wins over the type target", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapped(api, "article", F.articleRow({ id: "shared-1", title: "Shared" }), ctx);
    const activity = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({ id: "shared-1", activity_type: "MC_QUESTION" }),
      ctx,
    );
    const out = (await expectTable(api, "XPLogs").mapRow(
      F.xpLogRow({
        id: "xp-shared",
        activity_id: "shared-1",
        activity_type: "ARTICLE_READ",
      }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe(activity["id"]);
  });

  it("RED: a goal activity id naming an activity row wins over the type target", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapped(api, "article", F.articleRow({ id: "shared-2", title: "Shared Two" }), ctx);
    const activity = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({ id: "shared-2", activity_type: "SA_QUESTION" }),
      ctx,
    );
    const out = (await expectTable(api, "goal_progress_logs").mapRow(
      F.goalProgressRow({ activity_id: "shared-2", activity_type: "ARTICLE_READ" }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["activityId"]).toBe(activity["id"]);
  });

  it("RED: a reference outside the type tables fails closed instead of first-matching", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapped(
      api,
      "ShortAnswerQuestion",
      F.saqRow({ id: "q-only-saq", question: "Only here" }),
      ctx,
    );
    await expect(
      expectTable(api, "XPLogs").mapRow(
        F.xpLogRow({
          id: "xp-wrong-table",
          activity_id: "q-only-saq",
          activity_type: "MC_QUESTION",
        }),
        ctx,
      ),
    ).rejects.toThrow();
  });
});
