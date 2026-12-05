/**
 * P5.3 Red correction (Review A F2): the runner verifies before commit.
 *
 * The runner must verify all table counts (with the stated exclusions),
 * per-user users.xp and user_activity.xp_earned allocations, and field
 * derivations before committing writes. A divergent existing target row
 * (same key, different value) fails the run, and a failed invariant
 * rolls back the whole target transaction: zero new writes land. Each
 * invariant below has its own negative test. Fakes stand in for both
 * adapters; no database is touched.
 */
import { describe, expect, it } from "vitest";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadRunner,
  loadTransform,
  type LegacyRow,
  type TableAdapter,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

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

function baseSource(): Record<string, LegacyRow[]> {
  return {
    schools: [F.schoolRow()],
    users: [F.userRow()],
    licenses: [F.licenseRow()],
    classrooms: [F.classroomRow()],
    classroomTeachers: [F.classroomTeachersRow()],
    classroomStudents: [F.classroomStudentsRow()],
    article: [F.articleRow()],
    assignments: [F.assignmentRow()],
    MultipleChoiceQuestion: [F.mcqRow()],
    UserActivity: [F.userActivityRow()],
    XPLogs: [F.xpLogRow(), F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5 })],
    accounts: [F.googleAccountRow()],
  };
}

async function runClean(
  source: ReturnType<typeof fakeAdapter>,
  target: ReturnType<typeof fakeAdapter>,
): Promise<void> {
  const runner = await loadRunner();
  expect(runner === null ? 0 : 1).toBe(1);
  if (runner === null) throw new Error("unreachable");
  await runner.runLegacyReadingTransform({
    source,
    target,
    hashPassword: fakeHashPassword,
  });
}

async function expectRejectedRerun(
  target: ReturnType<typeof fakeAdapter>,
  sourceRows: Record<string, LegacyRow[]>,
): Promise<void> {
  const runner = await loadRunner();
  expect(runner === null ? 0 : 1).toBe(1);
  if (runner === null) throw new Error("unreachable");
  const source = fakeAdapter(sourceRows);
  const writesBefore = target.writes.length;
  await expect(
    runner.runLegacyReadingTransform({
      source,
      target,
      hashPassword: fakeHashPassword,
    }),
  ).rejects.toThrow();
  expect(target.writes.length).toBe(writesBefore);
}

describe("P5.3 F2 divergent rows fail closed", () => {
  it("RED: a divergent users.xp fails the run with zero new writes", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    const users = target.store["users"] ?? [];
    expect(users.length).toBe(1);
    users[0] = { ...(users[0] as Record<string, unknown>), xp: 9999 };
    await expectRejectedRerun(target, baseSource());
  });

  it("RED: a divergent user_activity.xp_earned fails the run", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    const activities = target.store["user_activity"] ?? [];
    expect(activities.length).toBe(1);
    activities[0] = {
      ...(activities[0] as Record<string, unknown>),
      xpEarned: 1,
    };
    await expectRejectedRerun(target, baseSource());
  });

  it("RED: a divergent account owner fails the run", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    const accounts = target.store["accounts"] ?? [];
    expect(accounts.length >= 1 ? 1 : 0).toBe(1);
    accounts[0] = {
      ...(accounts[0] as Record<string, unknown>),
      userId: "ghost-user",
    };
    await expectRejectedRerun(target, baseSource());
  });

  it("RED: a divergent derivation fails the run", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    const assignments = target.store["assignments"] ?? [];
    expect(assignments.length).toBe(1);
    assignments[0] = {
      ...(assignments[0] as Record<string, unknown>),
      teacherName: "Someone Else",
    };
    await expectRejectedRerun(target, baseSource());
  });
});

describe("P5.3 F2 invariant negatives", () => {
  it("RED: an extra target user fails the row-count invariant", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    target.store["users"] = [
      ...(target.store["users"] ?? []),
      { id: "intruder-user", username: "intruder", xp: 0 },
    ];
    await expectRejectedRerun(target, baseSource());
  });

  it("RED: an extra teacher row fails the classes-per-teacher invariant", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    target.store["classroom_teachers"] = [
      ...(target.store["classroom_teachers"] ?? []),
      { id: "intruder-ct", classroomId: "x", teacherId: F.IDS.user1 },
    ];
    await expectRejectedRerun(target, baseSource());
  });

  it("RED: an extra student row fails the students-per-class invariant", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    target.store["classroom_students"] = [
      ...(target.store["classroom_students"] ?? []),
      { id: "intruder-cs", classroomId: "x", studentId: F.IDS.user1 },
    ];
    await expectRejectedRerun(target, baseSource());
  });

  it("RED: an extra question row fails the questions-per-article invariant", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    target.store["multiple_choice_questions"] = [
      ...(target.store["multiple_choice_questions"] ?? []),
      { id: "intruder-mcq", articleId: "x" },
    ];
    await expectRejectedRerun(target, baseSource());
  });

  it("RED: sessions are excluded from the write set", async () => {
    const api = await loadTransform();
    expectTransformLoaded(api);
    const source = fakeAdapter(baseSource());
    const target = fakeAdapter({});
    await runClean(source, target);
    const written = target.writes.map((w) => w.table);
    expect(written.includes("sessions") ? 0 : 1).toBe(1);
    expect(written.includes("_prisma_migrations") ? 0 : 1).toBe(1);
  });
});
