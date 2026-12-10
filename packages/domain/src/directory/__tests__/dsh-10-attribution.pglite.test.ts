import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import { createTestDb, type TestDb } from "../../__tests__/helpers/testDb.js";
import { SCHOOL_A, SCHOOL_B, seedDashboard } from "../../__tests__/helpers/dashboardSeed.js";
import {
  CollectStudentDayError,
  collectStudentDay,
  currentSchoolView,
} from "../index.js";
import type {
  CollectStudentDayInput,
  CollectStudentDayResult,
  DayMembership,
  StudentDayView,
} from "../index.js";
import {
  addNegativeStudents,
  collectorNumbers,
  formerView,
  primaryBranchCounts,
  primaryDayNumbers,
  seedFormer,
  seedTermView,
  seedTransfer,
  transferView,
  type FiveNumbers,
} from "./fixtures/student-day-fixture.js";

/**
 * DSH-10: attribution at event time. The school and the role come from the
 * view for the day, never from the current `users` row. The SQL has no role
 * filter.
 */
describe("DSH-10: attribution at event time", () => {
  const days = Array.from({ length: 24 }, (_, index) => {
    const start = Date.parse("2026-09-20T00:00:00Z");
    return new Date(start + index * 86_400_000).toISOString().slice(0, 10);
  });

  describe("current attribution (F-SEED)", () => {
    let h: TestDb;
    let db: DB;

    beforeAll(async () => {
      h = await createTestDb();
      db = h.db as unknown as DB;
      await seedDashboard(h);
    }, 120_000);
    afterAll(async () => h?.close());

    it("T-10.1 DSH-10: the collector equals Primary on every day under current attribution", async () => {
      for (const day of days) {
        const input: CollectStudentDayInput = { db, day };
        const result: CollectStudentDayResult = await collectStudentDay(input);
        const primaryBySchool = new Map<string, FiveNumbers>();
        for (const schoolId of [SCHOOL_A, SCHOOL_B]) {
          const primary = await primaryDayNumbers(db, schoolId, day);
          primaryBySchool.set(schoolId, primary);
          expect(collectorNumbers(result.rows, schoolId)).toEqual(primary);
          const branches = await primaryBranchCounts(db, schoolId, day);
          expect(primary.events).toBe(branches.userActivity + branches.xpLogs + branches.lessonSteps);
        }
        // The school set is the schools with one event or more (EQ-6).
        const expectedSchools = [SCHOOL_A, SCHOOL_B].filter(
          (schoolId) => (primaryBySchool.get(schoolId)?.active ?? 0) > 0,
        );
        expect([...new Set(result.rows.map((row) => row.school_id))].sort()).toEqual(expectedSchools);
        expect(result.rows.length).toBe(
          [...primaryBySchool.values()].reduce((total, primary) => total + primary.active, 0),
        );
        // One row for each student: no duplicate school and person key.
        expect(new Set(result.rows.map((row) => `${row.school_id}:${row.person_id}`)).size).toBe(
          result.rows.length,
        );
      }
      const empty = await collectStudentDay({ db, day: "2026-09-25" });
      expect(empty.rows).toEqual([]);
    });

    it("T-10.3 DSH-10: a student with no school and a person with no entry are rejected by event", async () => {
      const before = await collectStudentDay({ db, day: "2026-10-12" });
      await h.db.execute(sql.raw("set session_replication_role = replica"));
      await h.db.execute(sql.raw(`insert into users (id, username, display_username, name, role, school_id, created_at) values
        ('sx', 'sx', 'sx', 'Name sx', 'STUDENT', null, '2026-01-01T00:00:00')`));
      await h.db.execute(sql.raw(`insert into user_activity (user_id, activity_type, created_at, target_id) values
        ('sx', 'ARTICLE_READ', '2026-10-12T02:00:00', 'sx-a1'),
        ('sx', 'ARTICLE_READ', '2026-10-12T03:00:00', 'sx-a2')`));
      await h.db.execute(sql.raw(`insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
        ('sx', 5, 'sx-x1', 'article', '2026-10-12T04:00:00')`));
      // No users row for ghost: the view gives no entry at all.
      await h.db.execute(sql.raw(`insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
        ('ghost', 5, 'ghost-x1', 'article', '2026-10-12T05:00:00'),
        ('ghost', 5, 'ghost-x2', 'article', '2026-10-12T06:00:00')`));
      await h.db.execute(sql.raw("set session_replication_role = origin"));
      const after = await collectStudentDay({ db, day: "2026-10-12" });
      expect(after.rejected).toBe(5);
      expect(after.rows.some((row) => row.person_id === "sx" || row.person_id === "ghost")).toBe(false);
      expect(after.rows).toEqual(before.rows);
    });

    it("T-10.4 DSH-10: a TEACHER event gives no row and no rejected", async () => {
      const before = await collectStudentDay({ db, day: "2026-10-12" });
      await h.db.execute(sql.raw(`insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
        ('tA1', 5, 'tA1-1', 'article', '2026-10-12T02:00:00')`));
      const after = await collectStudentDay({ db, day: "2026-10-12" });
      expect(after.rejected).toBe(before.rejected);
      expect(after.rows.some((row) => row.person_id === "tA1")).toBe(false);
    });

    it("T-10.5 PRV-4: the term key of the row comes from the view", async () => {
      const view: StudentDayView = seedTermView();
      const run = await collectStudentDay({ db, day: "2026-10-12", view });
      const a = run.rows.filter((row) => row.school_id === SCHOOL_A);
      const b = run.rows.filter((row) => row.school_id === SCHOOL_B);
      expect(a.length).toBeGreaterThan(0);
      expect(b.length).toBeGreaterThan(0);
      for (const row of a) expect(row.term_key).toBe("2026-T2");
      for (const row of b) expect(row.term_key).toBe("none");
    });

    it("T-10.8 DSH-1: the last event instant is the newest event of the student on the day", async () => {
      const withS1 = await collectStudentDay({ db, day: "2026-10-12" });
      expect(withS1.rows.find((row) => row.person_id === "s1")?.last_event_at).toBe(
        "2026-10-12T02:00:00.000Z",
      );
      const lessonOnly = await collectStudentDay({ db, day: "2026-10-08" });
      expect(lessonOnly.rows.find((row) => row.person_id === "s2")?.last_event_at).toBe(
        "2026-10-08T05:00:00.000Z",
      );
      const lateEvening = await collectStudentDay({ db, day: "2026-10-11" });
      expect(lateEvening.rows.find((row) => row.person_id === "s2")?.last_event_at).toBe(
        "2026-10-11T16:30:00.000Z",
      );
    });
  });

  describe("transfer day (F-TRANSFER)", () => {
    let h: TestDb;
    let db: DB;
    const before: string = "2026-10-08";
    const transferDay: string = "2026-10-09";
    const sTFacts = { events: 2, lessons: 0, items: 0, xp: 10, active: 1 };

    beforeAll(async () => {
      h = await createTestDb();
      db = h.db as unknown as DB;
      await seedTransfer(h);
    }, 120_000);
    afterAll(async () => h?.close());

    it("T-10.2 DSH-10: on the day before D the difference is the moved student; on D the schools agree", async () => {
      const runBefore = await collectStudentDay({ db, day: before, view: transferView });
      const cA = collectorNumbers(runBefore.rows, SCHOOL_A);
      const cB = collectorNumbers(runBefore.rows, SCHOOL_B);
      const pA = await primaryDayNumbers(db, SCHOOL_A, before);
      const pB = await primaryDayNumbers(db, SCHOOL_B, before);
      const minus = (a: typeof cA, b: typeof cA) => ({
        events: a.events - b.events,
        lessons: a.lessons - b.lessons,
        items: a.items - b.items,
        xp: a.xp - b.xp,
        active: a.active - b.active,
      });
      expect(minus(cA, pA)).toEqual(sTFacts);
      expect(minus(pB, cB)).toEqual(sTFacts);
      expect(minus(cA, pA)).toEqual(minus(pB, cB));
      expect(cA.events + cB.events).toBe(pA.events + pB.events);
      expect(cA.xp + cB.xp).toBe(pA.xp + pB.xp);

      const runDay = await collectStudentDay({ db, day: transferDay, view: transferView });
      for (const schoolId of [SCHOOL_A, SCHOOL_B]) {
        expect(collectorNumbers(runDay.rows, schoolId)).toEqual(
          await primaryDayNumbers(db, schoolId, transferDay),
        );
      }
    });
  });

  describe("a former student who is now a teacher (F-FORMER)", () => {
    let h: TestDb;
    let db: DB;

    beforeAll(async () => {
      h = await createTestDb();
      db = h.db as unknown as DB;
      await seedFormer(h);
    }, 120_000);
    afterAll(async () => h?.close());

    it("T-10.6 DSH-10: the per-day view keeps the past student row and the default view cannot", async () => {
      const view: StudentDayView = formerView;
      const asStudent = await collectStudentDay({ db, day: "2026-10-08", view });
      expect(asStudent.rows).toHaveLength(1);
      expect(asStudent.rows[0]).toMatchObject({
        person_id: "pf",
        school_id: SCHOOL_A,
        events: 2,
      });
      const asTeacher = await collectStudentDay({ db, day: "2026-10-09", view });
      expect(asTeacher.rows).toEqual([]);
      expect(asTeacher.rejected).toBe(0);

      expect((await collectStudentDay({ db, day: "2026-10-08" })).rows).toEqual([]);
      expect((await collectStudentDay({ db, day: "2026-10-09" })).rows).toEqual([]);

      const defaultView = currentSchoolView(db);
      const memberships = await defaultView.membershipsOnDay("2026-10-08", ["pf"]);
      const pf: DayMembership | undefined = memberships.get("pf");
      expect(pf).toEqual({ role: "TEACHER", schoolId: SCHOOL_A });
    });
  });

  describe("negative XP (F-NEG)", () => {
    let h: TestDb;
    let db: DB;

    beforeAll(async () => {
      h = await createTestDb();
      db = h.db as unknown as DB;
      await seedDashboard(h);
      await addNegativeStudents(h);
    }, 120_000);
    afterAll(async () => h?.close());

    it("T-10.7 DSH-10: a negative XP sum rejects the run and is never clamped", async () => {
      await expect(collectStudentDay({ db, day: "2026-10-12" })).rejects.toMatchObject({
        code: "negative_xp",
      });
      await expect(collectStudentDay({ db, day: "2026-10-12" })).rejects.toBeInstanceOf(
        CollectStudentDayError,
      );
      await h.db.execute(sql.raw(`delete from xp_logs where user_id = 'sn'`));
      const run = await collectStudentDay({ db, day: "2026-10-11" });
      const sz = run.rows.find((row) => row.person_id === "sz");
      expect(sz).toBeDefined();
      expect(sz?.xp_earned).toBe(0);
    });
  });
});
