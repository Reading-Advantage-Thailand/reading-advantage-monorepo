import { describe, expect, it, vi } from "vitest";
import type { DB } from "@reading-advantage/db";
import {
  activePercent,
  assertDayCorrectable,
  classRow,
  collectStudentDay,
  licenceEndDay,
  metricWindow,
  schoolRow,
  seatHolders,
  seatsSoldUsed,
  studentDayEventsSql,
} from "../../index.js";
import { CLASS_C1, CLASS_C4, SCHOOL_A, SCHOOL_B, SEATS, fact } from "../fixtures/student-day-fixture.js";

const scope = { schoolId: SCHOOL_A, subject: "english" as const };
const window = { startDay: "2028-02-23", endDay: "2028-02-29", days: 7 };

describe("Adversarial metric boundaries", () => {
  it("ADV-1: the exported SQL helper refuses 30 February instead of selecting March", () => {
    expect(() => studentDayEventsSql("2026-02-30")).toThrow(RangeError);
  });

  it.each(["startDay", "endDay"] as const)("A9: each row function refuses invalid %s alone", (bound) => {
    const params = { ...scope, window: { ...window, [bound]: "2026-02-29" }, facts: [], holders: new Set<string>() };
    expect(() => schoolRow(params), `schoolRow ${bound}`).toThrow(RangeError);
    expect(() => classRow({ ...params, classId: CLASS_C1, links: [] }), `classRow ${bound}`).toThrow(RangeError);
  });

  it.each([
    ["non-leap day", "2026-02-29"],
    ["leading space", " 2028-02-29"],
    ["trailing newline", "2028-02-29\n"],
    ["time part", "2028-02-29T00:00:00Z"],
    ["Unicode numeral", "２０２８-02-29"],
    ["empty", ""],
    ["null", null],
    ["undefined", undefined],
    ["long input", "2".repeat(20_000)],
  ])("rejects %s before a database read", async (_label, invalid) => {
    const execute = vi.fn();
    const db = { execute } as unknown as DB;
    await expect(collectStudentDay({ db, day: invalid as string })).rejects.toBeInstanceOf(RangeError);
    expect(execute).not.toHaveBeenCalled();
    expect(() => metricWindow({ day: invalid as string, days: 7 })).toThrow(RangeError);
  });

  it("refuses an unsupported program before a database read", async () => {
    const execute = vi.fn();
    await expect(collectStudentDay({ db: { execute } as unknown as DB, day: window.endDay, program: "science" as never }))
      .rejects.toMatchObject({ code: "program_not_supported" });
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([
    ["2028-02-29", 7, "2028-02-23"],
    ["2028-03-01", 7, "2028-02-24"],
    ["2027-01-01", 30, "2026-12-03"],
    ["2026-03-08", 7, "2026-03-02"],
    ["2026-11-01", 7, "2026-10-26"],
  ] as const)("window ending %s with %i days starts on %s", (endDay, days, startDay) => {
    expect(metricWindow({ day: endDay, days })).toEqual({ startDay, endDay, days });
  });

  it("attributes the same person separately by school and includes the last day", () => {
    const facts = [
      fact(SCHOOL_A, "s1", "primary", window.endDay),
      fact(SCHOOL_B, "s1", "primary", window.endDay),
      fact(SCHOOL_B, "s2", "primary", window.endDay),
      fact(SCHOOL_A, "s2", "primary", "2028-03-01"),
    ];
    const params = { ...scope, window, facts, holders: new Set(["s1", "s2"]) };
    expect(schoolRow(params)).toEqual({ activeStudents: 1, cell: { state: "ok", active: 1, total: 2, percent: 50 } });
    expect(schoolRow({ ...params, schoolId: SCHOOL_B })).toEqual({ activeStudents: 2, cell: { state: "ok", active: 2, total: 2, percent: 100 } });
    expect(classRow({ ...params, classId: CLASS_C4, links: SEATS.links })).toEqual({ classId: CLASS_C4, cell: { state: "no_seats", active: 0, total: 0, percent: null } });
  });

  it("counts duplicate seats as used seats but not duplicate holders, with two live licences", () => {
    const day = "2026-10-12";
    const licences = [...SEATS.licences, { ...SEATS.licences[0]!, id: "second", seatCount: 4, endsOn: "2026-11-01" }];
    const seats = [...SEATS.seats, { licenceId: "second", personId: "s1", releasedAt: null }];
    const params = { ...scope, licences, seats };
    expect(seatHolders({ ...params, memberships: SEATS.memberships, lastDay: day })).toEqual(new Set(["s1", "s2", "s3"]));
    expect(seatsSoldUsed({ ...params, day })).toEqual({ sold: 14, used: 7 });
    expect(licenceEndDay({ ...params, day })).toBe("2026-11-01");
  });

  it("excludes a membership from the Bangkok day of midnight revocation", () => {
    const memberships = SEATS.memberships.map((m) => m.personId === "s1" ? { ...m, revokedAt: "2026-10-11T17:00:00.000Z" } : m);
    const params = { ...scope, licences: SEATS.licences, seats: SEATS.seats, memberships };
    expect(seatHolders({ ...params, lastDay: "2026-10-11" })).toEqual(new Set(["s1", "s2", "s3", "s6"]));
    expect(seatHolders({ ...params, lastDay: "2026-10-12" })).toEqual(new Set(["s2", "s3"]));
  });

  it("retention uses the leap day of the term, not the activity day", () => {
    const params = { day: "2027-12-31", term: { state: "open" as const, termEndsOn: "2028-02-29" } };
    expect(() => assertDayCorrectable({ ...params, today: "2029-02-28" })).not.toThrow();
    expect(() => assertDayCorrectable({ ...params, today: "2029-03-01" })).toThrow(expect.objectContaining({ code: "beyond_retention" }));
  });

  it.each([[NaN, 3], [1, NaN], [-1, 3], [1, -3]])("refuses invalid active counts %s/%s", (active, total) => {
    expect(() => activePercent(active!, total!)).toThrow(RangeError);
  });
});
