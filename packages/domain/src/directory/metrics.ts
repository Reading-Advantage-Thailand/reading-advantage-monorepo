/**
 * The pure metric functions of the collector (track `metric_definitions_20261211`, section 5.1 of
 * the specification). Each function reads rows that the caller passes in. None of them reads a
 * database. The alert limits come from `school-rules.ts`; this file adds no number of its own to
 * them.
 */
import {
  DIRECTORY_PROGRAM_SUBJECTS,
  type BangkokDay,
  type DirectoryProgram,
  type DirectorySubject,
} from "@reading-advantage/types/directory";
import { calendarDayKey, dayKeyNumber } from "../calendar-day.js";
import { licenseEndsSoonAlert, lowActivityAlert } from "../primary-dashboards/school-rules.js";
import { dashboardWindow } from "../primary-dashboards/window.js";

type Day = BangkokDay;

/** The days of "this week" (M-07): 7 Bangkok days that end on day X, X included. */
export const THIS_WEEK_DAYS = 7;

/** The days of the alert window (M-08): 30 Bangkok days that end on day X, X included. */
export const ALERT_ACTIVITY_WINDOW_DAYS = 30;

/** A window of Bangkok days. `endDay` is day X. */
export interface MetricWindow {
  startDay: Day;
  endDay: Day;
  days: number;
}

/** One day fact, as the pure functions read it. The row has `events >= 1`. */
export interface FactRef {
  schoolId: string;
  personId: string;
  program: DirectoryProgram;
  day: Day;
}

/** One licence, as the pure functions read it. */
export interface LicenceIn {
  id: string;
  schoolId: string;
  subject: DirectorySubject;
  status: "active" | "expired" | "cancelled";
  seatCount: number;
  startsOn: Day;
  endsOn: Day;
}

/** One seat row, as the pure functions read it. */
export interface SeatIn {
  licenceId: string;
  personId: string;
  releasedAt: string | null;
}

/** One membership row, as the pure functions read it. */
export interface MembershipIn {
  personId: string;
  schoolId: string;
  program: DirectoryProgram | null;
  role: "STUDENT" | "TEACHER" | "ADMIN";
  startsOn: Day;
  endsOn: Day | null;
  revokedAt: string | null;
}

/** One class link row, as the pure functions read it. */
export interface LinkIn {
  classId: string;
  personId: string;
  role: "student" | "teacher";
  joinedOn: Day;
  endsOn: Day | null;
}

/** One covered feed day, as the pure functions read it. */
export interface FeedDayIn {
  schoolId: string;
  program: DirectoryProgram;
  day: Day;
  rowsWritten: number;
}

/** The active percent of a school row or a class row. `no_seats` has no percent. */
export type ActiveCell =
  | { state: "ok"; active: number; total: number; percent: number }
  | { state: "no_seats"; active: 0; total: 0; percent: null };

/** The state of a term and its end day. `termEndsOn` is null for the term key `none`. */
export type CorrectionTerm = { state: "open" | "frozen" | "completed"; termEndsOn: Day | null };

/**
 * Checks that a text is a real calendar date written as YYYY-MM-DD.
 * @param day The text to check.
 * @returns Nothing. The check narrows the value to a Bangkok day.
 * @throws {RangeError} When the text is not a real calendar date.
 */
export function assertBangkokDay(day: string): asserts day is Day {
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;
  if (!valid) throw new RangeError("A day must be a real calendar date written as YYYY-MM-DD");
}

/**
 * Tests that a day lies inside an inclusive range of days.
 * @param day The day.
 * @param first The first day of the range.
 * @param last The last day of the range.
 * @returns True when `first <= day <= last`.
 */
function inRange(day: Day, first: Day, last: Day): boolean {
  return day >= first && day <= last;
}

/**
 * Tests that a licence is live on a day (ACC-7): status `active` and the day between start and end.
 * @param licence The licence.
 * @param day The day.
 * @returns True when the licence is live.
 */
function isLive(licence: LicenceIn, day: Day): boolean {
  return licence.status === "active" && inRange(day, licence.startsOn, licence.endsOn);
}

/**
 * Lists the licences of one school and subject that are live on a day.
 * @param licences The licences.
 * @param schoolId The school.
 * @param subject The subject.
 * @param day The day.
 * @returns The live licences.
 */
function liveLicences(
  licences: readonly LicenceIn[],
  schoolId: string,
  subject: DirectorySubject,
  day: Day,
): LicenceIn[] {
  return licences.filter(
    (licence) => licence.schoolId === schoolId && licence.subject === subject && isLive(licence, day),
  );
}

/**
 * Tests that a `STUDENT` membership of the school is live on a day for the subject (QM-10). A
 * revoked membership stays live only before the Bangkok day of the revoke.
 * @param membership The membership.
 * @param schoolId The school.
 * @param subject The subject.
 * @param day The day.
 * @returns True when the membership is a live student membership of the subject.
 */
function isLiveStudent(
  membership: MembershipIn,
  schoolId: string,
  subject: DirectorySubject,
  day: Day,
): boolean {
  if (membership.role !== "STUDENT" || membership.schoolId !== schoolId) return false;
  if (membership.program !== null && DIRECTORY_PROGRAM_SUBJECTS[membership.program] !== subject) return false;
  if (membership.startsOn > day) return false;
  if (membership.endsOn !== null && membership.endsOn < day) return false;
  if (membership.revokedAt !== null && calendarDayKey(new Date(membership.revokedAt)) <= day) return false;
  return true;
}

/**
 * Builds the window of days that ends on a day, as `dashboardWindow` does (M-07, M-08).
 * @param params.day The last day of the window (day X).
 * @param params.days The count of days, 1 or more.
 * @returns The first day, the last day and the count of days.
 * @throws {RangeError} When the day is not a real date or the count is not a positive integer.
 */
export function metricWindow(params: { day: string; days: number }): MetricWindow {
  assertBangkokDay(params.day);
  if (!Number.isInteger(params.days) || params.days < 1) {
    throw new RangeError("A window has 1 day or more");
  }
  const window = dashboardWindow(params.days, new Date(`${params.day}T12:00:00+07:00`));
  return { startDay: window.startDay, endDay: window.endDay, days: window.days };
}

/**
 * Finds the seat holders of a subject on the last day of a window (P-1, DSH-13). A seat holder has
 * a seat with `releasedAt` null in a live licence of the school and subject, and a live `STUDENT`
 * membership of the school for the subject or for all programs.
 * @param params.schoolId The school.
 * @param params.subject The subject.
 * @param params.lastDay The last day of the window.
 * @param params.licences The licences.
 * @param params.seats The seat rows.
 * @param params.memberships The membership rows.
 * @returns The person ids. A person counts once.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function seatHolders(params: {
  schoolId: string;
  subject: DirectorySubject;
  lastDay: Day;
  licences: readonly LicenceIn[];
  seats: readonly SeatIn[];
  memberships: readonly MembershipIn[];
}): ReadonlySet<string> {
  assertBangkokDay(params.lastDay);
  const live = new Set(
    liveLicences(params.licences, params.schoolId, params.subject, params.lastDay).map((licence) => licence.id),
  );
  const students = new Set(
    params.memberships
      .filter((membership) => isLiveStudent(membership, params.schoolId, params.subject, params.lastDay))
      .map((membership) => membership.personId),
  );
  return new Set(
    params.seats
      .filter((seat) => seat.releasedAt === null && live.has(seat.licenceId) && students.has(seat.personId))
      .map((seat) => seat.personId),
  );
}

/**
 * Computes the active percent (M-10, P-4). The rounding is the rounding of the Primary dashboard.
 * @param active The seat holders who were active.
 * @param total The seat holders.
 * @returns The cell: `no_seats` when the total is 0, else the whole percent.
 * @throws {RangeError} When the counts are not integers of 0 or more, or active is above total.
 */
export function activePercent(active: number, total: number): ActiveCell {
  if (!Number.isInteger(active) || !Number.isInteger(total) || active < 0 || total < 0) {
    throw new RangeError("The counts must be integers of 0 or more");
  }
  if (active > total) throw new RangeError("Active students cannot exceed the seat holders");
  if (total === 0) return { state: "no_seats", active: 0, total: 0, percent: null };
  return { state: "ok", active, total, percent: Math.round((100 * active) / total) };
}

/**
 * Lists the persons with a day fact of the school and subject inside a window.
 * @param schoolId The school.
 * @param subject The subject.
 * @param window The window.
 * @param facts The day facts.
 * @returns The distinct person ids.
 */
function activePersons(
  schoolId: string,
  subject: DirectorySubject,
  window: MetricWindow,
  facts: readonly FactRef[],
): Set<string> {
  return new Set(
    facts
      .filter(
        (fact) =>
          fact.schoolId === schoolId &&
          DIRECTORY_PROGRAM_SUBJECTS[fact.program] === subject &&
          inRange(fact.day, window.startDay, window.endDay),
      )
      .map((fact) => fact.personId),
  );
}

/**
 * Builds the school row (M-09, M-10, P-3). The numerator counts the active students who hold a
 * seat. The denominator is the count of seat holders.
 * @param params.schoolId The school.
 * @param params.subject The subject.
 * @param params.window The window.
 * @param params.facts The day facts.
 * @param params.holders The seat holders on the last day of the window.
 * @returns The distinct active students and the active percent cell.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function schoolRow(params: {
  schoolId: string;
  subject: DirectorySubject;
  window: MetricWindow;
  facts: readonly FactRef[];
  holders: ReadonlySet<string>;
}): { activeStudents: number; cell: ActiveCell } {
  assertBangkokDay(params.window.startDay);
  assertBangkokDay(params.window.endDay);
  const active = activePersons(params.schoolId, params.subject, params.window, params.facts);
  const activeHolders = [...active].filter((person) => params.holders.has(person)).length;
  return { activeStudents: active.size, cell: activePercent(activeHolders, params.holders.size) };
}

/**
 * Builds the class row (M-11, P-5). It keeps the seat holders with a live student link in the
 * class on the last day of the window.
 * @param params.classId The class.
 * @param params.schoolId The school.
 * @param params.subject The subject.
 * @param params.window The window.
 * @param params.facts The day facts.
 * @param params.holders The seat holders on the last day of the window.
 * @param params.links The class links.
 * @returns The class id and its active percent cell.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function classRow(params: {
  classId: string;
  schoolId: string;
  subject: DirectorySubject;
  window: MetricWindow;
  facts: readonly FactRef[];
  holders: ReadonlySet<string>;
  links: readonly LinkIn[];
}): { classId: string; cell: ActiveCell } {
  assertBangkokDay(params.window.startDay);
  assertBangkokDay(params.window.endDay);
  const last = params.window.endDay;
  const members = new Set(
    params.links
      .filter(
        (link) =>
          link.classId === params.classId &&
          link.role === "student" &&
          link.joinedOn <= last &&
          (link.endsOn === null || link.endsOn >= last) &&
          params.holders.has(link.personId),
      )
      .map((link) => link.personId),
  );
  const active = activePersons(params.schoolId, params.subject, params.window, params.facts);
  const activeMembers = [...members].filter((person) => active.has(person)).length;
  return { classId: params.classId, cell: activePercent(activeMembers, members.size) };
}

/**
 * Counts the days since the last activity of a student in a school (M-12, P-6), in any program.
 * @param params.schoolId The school.
 * @param params.personId The student.
 * @param params.day Day X.
 * @param params.facts The day facts.
 * @returns The days from the newest fact up to day X, or null when the student has no such fact.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function daysSinceLastActivity(params: {
  schoolId: string;
  personId: string;
  day: Day;
  facts: readonly FactRef[];
}): number | null {
  assertBangkokDay(params.day);
  let newest: Day | null = null;
  for (const fact of params.facts) {
    if (fact.schoolId !== params.schoolId || fact.personId !== params.personId || fact.day > params.day) continue;
    if (newest === null || fact.day > newest) newest = fact.day;
  }
  return newest === null ? null : dayKeyNumber(params.day) - dayKeyNumber(newest);
}

/**
 * Finds the last activity day of a school and subject (M-13, P-6).
 * @param params.schoolId The school.
 * @param params.subject The subject.
 * @param params.day Day X.
 * @param params.facts The day facts.
 * @returns The newest day up to and including day X with a fact, or null.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function lastActivityDay(params: {
  schoolId: string;
  subject: DirectorySubject;
  day: Day;
  facts: readonly FactRef[];
}): Day | null {
  assertBangkokDay(params.day);
  let newest: Day | null = null;
  for (const fact of params.facts) {
    if (
      fact.schoolId !== params.schoolId ||
      DIRECTORY_PROGRAM_SUBJECTS[fact.program] !== params.subject ||
      fact.day > params.day
    ) {
      continue;
    }
    if (newest === null || fact.day > newest) newest = fact.day;
  }
  return newest;
}

/**
 * Decides whether a school needs a call (M-14, P-7). The low activity rule takes the raw counts,
 * not the rounded percent. Both rules come from `school-rules.ts`.
 * @param params.active The seat holders who were active in the alert window.
 * @param params.total The seat holders.
 * @param params.day Day X.
 * @param params.licenceEnd The end day of the live licence, or null.
 * @returns The two flags and their union.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function schoolNeedsCall(params: {
  active: number;
  total: number;
  day: Day;
  licenceEnd: Day | null;
}): { lowActivity: boolean; licenceEndsSoon: boolean; needsCall: boolean } {
  assertBangkokDay(params.day);
  if (params.licenceEnd !== null) assertBangkokDay(params.licenceEnd);
  const lowActivity = lowActivityAlert(params.active, params.total) !== null;
  const daysToEnd =
    params.licenceEnd === null ? null : dayKeyNumber(params.licenceEnd) - dayKeyNumber(params.day);
  const licenceEndsSoon = licenseEndsSoonAlert(daysToEnd) !== null;
  return { lowActivity, licenceEndsSoon, needsCall: lowActivity || licenceEndsSoon };
}

/**
 * Counts the seats sold and the seat rows used (M-17, M-18, P-9). A seat row with `releasedAt`
 * null still uses its seat.
 * @param params.schoolId The school.
 * @param params.subject The subject.
 * @param params.day Day X.
 * @param params.licences The licences.
 * @param params.seats The seat rows.
 * @returns The sum of `seatCount` of the live licences and the unreleased seat rows of them.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function seatsSoldUsed(params: {
  schoolId: string;
  subject: DirectorySubject;
  day: Day;
  licences: readonly LicenceIn[];
  seats: readonly SeatIn[];
}): { sold: number; used: number } {
  assertBangkokDay(params.day);
  const live = liveLicences(params.licences, params.schoolId, params.subject, params.day);
  const ids = new Set(live.map((licence) => licence.id));
  return {
    sold: live.reduce((total, licence) => total + licence.seatCount, 0),
    used: params.seats.filter((seat) => seat.releasedAt === null && ids.has(seat.licenceId)).length,
  };
}

/**
 * Finds the end day of the live licence of a school and subject (M-19, P-9). When two live
 * licences exist, the nearest end counts, as the Primary alert does.
 * @param params.schoolId The school.
 * @param params.subject The subject.
 * @param params.day Day X.
 * @param params.licences The licences.
 * @returns The `endsOn` of the live licence, or null when none is live.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function licenceEndDay(params: {
  schoolId: string;
  subject: DirectorySubject;
  day: Day;
  licences: readonly LicenceIn[];
}): Day | null {
  assertBangkokDay(params.day);
  const ends = liveLicences(params.licences, params.schoolId, params.subject, params.day)
    .map((licence) => licence.endsOn)
    .sort();
  return ends[0] ?? null;
}
