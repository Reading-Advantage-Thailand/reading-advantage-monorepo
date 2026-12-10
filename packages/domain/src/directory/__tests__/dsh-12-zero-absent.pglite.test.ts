import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DB } from "@reading-advantage/db";
import { createTestDb, type TestDb } from "../../__tests__/helpers/testDb.js";
import { SCHOOL_A, seedDashboard } from "../../__tests__/helpers/dashboardSeed.js";
import { collectStudentDay } from "../index.js";
import { feedDayState } from "../index.js";
import {
  SCHOOL_C,
  addCoverageSchool,
  factRefs,
  feedDayRefs,
} from "./fixtures/student-day-fixture.js";

/**
 * DSH-12: zero and absent. A student with no event has no row. A covered day
 * with zero rows shows zero. A missed day shows no data. A failed run shows
 * nothing.
 */
describe("DSH-12: zero and absent", () => {
  describe("a day with no event (F-SEED)", () => {
    let h: TestDb;
    let db: DB;

    beforeAll(async () => {
      h = await createTestDb();
      db = h.db as unknown as DB;
      await seedDashboard(h);
    }, 120_000);
    afterAll(async () => h?.close());

    it("T-12.1 DSH-12: a day with no event gives no row", async () => {
      const run = await collectStudentDay({ db, day: "2026-10-09" });
      expect(run.rows).toEqual([]);
      expect(run.rows.some((row) => row.events === 0)).toBe(false);
    });

    it("T-12.4 DSH-12: a failed run returns no rows and no coverage", async () => {
      const injected = new Error("SENTINEL-THIRD-STATEMENT-FAILURE");
      let calls = 0;
      const failing = new Proxy(h.db as unknown as DB, {
        get(target, property, receiver) {
          if (property === "execute") {
            return async (...args: unknown[]) => {
              calls += 1;
              if (calls === 3) throw injected;
              return (target.execute as unknown as (...values: unknown[]) => unknown)(...args);
            };
          }
          return Reflect.get(target, property, receiver);
        },
      });
      await expect(collectStudentDay({ db: failing, day: "2026-10-12" })).rejects.toBe(injected);
      expect(calls).toBeGreaterThanOrEqual(3);
    });
  });

  describe("a covered day with zero rows and a missed day (F-COVERAGE)", () => {
    let h: TestDb;
    let db: DB;

    beforeAll(async () => {
      h = await createTestDb();
      db = h.db as unknown as DB;
      await seedDashboard(h);
      await addCoverageSchool(h);
    }, 120_000);
    afterAll(async () => h?.close());

    it("T-12.2 DSH-12: a covered day with zero rows shows zero, not no data", async () => {
      const fixed = new Date("2026-12-11T03:00:00Z");
      const run = await collectStudentDay({ db, day: "2026-10-12", now: fixed });
      expect(run.coverage.every((row) => row.last_run_at === fixed.toISOString())).toBe(true);
      const coveredC = run.coverage.find((row) => row.school_id === SCHOOL_C);
      expect(coveredC?.rows_written).toBe(0);
      const coveredA = run.coverage.find((row) => row.school_id === SCHOOL_A);
      expect(coveredA?.rows_written).toBe(
        run.rows.filter((row) => row.school_id === SCHOOL_A).length,
      );

      const cell = feedDayState({
        schoolId: SCHOOL_C,
        program: "primary",
        day: "2026-10-12",
        personId: "sc1",
        rows: factRefs(run.rows),
        feedDays: feedDayRefs(run.coverage),
      });
      expect(cell).toEqual({ covered: true, rowsWritten: 0, cell: "zero" });
    });

    it("T-12.3 DSH-12: a missed day shows no data and the next run shows values", async () => {
      const first = await collectStudentDay({ db, day: "2026-10-10" });
      const second = await collectStudentDay({ db, day: "2026-10-12" });
      const rows = factRefs([...first.rows, ...second.rows]);
      const feedDays = feedDayRefs([...first.coverage, ...second.coverage]);

      const missed = feedDayState({
        schoolId: SCHOOL_A,
        program: "primary",
        day: "2026-10-11",
        personId: "s2",
        rows,
        feedDays,
      });
      expect(missed).toEqual({ covered: false, rowsWritten: null, cell: "no_data" });

      const covered = feedDayState({
        schoolId: SCHOOL_A,
        program: "primary",
        day: "2026-10-12",
        personId: "s1",
        rows,
        feedDays,
      });
      const expectedRows = second.rows.filter((row) => row.school_id === SCHOOL_A).length;
      expect(covered).toEqual({ covered: true, rowsWritten: expectedRows, cell: "values" });

      // A fact without a feed day: values, not covered, and no row count.
      const factWithoutFeed = feedDayState({
        schoolId: SCHOOL_A,
        program: "primary",
        day: "2026-10-12",
        personId: "s1",
        rows: factRefs(second.rows),
        feedDays: feedDayRefs(first.coverage),
      });
      expect(factWithoutFeed).toEqual({ covered: false, rowsWritten: null, cell: "values" });
      expect(second.rows.some((row) => row.day === "2026-10-11")).toBe(false);
    });
  });
});
