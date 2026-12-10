/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the modules under test do not exist until track 2 (red-tests.md).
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
 * `addMembership` reads the person, the school, then the memberships of the
 * person. `removeMembership` reads the membership row, then the memberships
 * of the person in the school, then the live seats of the person in the
 * school. Track 2 aligns the scripts with the real queries.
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
  const db = membershipWriteDb({ person, school, memberships });
  const result = await addMembership({
    db,
    actor: actorOf(LABELS.schoolA),
    input,
  });
  return { result, db };
}

/** Runs `removeMembership` over one membership row. */
async function remove(input, { membership, memberships = [], seats = [] } = {}) {
  const db = membershipWriteDb({ membership, memberships, seats });
  const result = await removeMembership({
    db,
    actor: actorOf(LABELS.schoolA),
    input,
  });
  return { result, db };
}

describe("overlapping rows of one person (REL-5)", () => {
  it("REL-5: rows of one person, school, program and role never overlap (sc_41)", async () => {
    const person = row("people", LABELS.studentRel5);
    const { result, db } = await add(
      {
        person_id: person.id,
        school_id: SCHOOL_A,
        program: null,
        role: "STUDENT",
        starts_on: "2026-06-01",
        ends_on: null,
      },
      {
        person,
        school: row("schools", LABELS.schoolA),
        memberships: [
          row("memberships", "fx-mem-rel5-first"),
          row("memberships", "fx-mem-rel5-second"),
        ],
      },
    );

    expect(scenario("sc_41_membership_dates_overlap").result).toBe("denied");
    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("membership_overlap");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("REL-5: a row of another program key never overlaps a row of an all-programs row", async () => {
    const person = row("people", LABELS.studentRel5);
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
        memberships: [
          row("memberships", "fx-mem-rel5-first"),
          row("memberships", "fx-mem-rel5-second"),
        ],
      },
    );

    expect(result.reason).not.toBe("membership_overlap");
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
    const person = row("people", LABELS.studentRel6One);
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
        memberships: [row("memberships", "fx-mem-rel6-1-school-a")],
      },
    );

    expect(scenario("sc_42_student_two_schools").result).toBe("denied");
    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("student_in_two_schools");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("MEM-5: a STUDENT row and an overlapping TEACHER row of one person are refused (sc_43)", async () => {
    const person = row("people", LABELS.studentRel6Two);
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
        memberships: [row("memberships", "fx-mem-rel6-2-student")],
      },
    );

    expect(scenario("sc_43_student_and_staff_role").result).toBe("denied");
    directoryMembershipAddRefusalSchema.parse(result);
    expect(result.reason).toBe("student_and_staff_overlap");
    expect(insertedRows(db)).toHaveLength(0);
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
    const added = insertedRows(db).filter((value) => value.program !== null);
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
    expect(insertedRows(db)).toHaveLength(0);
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

  it("SEAT-4: a removal writes one audit row", async () => {
    const membership = row("memberships", "fx-mem-a6-all");
    const { db } = await remove(
      { membership_id: membership.id, program: null, day: "2026-11-01", reason: "left" },
      { membership, memberships: [membership], seats: liveSeatsOf(LABELS.studentA6, LABELS.schoolA) },
    );

    const audits = auditRows(db);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ school_id: SCHOOL_A });
  });
});
