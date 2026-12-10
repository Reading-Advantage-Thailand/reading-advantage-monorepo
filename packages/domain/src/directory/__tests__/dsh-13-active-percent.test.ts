import { describe, expect, it } from "vitest";
import { percentOf } from "../../primary-dashboards/school-rules.js";
import {
  activePercent,
  classRow,
  daysSinceLastActivity,
  lastActivityDay,
  seatHolders,
  seatsSoldUsed,
  type ActiveCell,
  type MembershipIn,
  type MetricWindow,
  type SeatIn,
  metricWindow,
  licenceEndDay,
  schoolRow,
} from "../index.js";
import {
  CLASS_C1,
  CLASS_C2,
  CLASS_C3,
  CLASS_C4,
  FACTS_P1,
  SCHOOL_A,
  SCHOOL_B,
  SEATS,
  SEED_FACTS,
  X,
} from "./fixtures/student-day-fixture.js";

/**
 * DSH-13: active percent. Only seat holders count in the numerator and the
 * denominator. A subject with no seat shows no seats, not 0 percent.
 */
describe("DSH-13: active percent, seats and last activity", () => {
  const window: MetricWindow = metricWindow({ day: X, days: 7 });

  it("T-13.1 DSH-13: the denominator is the seat holders of the subject", () => {
    const holders = seatHolders({
      schoolId: SCHOOL_A,
      subject: "english",
      lastDay: window.endDay,
      licences: SEATS.licences,
      seats: SEATS.seats,
      memberships: SEATS.memberships,
    });
    expect([...holders].sort()).toEqual(["s1", "s2", "s3"]);

    const row = schoolRow({
      schoolId: SCHOOL_A,
      subject: "english",
      window,
      facts: SEATS.facts,
      holders,
    });
    expect(row.cell).toEqual({ state: "ok", active: 2, total: 3, percent: 67 });

    // A membership that starts tomorrow, belongs to another school, is revoked
    // on the last day, or is revoked on the next day. Only the last one is a
    // holder on the last day (QM-10).
    const tomorrow = "2026-10-13";
    const extraSeats: SeatIn[] = [
      { licenceId: "lic-english-live", personId: "p-start-tomorrow", releasedAt: null },
      { licenceId: "lic-english-live", personId: "p-other-school", releasedAt: null },
      { licenceId: "lic-english-live", personId: "p-revoked-today", releasedAt: null },
      { licenceId: "lic-english-live", personId: "p-revoked-tomorrow", releasedAt: null },
    ];
    const extraMemberships: MembershipIn[] = [
      { personId: "p-start-tomorrow", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: tomorrow, endsOn: null, revokedAt: null },
      { personId: "p-other-school", schoolId: SCHOOL_B, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
      { personId: "p-revoked-today", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: "2026-10-12T03:00:00+07:00" },
      { personId: "p-revoked-tomorrow", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: "2026-10-13T03:00:00+07:00" },
    ];
    const extended = seatHolders({
      schoolId: SCHOOL_A,
      subject: "english",
      lastDay: window.endDay,
      licences: SEATS.licences,
      seats: [...SEATS.seats, ...extraSeats],
      memberships: [...SEATS.memberships, ...extraMemberships],
    });
    expect([...extended].sort()).toEqual(["p-revoked-tomorrow", "s1", "s2", "s3"]);
    const extendedRow = schoolRow({
      schoolId: SCHOOL_A,
      subject: "english",
      window,
      facts: SEATS.facts,
      holders: extended,
    });
    expect(extendedRow.cell).toEqual({ state: "ok", active: 2, total: 4, percent: 50 });
  });

  it("T-13.2 DSH-13: a subject with a licence and no seat shows no seats", () => {
    const holders = seatHolders({
      schoolId: SCHOOL_A,
      subject: "math",
      lastDay: window.endDay,
      licences: SEATS.licences,
      seats: SEATS.seats,
      memberships: SEATS.memberships,
    });
    expect(holders.size).toBe(0);
    const row = schoolRow({ schoolId: SCHOOL_A, subject: "math", window, facts: SEATS.facts, holders });
    expect(row.cell.state).toBe("no_seats");
    expect(row.cell.percent).toBeNull();
    expect(row.cell.percent).not.toBe(0);
  });

  it("T-13.3 DSH-13: a student of two programs of one subject counts once", () => {
    const holders = seatHolders({
      schoolId: SCHOOL_A,
      subject: "english",
      lastDay: window.endDay,
      licences: SEATS.licences,
      seats: SEATS.seats,
      memberships: SEATS.memberships,
    });
    const row = schoolRow({ schoolId: SCHOOL_A, subject: "english", window, facts: SEATS.facts, holders });
    expect(row.activeStudents).toBe(4);
  });

  it("T-13.4 DSH-13: the school row and the class rows", () => {
    const holders = seatHolders({
      schoolId: SCHOOL_A,
      subject: "english",
      lastDay: window.endDay,
      licences: SEATS.licences,
      seats: SEATS.seats,
      memberships: SEATS.memberships,
    });
    const classes = [CLASS_C1, CLASS_C2, CLASS_C3, CLASS_C4];
    const cells = new Map<string, ActiveCell>();
    for (const classId of classes) {
      const row = classRow({
        classId,
        schoolId: SCHOOL_A,
        subject: "english",
        window,
        facts: SEATS.facts,
        holders,
        links: SEATS.links,
      });
      expect(row.classId).toBe(classId);
      cells.set(classId, row.cell);
    }
    expect(cells.get(CLASS_C1)).toEqual({ state: "ok", active: 1, total: 2, percent: 50 });
    expect(cells.get(CLASS_C2)).toEqual({ state: "ok", active: 2, total: 2, percent: 100 });
    expect(cells.get(CLASS_C3)).toEqual({ state: "no_seats", active: 0, total: 0, percent: null });
    expect(cells.get(CLASS_C4)).toEqual({ state: "no_seats", active: 0, total: 0, percent: null });
  });

  it("T-13.5 DSH-13: the rounding equals the Primary percent, and 4 of 3 is refused", () => {
    expect(activePercent(2, 3).percent).toBe(67);
    expect(activePercent(2, 3).percent).toBe(percentOf(2, 3));
    expect(activePercent(1, 3).percent).toBe(33);
    expect(activePercent(1, 8).percent).toBe(13);
    expect(() => activePercent(4, 3)).toThrow(RangeError);
  });

  it("T-13.6 DSH-13: days since last activity", () => {
    expect(daysSinceLastActivity({ schoolId: SCHOOL_A, personId: "s1", day: X, facts: SEED_FACTS })).toBe(0);
    expect(daysSinceLastActivity({ schoolId: SCHOOL_A, personId: "s3", day: X, facts: SEED_FACTS })).toBe(22);
    expect(
      daysSinceLastActivity({ schoolId: SCHOOL_A, personId: "no-row", day: X, facts: SEED_FACTS }),
    ).toBeNull();
  });

  it("T-13.7 DSH-13: seats sold and used, and the licence end day", () => {
    expect(
      seatsSoldUsed({
        schoolId: SCHOOL_A,
        subject: "english",
        day: X,
        licences: SEATS.licences,
        seats: SEATS.seats,
      }),
    ).toEqual({ sold: 10, used: 6 });
    expect(licenceEndDay({ schoolId: SCHOOL_A, subject: "english", day: X, licences: SEATS.licences })).toBe(
      "2027-02-28",
    );
    expect(
      seatsSoldUsed({
        schoolId: SCHOOL_A,
        subject: "science",
        day: X,
        licences: SEATS.licences,
        seats: SEATS.seats,
      }),
    ).toEqual({ sold: 0, used: 0 });
    expect(
      licenceEndDay({ schoolId: SCHOOL_A, subject: "science", day: X, licences: SEATS.licences }),
    ).toBeNull();
  });

  it("T-13.8 DSH-13: last activity in scope", () => {
    expect(daysSinceLastActivity({ schoolId: SCHOOL_A, personId: "p1", day: X, facts: FACTS_P1 })).toBe(1);
    expect(lastActivityDay({ schoolId: SCHOOL_A, subject: "english", day: X, facts: FACTS_P1 })).toBe(
      "2026-10-09",
    );
    expect(lastActivityDay({ schoolId: SCHOOL_A, subject: "science", day: X, facts: FACTS_P1 })).toBe(
      "2026-10-11",
    );
    expect(lastActivityDay({ schoolId: SCHOOL_B, subject: "english", day: X, facts: FACTS_P1 })).toBe(
      "2026-10-12",
    );
  });
});
