/**
 * P5.3 Red correction (Review A F3): parent presence is validated before
 * write, separately from id derivation.
 *
 * Deriving a target id (mapId) must not count as the parent row being
 * present. Mapping a child whose parent row was never mapped fails
 * closed, including license references (users.license_id is plain text
 * with no FK), license_on_users, and goal parents. A parent mapped
 * afterwards satisfies the same child.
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

describe("P5.3 F3 license presence", () => {
  it("RED: a license id without its row fails the child write", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const usersTable = expectTable(api, "users");
    await usersTable.mapRow(
      F.userRow({ id: "ghost-license-user", license_id: "ghost-license" }),
      ctx,
    );
    const licensesTable = expectTable(api, "licenses");
    expect(() =>
      ctx.requireMapped("licenses", "ghost-license"),
    ).toThrow();
    await expect(
      licensesTable.mapRow(
        F.licenseRow({ id: "ghost-license", key: "GHOST-KEY" }),
        ctx,
      ),
    ).resolves.toBeDefined();
    expect(ctx.requireMapped("licenses", "ghost-license")).toBeDefined();
  });

  it("RED: license_on_users with a missing license fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await expectTable(api, "users").mapRow(
      F.userRow({ id: "ghost-license-user", license_id: "ghost-license-2" }),
      ctx,
    );
    await expect(
      expectTable(api, "license_on_users").mapRow(
        F.licenseOnUsersRow({ userId: "ghost-license-user", licenseId: "ghost-license-2" }),
        ctx,
      ),
    ).rejects.toThrow();
  });
});

describe("P5.3 F3 goal parents", () => {
  it("RED: goal milestones with a missing goal fail closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await expect(
      expectTable(api, "goal_milestones").mapRow(
        F.goalMilestoneRow({ goal_id: "ghost-goal" }),
        ctx,
      ),
    ).rejects.toThrow();
  });

  it("RED: goal progress logs with a missing goal fail closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await expect(
      expectTable(api, "goal_progress_logs").mapRow(
        F.goalProgressRow({ goal_id: "ghost-goal" }),
        ctx,
      ),
    ).rejects.toThrow();
  });
});
