/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { describe, expect, it } from "vitest";
import {
  DIRECTORY_PROGRAMS,
  directoryMembershipAddRefusalSchema,
  directoryMembershipAddResultSchema,
  directoryMembershipRemoveRefusalSchema,
  directoryMembershipRemoveResultSchema,
} from "@reading-advantage/types/directory";
import { addMembership, removeMembership } from "../membership-writers.js";
import {
  actorOf,
  auditRows,
  insertedRows,
  membershipWriteDb,
  row,
  scenarioRow,
  updatedRows,
} from "./fixtures/directory-db.js";
import { LABELS, fx, rows, scenario } from "./fixtures/load-fixture.js";

/**
 * The membership writers of the directory (REL-5, REL-6, MEM-5, MEM-6, SEAT-4).
 *
 * The module is `packages/domain/src/directory/membership-writers.ts` (spec 18.2).
 * The writers take `{ db, actor, input }`. The actor of a membership write is
 * a live `ADMIN` of the school or a staff member with the role `SYSTEM` (Q19).
 *
 * The mocked database answers the reads in the order that red-tests.md lists:
 * `addMembership` reads the writer gate (Q19: one live `ADMIN` membership of
 * the school), then the person, the school, and the memberships of the
 * person. `removeMembership` reads the membership row, then the writer gate,
 * then the memberships of the person in the school, then the live seats of
 * the person in the school. Track 2 aligns the scripts with the real queries.
 */

const SCHOOL_A = fx("schools", LABELS.schoolA).id;
const SCHOOL_B = fx("schools", LABELS.schoolB).id;

/** The fixture rows of one entity, without their labels. */
function rowsOf(entity) {
  return rows(entity).map(({ label: _label, ...rest }) => rest);
}

/** The live seats of one person in one school. */
function liveSeatsOf(personLabel, schoolLabel) {
  const person = fx("people", personLabel);
  const school = fx("schools", schoolLabel);
  return rowsOf("licence_seats").filter(
    (seat) =>
      seat.person_id === person.id && seat.school_id === school.id && seat.released_at === null,
  );
}

/** Runs `addMembership` over one person, one school and one list of memberships. */
async function add(input, { person, school, memberships = [] } = {}) {
  const db = membershipWriteDb({ writer: "add", person, school, memberships });
  const result = await addMembership({
    db,
    actor: actorOf(LABELS.schoolA),
    input,
  });
  return { result, db };
}

/** Runs `removeMembership` over one membership row. */
async function remove(input, { membership, memberships = [], seats = [] } = {}) {
  const db = membershipWriteDb({ writer: "remove", membership, memberships, seats });
  const result = await removeMembership({
    db,
    actor: actorOf(LABELS.schoolA),
    input,
  });
  return { result, db };
}

describe("overlapping rows of one person (REL-5)", () => {
  it("REL-5: rows of one person, school, program and role never overlap (sc_41)", async () => {
    // The first row is open-ended. The second row of the pair starts inside it.
    const person = scenarioRow("people", LABELS.studentRel5);
    const first = scenarioRow("memberships", "fx-mem-rel5-first");
    const second = scenarioRow("memberships", "fx-mem-rel5-second");
    const { result, db } = await add(
      {
        person_id: person.id,
        school_id: second.school_id,
        program: second.program,
        role: second.role,
        starts_on: second.starts_on,
        ends_on: second.ends_on,
      },
      { person, school: row("schools", LABELS.schoolA), memberships: [first] },
    );

    expect(scenario("sc_41_membership_dates_overlap").result).toBe("denied");
    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("membership_overlap");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("REL-5: a row of another program key never overlaps an all-programs row", async () => {
    const person = scenarioRow("people", LABELS.studentRel5);
    const { result } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: "math",
        role: "STUDENT",
        starts_on: "2026-06-01",
        ends_on: null,
      },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [scenarioRow("memberships", "fx-mem-rel5-first")],
      },
    );

    expect(result.reason).not.toBe("membership_overlap");
  });

  it("REL-5: a row that starts on the day that another row ends overlaps it, because both ends count", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const ended = { ...row("memberships", "fx-mem-a2-old"), ends_on: "2026-11-20" };
    const { result } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: null,
        role: "STUDENT",
        starts_on: "2026-11-20",
        ends_on: null,
      },
      { person, school: row("schools", LABELS.schoolA), memberships: [ended] },
    );

    expect(result.reason).toBe("membership_overlap");
  });

  it("REL-5: a row that starts after another row ends never overlaps it", async () => {
    const person = row("people", LABELS.teacherARevoked);
    const { result } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: null,
        role: "TEACHER",
        starts_on: "2026-11-21",
        ends_on: null,
      },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [row("memberships", "fx-mem-a5-teacher-revoked")],
      },
    );

    expect(result.reason).not.toBe("membership_overlap");
  });
});

describe("a student in two schools (REL-6, MEM-5)", () => {
  it("REL-6: a second live STUDENT school is refused (sc_42)", async () => {
    const person = scenarioRow("people", LABELS.studentRel6One);
    const { result, db } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_B,
        program: null,
        role: "STUDENT",
        starts_on: "2026-05-04",
        ends_on: null,
      },
      {
        person,
        school: row("schools", LABELS.schoolB),
        memberships: [scenarioRow("memberships", "fx-mem-rel6-1-school-a")],
      },
    );

    expect(scenario("sc_42_student_two_schools").result).toBe("denied");
    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("student_in_two_schools");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("MEM-5: a STUDENT row and an overlapping TEACHER row of one person are refused (sc_43)", async () => {
    const person = scenarioRow("people", LABELS.studentRel6Two);
    const { result, db } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: null,
        role: "TEACHER",
        starts_on: "2026-05-04",
        ends_on: null,
      },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [scenarioRow("memberships", "fx-mem-rel6-2-student")],
      },
    );

    expect(scenario("sc_43_student_and_staff_role").result).toBe("denied");
    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("student_and_staff_overlap");
    expect(insertedRows(db)).toHaveLength(0);
  });
});

describe("the invariant of MEM-5 and the boundary days (REL-6, X2, X3)", () => {
  const STUDENT_ADD = (school, starts_on, program = null) => ({
    person_id: "",
    school_id: school,
    program,
    role: "STUDENT",
    starts_on,
    ends_on: null,
  });

  it("REL-6: a STUDENT row beside a live all-programs ADMIN row of the same person is refused (F-17, X3)", async () => {
    const person = row("people", LABELS.adminATeacherA);
    const { result, db } = await add(
      { ...STUDENT_ADD(SCHOOL_A, "2026-12-10"), person_id: person.id },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [row("memberships", "fx-mem-a4-admin-a")],
      },
    );

    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("student_and_staff_overlap");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("REL-6: a STUDENT row in school A beside a live ADMIN row in school B is refused, in any school (X3)", async () => {
    const person = row("people", LABELS.teacherAAdminB);
    const { result } = await add(
      { ...STUDENT_ADD(SCHOOL_A, "2026-12-10"), person_id: person.id },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [
          row("memberships", "fx-mem-a3-teacher-a"),
          row("memberships", "fx-mem-a3-admin-b"),
        ],
      },
    );

    expect(result.reason).toBe("student_and_staff_overlap");
  });

  it("MEM-5: parallel STUDENT rows of one school with two program keys are accepted", async () => {
    const person = row("people", LABELS.studentA6);
    const { result, db } = await add(
      { ...STUDENT_ADD(SCHOOL_A, "2026-12-10", "math"), person_id: person.id },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [row("memberships", "fx-mem-a6-all")],
      },
    );

    directoryMembershipAddResultSchema.parse(result);
    expect(insertedRows(db).find((value) => value.program === "math")).toMatchObject({
      role: "STUDENT",
      school_id: SCHOOL_A,
    });
  });

  it("MEM-5: a TEACHER row beside a live ADMIN row of the same person is accepted", async () => {
    const person = row("people", LABELS.adminATeacherA);
    const { result } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: "science",
        role: "TEACHER",
        starts_on: "2026-12-10",
        ends_on: null,
      },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [row("memberships", "fx-mem-a4-admin-a")],
      },
    );

    directoryMembershipAddResultSchema.parse(result);
  });

  it("MEM-5: a STUDENT row beside a revoked or ended staff row is accepted, because both constraints ignore them", async () => {
    const person = row("people", LABELS.teacherARevoked);
    const revoked = row("memberships", "fx-mem-a5-teacher-revoked");
    const { result } = await add(
      { ...STUDENT_ADD(SCHOOL_A, "2026-12-10"), person_id: person.id },
      { person, school: row("schools", LABELS.schoolA), memberships: [revoked] },
    );

    directoryMembershipAddResultSchema.parse(result);
  });

  it.each([
    ["the second school starts on the day after the first ends", "2026-12-10", "ok"],
    ["the second school starts on the day that the first ends", "2026-12-09", "student_in_two_schools"],
  ])("REL-6: a STUDENT row of two schools, %s (X2)", async (_name, startsOn, expected) => {
    const person = row("people", LABELS.studentA1);
    const endedInA = { ...row("memberships", "fx-mem-a1-all"), ends_on: "2026-12-09" };
    const { result } = await add(
      { ...STUDENT_ADD(SCHOOL_B, startsOn), person_id: person.id },
      { person, school: row("schools", LABELS.schoolB), memberships: [endedInA] },
    );

    if (expected === "ok") {
      directoryMembershipAddResultSchema.parse(result);
    } else {
      expect(result.reason).toBe(expected);
    }
  });

  it("REL-5: a row of one program that starts the day after the row of that program ends is accepted", async () => {
    const person = row("people", LABELS.studentA6);
    const { result } = await add(
      { ...STUDENT_ADD(SCHOOL_A, "2026-12-10", "science"), person_id: person.id },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [{ ...row("memberships", "fx-mem-a6-all"), program: "science", ends_on: "2026-12-09" }],
      },
    );

    directoryMembershipAddResultSchema.parse(result);
  });
});

describe("the status of the person and of the school", () => {
  it("MEM-5: an inactive person is refused", async () => {
    const person = { ...row("people", LABELS.studentA6), status: "archived" };
    const { result } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: null,
        role: "STUDENT",
        starts_on: "2027-01-01",
        ends_on: null,
      },
      { person, school: row("schools", LABELS.schoolA) },
    );

    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("person_inactive");
  });

  it("MEM-5: an inactive school is refused", async () => {
    const person = row("people", LABELS.studentA6);
    const { result } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: null,
        role: "STUDENT",
        starts_on: "2027-01-01",
        ends_on: null,
      },
      { person, school: { ...row("schools", LABELS.schoolA), status: "suspended" } },
    );

    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("school_inactive");
  });

  it("MEM-5: a live membership is added and the result parses", async () => {
    const person = row("people", LABELS.teacherARevoked);
    const { result, db } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: null,
        role: "TEACHER",
        starts_on: "2026-11-21",
        ends_on: null,
      },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [row("memberships", "fx-mem-a5-teacher-revoked")],
      },
    );

    directoryMembershipAddResultSchema.parse(result);
    expect(result).toMatchObject({ person_id: person.id, school_id: SCHOOL_A });
    const added = insertedRows(db).find((value) => value.person_id === person.id);
    expect(added).toMatchObject({ person_id: person.id, role: "TEACHER" });
  });
});

describe("a removal of one program (MEM-6)", () => {
  it("MEM-6: a program removal ends an all-programs row at the day before D and adds the other programs from D", async () => {
    const membership = row("memberships", "fx-mem-a1-all");
    const { result, db } = await remove(
      { membership_id: membership.id, program: "math", day: "2026-11-01", reason: null },
      { membership, memberships: [membership] },
    );

    directoryMembershipRemoveResultSchema.parse(result);
    expect(result.ended_on).toBe("2026-10-31");
    const ended = updatedRows(db).find((value) => String(value.ends_on ?? "") !== "");
    expect(ended).toMatchObject({ ends_on: "2026-10-31" });
    const added = insertedRows(db).filter((value) => value.role === "STUDENT");
    expect(new Set(added.map((value) => value.program))).toEqual(
      new Set(DIRECTORY_PROGRAMS.filter((program) => program !== "math")),
    );
    for (const value of added) {
      expect(value.starts_on).toBe("2026-11-01");
    }
  });

  it("MEM-6: a removal of the whole row ends it at the day before D and adds no row", async () => {
    const membership = row("memberships", "fx-mem-a6-all");
    const { result, db } = await remove(
      { membership_id: membership.id, program: null, day: "2026-11-01", reason: "left" },
      { membership, memberships: [membership] },
    );

    directoryMembershipRemoveResultSchema.parse(result);
    expect(result.ended_on).toBe("2026-10-31");
    expect(result.added_membership_ids).toHaveLength(0);
    expect(insertedRows(db).filter((value) => value.role !== undefined)).toHaveLength(0);
  });

  it("MEM-6: a removal of an unknown row is refused with membership_not_found", async () => {
    const { result } = await remove({
      membership_id: "00000000-0000-4000-8000-000000009999",
      program: null,
      day: "2026-11-01",
      reason: null,
    });

    directoryMembershipRemoveRefusalSchema.parse(result);
    expect(result.reason).toBe("membership_not_found");
  });

  it("MEM-6: a removal of a program that the row does not hold is refused", async () => {
    // The row of the fixture is revoked later. The revoke time is cleared, so
    // the test holds one reason only.
    const membership = {
      ...row("memberships", "fx-mem-b3-admin-reading-revoked"),
      revoked_at: null,
    };
    const { result } = await remove(
      { membership_id: membership.id, program: "math", day: "2026-11-01", reason: null },
      { membership, memberships: [membership] },
    );

    directoryMembershipRemoveRefusalSchema.parse(result);
    expect(result.reason).toBe("program_not_in_membership");
  });

  it("MEM-6: a removal of a row that is not live is refused with membership_not_live", async () => {
    const membership = row("memberships", "fx-mem-b2-all");
    const { result } = await remove(
      { membership_id: membership.id, program: null, day: "2026-11-01", reason: null },
      { membership, memberships: [membership] },
    );

    directoryMembershipRemoveRefusalSchema.parse(result);
    expect(result.reason).toBe("membership_not_live");
  });
});

describe("the seats of a removed membership (SEAT-4)", () => {
  it("SEAT-4: the last STUDENT row of a subject releases the seat of the person", async () => {
    const membership = row("memberships", "fx-mem-a6-all");
    const seats = liveSeatsOf(LABELS.studentA6, LABELS.schoolA);
    const { result, db } = await remove(
      { membership_id: membership.id, program: null, day: "2026-11-01", reason: "left" },
      { membership, memberships: [membership], seats },
    );

    directoryMembershipRemoveResultSchema.parse(result);
    expect(result.released_seat_ids).toHaveLength(seats.length);
    const released = updatedRows(db).find((value) => value.released_at !== undefined);
    expect(released).toMatchObject({ released_at: expect.any(String) });
  });

  it("SEAT-4/MEM-6: a removal writes one audit row for the membership and one for each released seat", async () => {
    const membership = row("memberships", "fx-mem-a6-all");
    const seats = liveSeatsOf(LABELS.studentA6, LABELS.schoolA);
    const { db } = await remove(
      { membership_id: membership.id, program: null, day: "2026-11-01", reason: "left" },
      { membership, memberships: [membership], seats },
    );

    const audits = auditRows(db);
    expect(audits.filter((audit) => audit.target_id === membership.id)).toHaveLength(1);
    expect(audits).toHaveLength(1 + seats.length);
    expect(audits[0]).toMatchObject({ school_id: SCHOOL_A });
  });
});

describe("a removal that keeps or releases the seat by subject (SEAT-4, MEM-6)", () => {
  const A1 = LABELS.studentA1;
  const DAY = "2026-11-01";

  /** The live seats of person A1 by subject: english, science and math (the fixture). */
  const seatOf = (subject) =>
    liveSeatsOf(A1, LABELS.schoolA).find((seat) => seat.subject === subject);

  /** One STUDENT row of person A1 for one program, in school A. */
  const studentRow = (program, id) => ({
    ...row("memberships", "fx-mem-a1-all"),
    id,
    program,
  });
  const PRIMARY = studentRow("primary", "00000000-0000-4000-8000-0000000b0001");
  const READING = studentRow("reading", "00000000-0000-4000-8000-0000000b0002");

  /** Removes the whole program row `membership` of A1, with the other rows as given. */
  async function removeRow(membership, memberships, seats) {
    const { result, db } = await remove(
      { membership_id: membership.id, program: membership.program, day: DAY, reason: "left" },
      { membership, memberships, seats },
    );
    directoryMembershipRemoveResultSchema.parse(result);
    return { result, db };
  }

  it("SEAT-4: ending one English program row keeps the English seat (F-16, the remove-only-one test)", async () => {
    const english = seatOf("english");
    const { result, db } = await removeRow(PRIMARY, [PRIMARY, READING], [english]);

    expect(english).toBeDefined();
    expect(result.released_seat_ids).toEqual([]);
    expect(updatedRows(db).filter((value) => value.released_at !== undefined)).toHaveLength(0);
  });

  it("SEAT-4: ending the last English row releases the English seat in the same transaction", async () => {
    const english = seatOf("english");
    const { result, db } = await removeRow(READING, [READING], [english]);

    expect(result.released_seat_ids).toEqual([english.id]);
    expect(updatedRows(db).some((value) => value.released_at !== undefined)).toBe(true);
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(auditRows(db).some((audit) => audit.target_id === english.id)).toBe(true);
  });

  it("SEAT-4: an all-programs STUDENT row covers every subject, so ending one program row keeps the seat", async () => {
    const english = seatOf("english");
    const all = { ...row("memberships", "fx-mem-a1-all"), id: "00000000-0000-4000-8000-0000000b0003" };
    const { result } = await removeRow(PRIMARY, [PRIMARY, all], [english]);

    expect(result.released_seat_ids).toEqual([]);
  });

  it("SEAT-4: ending the Math program row releases the Math seat and keeps the English seat", async () => {
    const math = seatOf("math");
    const english = seatOf("english");
    const MATH_ROW = studentRow("math", "00000000-0000-4000-8000-0000000b0004");
    const { result } = await removeRow(MATH_ROW, [MATH_ROW, READING], [english, math]);

    expect(result.released_seat_ids).toEqual([math.id]);
  });

  it("MEM-6/SEAT-4: removing Math from an all-programs row ends it, adds the other programs and releases only the Math seat", async () => {
    const all = row("memberships", "fx-mem-a1-all");
    const math = seatOf("math");
    const english = seatOf("english");
    const { result, db } = await remove(
      { membership_id: all.id, program: "math", day: DAY, reason: null },
      { membership: all, memberships: [all], seats: [english, math] },
    );

    directoryMembershipRemoveResultSchema.parse(result);
    expect(result.ended_on).toBe("2026-10-31");
    expect(result.released_seat_ids).toEqual([math.id]);
    const added = insertedRows(db).filter((value) => value.role === "STUDENT");
    expect(added.map((value) => value.program)).not.toContain("math");
    expect(added.length).toBeGreaterThan(0);
  });
});
