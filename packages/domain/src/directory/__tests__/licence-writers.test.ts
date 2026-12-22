/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { describe, expect, it } from "vitest";
import {
  directoryLicenceRefusalSchema,
  directoryLicenceWriteResultSchema,
} from "@reading-advantage/types/directory";
import { changeLicence, createLicence } from "../licence-writers.js";
import { assignSeat } from "../index.js";
import {
  NOW,
  atInstant,
  auditRows,
  eligibleStudent,
  insertedRows,
  licenceCreateDb,
  licenceWriteDb,
  row,
  scenarioRow,
  seatDb,
  seatRequest,
  systemActor,
  updatedRows,
} from "./fixtures/directory-db.js";
import { LABELS, fx, fxScenarioOnly, rows, scenario } from "./fixtures/load-fixture.js";

/**
 * The licence writers of the directory (REL-3, REL-4, SYN-1).
 *
 * The module is `packages/domain/src/directory/licence-writers.ts` (spec 18.2).
 * The writers take `{ db, actor, input }`. The actor of a licence write is a
 * staff member with the role `SYSTEM` (Q19).
 *
 * The mocked database answers the reads in the order that red-tests.md lists:
 * `createLicence` reads the licences of the school once. `changeLicence` reads
 * the licence row, then the licences of the school, then the live seats of the
 * licence. Track 2 aligns the scripts with the real queries.
 */

const SCHOOL_A = fx("schools", LABELS.schoolA).id;
const MATH_A = row("licences", LABELS.licenceMathA);
const SCIENCE_A = row("licences", LABELS.licenceScienceA);

/** The live seats of one licence of the fixture. */
function liveSeatsOf(licence) {
  return rows("licence_seats")
    .filter((seat) => seat.licence_id === licence.id && seat.released_at === null)
    .map(({ label: _label, ...rest }) => rest);
}

/** The licences of school A of the fixture. */
function licencesOfSchoolA() {
  return rows("licences")
    .filter((licence) => licence.school_id === SCHOOL_A)
    .map(({ label: _label, ...rest }) => rest);
}

/** Runs `createLicence` over the licences of school A. */
async function create(input, licences = licencesOfSchoolA()) {
  const db = licenceCreateDb({ licences });
  const result = await createLicence({ db, actor: systemActor(), input });
  return { result, db };
}

/** Runs `changeLicence` over one licence of school A. */
async function change(input, { licence = null, licences = licencesOfSchoolA(), liveSeats = [] } = {}) {
  const db = licenceWriteDb({ licence, licences, liveSeats });
  const result = await changeLicence({ db, actor: systemActor(), input });
  return { result, db };
}

/** Runs `changeLicence` with the system clock fixed at the fixture instant. */
async function atInstantChange(input, options) {
  let outcome;
  await atInstant(NOW, async () => {
    outcome = await change(input, options);
  });
  return outcome;
}

describe("licence dates and terms (REL-3)", () => {
  it("REL-3: days that overlap a live licence of the school and subject are refused (sc_40)", async () => {
    // A conflict test names its rows: the pair of sc_40 is scenario-only, and the
    // default read of the licences of a school holds neither licence.
    const first = scenarioRow("licences", LABELS.licenceMathAT1);
    const second = scenarioRow("licences", LABELS.licenceMathAT1b);
    const { result, db } = await create(
      {
        school_id: second.school_id,
        subject: second.subject,
        term_key: second.term_key,
        seat_count: second.seat_count,
        starts_on: second.starts_on,
        ends_on: second.ends_on,
      },
      [first],
    );

    expect(scenario("sc_40_licence_dates_overlap").result).toBe("denied");
    directoryLicenceRefusalSchema.parse(result);
    expect(result.reason).toBe("licence_overlap");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("REL-3: the refusal of sc_40 names the licence days of the fixture", async () => {
    const first = fxScenarioOnly("licences", LABELS.licenceMathAT1);
    const second = fxScenarioOnly("licences", LABELS.licenceMathAT1b);

    expect(first.starts_on < second.starts_on).toBe(true);
    expect(second.ends_on <= first.ends_on).toBe(true);
    expect(scenario("sc_40_licence_dates_overlap").records).toEqual([
      LABELS.licenceMathAT1,
      LABELS.licenceMathAT1b,
    ]);
  });

  it("REL-3: the default read of the licences of school A holds no scenario-only licence", () => {
    const labels = rows("licences").map((licence) => licence.label);
    expect(labels).not.toContain(LABELS.licenceMathAT1);
    expect(labels).not.toContain(LABELS.licenceMathAT1b);
    expect(licencesOfSchoolA()).toHaveLength(
      rows("licences").filter((licence) => licence.school_id === SCHOOL_A).length,
    );
  });

  it("REL-3: a second active licence of one school, subject and term is refused", async () => {
    const { result, db } = await create({
      school_id: SCHOOL_A,
      subject: "math",
      term_key: MATH_A.term_key,
      seat_count: 10,
      starts_on: "2027-01-01",
      ends_on: "2027-03-31",
    });

    expect(result.reason).toBe("licence_term_exists");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("REL-3: a cancelled licence of the same school, subject and term blocks nothing", async () => {
    const cancelled = { ...MATH_A, status: "cancelled" };
    const { result, db } = await create(
      {
        school_id: SCHOOL_A,
        subject: "math",
        term_key: MATH_A.term_key,
        seat_count: 10,
        starts_on: MATH_A.starts_on,
        ends_on: MATH_A.ends_on,
      },
      [cancelled],
    );

    directoryLicenceWriteResultSchema.parse(result);
    expect(result.licence_id).not.toBe(MATH_A.id);
    expect(insertedRows(db).find((value) => value.subject === "math")).toMatchObject({
      term_key: MATH_A.term_key,
    });
  });

  it("REL-3: a licence of another school never blocks a licence of this school", async () => {
    const { result } = await create(
      {
        school_id: SCHOOL_A,
        subject: "math",
        term_key: "2026-T3",
        seat_count: 10,
        starts_on: "2026-12-01",
        ends_on: "2026-12-31",
      },
      rows("licences")
        .filter((licence) => licence.school_id !== SCHOOL_A)
        .map(({ label: _label, ...rest }) => rest),
    );

    expect(result).toHaveProperty("licence_id");
    expect(result.reason).toBeUndefined();
  });

  it("REL-3: days that touch a live licence on one end are refused, because both ends count", async () => {
    const { result } = await create({
      school_id: SCHOOL_A,
      subject: "math",
      term_key: "2026-T3",
      seat_count: 10,
      starts_on: MATH_A.ends_on,
      ends_on: "2027-01-31",
    });

    expect(result.reason).toBe("licence_overlap");
  });

  it("REL-3: a licence that starts after a live licence ends is accepted", async () => {
    const { result, db } = await create({
      school_id: SCHOOL_A,
      subject: "math",
      term_key: "2026-T3",
      seat_count: 10,
      starts_on: "2026-12-11",
      ends_on: "2027-01-31",
    });

    directoryLicenceWriteResultSchema.parse(result);
    expect(result).toMatchObject({ seat_count: 10, status: "active" });
    const licence = insertedRows(db).find((value) => value.subject === "math");
    expect(licence).toMatchObject({
      school_id: SCHOOL_A,
      subject: "math",
      term_key: "2026-T3",
    });
  });
});

describe("the seats of a licence (REL-4)", () => {
  it("REL-4: a seat count below the live seats is refused", async () => {
    const { result, db } = await change(
      { licence_id: SCIENCE_A.id, seat_count: 1 },
      { licence: SCIENCE_A, liveSeats: liveSeatsOf(SCIENCE_A) },
    );

    directoryLicenceRefusalSchema.parse(result);
    expect(result.reason).toBe("seat_count_below_live_seats");
    expect(updatedRows(db)).toHaveLength(0);
  });

  it("REL-4: a seat count equal to the live seats is accepted", async () => {
    const { result } = await change(
      { licence_id: SCIENCE_A.id, seat_count: liveSeatsOf(SCIENCE_A).length },
      { licence: SCIENCE_A, liveSeats: liveSeatsOf(SCIENCE_A) },
    );

    directoryLicenceWriteResultSchema.parse(result);
    expect(result).toMatchObject({ seat_count: liveSeatsOf(SCIENCE_A).length });
  });

  it("REL-4: a change takes the licence lock (LCK-1)", async () => {
    const { db } = await change(
      { licence_id: SCIENCE_A.id, seat_count: 5 },
      { licence: SCIENCE_A, liveSeats: liveSeatsOf(SCIENCE_A) },
    );
    expect(db.forLock).toHaveBeenCalled();
  });

  it("REL-4: a cancel sets released_at on every unreleased seat and keeps the seat rows", async () => {
    const seats = liveSeatsOf(SCIENCE_A);
    const { result, db } = await atInstantChange(
      { licence_id: SCIENCE_A.id, status: "cancelled" },
      { licence: SCIENCE_A, liveSeats: seats },
    );

    directoryLicenceWriteResultSchema.parse(result);
    expect(result.status).toBe("cancelled");
    expect(seats.length).toBeGreaterThan(0);
    const released = updatedRows(db).filter((value) => value.released_at !== undefined);
    expect(released.length).toBeGreaterThan(0);
    for (const update of released) {
      expect(new Date(update.released_at).getTime()).toBe(NOW.getTime());
    }
    // The seat rows stay as history (REL-4): nothing is deleted.
    expect(db.delete).not.toHaveBeenCalled();
    expect(db.transaction).toHaveBeenCalledTimes(1);
  });

  it("REL-4: a cancel writes one audit row for each released seat, and the rows hold ids only", async () => {
    const seats = liveSeatsOf(SCIENCE_A);
    const { db } = await atInstantChange(
      { licence_id: SCIENCE_A.id, status: "cancelled" },
      { licence: SCIENCE_A, liveSeats: seats },
    );

    const audits = auditRows(db);
    for (const seat of seats) {
      expect(
        audits.filter((audit) => audit.target_id === seat.id),
        seat.id,
      ).toHaveLength(1);
    }
    expect(JSON.stringify(audits)).not.toMatch(/password|token|hash/i);
  });

  it("REL-4: a cancel of a licence with no live seat releases nothing", async () => {
    const { db } = await atInstantChange(
      { licence_id: MATH_A.id, status: "cancelled" },
      { licence: MATH_A, liveSeats: [] },
    );
    expect(updatedRows(db).filter((value) => value.released_at !== undefined)).toHaveLength(0);
  });

  it("REL-4: a change of an unknown licence is refused with licence_not_found", async () => {
    const { result } = await change({
      licence_id: "00000000-0000-4000-8000-000000009999",
      seat_count: 5,
    });

    directoryLicenceRefusalSchema.parse(result);
    expect(result.reason).toBe("licence_not_found");
  });
});

describe("a replacement licence (REL-4, SEAT-1, SEAT-7)", () => {
  /** The replacement licence: a new id, the school, subject and term key of the cancelled one. */
  const REPLACEMENT = { ...MATH_A, id: "00000000-0000-4000-8000-0000000f0a01" };
  const OLD_SEAT = liveSeatsOf(MATH_A)[0];

  it("REL-4: a cancel releases the seat of the person, and the cancelled licence keeps its rows", async () => {
    const { db } = await atInstantChange(
      { licence_id: MATH_A.id, status: "cancelled" },
      { licence: MATH_A, liveSeats: [OLD_SEAT] },
    );

    expect(OLD_SEAT).toBeDefined();
    expect(updatedRows(db).some((value) => value.released_at !== undefined)).toBe(true);
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("SEAT-7: a new licence of the same school, subject and term key gives the same person a seat, with no seat_held", async () => {
    // Step 1: the cancel released the old seat (REL-4), so the read of the
    // unreleased seats of the person for the subject and term returns none.
    const holder = eligibleStudent(LABELS.studentA1, LABELS.schoolA);
    // The actor is SYSTEM below, so the call makes no writer gate read (Q19).
    const db = seatDb({ holder, licences: [REPLACEMENT], ownSeats: [], liveSeats: [], gate: false });
    let result;
    await atInstant(NOW, async () => {
      result = await assignSeat({
        db,
        actor: {
          person_id: null,
          staff_id: "staff-operator-1",
          role: "SYSTEM",
          school_id: null,
        },
        input: seatRequest(LABELS.studentA1, LABELS.schoolA, "math", MATH_A.term_key),
      });
    });

    expect(result.reason).toBeUndefined();
    expect(result).toMatchObject({ already_held: false, licence_id: REPLACEMENT.id });
    expect(insertedRows(db)[0]).toMatchObject({
      person_id: OLD_SEAT.person_id,
      licence_id: REPLACEMENT.id,
      school_id: MATH_A.school_id,
      subject: "math",
      term_key: MATH_A.term_key,
    });
    expect(REPLACEMENT.id).not.toBe(MATH_A.id);
  });

  it("SEAT-1: the old seat still unreleased gives seat_held, which is why the cancel must release it", async () => {
    const holder = eligibleStudent(LABELS.studentA1, LABELS.schoolA);
    const db = seatDb({
      holder,
      licences: [REPLACEMENT],
      ownSeats: [OLD_SEAT],
      liveSeats: [OLD_SEAT],
      gate: false,
    });
    let result;
    await atInstant(NOW, async () => {
      result = await assignSeat({
        db,
        actor: { person_id: null, staff_id: "staff-operator-1", role: "SYSTEM", school_id: null },
        input: seatRequest(LABELS.studentA1, LABELS.schoolA, "math", MATH_A.term_key),
      });
    });

    expect(result).toMatchObject({ reason: "seat_held", seat_id: OLD_SEAT.id });
  });
});

describe("the version and the audit of a licence write (SYN-1)", () => {
  it("SYN-1: a licence write raises the version of the school in the same transaction", async () => {
    const { result, db } = await create({
      school_id: SCHOOL_A,
      subject: "zhongwen",
      term_key: "2026-T3",
      seat_count: 5,
      starts_on: "2027-01-01",
      ends_on: "2027-03-31",
    });

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(result.school_version).toBeGreaterThan(0);
  });

  it("SYN-1: a licence write writes one audit row that holds ids and no secret", async () => {
    const { db } = await create({
      school_id: SCHOOL_A,
      subject: "zhongwen",
      term_key: "2026-T3",
      seat_count: 5,
      starts_on: "2027-01-01",
      ends_on: "2027-03-31",
    });

    const audits = auditRows(db);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ school_id: SCHOOL_A });
    expect(JSON.stringify(audits)).not.toMatch(/password|token|hash/i);
  });
});

describe("the permission of a licence write (Q19)", () => {
  it("Q19: a school admin cannot create a licence, because only SYSTEM may do it", async () => {
    const db = licenceCreateDb({ licences: licencesOfSchoolA() });

    await expect(
      createLicence({
        db,
        actor: {
          person_id: fx("people", LABELS.adminATeacherA).id,
          staff_id: null,
          role: "ADMIN",
          school_id: SCHOOL_A,
        },
        input: {
          school_id: SCHOOL_A,
          subject: "zhongwen",
          term_key: "2026-T3",
          seat_count: 5,
          starts_on: "2027-01-01",
          ends_on: "2027-03-31",
        },
      }),
    ).rejects.toMatchObject({ code: "actor_not_allowed" });
  });

  it("Q19: a school admin cannot change a licence, because only SYSTEM may do it, and nothing is written", async () => {
    const input = { licence_id: SCIENCE_A.id, seat_count: 5 };
    const script = { licence: SCIENCE_A, licences: licencesOfSchoolA(), liveSeats: liveSeatsOf(SCIENCE_A) };

    // Positive arm: the same change by SYSTEM succeeds and writes.
    const allowed = await change(input, script);
    directoryLicenceWriteResultSchema.parse(allowed.result);
    expect(updatedRows(allowed.db).length).toBeGreaterThan(0);

    const db = licenceWriteDb(script);
    await expect(
      changeLicence({
        db,
        actor: {
          person_id: fx("people", LABELS.adminATeacherA).id,
          staff_id: null,
          role: "ADMIN",
          school_id: SCHOOL_A,
        },
        input,
      }),
    ).rejects.toMatchObject({ name: "DirectoryPermissionError", code: "actor_not_allowed" });
    expect(updatedRows(db)).toHaveLength(0);
    expect(insertedRows(db)).toHaveLength(0);
  });
});
