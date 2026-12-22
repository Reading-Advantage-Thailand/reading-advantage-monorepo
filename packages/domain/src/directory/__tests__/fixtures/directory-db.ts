/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft fixture builders keep untyped parameters (red-tests.md).
import { vi } from "vitest";
import { createMockDb } from "../../../__tests__/mock-db.js";
import { LABELS, fx, fxScenarioOnly, omitLabel, rows } from "./load-fixture.js";

/**
 * Builders of the draft tests of the directory port.
 *
 * The mocked database is `createMockDb` of the domain package (the pattern of
 * packages/domain/src/__tests__/mock-db.ts). It cannot read a SQL predicate.
 * So each test script lists the rows that each read query returns, in the
 * order that the spec states. The order and the row shapes are a draft
 * assumption that red-tests.md lists. Track 2 aligns the scripts with the real
 * queries and records each change.
 */

/** The request instant of the access tests: 03:00 on 2026-12-10 in Bangkok. */
export const NOW = new Date("2026-12-10T03:00:00+07:00");

/** The subject of each program (question Q1, question Q9). */
export const SUBJECT_OF = {
  primary: "english",
  reading: "english",
  storytime: "english",
  games: "english",
  science: "science",
  math: "math",
  zhongwen: "zhongwen",
} as const;

/** Reads one good-path fixture row without its label, so a contract can parse it. */
export function row(entity: string, label: string) {
  return omitLabel(fx(entity, label));
}

/**
 * Reads one scenario-only fixture row without its label (explicit read).
 * A conflict test of sc_40 to sc_43 names each row that it uses.
 */
export function scenarioRow(entity: string, label: string) {
  return omitLabel(fxScenarioOnly(entity, label));
}

/**
 * Lists the fixture memberships of one person.
 * The rows that break a rule on purpose sit on their own persons now, so
 * every row of the person belongs to a good path.
 */
export function membershipsOf(personLabel: string, schoolLabel?: string) {
  const person = fx("people", personLabel);
  const school = schoolLabel ? fx("schools", schoolLabel) : null;
  return rows("memberships")
    .filter((m) => m.person_id === person.id && (!school || m.school_id === school.id))
    .map(omitLabel);
}

/** Lists the fixture seats of one person in one school. */
export function seatsOf(personLabel: string, schoolLabel: string) {
  const person = fx("people", personLabel);
  const school = fx("schools", schoolLabel);
  return rows("licence_seats")
    .filter((s) => s.person_id === person.id && s.school_id === school.id)
    .map(omitLabel);
}

/** Lists the fixture licences of one school. */
export function licencesOf(schoolLabel: string) {
  const school = fx("schools", schoolLabel);
  return rows("licences")
    .filter((l) => l.school_id === school.id)
    .map(omitLabel);
}

/**
 * Builds the one row that the single read query of `checkAccess` returns (ACC-1).
 * The row holds the person, the school, and the memberships, licences and seats.
 * @param personLabel The fixture label of the person.
 * @param schoolLabel The fixture label of the active school.
 * @param overrides Replacement parts, for the boundary cases.
 * @returns The row, ready for `accessDb`.
 */
export function accessRow(personLabel: string, schoolLabel: string, overrides = {}) {
  return {
    person: row("people", personLabel),
    school: row("schools", schoolLabel),
    memberships: membershipsOf(personLabel, schoolLabel),
    licences: licencesOf(schoolLabel),
    seats: seatsOf(personLabel, schoolLabel),
    ...overrides,
  };
}

/** Builds the mocked database for one `checkAccess` call: one read query (ACC-1). */
export function accessDb(accessRows) {
  return createMockDb({ selectSequence: [[accessRows]] });
}

/** Builds the input of `checkAccess`: the person, the school, the program and the instant. */
export function accessInput(personLabel: string, schoolLabel: string, program: string, at = NOW) {
  return {
    person_id: fx("people", personLabel).id,
    school_id: fx("schools", schoolLabel).id,
    program,
    evaluated_at: at.toISOString(),
  };
}

/** The student of the fixture who is eligible for a seat in the given school. */
export function eligibleStudent(personLabel: string, schoolLabel: string, program = null) {
  const person = { ...row("people", personLabel), school_id: fx("schools", schoolLabel).id };
  const school = fx("schools", schoolLabel);
  return {
    person,
    memberships: [
      {
        id: "00000000-0000-4000-8000-0000000fffff",
        person_id: person.id,
        school_id: school.id,
        program,
        role: "STUDENT",
        starts_on: "2026-05-04",
        ends_on: null,
        revoked_at: null,
      },
    ],
  };
}

/**
 * The row that the writer gate read returns (Q19, section 18.2).
 *
 * A writer whose actor is an `ADMIN` reads one live `ADMIN` membership of the
 * school that it writes in, with `limit 1`, before the transaction and before
 * any lock. One row means the actor may write. An empty list means refusal.
 * The row holds the id only, so a script that reads it at the wrong index
 * fails by assertion and not by a missing column.
 */
export const ADMIN_GATE_ROW = { id: "00000000-0000-4000-8000-00000000ad01" };

/**
 * Makes the scripted result of one writer gate read of an `ADMIN` actor (Q19).
 * @returns A new list with the one live `ADMIN` membership row.
 */
export function adminGateRead() {
  return [{ ...ADMIN_GATE_ROW }];
}

/**
 * Builds the mocked database for one `assignSeat` call (SEAT-2).
 *
 * The four read queries run in the order of the spec: the person row with
 * its memberships (locked), the licences of the school, subject and term
 * (locked), the live seats of the person for the subject and term, and the
 * live seats of the licence.
 *
 * Q19: the call of an `ADMIN` actor reads the writer gate first, before the
 * transaction. A `SYSTEM` actor makes no gate read. The caller names the
 * actor kind with `gate`, and the builder never guesses it.
 * @param gate True for an `ADMIN` actor (one gate read at index 0). False for `SYSTEM`.
 */
export function seatDb({ holder, licences, ownSeats = [], liveSeats = [], gate }) {
  if (typeof gate !== "boolean") {
    throw new Error("seatDb: name the actor kind with gate: true (ADMIN) or gate: false (SYSTEM)");
  }
  return createMockDb({
    selectSequence: [...(gate ? [adminGateRead()] : []), [holder], licences, ownSeats, liveSeats],
    insertReturning: [{ id: "00000000-0000-4000-8000-00000000aaaa" }],
  });
}

/**
 * Lists the rows that every `insert().values()` call of the mocked database
 * received. A call that holds a list of rows gives every row of the list.
 */
export function insertedRows(db): unknown[] {
  const first = db.insert.mock.results[0]?.value;
  const calls = first ? first.values.mock.calls.map((call) => call[0]) : [];
  return calls.flatMap((value) => (Array.isArray(value) ? value : [value]));
}

/** Lists the values that every `update().set()` call of the mocked database received. */
export function updatedRows(db): unknown[] {
  const first = db.update.mock.results[0]?.value;
  const calls = first ? first.set.mock.calls.map((call) => call[0]) : [];
  return calls.flatMap((value) => (Array.isArray(value) ? value : [value]));
}

/** Makes a seat request in the shape of `DirectorySeatRequest`. */
export function seatRequest(personLabel: string, schoolLabel: string, subject: string, term = "2026-T2") {
  return {
    person_id: fx("people", personLabel).id,
    school_id: fx("schools", schoolLabel).id,
    subject,
    term_key: term,
  };
}

/** The actor of a seat or username call: a school admin of the school. */
export function actorOf(schoolLabel: string) {
  return {
    person_id: fx("people", LABELS.adminATeacherA).id,
    staff_id: null,
    role: "ADMIN",
    school_id: fx("schools", schoolLabel).id,
  };
}

/**
 * The actor of a licence write: a staff member with the role SYSTEM (Q19).
 * A SYSTEM actor holds a staff id and no person id.
 * @param staffId The id of the staff member.
 * @returns The actor.
 */
export function systemActor(staffId = "staff-operator-1") {
  return {
    person_id: null,
    staff_id: staffId,
    role: "SYSTEM",
    school_id: null,
  };
}

/** The audit rows that the mocked database received. */
export function auditRows(db): unknown[] {
  return insertedRows(db).filter(
    (value) => typeof (value as { action?: unknown })?.action === "string",
  );
}

/**
 * Builds the mocked database for one `createLicence` call (REL-3).
 *
 * The assumed read order is one read: the licences of the school. The read
 * takes the lock of LCK-1.
 * @param licences The licences that the school holds.
 * @returns The mocked database.
 */
export function licenceCreateDb({ licences = [] } = {}) {
  return createMockDb({
    selectSequence: [licences],
    insertReturning: [{ id: "00000000-0000-4000-8000-00000000d001" }],
    updateReturning: [{ id: "00000000-0000-4000-8000-00000000d001" }],
  });
}

/**
 * Builds the mocked database for one `changeLicence` call (REL-3, REL-4).
 *
 * The assumed read order is three reads: the licence row, the licences of the
 * school, then the live seats of the licence. The first read takes the lock
 * of LCK-1.
 * @param licences The licences that the school holds.
 * @param liveSeats The live seats of the licence that the call changes.
 * @param licence The licence row that the change reads.
 * @returns The mocked database.
 */
export function licenceWriteDb({ licences = [], liveSeats = [], licence = null } = {}) {
  return createMockDb({
    selectSequence: [licence ? [licence] : [], licences, liveSeats],
    insertReturning: [{ id: "00000000-0000-4000-8000-00000000d001" }],
    updateReturning: [{ id: "00000000-0000-4000-8000-00000000d001" }],
  });
}

/**
 * Builds the mocked database for one membership write (REL-5, REL-6, MEM-6).
 *
 * The assumed read order of `addMembership` is the writer gate, then three
 * reads: the person, the school, then the memberships of the person. The assumed read order of
 * `removeMembership` is three reads: the membership row, the memberships of
 * the person in the school, then the live seats of the person in the school.
 *
 * Q19: the actor of every membership write in these tests is an `ADMIN`, so
 * each call reads the writer gate once. `addMembership` reads it first, at
 * index 0, before the transaction. `removeMembership` reads it after the
 * membership row, at index 1, because the gate needs the school of the row.
 * A removal of an unknown row stops at index 0 and reads no gate.
 * @param writer The writer under test: "add" or "remove". The builder never guesses it.
 * @param person The person row.
 * @param school The school row.
 * @param memberships The memberships that the person holds.
 * @param seats The live seats of the person in the school.
 * @param membership The membership row that a removal reads. Null scripts an unknown row.
 * @returns The mocked database.
 */
export function membershipWriteDb({
  writer,
  person,
  school,
  memberships = [],
  seats = [],
  membership = null,
}) {
  if (writer !== "add" && writer !== "remove") {
    throw new Error('membershipWriteDb: name the writer with writer: "add" or writer: "remove"');
  }
  const selectSequence =
    writer === "add"
      ? [adminGateRead(), [person], [school], memberships]
      : [membership ? [membership] : [], adminGateRead(), memberships, seats];
  return createMockDb({
    selectSequence,
    insertReturning: [{ id: "00000000-0000-4000-8000-00000000d002" }],
    updateReturning: [{ id: "00000000-0000-4000-8000-00000000d002" }],
  });
}

/**
 * Builds the mocked database for one transfer (MEM-3, CLS-1).
 *
 * The read order of `transferPerson` is five reads: the person with the old
 * and the new school row (the school rows hold `id`, `version` and `status`),
 * the live memberships of the old school, the live seats of the old school,
 * the classes that the person owns, then the licences of the new school. The
 * school versions start at the fixture versions (SYN-1), so the version bump
 * of the writer has a real value to raise.
 * @param person The person row.
 * @param memberships The memberships of the old school.
 * @param seats The seats of the old school.
 * @param classes The classes that the person owns.
 * @param licences The licences of the new school.
 * @param fromSchool The old school row. The default is the fixture school A.
 * @param toSchool The new school row. The default is the fixture school B.
 * @returns The mocked database.
 */
export function transferDb({
  person,
  memberships = [],
  seats = [],
  classes = [],
  licences = [],
  fromSchool = row("schools", LABELS.schoolA),
  toSchool = row("schools", LABELS.schoolB),
} = {}) {
  const schoolJson = (school) => ({ id: school.id, version: school.version, status: school.status });
  return createMockDb({
    selectSequence: [
      [{ person, fromSchool: schoolJson(fromSchool), toSchool: schoolJson(toSchool) }],
      memberships,
      seats,
      classes,
      licences,
    ],
    insertReturning: [{ id: "00000000-0000-4000-8000-00000000d003" }],
    updateReturning: [{ id: "00000000-0000-4000-8000-00000000d003" }],
  });
}

/**
 * Builds the mocked database for one school area check (ACC-8).
 *
 * The assumed read order of `checkSchoolArea` is three reads: the person,
 * the school, then the memberships of the person in the school.
 * @param person The person row.
 * @param school The school row.
 * @param memberships The memberships of the person in the school.
 * @returns The mocked database.
 */
export function schoolAreaDb({ person, school, memberships = [] } = {}) {
  return createMockDb({
    selectSequence: [[person], [school], memberships],
  });
}

/** Runs a body with the system clock fixed at `at`, then restores the clock. */
export async function atInstant(at: Date, body: () => Promise<void>) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at);
  try {
    await body();
  } finally {
    vi.useRealTimers();
  }
}
