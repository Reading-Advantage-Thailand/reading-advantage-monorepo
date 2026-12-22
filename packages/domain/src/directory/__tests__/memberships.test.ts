/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { describe, expect, it } from "vitest";
import { directoryAccessDecisionSchema } from "@reading-advantage/types/directory";
import { checkAccess } from "../index.js";
import {
  NOW,
  accessDb,
  accessInput,
  accessRow,
  membershipsOf,
} from "./fixtures/directory-db.js";
import { LABELS, fx, scenario } from "./fixtures/load-fixture.js";

/**
 * Runs `checkAccess` and parses the decision (CON-2).
 * @param row The row of the one read query.
 * @param labels The person label, the school label and the program.
 * @param at The request instant.
 * @returns The parsed decision.
 */
async function decide(row, [person, school, program], at = NOW) {
  const decision = await checkAccess({
    db: accessDb(row),
    input: accessInput(person, school, program, at),
  });
  return directoryAccessDecisionSchema.parse(decision);
}

/** Builds a membership row for the person in the school, with changed fields. */
function member(base, changes) {
  return { ...base, ...changes };
}

describe("admin scope by membership (MEM-1, ACC-5, MOD-6)", () => {
  it("MEM-1: the teacher of school A has no admin role in school A (sc_04)", async () => {
    const decision = await decide(accessRow(LABELS.teacherAAdminB, LABELS.schoolA), [
      LABELS.teacherAAdminB,
      LABELS.schoolA,
      "reading",
    ]);
    expect(scenario("sc_04_not_admin_in_school_a").result).toBe("denied");
    expect(decision.role).toBe("TEACHER");
  });

  it("ACC-5: the same person is ADMIN in school B, so the role follows the active school (sc_03)", async () => {
    const decision = await decide(accessRow(LABELS.teacherAAdminB, LABELS.schoolB), [
      LABELS.teacherAAdminB,
      LABELS.schoolB,
      "reading",
    ]);
    expect(scenario("sc_03_teacher_and_admin").rule_ids).toEqual(
      expect.arrayContaining(["ACC-5", "MOD-6"]),
    );
    expect(decision).toMatchObject({
      allowed: true,
      role: "ADMIN",
      school_id: fx("schools", LABELS.schoolB).id,
    });
  });

  it("MEM-1: rows of another school never count when the query returns every membership of the person", async () => {
    const decision = await decide(
      accessRow(LABELS.teacherAAdminB, LABELS.schoolA, {
        memberships: membershipsOf(LABELS.teacherAAdminB),
      }),
      [LABELS.teacherAAdminB, LABELS.schoolA, "reading"],
    );
    expect(decision.role).toBe("TEACHER");
  });

  it("MEM-1: an ADMIN row of school B gives no access in school A when school A has no row", async () => {
    const decision = await decide(
      accessRow(LABELS.teacherAAdminB, LABELS.schoolA, {
        memberships: membershipsOf(LABELS.teacherAAdminB, LABELS.schoolB),
      }),
      [LABELS.teacherAAdminB, LABELS.schoolA, "reading"],
    );
    expect(decision).toMatchObject({ allowed: false, reason: "membership_missing" });
  });
});

describe("program row and all-programs row (MEM-2)", () => {
  const labels = (program) => [LABELS.teacherBAdminRevoked, LABELS.schoolB, program];

  it("MEM-2: a live program row wins over the all-programs row (sc_38)", async () => {
    const decision = await decide(accessRow(LABELS.teacherBAdminRevoked, LABELS.schoolB), labels("reading"));
    expect(scenario("sc_38_future_revoke_live").result).toBe("allowed");
    expect(decision).toMatchObject({ allowed: true, role: "ADMIN" });
  });

  it("MEM-2: a revoked program row never blocks the all-programs row (sc_39, sc_45)", async () => {
    const decision = await decide(
      accessRow(LABELS.teacherBAdminRevoked, LABELS.schoolB),
      labels("reading"),
      new Date("2026-12-16T10:00:00+07:00"),
    );
    expect(scenario("sc_45_all_programs_fallback").result).toBe("allowed");
    expect(decision).toMatchObject({ allowed: true, role: "TEACHER" });
  });

  it("MEM-2: an ended program row never blocks the all-programs row", async () => {
    const base = membershipsOf(LABELS.teacherBAdminRevoked, LABELS.schoolB);
    const rows = base.map((row) =>
      row.program === "reading" ? member(row, { revoked_at: null, ends_on: "2026-12-09" }) : row,
    );
    const decision = await decide(
      accessRow(LABELS.teacherBAdminRevoked, LABELS.schoolB, { memberships: rows }),
      labels("reading"),
    );
    expect(decision).toMatchObject({ allowed: true, role: "TEACHER" });
  });

  it("MEM-2: a program with no program row takes the all-programs row", async () => {
    const decision = await decide(accessRow(LABELS.teacherBAdminRevoked, LABELS.schoolB), labels("primary"));
    expect(decision).toMatchObject({ allowed: true, role: "TEACHER" });
  });
});

describe("overlap and precedence (MEM-5)", () => {
  it("MEM-5: overlapping TEACHER and ADMIN rows at the same specificity give ADMIN (sc_44)", async () => {
    const decision = await decide(accessRow(LABELS.adminATeacherA, LABELS.schoolA), [
      LABELS.adminATeacherA,
      LABELS.schoolA,
      "reading",
    ]);
    expect(scenario("sc_44_admin_precedence").result).toBe("allowed");
    expect(decision.role).toBe("ADMIN");
  });

  it("MEM-5: parallel STUDENT rows of one school give each program its own row (the invariant allows them)", async () => {
    const student = membershipsOf(LABELS.studentA1, LABELS.schoolA)[0];
    const rows = [
      member(student, { id: "00000000-0000-4000-8000-0000000ffff1", program: "reading" }),
      member(student, { id: "00000000-0000-4000-8000-0000000ffff3", program: "primary" }),
    ];
    const reading = await decide(
      accessRow(LABELS.studentA1, LABELS.schoolA, { memberships: rows }),
      [LABELS.studentA1, LABELS.schoolA, "reading"],
    );
    const science = await decide(
      accessRow(LABELS.studentA1, LABELS.schoolA, { memberships: rows }),
      [LABELS.studentA1, LABELS.schoolA, "science"],
    );

    expect(reading).toMatchObject({ rule: "ACC-1", role: "STUDENT", allowed: true });
    expect(science).toMatchObject({ allowed: false, reason: "membership_missing" });
  });

  it("MEM-5: a program TEACHER row wins over an all-programs ADMIN row for that program (F-14)", async () => {
    const teacher = membershipsOf(LABELS.teacherAAdminB, LABELS.schoolA)[0];
    const rows = [
      member(teacher, { id: "00000000-0000-4000-8000-0000000ffff2", program: "science", role: "TEACHER" }),
      member(teacher, { id: "00000000-0000-4000-8000-0000000ffff4", program: null, role: "ADMIN" }),
    ];
    const science = await decide(
      accessRow(LABELS.teacherAAdminB, LABELS.schoolA, { memberships: rows, licences: [{ ...fx("licences", LABELS.licenceScienceA) }] }),
      [LABELS.teacherAAdminB, LABELS.schoolA, "science"],
    );
    const reading = await decide(
      accessRow(LABELS.teacherAAdminB, LABELS.schoolA, { memberships: rows }),
      [LABELS.teacherAAdminB, LABELS.schoolA, "reading"],
    );

    expect(science.role).toBe("TEACHER");
    expect(reading.role).toBe("ADMIN");
  });

  it("MEM-5: a program row of one role wins over an all-programs row of another role", async () => {
    const teacher = membershipsOf(LABELS.teacherAAdminB, LABELS.schoolA)[0];
    const rows = [
      member(teacher, { program: "science", role: "ADMIN" }),
      member(teacher, { id: "00000000-0000-4000-8000-0000000ffff2", program: null, role: "TEACHER" }),
    ];
    const decision = await decide(
      accessRow(LABELS.teacherAAdminB, LABELS.schoolA, { memberships: rows }),
      [LABELS.teacherAAdminB, LABELS.schoolA, "science"],
    );
    expect(decision.role).toBe("ADMIN");
  });

});
