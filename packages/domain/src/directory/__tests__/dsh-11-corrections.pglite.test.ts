import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DB } from "@reading-advantage/db";
import { createTestDb, type TestDb } from "../../__tests__/helpers/testDb.js";
import { SCHOOL_A, seedDashboard } from "../../__tests__/helpers/dashboardSeed.js";
import { collectStudentDay } from "../index.js";
import { DayCorrectionError, assertDayCorrectable } from "../index.js";
import type { CorrectionTerm } from "../index.js";
import { addLateXp, collectorNumbers, primaryDayNumbers } from "./fixtures/student-day-fixture.js";

/** Reads the error code of a synchronous call, or null when the call passes. */
function codeOf(call: () => void): string | null {
  try {
    call();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "unknown";
  }
}

/**
 * DSH-11: a run recomputes its whole day. A correction changes its own day
 * only. The guard refuses a frozen or completed term and a day past retention.
 */
describe("DSH-11: corrections and the correction guard", () => {
  describe("a late event and the whole-day recompute (F-LATE)", () => {
    let h: TestDb;
    let db: DB;

    beforeAll(async () => {
      h = await createTestDb();
      db = h.db as unknown as DB;
      await seedDashboard(h);
    }, 120_000);
    afterAll(async () => h?.close());

    it("T-11.1 DSH-11: run 2 has the events of run 1 plus one and equals Primary; run 3 equals run 2", async () => {
      const run1 = await collectStudentDay({ db, day: "2026-10-12" });
      const events1 = run1.rows.reduce((total, row) => total + row.events, 0);
      await addLateXp(h);
      const run2 = await collectStudentDay({ db, day: "2026-10-12" });
      const events2 = run2.rows.reduce((total, row) => total + row.events, 0);
      expect(events2).toBe(events1 + 1);
      expect(collectorNumbers(run2.rows, SCHOOL_A)).toEqual(
        await primaryDayNumbers(db, SCHOOL_A, "2026-10-12"),
      );
      const run3 = await collectStudentDay({ db, day: "2026-10-12" });
      expect(run3.rows).toEqual(run2.rows);

      // A day with lesson steps: the lessons count is part of the recompute.
      const lessonDay = await collectStudentDay({ db, day: "2026-10-08" });
      expect(collectorNumbers(lessonDay.rows, SCHOOL_A)).toEqual(
        await primaryDayNumbers(db, SCHOOL_A, "2026-10-08"),
      );
      expect(lessonDay.rows.find((row) => row.person_id === "s2")?.lessons_done).toBe(1);
    });

    it("T-11.2 DSH-11: a correction returns rows and coverage of its own day only", async () => {
      const run = await collectStudentDay({ db, day: "2026-10-08" });
      expect(run.rows.length).toBeGreaterThan(0);
      expect(run.rows.every((row) => row.day === "2026-10-08")).toBe(true);
      expect(run.coverage.length).toBeGreaterThan(0);
      expect(run.coverage.every((row) => row.day === "2026-10-08")).toBe(true);
    });
  });

  it("T-11.3 DSH-11: the guard refuses by state and by retention", () => {
    const day = "2026-10-12";
    const term = (state: CorrectionTerm["state"], termEndsOn: CorrectionTerm["termEndsOn"]): CorrectionTerm => ({
      state,
      termEndsOn,
    });
    const isDayCorrectionError = (call: () => void) => {
      try {
        call();
        return false;
      } catch (error) {
        return error instanceof DayCorrectionError;
      }
    };

    expect(
      codeOf(() => assertDayCorrectable({ day, today: "2026-12-11", term: term("completed", "2025-01-01") })),
    ).toBe("term_completed");
    expect(
      codeOf(() => assertDayCorrectable({ day, today: "2026-12-11", term: term("frozen", "2024-01-01") })),
    ).toBe("term_frozen");
    expect(
      isDayCorrectionError(() => assertDayCorrectable({ day, today: "2026-12-11", term: term("frozen", null) })),
    ).toBe(true);

    expect(
      codeOf(() => assertDayCorrectable({ day, today: "2026-12-10", term: term("open", "2025-12-10") })),
    ).toBeNull();
    expect(
      codeOf(() => assertDayCorrectable({ day, today: "2026-12-11", term: term("open", "2025-12-10") })),
    ).toBe("beyond_retention");
    expect(
      codeOf(() => assertDayCorrectable({ day, today: "2025-02-28", term: term("open", "2024-02-29") })),
    ).toBeNull();
    expect(
      codeOf(() => assertDayCorrectable({ day, today: "2025-03-01", term: term("open", "2024-02-29") })),
    ).toBe("beyond_retention");

    expect(
      codeOf(() => assertDayCorrectable({ day: "2025-12-11", today: "2026-12-11", term: term("open", null) })),
    ).toBeNull();
    expect(
      codeOf(() => assertDayCorrectable({ day: "2025-12-10", today: "2026-12-11", term: term("open", null) })),
    ).toBe("beyond_retention");
  });
});
