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
 * Runs `checkAccess` over one scripted read and parses the decision (CON-2).
 * @param row The row that the one read query returns.
 * @param labels The person label, the school label and the program.
 * @param at The request instant.
 * @returns The decision and the mocked database.
 */
async function decide(row, [person, school, program], at = NOW) {
  const db = accessDb(row);
  const decision = await checkAccess({ db, input: accessInput(person, school, program, at) });
  directoryAccessDecisionSchema.parse(decision);
  return { decision, db };
}

/** Builds the first membership row of the person with changed fields. */
function membership(personLabel, schoolLabel, changes) {
  return { ...membershipsOf(personLabel, schoolLabel)[0], ...changes };
}

describe("student access (ACC-1)", () => {
  it("ACC-1: a student with a live membership, a held seat and a live licence opens the program", async () => {
    const { decision, db } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA), [
      LABELS.studentA1,
      LABELS.schoolA,
      "reading",
    ]);

    expect(decision).toMatchObject({ allowed: true, rule: "ACC-1", reason: "allowed" });
    expect(decision.checks).toEqual({
      active: true,
      membership: true,
      seat: true,
      licence: true,
      term: true,
    });
    expect(db.select).toHaveBeenCalledTimes(1);
  });

  it("ACC-1: one directory read decides and the decision writes nothing", async () => {
    const { db } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA), [
      LABELS.studentA1,
      LABELS.schoolA,
      "science",
    ]);
    expect(db.select).toHaveBeenCalledTimes(1);
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("ACC-1: a student with no seat for the subject is denied (seat_missing)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentA6, LABELS.schoolA), [
      LABELS.studentA6,
      LABELS.schoolA,
      "reading",
    ]);
    expect(decision).toMatchObject({ allowed: false, reason: "seat_missing" });
  });

  it("ACC-1/ACC-6: a released seat denies the next request (sc_12)", async () => {
    const person = {
      ...fx("people", LABELS.studentA2Transferred),
      school_id: fx("schools", LABELS.schoolA).id,
    };
    const live = membership(LABELS.studentA2Transferred, LABELS.schoolA, { ends_on: null });
    const { decision } = await decide(
      accessRow(LABELS.studentA2Transferred, LABELS.schoolA, { person, memberships: [live] }),
      [LABELS.studentA2Transferred, LABELS.schoolA, "science"],
    );

    expect(scenario("sc_12_released_seat_grants_nothing").reason).toBe("seat_released");
    expect(decision).toMatchObject({ allowed: false, reason: "seat_released" });
  });

  it("ACC-1/ACC-9: no licence for the subject denies the student (sc_07)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA), [
      LABELS.studentA1,
      LABELS.schoolA,
      "zhongwen",
    ]);
    expect(decision.allowed).toBe(false);
    expect(decision.checks.licence).toBe(false);
    expect(decision.reason).toBe(scenario("sc_07_zhongwen_not_bought").reason);
  });

  it("ACC-1/ACC-9: the licence of another school gives no access (sc_08)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentB1, LABELS.schoolB), [
      LABELS.studentB1,
      LABELS.schoolB,
      "science",
    ]);
    expect(decision.allowed).toBe(false);
    expect(decision.checks.licence).toBe(false);
    expect(decision.reason).toBe(scenario("sc_08_science_only_in_school_a").reason);
  });

  it("ACC-1/ACC-9: an expired Math licence denies the student (sc_05)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentB5ExpiredMath, LABELS.schoolB), [
      LABELS.studentB5ExpiredMath,
      LABELS.schoolB,
      "math",
    ]);
    expect(decision.allowed).toBe(false);
    expect(decision.checks.licence === false || decision.checks.term === false).toBe(true);
    expect(decision.reason).toBe(scenario("sc_05_expired_math_licence").reason);
  });

  it.each(["suspended", "archived"])("ACC-1: a person with the status %s is denied", async (status) => {
    const { decision } = await decide(
      accessRow(LABELS.studentA1, LABELS.schoolA, {
        person: { ...fx("people", LABELS.studentA1), status },
      }),
      [LABELS.studentA1, LABELS.schoolA, "reading"],
    );
    expect(decision.allowed).toBe(false);
  });

  it.each(["suspended", "closed"])("ACC-1: a school with the status %s is denied", async (status) => {
    const { decision } = await decide(
      accessRow(LABELS.studentA1, LABELS.schoolA, {
        school: { ...fx("schools", LABELS.schoolA), status },
      }),
      [LABELS.studentA1, LABELS.schoolA, "reading"],
    );
    expect(decision.allowed).toBe(false);
  });
});

describe("transfer and seats (ACC-1, ACC-5, ACC-6, SEAT-5)", () => {
  it.each(["primary", "reading", "storytime", "games"])(
    "SEAT-5: the program %s uses the one English seat (Q9)",
    async (program) => {
      const { decision } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA), [
        LABELS.studentA1,
        LABELS.schoolA,
        program,
      ]);
      expect(decision).toMatchObject({ allowed: true, subject: "english" });
    },
  );

  it("ACC-6: the ended membership of a transferred student denies the old school (sc_09)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentA2Transferred, LABELS.schoolA), [
      LABELS.studentA2Transferred,
      LABELS.schoolA,
      "reading",
    ]);
    expect(decision).toMatchObject({ allowed: false, reason: "membership_ended" });
  });

  it("ACC-1: the new membership and the new seat open the new school (sc_10)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentA2Transferred, LABELS.schoolB), [
      LABELS.studentA2Transferred,
      LABELS.schoolB,
      "reading",
    ]);
    expect(scenario("sc_10_transfer_new_membership").result).toBe("allowed");
    expect(decision.allowed).toBe(true);
  });

  it("ACC-5: a person with no membership in the named school is denied (sc_26)", async () => {
    const { decision } = await decide(
      accessRow(LABELS.studentB1, LABELS.schoolA, { memberships: [], seats: [] }),
      [LABELS.studentB1, LABELS.schoolA, "reading"],
    );
    expect(decision).toMatchObject({ allowed: false, reason: "membership_missing" });
  });
});

describe("staff access (ACC-2, ACC-3, SEAT-3)", () => {
  it("ACC-2/SEAT-3: a teacher opens Reading on the school licence alone, with no seat (sc_22)", async () => {
    const { decision } = await decide(accessRow(LABELS.teacherAAdminB, LABELS.schoolA), [
      LABELS.teacherAAdminB,
      LABELS.schoolA,
      "reading",
    ]);

    expect(decision).toMatchObject({ allowed: true, rule: "ACC-2", seat_id: null, role: "TEACHER" });
    expect(decision.checks.seat).toBeNull();
  });

  it("ACC-2: a school admin opens a program on the licence of the school", async () => {
    const { decision } = await decide(accessRow(LABELS.adminATeacherA, LABELS.schoolA), [
      LABELS.adminATeacherA,
      LABELS.schoolA,
      "reading",
    ]);
    expect(decision).toMatchObject({ allowed: true, rule: "ACC-2" });
  });

  it("ACC-2: a teacher is denied when the school has no licence for the subject", async () => {
    const { decision } = await decide(accessRow(LABELS.teacherAAdminB, LABELS.schoolA), [
      LABELS.teacherAAdminB,
      LABELS.schoolA,
      "zhongwen",
    ]);
    expect(decision.allowed).toBe(false);
  });

  it("ACC-2: a teacher is denied when the licence of the subject has ended", async () => {
    const licences = [{ ...fx("licences", LABELS.licenceEnglishA), ends_on: "2026-12-09" }];
    const { decision } = await decide(accessRow(LABELS.teacherAAdminB, LABELS.schoolA, { licences }), [
      LABELS.teacherAAdminB,
      LABELS.schoolA,
      "reading",
    ]);
    expect(decision.allowed).toBe(false);
  });

  it("ACC-3: a denied decision holds a reason other than allowed", async () => {
    const { decision } = await decide(accessRow(LABELS.teacherARevoked, LABELS.schoolA), [
      LABELS.teacherARevoked,
      LABELS.schoolA,
      "reading",
    ]);
    expect(decision.allowed).toBe(false);
    expect(decision.reason).not.toBe("allowed");
  });
});

describe("revoked and ended rows (ACC-6)", () => {
  it("ACC-6: a revoked teacher membership is denied at the next request (sc_13)", async () => {
    const { decision } = await decide(accessRow(LABELS.teacherARevoked, LABELS.schoolA), [
      LABELS.teacherARevoked,
      LABELS.schoolA,
      "reading",
    ]);
    expect(scenario("sc_13_revoked_teacher").reason).toBe("membership_revoked");
    expect(decision).toMatchObject({ allowed: false, reason: "membership_revoked" });
  });

  it("ACC-6: a revoked teacher does not change the access of the students (sc_14)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA), [
      LABELS.studentA1,
      LABELS.schoolA,
      "reading",
    ]);
    expect(scenario("sc_14_revoked_role_keeps_students").result).toBe("allowed");
    expect(decision.allowed).toBe(true);
  });

  it("ACC-6: an ended licence denies at the next request (sc_35)", async () => {
    const { decision } = await decide(
      accessRow(LABELS.studentA1, LABELS.schoolA),
      [LABELS.studentA1, LABELS.schoolA, "math"],
      new Date("2026-12-11T03:00:00+07:00"),
    );
    expect(decision).toMatchObject({ allowed: false, reason: "licence_out_of_term" });
  });
});

describe("date bounds (ACC-7)", () => {
  /** A student row with a membership from 2026-12-01 to 2026-12-10, both days included. */
  function bounded(changes = {}) {
    return accessRow(LABELS.studentA1, LABELS.schoolA, {
      memberships: [
        membership(LABELS.studentA1, LABELS.schoolA, {
          starts_on: "2026-12-01",
          ends_on: "2026-12-10",
          ...changes,
        }),
      ],
    });
  }

  it.each([
    ["D equals starts_on", "2026-12-01T10:00:00+07:00", true],
    ["D equals ends_on", "2026-12-10T10:00:00+07:00", true],
    ["D is the day after ends_on", "2026-12-11T10:00:00+07:00", false],
    ["D is the day before starts_on", "2026-11-30T10:00:00+07:00", false],
  ])("ACC-7: membership, %s", async (_name, at, live) => {
    const { decision } = await decide(
      bounded(),
      [LABELS.studentA1, LABELS.schoolA, "reading"],
      new Date(at),
    );
    expect(decision.checks.membership).toBe(live);
  });

  it.each([
    ["at the request instant", 0, false],
    ["one second earlier", -1000, false],
    ["one second later", 1000, true],
  ])("ACC-7: membership revoked %s", async (_name, offsetMs, live) => {
    const at = new Date("2026-12-10T10:00:00+07:00");
    const revokedAt = new Date(at.getTime() + offsetMs).toISOString();
    const { decision } = await decide(
      bounded({ revoked_at: revokedAt }),
      [LABELS.studentA1, LABELS.schoolA, "reading"],
      at,
    );
    expect(decision.checks.membership).toBe(live);
  });

  it.each([
    ["D equals starts_on", "2026-07-01T10:00:00+07:00", true],
    ["D equals ends_on", "2026-12-31T10:00:00+07:00", true],
    ["D is one day after ends_on", "2027-01-01T10:00:00+07:00", false],
  ])("ACC-7: licence, %s", async (_name, at, live) => {
    const { decision } = await decide(
      accessRow(LABELS.studentA1, LABELS.schoolA),
      [LABELS.studentA1, LABELS.schoolA, "reading"],
      new Date(at),
    );
    expect(decision.checks.licence && decision.checks.term).toBe(live);
  });

  it("ACC-7: a licence is live on its end day and the seat has no date of its own (sc_34)", async () => {
    const { decision } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA), [
      LABELS.studentA1,
      LABELS.schoolA,
      "math",
    ]);
    expect(scenario("sc_34_licence_inclusive_end_day").result).toBe("allowed");
    expect(decision.allowed).toBe(true);
  });

  it.each(["expired", "cancelled"])("ACC-7: a licence with the status %s is not live", async (status) => {
    const licences = [{ ...fx("licences", LABELS.licenceEnglishA), status }];
    const { decision } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA, { licences }), [
      LABELS.studentA1,
      LABELS.schoolA,
      "reading",
    ]);
    expect(decision).toMatchObject({ allowed: false, reason: "licence_inactive" });
  });

  it("ACC-9: a licence with status expired and D after ends_on gives licence_inactive", async () => {
    const licences = [{ ...fx("licences", LABELS.licenceEnglishA), status: "expired", ends_on: "2026-12-09" }];
    const { decision } = await decide(accessRow(LABELS.studentA1, LABELS.schoolA, { licences }), [
      LABELS.studentA1,
      LABELS.schoolA,
      "reading",
    ]);
    expect(decision).toMatchObject({ allowed: false, reason: "licence_inactive" });
  });

  it("ACC-9: a licence with status active and D after ends_on gives licence_out_of_term, also for a teacher", async () => {
    const licences = [{ ...fx("licences", LABELS.licenceEnglishA), status: "active", ends_on: "2026-12-09" }];
    const student = await decide(accessRow(LABELS.studentA1, LABELS.schoolA, { licences }), [
      LABELS.studentA1,
      LABELS.schoolA,
      "reading",
    ]);
    const teacher = await decide(accessRow(LABELS.teacherAAdminB, LABELS.schoolA, { licences }), [
      LABELS.teacherAAdminB,
      LABELS.schoolA,
      "reading",
    ]);
    expect(student.decision).toMatchObject({ allowed: false, reason: "licence_out_of_term" });
    expect(teacher.decision).toMatchObject({ allowed: false, reason: "licence_out_of_term" });
  });

  it("ACC-7: a membership is live on its end day while the revoke time lies after the request (sc_36)", async () => {
    const at = new Date("2026-11-20T00:00:00+07:00");
    expect(scenario("sc_36_membership_inclusive_end_day").result).toBe("allowed");
    const { decision } = await decide(
      accessRow(LABELS.teacherARevoked, LABELS.schoolA, {
        memberships: [
          membership(LABELS.teacherARevoked, LABELS.schoolA, { revoked_at: "2026-11-20T10:00:00+07:00" }),
        ],
      }),
      [LABELS.teacherARevoked, LABELS.schoolA, "reading"],
      at,
    );
    expect(decision.checks.membership).toBe(true);
  });

  it("ACC-7: no membership is live on a gap day between two rows (sc_37)", async () => {
    const { decision } = await decide(
      accessRow("fx-person-b-2", LABELS.schoolB),
      ["fx-person-b-2", LABELS.schoolB, "reading"],
      new Date("2026-11-01T10:00:00+07:00"),
    );
    expect(scenario("sc_37_membership_gap").result).toBe("denied");
    expect(decision.checks.membership).toBe(false);
  });

  it("ACC-7: the day D is the Bangkok calendar day and not the UTC day", async () => {
    const labels = [LABELS.studentA1, LABELS.schoolA, "math"];
    const lastBangkokSecond = new Date("2026-12-10T23:59:59+07:00");
    const firstBangkokSecondOfNextDay = new Date("2026-12-10T17:00:00Z");

    const live = await decide(accessRow(LABELS.studentA1, LABELS.schoolA), labels, lastBangkokSecond);
    const gone = await decide(
      accessRow(LABELS.studentA1, LABELS.schoolA),
      labels,
      firstBangkokSecondOfNextDay,
    );

    expect(live.decision.allowed).toBe(true);
    expect(gone.decision.allowed).toBe(false);
  });
});
