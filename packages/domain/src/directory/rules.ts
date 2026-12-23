/* eslint-disable @typescript-eslint/no-explicit-any */
import { and, eq, getTableColumns, gte, isNull, lte, or, sql } from "drizzle-orm";
import { PgDatabase, type PgTable } from "drizzle-orm/pg-core";
import type { PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  DIRECTORY_PROGRAM_SUBJECTS,
  directoryAccessDecision,
  type DirectoryAccessDecision,
  type DirectoryAccessRequest,
  type DirectoryActor,
  type DirectoryClassLoginSessionSummary,
  type DirectoryLicenceRow,
  type DirectoryLicenceSeatRow,
  type DirectoryMembershipRow,
  type DirectoryMembershipState,
  type DirectoryPersonSummary,
  type DirectoryProgram,
  type DirectoryRole,
  type DirectorySchoolRow,
  type DirectorySeatState,
  type DirectorySessionSummary,
  type DirectorySubject,
} from "@reading-advantage/types/directory";
import {
  directoryAuditEvents,
  directoryMemberships,
  directorySchools,
} from "@reading-advantage/db/directory/schema";
import { classifyDirectoryTable } from "@reading-advantage/db/directory/classification";
import { calendarDayKey, dayKeyNumber, SCHOOL_TIME_ZONE } from "../calendar-day.js";
import { DirectoryPermissionError } from "./errors.js";

/**
 * Shared pure rules and row mappers of the directory (Phase 3).
 *
 * The fixtures and the contracts use snake_case column names. Drizzle maps
 * camelCase property names to those columns, so the write helpers below carry
 * both shapes for inserts and translate updates on a real Drizzle handle.
 */

/** A loose row of a directory read or write. */
export type DirectoryRow = Record<string, unknown>;

/** The Drizzle handle of the directory database or one of its transactions. */
export type DirectoryDrizzle = PgDatabase<PgQueryResultHKT, any, any>;

/** A handle of the directory database, one of its transactions, or the domain mock. */
export type DirectoryDb = DirectoryDrizzle | object;

/**
 * Converts a timestamp from a driver or a fixture to an ISO 8601 string.
 * @param value The timestamp value.
 * @returns The ISO string, or null when the value is null or undefined.
 */
export function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return date.toISOString();
}

/**
 * Reads the Bangkok calendar day of an instant (ACC-7).
 * @param instant The instant as a Date or an ISO string.
 * @returns The day as YYYY-MM-DD.
 */
export function bangkokDayOf(instant: Date | string): string {
  return calendarDayKey(new Date(instant), SCHOOL_TIME_ZONE);
}

/**
 * Returns the calendar day before a YYYY-MM-DD day (MEM-3, MEM-6).
 * @param day The day as YYYY-MM-DD.
 * @returns The previous day as YYYY-MM-DD.
 */
export function previousDay(day: string): string {
  const previous = new Date((dayKeyNumber(day) - 1) * 86_400_000);
  return previous.toISOString().slice(0, 10);
}

/**
 * Builds the values of an insert from a snake_case row.
 *
 * Drizzle reads its camelCase property keys and ignores the snake_case keys;
 * the domain mock records the snake_case contract keys.
 * @param table The Drizzle table.
 * @param row The row with snake_case column names.
 * @returns The values object for `insert().values()`.
 */
export function insertValues<T extends PgTable>(
  table: T,
  row: DirectoryRow,
): T["$inferInsert"] {
  const values: DirectoryRow = { ...row };
  for (const [prop, column] of Object.entries(getTableColumns(table))) {
    if (column.name in row) {
      const raw = row[column.name];
      values[prop] =
        column.columnType === "PgTimestamp" && typeof raw === "string"
          ? new Date(raw)
          : raw;
    }
  }
  return values as T["$inferInsert"];
}

/**
 * Builds the values of an update from a snake_case row.
 *
 * Drizzle `mapUpdateSet` reads exact property keys, so a real handle gets the
 * camelCase keys. The domain mock handle records the snake_case contract keys.
 * @param db The database or transaction handle.
 * @param table The Drizzle table.
 * @param row The row with snake_case column names.
 * @returns The values object for `update().set()`.
 */
export function updateValues(
  db: DirectoryDb,
  table: PgTable,
  row: DirectoryRow,
): DirectoryRow {
  if (!(db instanceof PgDatabase)) return { ...row };
  const columns = getTableColumns(table);
  const byColumn = new Map(
    Object.entries(columns).map(([prop, column]) => [column.name, { prop, column }]),
  );
  const values: DirectoryRow = {};
  for (const [key, value] of Object.entries(row)) {
    const entry = byColumn.get(key);
    values[entry?.prop ?? key] =
      entry?.column.columnType === "PgTimestamp" && typeof value === "string"
        ? new Date(value)
        : value;
  }
  return values;
}

/**
 * Maps a people row to the person summary (CON-2).
 * @param row The people row.
 * @returns The person summary.
 */
export function toPersonSummary(row: DirectoryRow): DirectoryPersonSummary {
  return {
    id: String(row.id),
    username: String(row.username),
    display_username: String(row.display_username),
    name: row.name === null || row.name === undefined ? null : String(row.name),
    school_id: String(row.school_id),
  };
}

/**
 * Maps a sessions row to the session summary without the token hash (SES-2).
 * @param row The sessions row.
 * @returns The session summary.
 */
export function toSessionSummary(row: DirectoryRow): DirectorySessionSummary & {
  idle_timeout_seconds: number | null;
  last_seen_at: string | null;
  origin_program: DirectoryProgram | null;
  class_id: string | null;
  class_login_session_id: string | null;
  created_at: string;
} {
  return {
    id: String(row.id),
    person_id: String(row.person_id),
    school_id:
      row.school_id === null || row.school_id === undefined
        ? null
        : String(row.school_id),
    expires_at: toIso(row.expires_at) as string,
    auth_strength: row.auth_strength as DirectorySessionSummary["auth_strength"],
    idle_timeout_seconds:
      row.idle_timeout_seconds === null || row.idle_timeout_seconds === undefined
        ? null
        : Number(row.idle_timeout_seconds),
    last_seen_at: toIso(row.last_seen_at),
    origin_program:
      row.origin_program === null || row.origin_program === undefined
        ? null
        : (String(row.origin_program) as DirectoryProgram),
    class_id:
      row.class_id === null || row.class_id === undefined
        ? null
        : String(row.class_id),
    class_login_session_id:
      row.class_login_session_id === null || row.class_login_session_id === undefined
        ? null
        : String(row.class_login_session_id),
    ip_address:
      row.ip_address === null || row.ip_address === undefined
        ? null
        : String(row.ip_address),
    user_agent:
      row.user_agent === null || row.user_agent === undefined
        ? null
        : String(row.user_agent),
    created_at: toIso(row.created_at) ?? new Date(0).toISOString(),
  };
}

/**
 * Maps a class_login_sessions row to its summary without the code hash (SES-14).
 * @param row The class_login_sessions row.
 * @returns The class login summary.
 */
export function toClassLoginSummary(
  row: DirectoryRow,
): DirectoryClassLoginSessionSummary {
  return {
    id: String(row.id),
    school_id: String(row.school_id),
    class_id: String(row.class_id),
    teacher_id: String(row.teacher_id),
    starts_at: toIso(row.starts_at) as string,
    expires_at: toIso(row.expires_at) as string,
    closed_at: toIso(row.closed_at),
  };
}

/**
 * Maps a memberships row to its contract row (CON-1).
 * @param row The memberships row.
 * @returns The membership row.
 */
export function toMembershipRow(row: DirectoryRow): DirectoryMembershipRow {
  return {
    id: String(row.id),
    person_id: String(row.person_id),
    school_id: String(row.school_id),
    program:
      row.program === null || row.program === undefined
        ? null
        : (String(row.program) as DirectoryProgram),
    role: row.role as DirectoryRole,
    starts_on: String(row.starts_on).slice(0, 10),
    ends_on:
      row.ends_on === null || row.ends_on === undefined
        ? null
        : String(row.ends_on).slice(0, 10),
    revoked_at: toIso(row.revoked_at),
  };
}

/**
 * Maps a licences row to its contract row (CON-1).
 * @param row The licences row.
 * @returns The licence row.
 */
export function toLicenceRow(row: DirectoryRow): DirectoryLicenceRow {
  return {
    id: String(row.id),
    school_id: String(row.school_id),
    subject: row.subject as DirectoryLicenceRow["subject"],
    term_key: String(row.term_key),
    seat_count: Number(row.seat_count),
    starts_on: String(row.starts_on).slice(0, 10),
    ends_on: String(row.ends_on).slice(0, 10),
    status: row.status as DirectoryLicenceRow["status"],
  };
}

/**
 * Maps a licence_seats row to its contract row (CON-1).
 * @param row The licence_seats row.
 * @returns The seat row.
 */
export function toSeatRow(row: DirectoryRow): DirectoryLicenceSeatRow {
  return {
    id: String(row.id),
    school_id: String(row.school_id),
    licence_id: String(row.licence_id),
    person_id: String(row.person_id),
    subject: row.subject as DirectoryLicenceSeatRow["subject"],
    term_key: String(row.term_key),
    assigned_at: toIso(row.assigned_at) as string,
    released_at: toIso(row.released_at),
  };
}

/**
 * Tells whether a membership row is live on a Bangkok day (ACC-7).
 * @param row The membership row.
 * @param day The Bangkok day YYYY-MM-DD.
 * @param atMs The request instant in milliseconds.
 * @returns True when the row started on or before the day, has not ended before the day, and is not revoked.
 */
export function isMembershipLiveOn(
  row: Pick<DirectoryMembershipRow, "starts_on" | "ends_on" | "revoked_at">,
  day: string,
  atMs: number,
): boolean {
  if (row.starts_on > day) return false;
  if (row.ends_on !== null && row.ends_on < day) return false;
  if (row.revoked_at !== null && Date.parse(row.revoked_at) <= atMs) return false;
  return true;
}

/**
 * Derives the membership state of a school from its rows (ACC-9).
 * @param rows The membership rows of the person in the school.
 * @param day The Bangkok day YYYY-MM-DD.
 * @param atMs The request instant in milliseconds.
 * @returns `active`, else `revoked` when a row was revoked, else `ended`, else `missing`.
 */
export function membershipStateOf(
  rows: readonly DirectoryMembershipRow[],
  day: string,
  atMs: number,
): DirectoryMembershipState {
  if (rows.some((row) => isMembershipLiveOn(row, day, atMs))) return "active";
  if (rows.some((row) => row.revoked_at !== null && Date.parse(row.revoked_at) <= atMs)) {
    return "revoked";
  }
  return rows.length > 0 ? "ended" : "missing";
}

/**
 * Resolves the membership of a program by specificity and role precedence (MEM-2, MEM-5).
 * @param rows The membership rows of the person in the school.
 * @param program The program key.
 * @param day The Bangkok day YYYY-MM-DD.
 * @param atMs The request instant in milliseconds.
 * @returns The winning live row, or null when none is live.
 */
export function resolveMembershipRow(
  rows: readonly DirectoryMembershipRow[],
  program: DirectoryProgram,
  day: string,
  atMs: number,
): DirectoryMembershipRow | null {
  const live = rows.filter((row) => isMembershipLiveOn(row, day, atMs));
  const specific = live.filter((row) => row.program === program);
  const candidates = specific.length > 0 ? specific : live.filter((row) => row.program === null);
  const rank: Record<DirectoryRole, number> = { STUDENT: 1, TEACHER: 2, ADMIN: 3 };
  let winner: DirectoryMembershipRow | null = null;
  for (const row of candidates) {
    if (!winner || rank[row.role] > rank[winner.role]) winner = row;
  }
  return winner;
}

/** The rows that one access read returns (ACC-1, ACC-2). */
export interface DirectoryAccessView {
  /** The person row, or null when the person is not visible in the school. */
  person: DirectoryRow | null;
  /** The school row, or null when the school is unknown. */
  school: DirectoryRow | null;
  /** The membership rows of the person. */
  memberships: DirectoryMembershipRow[];
  /** The licences of the school. */
  licences: DirectoryLicenceRow[];
  /** The seats of the person. */
  seats: DirectoryLicenceSeatRow[];
}

/**
 * Decides one access request from the rows of its single read (ACC-1 to ACC-9).
 * @param view The rows of the read.
 * @param request The access request.
 * @returns The access decision.
 */
export function deriveAccessDecision(
  view: DirectoryAccessView,
  request: DirectoryAccessRequest,
): DirectoryAccessDecision {
  const { person_id: personId, school_id: schoolId, program } = request;
  const subject = DIRECTORY_PROGRAM_SUBJECTS[program];
  const evaluatedAtMs = Date.parse(request.evaluated_at);
  const day = bangkokDayOf(request.evaluated_at);

  if (schoolId === null) {
    return {
      allowed: false,
      rule: null,
      person_id: personId,
      school_id: null,
      program,
      subject,
      role: null,
      seat_id: null,
      licence_id: null,
      reason: "school_not_selected",
      checks: { active: false, membership: false, seat: null, licence: false, term: false },
      evaluated_at: request.evaluated_at,
    };
  }

  const schoolRows = view.memberships.filter((row) => row.school_id === schoolId);
  const schoolLicences = view.licences.filter(
    (row) => row.school_id === schoolId && row.subject === subject,
  );
  const chosenLicence =
    schoolLicences.find(
      (row) => row.starts_on <= day && day <= row.ends_on && row.status === "active",
    ) ??
    schoolLicences.find((row) => row.status === "active") ??
    schoolLicences.find((row) => row.status === "expired") ??
    schoolLicences[0] ??
    null;
  const licenceState = chosenLicence ? chosenLicence.status : "missing";
  const termState = !chosenLicence
    ? "before"
    : day < chosenLicence.starts_on
      ? "before"
      : day > chosenLicence.ends_on
        ? "after"
        : "inside";
  const active =
    view.person?.status === "active" && view.school?.status === "active";

  const membership = resolveMembershipRow(schoolRows, program, day, evaluatedAtMs);
  if (!membership) {
    const state = membershipStateOf(schoolRows, day, evaluatedAtMs);
    const reason =
      state === "revoked"
        ? "membership_revoked"
        : state === "ended"
          ? "membership_ended"
          : "membership_missing";
    return {
      allowed: false,
      rule: null,
      person_id: personId,
      school_id: schoolId,
      program,
      subject,
      role: null,
      seat_id: null,
      licence_id: null,
      reason,
      checks: {
        active,
        membership: false,
        seat: null,
        licence: licenceState === "active",
        term: termState === "inside",
      },
      evaluated_at: request.evaluated_at,
    };
  }

  const role = membership.role;
  if (role === "STUDENT") {
    const subjectSeats = view.seats.filter(
      (row) =>
        row.school_id === schoolId &&
        row.person_id === personId &&
        row.subject === subject,
    );
    const held = subjectSeats.find((row) => row.released_at === null) ?? null;
    const seatState: DirectorySeatState = held
      ? "held"
      : subjectSeats.length > 0
        ? "released"
        : "missing";
    const decision = directoryAccessDecision({
      rule: "ACC-1",
      person_id: personId,
      school_id: schoolId,
      program,
      subject,
      role,
      person_status: (view.person?.status as "active" | "suspended" | "archived") ?? "archived",
      school_status: (view.school?.status as "active" | "suspended" | "closed") ?? "closed",
      membership: "active",
      seat: seatState,
      licence: licenceState,
      term: termState,
      seat_id: held ? held.id : null,
      licence_id: chosenLicence ? chosenLicence.id : null,
      evaluated_at: request.evaluated_at,
    });
    if (licenceState === "missing" && decision.reason === "seat_missing") {
      return {
        ...decision,
        reason: "licence_missing",
        checks: { ...decision.checks, seat: false },
      };
    }
    return decision;
  }

  return directoryAccessDecision({
    rule: "ACC-2",
    person_id: personId,
    school_id: schoolId,
    program,
    subject,
    role,
    person_status: (view.person?.status as "active" | "suspended" | "archived") ?? "archived",
    school_status: (view.school?.status as "active" | "suspended" | "closed") ?? "closed",
    membership: "active",
    licence: licenceState,
    term: termState,
    licence_id: chosenLicence ? chosenLicence.id : null,
    evaluated_at: request.evaluated_at,
  });
}

/**
 * Builds the denied decision of a person who is not visible in the school (T-2).
 * @param request The access request.
 * @returns The denied decision with `membership_missing`.
 */
export function deniedAccessForMissingPerson(
  request: DirectoryAccessRequest,
): DirectoryAccessDecision {
  return deriveAccessDecision(
    { person: null, school: null, memberships: [], licences: [], seats: [] },
    request,
  );
}

/**
 * Raises `schools.version` by one in the caller transaction (SYN-1).
 * @param tx The transaction handle.
 * @param schoolId The school whose version rises.
 * @param fallbackVersion The version to report when the handle returns no row.
 * @returns The new school version.
 */
export async function bumpSchoolVersion(
  tx: DirectoryDb,
  schoolId: string,
  fallbackVersion = 1,
): Promise<number> {
  const database = tx as DirectoryDrizzle;
  const updated = await database
    .update(directorySchools)
    .set(
      updateValues(database, directorySchools, {
        version: sql`${directorySchools.version} + 1`,
        updated_at: new Date().toISOString(),
      }),
    )
    .where(sql`${directorySchools.id} = ${schoolId}`)
    .returning({ version: directorySchools.version });
  const version = updated[0]?.version;
  return typeof version === "number" ? version : fallbackVersion;
}

/** A school row with its version. */
export type SchoolWithVersion = Pick<DirectorySchoolRow, "id" | "version">;

/**
 * Requires the session school scope before a read of a FLAT directory table (T-4, MOD-3).
 * @param table The directory table about to be read.
 * @param schoolId The school scope of the session.
 * @returns The school scope.
 * @throws When a FLAT table is read without a school scope.
 */
export function requireSchoolScope(
  table: PgTable,
  schoolId: string | null | undefined,
): string {
  if (classifyDirectoryTable(table) === "FLAT" && !schoolId) {
    throw new Error("[Directory] A FLAT directory table read requires the school scope");
  }
  return String(schoolId);
}

/**
 * Requires `SYSTEM` or a live `ADMIN` membership of the school (Q19, section 18.2).
 *
 * A `SYSTEM` actor writes with no read. Any other role, or an `ADMIN` actor
 * with no person id, is refused with no read. An `ADMIN` actor is bound to the
 * school by one read of a live `ADMIN` membership of its person id in that
 * school: not revoked, started on or before the Bangkok day of the request,
 * and open or ending on or after that day. An empty read refuses.
 * @param db The database handle of the writer, outside the transaction.
 * @param actor The actor of the write.
 * @param schoolId The school that the write touches.
 * @throws {DirectoryPermissionError} With code `actor_not_allowed` when the actor may not write.
 */
export async function assertLiveAdminWriter(
  db: DirectoryDb,
  actor: DirectoryActor,
  schoolId: string,
): Promise<void> {
  if (actor.role === "SYSTEM") return;
  if (actor.role !== "ADMIN" || !actor.person_id) {
    throw new DirectoryPermissionError();
  }
  const day = bangkokDayOf(new Date());
  const rows = await (db as DirectoryDrizzle)
    .select({ id: directoryMemberships.id })
    .from(directoryMemberships)
    .where(
      and(
        eq(directoryMemberships.personId, actor.person_id),
        eq(directoryMemberships.schoolId, schoolId),
        eq(directoryMemberships.role, "ADMIN"),
        isNull(directoryMemberships.revokedAt),
        lte(directoryMemberships.startsOn, day),
        or(isNull(directoryMemberships.endsOn), gte(directoryMemberships.endsOn, day)),
      ),
    )
    .limit(1);
  if (rows.length === 0) throw new DirectoryPermissionError();
}

/**
 * Checks that the actor is `SYSTEM` (Q19).
 * @param actor The actor of the write.
 * @throws {DirectoryPermissionError} With code `actor_not_allowed` when the actor is not `SYSTEM`.
 */
export function assertSystemWriter(actor: DirectoryActor): void {
  if (actor.role !== "SYSTEM") throw new DirectoryPermissionError();
}

/**
 * Tells whether two inclusive day ranges overlap (REL-3, REL-5, REL-6).
 * @param aStart Start day of the first range.
 * @param aEnd End day of the first range, or null for open-ended.
 * @param bStart Start day of the second range.
 * @param bEnd End day of the second range, or null for open-ended.
 * @returns True when the two ranges share at least one day.
 */
export function dayRangesOverlap(
  aStart: string,
  aEnd: string | null,
  bStart: string,
  bEnd: string | null,
): boolean {
  return aStart <= (bEnd ?? "9999-12-31") && bStart <= (aEnd ?? "9999-12-31");
}

/**
 * Tells whether live `STUDENT` rows cover a subject on a day (SEAT-4).
 * @param rows The membership rows to inspect.
 * @param subject The subject of the seat.
 * @param day The Bangkok day YYYY-MM-DD.
 * @param atMs The instant in milliseconds.
 * @returns True when a live `STUDENT` row covers the subject or all programs.
 */
export function studentRowsCoverSubject(
  rows: readonly DirectoryMembershipRow[],
  subject: DirectorySubject,
  day: string,
  atMs: number,
): boolean {
  return rows.some(
    (row) =>
      row.role === "STUDENT" &&
      isMembershipLiveOn(row, day, atMs) &&
      (row.program === null || DIRECTORY_PROGRAM_SUBJECTS[row.program] === subject),
  );
}

/** The fields of one directory audit row (PRV-5: ids only). */
export interface DirectoryAuditInput {
  /** The actor of the write. */
  actor: DirectoryActor;
  /** The machine-readable action name. */
  action: string;
  /** The kind of the target row. */
  targetType: string;
  /** The id of the target row. */
  targetId: string | null;
  /** The school of the write. */
  schoolId: string | null;
  /** The refusal or change reason. */
  reason?: string | null;
  /** Ids and enums only; never a username, e-mail, name or secret. */
  metadata?: Record<string, unknown>;
  /** The instant of the row as an ISO string. */
  at?: string;
}

/**
 * Inserts one audit row in the caller transaction (PRV-5, SYN-1).
 * @param tx The transaction handle.
 * @param entry The audit row fields.
 * @returns Resolves when the audit row is inserted.
 */
export async function insertAudit(
  tx: DirectoryDb,
  entry: DirectoryAuditInput,
): Promise<void> {
  await (tx as DirectoryDrizzle)
    .insert(directoryAuditEvents)
    .values(
      insertValues(directoryAuditEvents, {
        at: entry.at ?? new Date().toISOString(),
        actor_person_id: entry.actor.person_id,
        actor_staff_id: entry.actor.staff_id,
        action: entry.action,
        target_type: entry.targetType,
        target_id: entry.targetId,
        school_id: entry.schoolId,
        reason: entry.reason ?? null,
        metadata: entry.metadata ?? {},
      }),
    );
}
