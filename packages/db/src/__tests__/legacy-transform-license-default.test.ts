/**
 * P5.5 Red (rehearsal finding F-B): users that name a missing license get
 * a null license, and the transform report lists the count per missing
 * license id.
 *
 * 148 legacy users point at 4 license ids with no licenses row. The
 * users.license_id column has no foreign key, so the runner writes a null
 * license instead of failing closed, and reports one count per missing
 * legacy license id (license ids only, no user data). Any other unknown
 * parent still fails closed. Fixtures use non-UUID legacy ids where the
 * legacy dump does.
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

async function runLegacy(
  sourceRows: Record<string, LegacyRow[]>,
  target: {
    readTable: (name: string) => Promise<LegacyRow[]>;
    writeTable: (name: string, rows: LegacyRow[]) => Promise<void>;
  },
  log: (line: string) => void,
): Promise<{ tablesWritten: string[] }> {
  const mod: unknown = await import("../legacy-reading-transform/runner.js");
  if (mod === null || typeof mod !== "object") throw new Error("unreachable");
  const runLegacyReadingTransform = (
    mod as {
      runLegacyReadingTransform?: (args: unknown) => Promise<{ tablesWritten: string[] }>;
    }
  )["runLegacyReadingTransform"];
  if (typeof runLegacyReadingTransform !== "function") throw new Error("unreachable");
  return runLegacyReadingTransform({
    source: {
      readTable: async (name: string) => [...(sourceRows[name] ?? [])],
    },
    target,
    hashPassword: fakeHashPassword,
    log,
  });
}

describe("P5.5 F-B missing license ids", () => {
  it("RED: a user with no license row gets a null license and the count per id is reported", async () => {
    const api = await setupApi();
    expectTransformLoaded(api);
    const lines: string[] = [];
    const stored: Record<string, LegacyRow[]> = {};
    const target = {
      readTable: async (name: string) => [...(stored[name] ?? [])],
      writeTable: async (name: string, rows: LegacyRow[]) => {
        stored[name] = [...(stored[name] ?? []), ...rows];
      },
    };
    const source: Record<string, LegacyRow[]> = {
      schools: [F.schoolRow()],
      licenses: [F.licenseRow()],
      users: [
        F.userRow(),
        F.userRow({
          id: "linked-user-1",
          email: "linked1@example.com",
          license_id: F.IDS.license1,
        }),
        F.userRow({
          id: "ghost-user-1",
          email: "ghost1@example.com",
          license_id: "license-9",
        }),
        F.userRow({
          id: "ghost-user-2",
          email: "ghost2@example.com",
          license_id: "license-9",
        }),
        F.userRow({
          id: "ghost-user-3",
          email: "ghost3@example.com",
          license_id: "license-10",
        }),
      ],
    };
    const result = await runLegacy(source, target, (line: string) => {
      lines.push(line);
    });
    expect(result.tablesWritten.includes("users") ? 1 : 0).toBe(1);
    const users = stored["users"] ?? [];
    expect(users.length).toBe(5);
    const byId = new Map(
      users.map((row) => [
        String((row as Record<string, unknown>)["id"]),
        row as Record<string, unknown>,
      ]),
    );
    const linked = byId.get("linked-user-1") ?? {};
    expect(typeof linked["licenseId"] === "string" ? 1 : 0).toBe(1);
    for (const id of ["ghost-user-1", "ghost-user-2", "ghost-user-3"]) {
      expect((byId.get(id) ?? {})["licenseId"]).toBe(null);
    }
    // The report names the missing legacy license id with its count.
    const reported = lines.filter(
      (line) => line.includes("license-9") || line.includes("license-10"),
    );
    expect(reported.length >= 1 ? 1 : 0).toBe(1);
    const line9 = reported.find((line) => line.includes("license-9"));
    expect(line9 !== undefined ? 1 : 0).toBe(1);
    expect(/\b2\b/.test(line9 as string) ? 1 : 0).toBe(1);
    const line10 = reported.find((line) => line.includes("license-10"));
    expect(line10 !== undefined ? 1 : 0).toBe(1);
    expect(/\b1\b/.test(line10 as string) ? 1 : 0).toBe(1);
    // The report holds license ids and counts only, never user data.
    const leaked = lines.filter((line) =>
      /ghost-user|ghost1|ghost2|ghost3|@example\.com/.test(line),
    );
    expect(`report_lines=${reported.length} leaked=${leaked.length}`).toBe(
      `report_lines=${reported.length} leaked=0`,
    );
  });

  it("RED: a present license still links, and other missing parents still fail", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = (await expectTable(api, "users").mapRow(
      F.userRow({ id: "license-ok-user", license_id: F.IDS.license1 }),
      ctx,
    )) as Record<string, unknown>;
    expect(typeof out["licenseId"] === "string" ? 1 : 0).toBe(1);
    await expect(
      expectTable(api, "license_on_users").mapRow(
        F.licenseOnUsersRow({ userId: "license-ok-user", licenseId: "ghost-license-x" }),
        ctx,
      ),
    ).rejects.toThrow();
  });
});
