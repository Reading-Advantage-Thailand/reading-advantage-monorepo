/**
 * P5.2 Red: rehearsal invariant helpers and the runner contract.
 *
 * computeInvariants derives row counts per table, XP totals per user,
 * classes per teacher, students per class, and questions per article
 * from a table dump; compareInvariants diffs a source dump against a
 * target dump. The runner reads a restored legacy dump through a source
 * adapter, writes the target through a target adapter, reruns without
 * changing rows, fails closed on an unmapped value, and never writes to
 * the source. Adapters are fakes; no real database is touched.
 */
import { describe, expect, it } from "vitest";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadRunner,
  loadTransform,
  type LegacyRow,
  type TableAdapter,
  type TransformApi,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

function sourceDump(): Record<string, LegacyRow[]> {
  return {
    users: [F.userRow(), F.userRow({ id: F.IDS.user2 })],
    classroomTeachers: [
      F.classroomTeachersRow(),
      F.classroomTeachersRow({ id: "ct-2", teacher_id: F.IDS.user2 }),
    ],
    classroomStudents: [
      F.classroomStudentsRow(),
      F.classroomStudentsRow({ id: "cs-2", student_id: F.IDS.user2 }),
    ],
    UserActivity: [F.userActivityRow()],
    XPLogs: [
      F.xpLogRow(),
      F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5 }),
      F.xpLogRow({
        id: "xp-9",
        user_id: F.IDS.user2,
        activity_id: "activity-9",
        xp_earned: 7,
      }),
    ],
    MultipleChoiceQuestion: [F.mcqRow(), F.mcqRow({ id: "mcq-2" })],
    ShortAnswerQuestion: [F.saqRow()],
    LongAnswerQuestion: [F.laqRow()],
    schools: [F.schoolRow()],
  };
}

function fakeAdapter(seed: Record<string, LegacyRow[]>): TableAdapter & {
  writes: Array<{ table: string; rows: LegacyRow[] }>;
  store: Record<string, LegacyRow[]>;
} {
  const store: Record<string, LegacyRow[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [k, [...v]]),
  );
  const writes: Array<{ table: string; rows: LegacyRow[] }> = [];
  return {
    store,
    writes,
    readTable: async (name: string) => [...(store[name] ?? [])],
    writeTable: async (name: string, rows: LegacyRow[]) => {
      writes.push({ table: name, rows });
      store[name] = [...(store[name] ?? []), ...rows];
    },
  };
}

describe("P5.2 rehearsal invariants", () => {
  it("RED: equal dumps compare clean, tampered dumps name the table", async () => {
    const api: TransformApi | null = await loadTransform();
    expectTransformLoaded(api);
    const dump = sourceDump();
    const invariants = api.computeInvariants(dump);
    const same = api.compareInvariants(invariants, invariants);
    expect(same.ok).toBe(true);
    expect(same.diffs.length).toBe(0);
    const tamperedUsers = {
      ...dump,
      users: [F.userRow()],
    };
    const userDiff = api.compareInvariants(
      invariants,
      api.computeInvariants(tamperedUsers),
    );
    expect(userDiff.ok).toBe(false);
    expect(userDiff.diffs.some((d) => d.includes("users")) ? 1 : 0).toBe(1);
    const tamperedXp = {
      ...dump,
      XPLogs: [F.xpLogRow()],
    };
    const xpDiff = api.compareInvariants(
      invariants,
      api.computeInvariants(tamperedXp),
    );
    expect(xpDiff.ok).toBe(false);
    expect(xpDiff.diffs.some((d) => d.includes("XPLogs")) ? 1 : 0).toBe(1);
  });
});

describe("P5.2 runner contract", () => {
  it("RED: writes land on the target, the source stays untouched", async () => {
    const runner = await loadRunner();
    expect(runner === null ? 0 : 1).toBe(1);
    if (runner === null) throw new Error("unreachable");
    const source = fakeAdapter({
      schools: [F.schoolRow()],
      users: [F.userRow()],
    });
    const target = fakeAdapter({});
    const result = await runner.runLegacyReadingTransform({
      source,
      target,
      hashPassword: fakeHashPassword,
    });
    expect(result.tablesWritten.includes("schools") ? 1 : 0).toBe(1);
    expect(result.tablesWritten.includes("users") ? 1 : 0).toBe(1);
    expect(source.writes.length).toBe(0);
    expect((target.store["users"] ?? []).length >= 1 ? 1 : 0).toBe(1);
  });

  it("RED: a rerun changes no row", async () => {
    const runner = await loadRunner();
    expect(runner === null ? 0 : 1).toBe(1);
    if (runner === null) throw new Error("unreachable");
    const source = fakeAdapter({
      schools: [F.schoolRow()],
      users: [F.userRow()],
    });
    const target = fakeAdapter({});
    const args = {
      source,
      target,
      hashPassword: fakeHashPassword,
    };
    await runner.runLegacyReadingTransform(args);
    const before = JSON.stringify(target.store);
    await runner.runLegacyReadingTransform(args);
    expect(JSON.stringify(target.store)).toBe(before);
  });

  it("RED: an unmapped value fails closed with no partial writes", async () => {
    const runner = await loadRunner();
    expect(runner === null ? 0 : 1).toBe(1);
    if (runner === null) throw new Error("unreachable");
    const source = fakeAdapter({
      schools: [F.schoolRow()],
      users: [F.userRow({ role: "SUPERADMIN" })],
    });
    const target = fakeAdapter({});
    await expect(
      runner.runLegacyReadingTransform({
        source,
        target,
        hashPassword: fakeHashPassword,
      }),
    ).rejects.toThrow();
    expect(
      target.writes.filter((w) => w.table === "users").length,
    ).toBe(0);
  });
});
