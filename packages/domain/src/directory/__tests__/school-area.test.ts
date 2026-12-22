/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { describe, expect, it } from "vitest";
import { directorySchoolAreaDecisionSchema } from "@reading-advantage/types/directory";
import { checkSchoolArea } from "../index.js";
import { NOW, row, schoolAreaDb } from "./fixtures/directory-db.js";
import { LABELS, fx } from "./fixtures/load-fixture.js";

/**
 * The school area check of the console (ACC-8, DSH-6).
 *
 * The console opens the school area of one school to a live `ADMIN` or
 * `TEACHER` of that school. The area needs no licence and no seat. The
 * function ignores the program key of the row (Q21).
 *
 * The mocked database answers the reads in the order that red-tests.md lists:
 * the person, the school, then the memberships of the person in that school.
 * Track 2 aligns the scripts with the real queries.
 */

const SCHOOL_A = fx("schools", LABELS.schoolA).id;
const SCHOOL_B = fx("schools", LABELS.schoolB).id;

/** Runs `checkSchoolArea` over one script of reads. */
async function check({ person, school, memberships = [], at = NOW }) {
  const db = schoolAreaDb({ person, school, memberships });
  const decision = await checkSchoolArea({
    db,
    input: {
      person_id: person.id,
      school_id: school.id,
      evaluated_at: at.toISOString(),
    },
  });
  return { decision, db };
}

describe("the school area of a staff member (ACC-8)", () => {
  it("ACC-8: a live TEACHER row opens the area", async () => {
    const { decision } = await check({
      person: row("people", LABELS.teacherAAdminB),
      school: row("schools", LABELS.schoolA),
      memberships: [row("memberships", "fx-mem-a3-teacher-a")],
    });

    directorySchoolAreaDecisionSchema.parse(decision);
    expect(decision).toMatchObject({
      allowed: true,
      role: "TEACHER",
      reason: "allowed",
      school_id: SCHOOL_A,
    });
  });

  it("ACC-8: a live ADMIN row opens the area and names the role ADMIN", async () => {
    const { decision } = await check({
      person: row("people", LABELS.adminATeacherA),
      school: row("schools", LABELS.schoolA),
      memberships: [row("memberships", "fx-mem-a4-admin-a")],
    });

    expect(decision).toMatchObject({ allowed: true, role: "ADMIN" });
  });

  it("ACC-8: the area opens even when the licence of the school has ended", async () => {
    const licence = fx("licences", LABELS.licenceMathBExpired);
    const { decision } = await check({
      person: row("people", LABELS.teacherBAdminRevoked),
      school: row("schools", LABELS.schoolB),
      memberships: [row("memberships", "fx-mem-b3-teacher-all")],
    });

    expect(licence.status).toBe("expired");
    expect(decision).toMatchObject({ allowed: true, role: "TEACHER" });
  });

  it("ACC-8: the check reads the person, the school and the memberships, and no licence", async () => {
    const { db } = await check({
      person: row("people", LABELS.teacherAAdminB),
      school: row("schools", LABELS.schoolA),
      memberships: [row("memberships", "fx-mem-a3-teacher-a")],
    });

    expect(db.select).toHaveBeenCalledTimes(3);
  });

  it("ACC-8: the program key of the row is ignored, so a program row opens the area (Q21)", async () => {
    const { decision } = await check({
      person: row("people", LABELS.teacherBAdminRevoked),
      school: row("schools", LABELS.schoolB),
      memberships: [row("memberships", "fx-mem-b3-admin-reading-revoked")],
      at: new Date("2026-12-01T03:00:00+07:00"),
    });

    expect(decision).toMatchObject({ allowed: true, role: "ADMIN" });
  });
});

describe("the school area refuses (ACC-8)", () => {
  it("ACC-8: a revoked row refuses with membership_revoked", async () => {
    const { decision } = await check({
      person: row("people", LABELS.teacherARevoked),
      school: row("schools", LABELS.schoolA),
      // The row of the fixture ends on the day of the revoke. The end day is
      // cleared, so the test holds one reason only.
      memberships: [{ ...row("memberships", "fx-mem-a5-teacher-revoked"), ends_on: null }],
    });

    directorySchoolAreaDecisionSchema.parse(decision);
    expect(decision).toMatchObject({
      allowed: false,
      role: null,
      reason: "membership_revoked",
    });
  });

  it("ACC-8: an ended row refuses with membership_ended", async () => {
    const { decision } = await check({
      person: row("people", LABELS.studentA2Transferred),
      school: row("schools", LABELS.schoolA),
      memberships: [row("memberships", "fx-mem-a2-old")],
    });

    expect(decision).toMatchObject({
      allowed: false,
      role: null,
      reason: "membership_ended",
    });
  });

  it("ACC-8: a student with no staff row refuses with membership_missing", async () => {
    const { decision } = await check({
      person: row("people", LABELS.studentA6),
      school: row("schools", LABELS.schoolA),
      memberships: [row("memberships", "fx-mem-a6-all")],
    });

    expect(decision).toMatchObject({
      allowed: false,
      role: null,
      reason: "membership_missing",
    });
  });

  it("DSH-6: a staff member of another school gets no row of this school", async () => {
    const { decision } = await check({
      person: row("people", LABELS.teacherAAdminB),
      school: row("schools", LABELS.schoolB),
      memberships: [],
    });

    expect(decision).toMatchObject({
      allowed: false,
      school_id: SCHOOL_B,
      reason: "membership_missing",
    });
  });

  it("ACC-8: an inactive person refuses with person_inactive", async () => {
    const { decision } = await check({
      person: { ...row("people", LABELS.teacherAAdminB), status: "archived" },
      school: row("schools", LABELS.schoolA),
      memberships: [row("memberships", "fx-mem-a3-teacher-a")],
    });

    expect(decision).toMatchObject({ allowed: false, role: null, reason: "person_inactive" });
  });

  it("ACC-8: an inactive school refuses with school_inactive", async () => {
    const { decision } = await check({
      person: row("people", LABELS.teacherAAdminB),
      school: { ...row("schools", LABELS.schoolA), status: "suspended" },
      memberships: [row("memberships", "fx-mem-a3-teacher-a")],
    });

    expect(decision).toMatchObject({ allowed: false, role: null, reason: "school_inactive" });
  });
});
