/**
 * P5.5 Red (rehearsal finding F-D): ai_insights rows whose user does not
 * exist are excluded from the target.
 *
 * 115 of 367 legacy insight rows name a user_id with no users row, and
 * the target has a foreign key on it. The legacy database keeps the rows;
 * the transform drops them and reports the count. The runner states the
 * exclusion in its own verification, so the run still succeeds. Fixtures
 * use non-UUID legacy ids where the legacy dump does.
 */
import { describe, expect, it } from "vitest";
import { executeMigration } from "../legacy-reading-transform/cli.js";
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

interface TableAdapter {
  readTable(name: string): Promise<LegacyRow[]>;
  readKeys?(name: string, props: string[]): Promise<LegacyRow[]>;
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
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
): Promise<unknown> {
  return expectTable(api, legacyTable).mapRow(row, ctx);
}

describe("P5.5 F-D excluded insights", () => {
  it("RED: an insight naming a missing user is excluded from the target", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = await mapped(
      api,
      "ai_insights",
      F.aiInsightRow({ id: "orphan-insight-1", user_id: "ghost-user-9" }),
      ctx,
    );
    expect(out).toBe(null);
  });

  it("RED: the runner excludes the rows, reports the count, and still verifies", async () => {
    const api = await setupApi();
    expectTransformLoaded(api);
    const lines: string[] = [];
    const committed: Record<string, LegacyRow[]> = {};
    const staged: Array<{ table: string; rows: LegacyRow[] }> = [];
    const visible = (name: string): LegacyRow[] => [
      ...(committed[name] ?? []),
      ...staged.filter((w) => w.table === name).flatMap((w) => w.rows),
    ];
    const target: TableAdapter = {
      readTable: async (name: string) => visible(name),
      readKeys: async (name: string) => visible(name),
      writeTable: async (name: string, rows: LegacyRow[]) => {
        staged.push({ table: name, rows });
      },
    };
    const source: Record<string, LegacyRow[]> = {
      schools: [F.schoolRow()],
      users: [F.userRow()],
      ai_insights: [
        F.aiInsightRow(),
        F.aiInsightRow({ id: "orphan-insight-1", user_id: "ghost-user-9" }),
        F.aiInsightRow({ id: "orphan-insight-2", user_id: "ghost-user-9" }),
      ],
    };
    const code = await executeMigration({
      connections: {
        withSource: async <T>(fn: (s: TableAdapter) => Promise<T>): Promise<T> =>
          fn({
            readTable: async (name: string) => [...(source[name] ?? [])],
            writeTable: async () => {
              throw new Error("the source is read-only");
            },
          }),
        withTarget: async <T>(fn: (t: TableAdapter) => Promise<T>): Promise<T> =>
          fn(target),
      },
      hashPassword: fakeHashPassword,
      log: (line: string) => {
        lines.push(line);
      },
      logError: () => {},
    });
    for (const { table, rows } of staged) {
      committed[table] = [...(committed[table] ?? []), ...rows];
    }
    expect(code).toBe(0);
    expect((committed["ai_insights"] ?? []).length).toBe(1);
    const reported = lines.filter(
      (line) => /ai_insights/i.test(line) && /exclud|drop|skip/i.test(line),
    );
    expect(reported.length >= 1 ? 1 : 0).toBe(1);
    expect(/\b2\b/.test(reported.join(" ")) ? 1 : 0).toBe(1);
  });

  it("RED: an insight with a mapped user still lands", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const withoutUser = (await mapped(
      api,
      "ai_insights",
      F.aiInsightRow(),
      ctx,
    )) as Record<string, unknown>;
    expect(withoutUser["id"]).toBeDefined();
    expect(withoutUser["userId"]).toBe(null);
    const withUser = (await mapped(
      api,
      "ai_insights",
      F.aiInsightRow({ id: "insight-2", user_id: F.IDS.user1 }),
      ctx,
    )) as Record<string, unknown>;
    expect(withUser["id"]).toBeDefined();
    expect(withUser["userId"]).toBe(F.IDS.user1);
  });
});
