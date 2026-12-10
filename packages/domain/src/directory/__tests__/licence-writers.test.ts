/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the modules under test do not exist until track 2 (red-tests.md).
import { describe, expect, it } from "vitest";
import {
  directoryLicenceRefusalSchema,
  directoryLicenceWriteResultSchema,
} from "@reading-advantage/types/directory";
import { changeLicence, createLicence } from "../licence-writers.js";
import {
  auditRows,
  insertedRows,
  licenceWriteDb,
  row,
  systemActor,
  updatedRows,
} from "./fixtures/directory-db.js";
import { LABELS, fx, rows, scenario } from "./fixtures/load-fixture.js";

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
  const db = licenceWriteDb({ licences });
  const result = await createLicence({ db, actor: systemActor(), input });
  return { result, db };
}

/** Runs `changeLicence` over one licence of school A. */
async function change(input, { licence = null, licences = licencesOfSchoolA(), liveSeats = [] } = {}) {
  const db = licenceWriteDb({ licence, licences, liveSeats });
  const result = await changeLicence({ db, actor: systemActor(), input });
  return { result, db };
}

describe("licence dates and terms (REL-3)", () => {
  it("REL-3: days that overlap a live licence of the school and subject are refused (sc_40)", async () => {
    const { result, db } = await create({
      school_id: SCHOOL_A,
      subject: "math",
      term_key: "2026-T3",
      seat_count: 10,
      starts_on: "2026-03-01",
      ends_on: "2026-05-31",
    });

    expect(scenario("sc_40_licence_dates_overlap").result).toBe("denied");
    directoryLicenceRefusalSchema.parse(result);
    expect(result.reason).toBe("licence_overlap");
    expect(insertedRows(db)).toHaveLength(0);
  });

  it("REL-3: the refusal of sc_40 names the licence days of the fixture", async () => {
    const first = fx("licences", LABELS.licenceMathAT1);
    const second = fx("licences", LABELS.licenceMathAT1b);

    expect(first.starts_on < second.starts_on).toBe(true);
    expect(second.ends_on <= first.ends_on).toBe(true);
    expect(scenario("sc_40_licence_dates_overlap").records).toEqual([
      LABELS.licenceMathAT1,
      LABELS.licenceMathAT1b,
    ]);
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

  it("REL-4: a cancel keeps the seats of the licence", async () => {
    const { result, db } = await change(
      { licence_id: MATH_A.id, status: "cancelled" },
      { licence: MATH_A, liveSeats: liveSeatsOf(MATH_A) },
    );

    directoryLicenceWriteResultSchema.parse(result);
    expect(result.status).toBe("cancelled");
    expect(db.delete).not.toHaveBeenCalled();
    for (const update of updatedRows(db)) {
      expect(update).not.toHaveProperty("released_at");
    }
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
    const db = licenceWriteDb({ licences: licencesOfSchoolA() });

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
});
