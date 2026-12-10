/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the modules under test do not exist until track 2 (red-tests.md).
import { vi } from "vitest";
import { createMockDb } from "../../../__tests__/mock-db.js";
import { LABELS, fx, omitLabel, rows } from "./load-fixture.js";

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

/** Reads one fixture row without its label, so a contract can parse it. */
export function row(entity: string, label: string) {
  return omitLabel(fx(entity, label));
}

/**
 * Fixture memberships that break REL-5 or REL-6 on purpose (scenarios sc_41 to sc_43).
 * The access tests leave them out. A person that holds them has no clean role.
 */
const CONFLICT_MEMBERSHIPS = new Set([
  "fx-mem-a1-conflict",
  "fx-mem-a1-teacher-conflict",
  "fx-mem-b5-overlap",
]);

/** Lists the fixture memberships of one person, without the conflict rows. */
export function membershipsOf(personLabel: string, schoolLabel?: string) {
  const person = fx("people", personLabel);
  const school = schoolLabel ? fx("schools", schoolLabel) : null;
  return rows("memberships")
    .filter((m) => !CONFLICT_MEMBERSHIPS.has(m.label))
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
 * Builds the mocked database for one `assignSeat` call (SEAT-2).
 *
 * The four read queries run in the order of the spec: the person row with
 * its memberships (locked), the licences of the school, subject and term
 * (locked), the live seats of the person for the subject and term, and the
 * live seats of the licence.
 */
export function seatDb({ holder, licences, ownSeats = [], liveSeats = [] }) {
  return createMockDb({
    selectSequence: [[holder], licences, ownSeats, liveSeats],
    insertReturning: [{ id: "00000000-0000-4000-8000-00000000aaaa" }],
  });
}

/** Lists the values that every `insert().values()` call of the mocked database received. */
export function insertedRows(db): unknown[] {
  const first = db.insert.mock.results[0]?.value;
  return first ? first.values.mock.calls.map((call) => call[0]) : [];
}

/** Lists the values that every `update().set()` call of the mocked database received. */
export function updatedRows(db): unknown[] {
  const first = db.update.mock.results[0]?.value;
  return first ? first.set.mock.calls.map((call) => call[0]) : [];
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
    role: "ADMIN",
    school_id: fx("schools", schoolLabel).id,
  };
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
