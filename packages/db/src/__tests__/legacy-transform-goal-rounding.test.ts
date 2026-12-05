/**
 * P5.3 Red correction (Review A F5): legacy double goal values round to
 * integers. The map rule is Math.round (half up): 25.5 becomes 26 and
 * 24.4 becomes 24. The v2 target holds integers (migration 0001,
 * learning_goals target_value and current_value). Milestone and progress
 * values stay real and keep their fractions.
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

describe("P5.3 F5 goal rounding", () => {
  it("RED: fractional goal values round half up to integers", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = (await expectTable(api, "learning_goals").mapRow(
      F.learningGoalRow({ target_value: 25.5, current_value: 24.4 }),
      ctx,
    )) as Record<string, unknown>;
    expect(out["targetValue"]).toBe(26);
    expect(out["currentValue"]).toBe(24);
    expect(Number.isInteger(out["targetValue"]) ? 1 : 0).toBe(1);
    expect(Number.isInteger(out["currentValue"]) ? 1 : 0).toBe(1);
  });

  it("RED: milestone and progress values stay real", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const ms = (await expectTable(api, "goal_milestones").mapRow(
      F.goalMilestoneRow({ target_value: 25.5 }),
      ctx,
    )) as Record<string, unknown>;
    expect(ms["targetValue"]).toBe(25.5);
    const pl = (await expectTable(api, "goal_progress_logs").mapRow(
      F.goalProgressRow({ value: 7.7, previous_value: 2.2, new_value: 9.9 }),
      ctx,
    )) as Record<string, unknown>;
    expect(pl["value"]).toBe(7.7);
    expect(pl["previousValue"]).toBe(2.2);
    expect(pl["newValue"]).toBe(9.9);
  });
});
