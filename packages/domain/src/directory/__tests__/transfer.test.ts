/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { describe, expect, it } from "vitest";
import {
  directoryTransferRefusalSchema,
  directoryTransferResultSchema,
} from "@reading-advantage/types/directory";
import { transferPerson } from "../transfer.js";
import { insertedRows, row, systemActor, transferDb, updatedRows } from "./fixtures/directory-db.js";
import { LABELS, fx, rows, scenario } from "./fixtures/load-fixture.js";

/**
 * The transfer of one person between two schools (MEM-3, CLS-1, SYN-1).
 *
 * The module is `packages/domain/src/directory/transfer.ts` (spec 18.2).
 * The writer takes `{ db, actor, input }`. The actor of a transfer is a staff
 * member with the role `SYSTEM` or an `ADMIN` of both schools (Q19).
 *
 * The mocked database answers the reads in the order that red-tests.md lists:
 * the person, the live memberships of the old school, the live seats of the
 * old school, the classes that the person owns, then the licences of the new
 * school. Track 2 aligns the scripts with the real queries.
 */

const SCHOOL_A = fx("schools", LABELS.schoolA).id;
const SCHOOL_B = fx("schools", LABELS.schoolB).id;
const DAY = "2026-11-21";

/** The membership of the person in school A as it was before the transfer. */
function oldMembership() {
  return { ...row("memberships", "fx-mem-a2-old"), ends_on: null };
}

/** The seat of the person in school A as it was before the transfer. */
function oldSeat() {
  return { ...row("licence_seats", "fx-seat-a-eng-a2"), released_at: null };
}

/** The licences of school B. */
function licencesOfSchoolB() {
  return rows("licences")
    .filter((licence) => licence.school_id === SCHOOL_B)
    .map(({ label: _label, ...rest }) => rest);
}

/** Runs `transferPerson` over one script of reads. */
async function transfer(input, { person, memberships = [], seats = [], classes = [], licences = [] } = {}) {
  const db = transferDb({ person, memberships, seats, classes, licences });
  const result = await transferPerson({ db, actor: systemActor(), input });
  return { result, db };
}

describe("the rows of the transfer (MEM-3)", () => {
  it("MEM-3: the old rows end at the day before D and the new rows start at D (sc_09, sc_10)", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const { result, db } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [{ subject: "english", term_key: "2026-T2" }],
        reason: "moved",
      },
      {
        person,
        memberships: [oldMembership()],
        seats: [oldSeat()],
        licences: licencesOfSchoolB(),
      },
    );

    expect(scenario("sc_09_transfer_old_membership_ended").rule_ids).toContain("MEM-3");
    directoryTransferResultSchema.parse(result);
    expect(result.day).toBe(DAY);
    expect(result.ended_membership_ids).toHaveLength(1);
    expect(result.added_membership_ids).toHaveLength(1);
    const ended = updatedRows(db).find((value) => value.ends_on !== undefined);
    expect(ended).toMatchObject({ ends_on: "2026-11-20" });
    const added = insertedRows(db).find((value) => value.school_id === SCHOOL_B && value.role);
    expect(added).toMatchObject({ school_id: SCHOOL_B, starts_on: DAY, role: "STUDENT" });
  });

  it("MEM-3: the old seat is released and the new seat is assigned (sc_11)", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const { result, db } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [{ subject: "english", term_key: "2026-T2" }],
        reason: "moved",
      },
      {
        person,
        memberships: [oldMembership()],
        seats: [oldSeat()],
        licences: licencesOfSchoolB(),
      },
    );

    expect(scenario("sc_11_transfer_old_seat_released").rule_ids).toContain("SEAT-4");
    expect(result.released_seat_ids).toHaveLength(1);
    expect(result.assigned_seat_ids).toHaveLength(1);
    const released = updatedRows(db).find((value) => value.released_at !== undefined);
    expect(released).toMatchObject({ released_at: expect.any(String) });
    const assigned = insertedRows(db).find((value) => value.school_id === SCHOOL_B && value.licence_id);
    expect(assigned).toMatchObject({
      school_id: SCHOOL_B,
      licence_id: fx("licences", LABELS.licenceEnglishB).id,
    });
  });

  it("SEAT-4: the old seat is released before the new seat request of the same transaction (MEM-3)", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const { db } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [{ subject: "english", term_key: "2026-T2" }],
        reason: "moved",
      },
      {
        person,
        memberships: [oldMembership()],
        seats: [oldSeat()],
        licences: licencesOfSchoolB(),
      },
    );

    const set = db.update.mock.results[0].value.set;
    const releaseAt = set.mock.calls.findIndex((call) => call[0].released_at !== undefined);
    const values = db.insert.mock.results[0].value.values;
    const assignAt = values.mock.calls.findIndex(
      (call) => !Array.isArray(call[0]) && call[0].licence_id !== undefined,
    );
    expect(releaseAt).toBeGreaterThanOrEqual(0);
    expect(assignAt).toBeGreaterThanOrEqual(0);
    expect(set.mock.invocationCallOrder[releaseAt]).toBeLessThan(
      values.mock.invocationCallOrder[assignAt],
    );
  });

  it("SYN-1: the transfer raises the version of both schools", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const { result } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [{ subject: "english", term_key: "2026-T2" }],
        reason: "moved",
      },
      {
        person,
        memberships: [oldMembership()],
        seats: [oldSeat()],
        licences: licencesOfSchoolB(),
      },
    );

    expect(result.from_school_version).toBeGreaterThan(fx("schools", LABELS.schoolA).version);
    expect(result.to_school_version).toBeGreaterThan(fx("schools", LABELS.schoolB).version);
  });

  it("SYN-1: the transfer runs in one transaction and writes one audit row", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const { db } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [{ subject: "english", term_key: "2026-T2" }],
        reason: "moved",
      },
      {
        person,
        memberships: [oldMembership()],
        seats: [oldSeat()],
        licences: licencesOfSchoolB(),
      },
    );

    expect(db.transaction).toHaveBeenCalledTimes(1);
    const audits = insertedRows(db).filter((value) => String(value.action ?? "").includes("transfer"));
    expect(audits).toHaveLength(1);
  });
});

describe("a teacher with an open class (CLS-1)", () => {
  it("CLS-1: a person who owns a class that is not archived is refused", async () => {
    const person = row("people", LABELS.teacherAAdminB);
    const { result, db } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [],
        reason: "moved",
      },
      {
        person,
        memberships: [row("memberships", "fx-mem-a3-teacher-a")],
        classes: rows("classes")
          .filter((item) => item.teacher_id === person.id && item.archived === false)
          .map(({ label: _label, ...rest }) => rest),
      },
    );

    directoryTransferRefusalSchema.parse(result);
    expect(result.reason).toBe("owns_open_classes");
    expect(insertedRows(db)).toHaveLength(0);
    expect(updatedRows(db)).toHaveLength(0);
  });

  it("CLS-1: an archived class never blocks a transfer", async () => {
    const person = row("people", LABELS.teacherAAdminB);
    const { result } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [],
        reason: "moved",
      },
      {
        person,
        memberships: [row("memberships", "fx-mem-a3-teacher-a")],
        classes: rows("classes")
          .filter((item) => item.teacher_id === person.id)
          .map((item) => ({ ...item, archived: true }))
          .map(({ label: _label, ...rest }) => rest),
      },
    );

    expect(result.reason).not.toBe("owns_open_classes");
  });
});

describe("a refused seat of a transfer (SEAT-2)", () => {
  it("SEAT-2: one refused seat request fails the whole transfer and writes nothing", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const { result, db } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [{ subject: "zhongwen", term_key: "2026-T2" }],
        reason: "moved",
      },
      {
        person,
        memberships: [oldMembership()],
        seats: [oldSeat()],
        licences: licencesOfSchoolB(),
      },
    );

    directoryTransferRefusalSchema.parse(result);
    expect(result.reason).toBe("seat_refused");
    expect(result.seat_refusal).toMatchObject({ reason: "licence_missing" });
    expect(insertedRows(db)).toHaveLength(0);
    expect(updatedRows(db)).toHaveLength(0);
  });

  it("MEM-3: a person with no live row in the old school is refused with membership_missing", async () => {
    const person = row("people", LABELS.studentA2Transferred);
    const { result } = await transfer(
      {
        person_id: person.id,
        from_school_id: SCHOOL_A,
        to_school_id: SCHOOL_B,
        day: DAY,
        seats: [],
        reason: "moved",
      },
      { person, memberships: [] },
    );

    directoryTransferRefusalSchema.parse(result);
    expect(result.reason).toBe("membership_missing");
  });
});
