import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { sql, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import type { DB } from "@reading-advantage/db";
import { createTestDb, type TestDb } from "../../../__tests__/helpers/testDb.js";
import { seedDashboard } from "../../../__tests__/helpers/dashboardSeed.js";
import { collectStudentDay, currentSchoolView, feedDayState, studentDayEventsSql } from "../../index.js";
import { addCoverageSchool, addPrivacySentinels, factRefs, feedDayRefs, PRIVACY_SENTINELS, SCHOOL_A, SCHOOL_B, SCHOOL_C } from "../fixtures/student-day-fixture.js";

const day = "2028-02-29";
const now = new Date("2028-03-02T01:00:00.000Z");
const email = "example-privacy-sentinel@example.invalid";
const sentinels = [...PRIVACY_SENTINELS, email];

function assertPrivate(text: string) {
  for (const sentinel of sentinels) expect(text).not.toContain(sentinel);
}

describe("Adversarial collector with real PostgreSQL semantics", () => {
  let h: TestDb;
  let db: DB;

  beforeAll(async () => {
    h = await createTestDb();
    db = h.db as unknown as DB;
    await seedDashboard(h);
    await addPrivacySentinels(h);
    await addCoverageSchool(h);
    await h.db.execute(sql`update users set email = ${email} where id = 's1'`);
    // The large sum exceeds a signed 32-bit integer; each source value still fits it.
    await h.db.execute(sql`insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at)
      select 's1', 2147483647, 'bulk-' || n, 'article', '2028-02-28T17:00:00'::timestamp from generate_series(1, 3000) n`);
    await h.db.execute(sql`insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
      ('s1', 5, 'leap-before', 'article', '2028-02-28T16:59:59.999'),
      ('s1', 7, 'leap-last', 'article', '2028-02-29T16:59:59.999'),
      ('s1', 11, 'leap-next', 'article', '2028-02-29T17:00:00'),
      ('s1', 13, 'year-before', 'article', '2026-12-31T16:59:59.999'),
      ('s1', 17, 'year-next', 'article', '2026-12-31T17:00:00'),
      ('s1', 19, 'march-before', 'article', '2026-03-08T16:59:59.999'),
      ('s1', 23, 'march-next', 'article', '2026-03-08T17:00:00'),
      ('s1', 29, 'november-before', 'article', '2026-11-01T16:59:59.999'),
      ('s1', 31, 'november-next', 'article', '2026-11-01T17:00:00'),
      ('s1', -1, ${PRIVACY_SENTINELS[4] + '-negative'}, 'article', '2028-03-03T01:00:00')`);
  }, 120_000);
  afterAll(async () => h?.close());

  it("groups 3001 events into one query row and preserves the XP sum and last instant", async () => {
    const grouped = await h.db.execute(studentDayEventsSql(day));
    expect(grouped.rows).toHaveLength(1);
    const run = await collectStudentDay({ db, day, now });
    expect(run.rows).toEqual([{
      day, program: "primary", school_id: SCHOOL_A, person_id: "s1", term_key: "none",
      events: 3001, lessons_done: 0, items_read: 0, xp_earned: 6442450941007,
      last_event_at: "2028-02-29T16:59:59.999Z",
    }]);
    expect(run.rejected).toBe(0);
    expect(run.coverage.map(r => [r.school_id, r.rows_written])).toEqual([[SCHOOL_A, 1], [SCHOOL_B, 0], [SCHOOL_C, 0]]);
  });

  it.each([
    ["2028-02-28", 5, "2028-02-28T16:59:59.999Z"],
    ["2028-03-01", 11, "2028-02-29T17:00:00.000Z"],
    ["2026-12-31", 13, "2026-12-31T16:59:59.999Z"],
    ["2027-01-01", 17, "2026-12-31T17:00:00.000Z"],
    ["2026-03-08", 19, "2026-03-08T16:59:59.999Z"],
    ["2026-03-09", 23, "2026-03-08T17:00:00.000Z"],
    ["2026-11-01", 29, "2026-11-01T16:59:59.999Z"],
    ["2026-11-02", 31, "2026-11-01T17:00:00.000Z"],
  ] as const)("assigns the exact midnight edge to Bangkok day %s", async (date, xp, last) => {
    const run = await collectStudentDay({ db, day: date, now });
    expect(run.rows).toHaveLength(1);
    expect(run.rows[0]).toMatchObject({ day: date, person_id: "s1", events: 1, xp_earned: xp, last_event_at: last });
  });

  it("concurrent reads return identical complete rows and distinguish zero from absent", async () => {
    const [first, second] = await Promise.all([collectStudentDay({ db, day, now }), collectStudentDay({ db, day, now })]);
    expect(first).toEqual(second);
    expect(first.rows).toHaveLength(1);
    expect(first.coverage).toHaveLength(3);
    const input = { schoolId: SCHOOL_C, program: "primary" as const, personId: "sc1", rows: factRefs(first.rows), feedDays: feedDayRefs(first.coverage) };
    expect(feedDayState({ ...input, day })).toEqual({ covered: true, rowsWritten: 0, cell: "zero" });
    expect(feedDayState({ ...input, day: "2028-02-28" })).toEqual({ covered: false, rowsWritten: null, cell: "no_data" });
  });

  it("binds a literal text ID with a quote as a parameter of the membership query", async () => {
    const id = "ordinary'quoted-id";
    const queries: ReturnType<PgDialect["sqlToQuery"]>[] = [];
    const dialect = new PgDialect();
    const recording = new Proxy(db, {
      get(target, property, receiver) {
        if (property === "execute") return (query: SQL) => {
          queries.push(dialect.sqlToQuery(query));
          return target.execute(query);
        };
        return Reflect.get(target, property, receiver);
      },
    });
    const result = await currentSchoolView(recording).membershipsOnDay(day, [id, "s1"]);
    expect(result).toEqual(new Map([["s1", { role: "STUDENT", schoolId: SCHOOL_A }]]));
    expect(queries).toHaveLength(1);
    expect(queries[0]?.params).toEqual([id, "s1"]);
    expect(queries[0]?.sql).not.toContain(id);
  });

  it("refuses a non-UUID school from the view", async () => {
    const view = { ...currentSchoolView(db), coveredSchools: async () => ["ordinary'quoted-school"] };
    await expect(collectStudentDay({ db, day, view, now })).rejects.toBeInstanceOf(Error);
  });

  it("ADV-2: repeated school IDs in the view give exactly one coverage row per school", async () => {
    const view = { ...currentSchoolView(db), coveredSchools: async () => [SCHOOL_A, SCHOOL_A, SCHOOL_C] };
    const run = await collectStudentDay({ db, day, view, now });
    expect(run.coverage.map(r => [r.school_id, r.rows_written])).toEqual([[SCHOOL_A, 1], [SCHOOL_C, 0]]);
  });

  it("rejects a view failure after reading events instead of returning a partial run", async () => {
    const failure = new Error("view unavailable");
    const view = { ...currentSchoolView(db), termKey: vi.fn().mockRejectedValue(failure), coveredSchools: vi.fn() };
    await expect(collectStudentDay({ db, day, view, now })).rejects.toBe(failure);
    expect(view.termKey).toHaveBeenCalledWith(day, SCHOOL_A);
    expect(view.coveredSchools).not.toHaveBeenCalled();
  });

  it("keeps seeded private fields out of the result and a negative XP error", async () => {
    const run = await collectStudentDay({ db, day: "2026-10-12", now });
    expect(run.rows).toHaveLength(2);
    assertPrivate(JSON.stringify(run));
    let failure: unknown;
    try { await collectStudentDay({ db, day: "2028-03-03", now }); } catch (error) { failure = error; }
    expect(failure).toMatchObject({ code: "negative_xp" });
    expect(failure).toBeInstanceOf(Error);
    assertPrivate(`${String(failure)} ${(failure as Error).stack} ${JSON.stringify(failure)}`);
  });

  it.each([
    ["ADV-3: missing query response", undefined],
    ["missing columns", { rows: [{ person_id: "s1", events: 1 }] }],
    ["NaN XP", { rows: [{ person_id: "s1", events: 1, lessons: 0, items: 0, xp: NaN, last_event_at: "2028-02-29T16:59:59.999Z" }] }],
  ])("rejects %s instead of publishing coverage", async (_label, response) => {
    const execute = vi.fn().mockResolvedValue(response);
    const brokenDb = { execute } as unknown as DB;
    const view = currentSchoolView(db);
    await expect(collectStudentDay({ db: brokenDb, day, view, now })).rejects.toBeInstanceOf(Error);
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
