/**
 * P5.5 Red (rehearsal finding F-G): the XP invariant compares per-user
 * users.xp with per-user users.xp, and per-user ledger sums with per-user
 * ledger sums. It never equates users.xp with a ledger sum.
 *
 * The legacy data disagrees on purpose (users.xp 60,551,243 total against
 * ledger 29,220,634 in the rehearsal dump): the transform keeps users.xp
 * equal to the legacy value per user, and the ledger sum equal to the
 * legacy ledger sum per user (the F-C merge keeps that sum). The tests
 * below pin the split with fixtures where the two numbers differ, so a
 * future users.xp-equals-sum check would fail them. The end-to-end case
 * runs the runner with its own verification: the run succeeds because the
 * two numbers are compared per user and never against each other.
 */
import { describe, expect, it } from "vitest";
import { runLegacyReadingTransform } from "../legacy-reading-transform/runner.js";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type LegacyRow,
  type TransformApi,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function xpDump(): Record<string, LegacyRow[]> {
  return {
    users: [
      F.userRow({ xp: 120 }),
      F.userRow({
        id: "rich-user-1",
        email: "rich@example.com",
        xp: 50000,
        school_id: null,
      }),
    ],
    XPLogs: [
      F.xpLogRow(),
      F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5 }),
      F.xpLogRow({
        id: "xp-rich-1",
        user_id: "rich-user-1",
        activity_id: "activity-9",
        xp_earned: 7,
      }),
    ],
    UserActivity: [F.userActivityRow()],
  };
}

/** Runs the runner with a target that reads back, so the runner verifies before the commit. */
async function runWithVerification(
  sourceRows: Record<string, LegacyRow[]>,
): Promise<Record<string, LegacyRow[]>> {
  const committed: Record<string, LegacyRow[]> = {};
  const staged: Array<{ table: string; rows: LegacyRow[] }> = [];
  const visible = (name: string): LegacyRow[] => [
    ...(committed[name] ?? []),
    ...staged.filter((w) => w.table === name).flatMap((w) => w.rows),
  ];
  await runLegacyReadingTransform({
    source: {
      readTable: async (name: string) => [...(sourceRows[name] ?? [])],
      writeTable: async () => {
        throw new Error("the source is read-only");
      },
    },
    target: {
      readTable: async (name: string) => visible(name),
      readKeys: async (name: string) => visible(name),
      writeTable: async (name: string, rows: LegacyRow[]) => {
        staged.push({ table: name, rows });
      },
    },
    hashPassword: fakeHashPassword,
  });
  for (const { table, rows } of staged) {
    committed[table] = [...(committed[table] ?? []), ...rows];
  }
  return committed;
}

describe("P5.5 F-G xp invariant semantics", () => {
  it("RED: users.xp and ledger sums stay separate per user", async () => {
    await setupApi();
    const { computeInvariants } = (await import(
      "../legacy-reading-transform/invariants.js"
    )) as {
      computeInvariants: (dump: Record<string, LegacyRow[]>) => {
        userXp: Record<string, number>;
        xpTotals: Record<string, number>;
      };
    };
    const inv = computeInvariants(xpDump());
    expect(inv.userXp[F.IDS.user1]).toBe(120);
    expect(inv.userXp["rich-user-1"]).toBe(50000);
    expect(inv.xpTotals[F.IDS.user1]).toBe(15);
    expect(inv.xpTotals["rich-user-1"]).toBe(7);
    expect(inv.xpTotals[F.IDS.user1]).not.toBe(inv.userXp[F.IDS.user1]);
  });

  it("RED: a users.xp drift fails the compare while ledger sums match", async () => {
    await setupApi();
    const { compareInvariants, computeInvariants } = (await import(
      "../legacy-reading-transform/invariants.js"
    )) as {
      compareInvariants: (a: unknown, b: unknown) => { ok: boolean; diffs: string[] };
      computeInvariants: (dump: Record<string, LegacyRow[]>) => unknown;
    };
    const source = computeInvariants(xpDump());
    const drifted = computeInvariants({
      ...xpDump(),
      users: [
        F.userRow({ xp: 99999 }),
        F.userRow({
          id: "rich-user-1",
          email: "rich@example.com",
          xp: 50000,
          school_id: null,
        }),
      ],
    });
    const comparison = compareInvariants(source, drifted);
    expect(comparison.ok).toBe(false);
    expect(
      comparison.diffs.some((line) => line.includes("userXp")),
    ).toBe(true);
  });

  it("RED: a ledger drift fails the compare while users.xp matches", async () => {
    await setupApi();
    const { compareInvariants, computeInvariants } = (await import(
      "../legacy-reading-transform/invariants.js"
    )) as {
      compareInvariants: (a: unknown, b: unknown) => { ok: boolean; diffs: string[] };
      computeInvariants: (dump: Record<string, LegacyRow[]>) => unknown;
    };
    const source = computeInvariants(xpDump());
    const drifted = computeInvariants({
      ...xpDump(),
      XPLogs: [
        F.xpLogRow({ xp_earned: 999 }),
        F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5 }),
        F.xpLogRow({
          id: "xp-rich-1",
          user_id: "rich-user-1",
          activity_id: "activity-9",
          xp_earned: 7,
        }),
      ],
    });
    const comparison = compareInvariants(source, drifted);
    expect(comparison.ok).toBe(false);
    expect(
      comparison.diffs.some((line) => line.includes("xpTotals")),
    ).toBe(true);
  });

  it("RED: the runner verifies users.xp and the ledger sum per user, never against each other", async () => {
    await setupApi();
    const committed = await runWithVerification({
      schools: [F.schoolRow()],
      users: [F.userRow({ xp: 120 })],
      UserActivity: [F.userActivityRow()],
      XPLogs: [F.xpLogRow({ xp_earned: 15 })],
    });
    const users = committed["users"] ?? [];
    expect(users.length).toBe(1);
    expect((users[0] as Record<string, unknown>)["xp"]).toBe(120);
    const ledger = committed["xp_logs"] ?? [];
    const ledgerSum = ledger.reduce(
      (sum, row) => sum + Number((row as Record<string, unknown>)["xpEarned"]),
      0,
    );
    expect(ledgerSum).toBe(15);
    expect(ledgerSum).not.toBe(120);
  });
});
