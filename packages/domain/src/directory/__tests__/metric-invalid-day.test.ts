import { describe, expect, it } from "vitest";
import {
  assertDayCorrectable,
  classRow,
  daysSinceLastActivity,
  feedDayState,
  lastActivityDay,
  licenceEndDay,
  metricWindow,
  schoolNeedsCall,
  schoolRow,
  seatHolders,
  seatsSoldUsed,
} from "../index.js";
import {
  CLASS_C1,
  SCHOOL_A,
  SEATS,
  SEED_FACTS,
  X,
} from "./fixtures/student-day-fixture.js";

/**
 * Section 5.1: `Day` is a `BangkokDay`. Any other string throws `RangeError`.
 * Every public metric function that takes a day or a window of days checks
 * its date arguments.
 */
describe("Section 5.1: an invalid Day throws RangeError", () => {
  const invalid = "2026-13-01";
  const badWindow = { startDay: invalid, endDay: "2026-13-02", days: 7 };

  it("A1 section 5.1: metricWindow refuses an invalid day", () => {
    expect(() => metricWindow({ day: invalid, days: 7 })).toThrow(RangeError);
  });

  it("A1 section 5.1: seatHolders refuses an invalid last day", () => {
    expect(() =>
      seatHolders({
        schoolId: SCHOOL_A,
        subject: "english",
        lastDay: invalid,
        licences: SEATS.licences,
        seats: SEATS.seats,
        memberships: SEATS.memberships,
      }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: schoolRow refuses an invalid window bound", () => {
    expect(() =>
      schoolRow({
        schoolId: SCHOOL_A,
        subject: "english",
        window: badWindow,
        facts: SEED_FACTS,
        holders: new Set(["s1"]),
      }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: classRow refuses an invalid window bound", () => {
    expect(() =>
      classRow({
        classId: CLASS_C1,
        schoolId: SCHOOL_A,
        subject: "english",
        window: badWindow,
        facts: SEED_FACTS,
        holders: new Set(["s1"]),
        links: SEATS.links,
      }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: daysSinceLastActivity refuses an invalid day", () => {
    expect(() =>
      daysSinceLastActivity({ schoolId: SCHOOL_A, personId: "s1", day: invalid, facts: SEED_FACTS }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: lastActivityDay refuses an invalid day", () => {
    expect(() =>
      lastActivityDay({ schoolId: SCHOOL_A, subject: "english", day: invalid, facts: SEED_FACTS }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: schoolNeedsCall refuses an invalid day and an invalid licence end", () => {
    expect(() =>
      schoolNeedsCall({ active: 1, total: 1, day: invalid, licenceEnd: "2026-11-11" }),
    ).toThrow(RangeError);
    expect(() =>
      schoolNeedsCall({ active: 1, total: 1, day: X, licenceEnd: invalid }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: seatsSoldUsed refuses an invalid day", () => {
    expect(() =>
      seatsSoldUsed({
        schoolId: SCHOOL_A,
        subject: "english",
        day: invalid,
        licences: SEATS.licences,
        seats: SEATS.seats,
      }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: licenceEndDay refuses an invalid day", () => {
    expect(() =>
      licenceEndDay({ schoolId: SCHOOL_A, subject: "english", day: invalid, licences: SEATS.licences }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: feedDayState refuses an invalid day", () => {
    expect(() =>
      feedDayState({
        schoolId: SCHOOL_A,
        program: "primary",
        day: invalid,
        personId: "s1",
        rows: [],
        feedDays: [],
      }),
    ).toThrow(RangeError);
  });

  it("A1 section 5.1: assertDayCorrectable refuses an invalid day, today and term end", () => {
    expect(() =>
      assertDayCorrectable({
        day: invalid,
        today: "2026-12-11",
        term: { state: "open", termEndsOn: null },
      }),
    ).toThrow(RangeError);
    expect(() =>
      assertDayCorrectable({
        day: X,
        today: invalid,
        term: { state: "open", termEndsOn: null },
      }),
    ).toThrow(RangeError);
    expect(() =>
      assertDayCorrectable({
        day: X,
        today: "2026-12-11",
        term: { state: "open", termEndsOn: invalid },
      }),
    ).toThrow(RangeError);
  });
});
