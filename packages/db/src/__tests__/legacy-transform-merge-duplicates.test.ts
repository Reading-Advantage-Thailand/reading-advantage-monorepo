/**
 * P5.5 Red (rehearsal finding F-C): duplicate ledger rows merge.
 *
 * 72 legacy ledger rows form 33 duplicate groups on (user, activity,
 * type) with 39 surplus rows. The runner merges each group into one row:
 * xp_earned is the group sum, created_at is the earliest row, and the
 * report gives the group count and the surplus row count. Per-user ledger
 * sums stay equal to the legacy sums, so the XP invariant still holds
 * after the merge. The runner states the merge difference in its own
 * verification (the source holds 5 ledger rows, the target 2) instead of
 * failing the run.
 */
import { describe, expect, it } from "vitest";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type LegacyRow,
  type TransformApi,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

interface TableAdapter {
  readTable(name: string): Promise<LegacyRow[]>;
  readKeys?(name: string, props: string[]): Promise<LegacyRow[]>;
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
}

function pick(row: LegacyRow, props: string[]): LegacyRow {
  const out: LegacyRow = {};
  for (const prop of props) out[prop] = row[prop];
  return out;
}

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function dupSource(): Record<string, LegacyRow[]> {
  return {
    schools: [F.schoolRow()],
    users: [F.userRow()],
    UserActivity: [
      F.userActivityRow(),
      F.userActivityRow({
        id: "activity-2",
        activity_type: "ARTICLE_READ",
        target_id: "article-1",
      }),
    ],
    XPLogs: [
      F.xpLogRow({
        id: "xp-dup-1",
        xp_earned: 10,
        createdAt: "2026-01-15T10:00:00.000Z",
        updatedAt: "2026-01-15T10:00:00.000Z",
      }),
      F.xpLogRow({
        id: "xp-dup-2",
        xp_earned: 5,
        createdAt: "2026-01-10T10:00:00.000Z",
        updatedAt: "2026-01-10T10:00:00.000Z",
      }),
      F.xpLogRow({
        id: "xp-dup-3",
        activity_id: "activity-2",
        xp_earned: 4,
        createdAt: "2026-01-12T10:00:00.000Z",
        updatedAt: "2026-01-12T10:00:00.000Z",
      }),
      F.xpLogRow({
        id: "xp-dup-4",
        activity_id: "activity-2",
        xp_earned: 6,
        createdAt: "2026-01-08T10:00:00.000Z",
        updatedAt: "2026-01-08T10:00:00.000Z",
      }),
      F.xpLogRow({
        id: "xp-dup-5",
        activity_id: "activity-2",
        xp_earned: 2,
        createdAt: "2026-01-20T10:00:00.000Z",
        updatedAt: "2026-01-20T10:00:00.000Z",
      }),
    ],
  };
}

async function runMigration(
  sourceRows: Record<string, LegacyRow[]>,
  lines: string[],
): Promise<{ code: number; committed: Record<string, LegacyRow[]> }> {
  const committed: Record<string, LegacyRow[]> = {};
  let staged: Array<{ table: string; rows: LegacyRow[] }> = [];
  const visible = (name: string): LegacyRow[] => [
    ...(committed[name] ?? []),
    ...staged.filter((w) => w.table === name).flatMap((w) => w.rows),
  ];
  const sourceAdapter: TableAdapter = {
    readTable: async (name: string) => [...(sourceRows[name] ?? [])],
    readKeys: async (name: string, props: string[]) =>
      (sourceRows[name] ?? []).map((row) => pick(row, props)),
    writeTable: async () => {
      throw new Error("the source is read-only");
    },
  };
  const targetAdapter: TableAdapter = {
    readTable: async (name: string) => visible(name),
    readKeys: async (name: string, props: string[]) =>
      visible(name).map((row) => pick(row, props)),
    writeTable: async (name: string, rows: LegacyRow[]) => {
      staged.push({ table: name, rows });
    },
  };
  const { executeMigration } = await import(
    "../legacy-reading-transform/cli.js"
  );
  let code = 0;
  try {
    await executeMigration({
      connections: {
        withSource: async <T>(fn: (s: TableAdapter) => Promise<T>): Promise<T> =>
          fn(sourceAdapter),
        withTarget: async <T>(fn: (t: TableAdapter) => Promise<T>): Promise<T> => {
          staged = [];
          try {
            const result = await fn(targetAdapter);
            for (const { table, rows } of staged) {
              committed[table] = [...(committed[table] ?? []), ...rows];
            }
            staged = [];
            return result;
          } catch (error) {
            staged = [];
            throw error;
          }
        },
      },
      hashPassword: fakeHashPassword,
      log: (line: string) => {
        lines.push(line);
      },
      logError: () => {},
    });
  } catch {
    code = 1;
  }
  return { code, committed };
}

describe("P5.5 F-C duplicate ledger merge", () => {
  it("RED: duplicate groups merge to one row with summed xp and earliest created_at", async () => {
    await setupApi();
    const lines: string[] = [];
    const { code, committed } = await runMigration(dupSource(), lines);
    expect(code).toBe(0);
    const ledger = committed["xp_logs"] ?? [];
    expect(ledger.length).toBe(2);
    const pairs = ledger
      .map((row) => {
        const r = row as Record<string, unknown>;
        return `${Number(r["xpEarned"])}@${new Date(r["createdAt"] as string).toISOString()}`;
      })
      .sort();
    expect(pairs).toEqual([
      "12@2026-01-08T10:00:00.000Z",
      "15@2026-01-10T10:00:00.000Z",
    ]);
  });

  it("RED: the merge keeps the per-user ledger sum equal to the legacy sum", async () => {
    await setupApi();
    const lines: string[] = [];
    const source = dupSource();
    const legacySum = (source["XPLogs"] ?? []).reduce(
      (sum, row) => sum + Number(row["xp_earned"]),
      0,
    );
    expect(legacySum).toBe(27);
    const { committed } = await runMigration(source, lines);
    const ledger = committed["xp_logs"] ?? [];
    expect(ledger.length).toBe(2);
    const sums = new Map<string, number>();
    for (const row of ledger) {
      const r = row as Record<string, unknown>;
      sums.set(
        String(r["userId"]),
        (sums.get(String(r["userId"])) ?? 0) + Number(r["xpEarned"]),
      );
    }
    expect(sums.get(F.IDS.user1)).toBe(legacySum);
  });

  it("RED: the report gives the group count and the surplus row count", async () => {
    await setupApi();
    const lines: string[] = [];
    await runMigration(dupSource(), lines);
    const reported = lines.filter((line) => /duplicat|merg/i.test(line));
    expect(reported.length >= 1 ? 1 : 0).toBe(1);
    const groupLine = reported.find(
      (line) => /group/i.test(line) && /\b2\b/.test(line),
    );
    expect(groupLine !== undefined ? 1 : 0).toBe(1);
    const surplusLine = reported.find(
      (line) => /surplus/i.test(line) && /\b3\b/.test(line),
    );
    expect(surplusLine !== undefined ? 1 : 0).toBe(1);
  });

  it("RED: the merge report holds counts only, never a user id", async () => {
    await setupApi();
    const lines: string[] = [];
    await runMigration(dupSource(), lines);
    const leaked = lines.filter((line) => line.includes(F.IDS.user1));
    expect(`log_lines=${lines.length} leaked=${leaked.length}`).toBe(
      `log_lines=${lines.length} leaked=0`,
    );
  });
});
