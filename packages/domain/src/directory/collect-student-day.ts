/**
 * The read side of the collector (track `metric_definitions_20261211`, section 5). One run reads
 * one program database for one Bangkok day and returns the `report_student_day` rows and the feed
 * coverage of that day. It issues `SELECT` and `WITH` statements only, opens no transaction and
 * writes nothing. Track 5 writes the rows.
 */
import { sql } from "drizzle-orm";
import { z } from "zod";
import type { DB } from "@reading-advantage/db";
import {
  directoryReportFeedDayRowSchema,
  directoryStudentDayFactRowSchema,
  directoryUuidSchema,
  type BangkokDay,
  type DirectoryReportFeedDayRow,
  type DirectoryStudentDayFactRow,
} from "@reading-advantage/types/directory";
import { createTenantDB } from "../db-contract.js";
import { assertBangkokDay } from "./metrics.js";
import { studentDayEventsSql } from "./student-day-sql.js";

/** The role and school of one person on one day, as the view gives them. */
export interface DayMembership {
  role: "STUDENT" | "TEACHER" | "ADMIN" | "OTHER";
  schoolId: string | null;
}

/** The injected port that gives the role, school and term of a person on a day (DSH-10). */
export interface StudentDayView {
  /** Lists the schools with a live `STUDENT` membership on the day. */
  coveredSchools(day: BangkokDay): Promise<string[]>;
  /** Gives the role and school of each person on the day. A person with no entry has no membership. */
  membershipsOnDay(day: BangkokDay, persons: string[]): Promise<Map<string, DayMembership>>;
  /** Gives the term key that holds the day for the school, or `none` (PRV-4). */
  termKey(day: BangkokDay, schoolId: string): Promise<string>;
}

/** The input of one run. */
export interface CollectStudentDayInput {
  db: DB;
  day: string;
  program?: "primary";
  view?: StudentDayView;
  now?: Date;
}

/** The result of one run. `rejected` counts the events of students with no school or no membership. */
export interface CollectStudentDayResult {
  day: BangkokDay;
  program: "primary";
  rows: DirectoryStudentDayFactRow[];
  rejected: number;
  coverage: DirectoryReportFeedDayRow[];
}

/** Why a run failed. */
export type CollectStudentDayErrorCode = "negative_xp" | "program_not_supported" | "query_response_invalid";

/** Thrown when a run cannot give correct rows. */
export class CollectStudentDayError extends Error {
  /**
   * Builds the error.
   * @param code The reason.
   */
  constructor(public readonly code: CollectStudentDayErrorCode) {
    super(`The collector run failed: ${code}`);
    this.name = "CollectStudentDayError";
  }
}

/**
 * Reads the rows of a raw query result and fails closed. The postgres-js driver returns an array;
 * the other drivers return an object with a `rows` array. Any other response (`undefined`, `null`,
 * an object with no `rows` array) is not a read of zero rows, so it rejects the run. Every row must
 * be an object.
 * @param result The result of `db.execute`.
 * @returns The rows. A valid empty array gives an empty list.
 * @throws {CollectStudentDayError} `query_response_invalid` when the result holds no row array, or a row is not an object.
 */
function strictRowsOf(result: unknown): Record<string, unknown>[] {
  const rows = Array.isArray(result) ? result : (result as { rows?: unknown } | null | undefined)?.rows;
  if (!Array.isArray(rows)) throw new CollectStudentDayError("query_response_invalid");
  if (rows.some((row) => typeof row !== "object" || row === null || Array.isArray(row))) {
    throw new CollectStudentDayError("query_response_invalid");
  }
  return rows as Record<string, unknown>[];
}

/**
 * Parses one raw row with a schema and fails closed with a fixed error, so no value of the row
 * reaches the error.
 * @param schema The schema of the row.
 * @param row The raw row.
 * @returns The parsed row.
 * @throws {CollectStudentDayError} `query_response_invalid` when the row does not match the schema.
 */
function parseRow<S extends z.ZodTypeAny>(schema: S, row: unknown): z.output<S> {
  const parsed = schema.safeParse(row);
  if (!parsed.success) throw new CollectStudentDayError("query_response_invalid");
  return parsed.data;
}

/**
 * Checks a school id from a query or a view and writes it in lower case, so the two case forms of
 * one UUID are one school (CON-3, C-4).
 * @param value The school id.
 * @returns The school id in lower case.
 * @throws {CollectStudentDayError} `query_response_invalid` when the value is not a UUID.
 */
function normaliseSchoolId(value: unknown): string {
  return parseRow(directoryUuidSchema, value).toLowerCase();
}

const RAW_DB_REASON =
  "directory collector: user_activity, xp_logs, and lesson steps are REFERENTIAL; the run groups events by person and takes the school from the view, not from users.school_id";

/** One row of the default membership query. */
const membershipRowSchema = z.object({
  id: z.string().min(1),
  role: z.string(),
  school_id: z.string().nullable(),
});

/** One row of the default coverage query. */
const coverageRowSchema = z.object({ school_id: z.string() });

/** One row of the events query. `xp` and the counts arrive as numbers or digit strings. */
const eventRowSchema = z.object({
  person_id: z.string().min(1),
  events: z.coerce.number().int(),
  lessons: z.coerce.number().int(),
  items: z.coerce.number().int(),
  xp: z.coerce.number().int(),
  last_event_at: z.string().nullable(),
});

const USER_CHUNK = 1000;

/**
 * Lists the ids of a list in chunks, so one statement has few parameters.
 * @param ids The ids.
 * @returns The chunks.
 */
function chunksOf(ids: string[]): string[][] {
  const chunks: string[][] = [];
  for (let index = 0; index < ids.length; index += USER_CHUNK) chunks.push(ids.slice(index, index + USER_CHUNK));
  return chunks;
}

/**
 * Builds the default view. It reads `users.role` and `users.school_id` as they are now, so it
 * cannot recover a past school or a past role. Its term key is `none`. The membership view of the
 * directory comes with track 5 (C-6).
 * @param db The program database.
 * @returns The view.
 */
export function currentSchoolView(db: DB): StudentDayView {
  const raw = createTenantDB(db, { schoolId: null }).unscoped(RAW_DB_REASON);
  return {
    async coveredSchools() {
      const rows = strictRowsOf(
        await raw.execute(
          sql`select distinct u.school_id::text as school_id from users u where u.role = 'STUDENT' and u.school_id is not null order by 1`,
        ),
      );
      return rows.map((row) => parseRow(coverageRowSchema, row).school_id);
    },
    async membershipsOnDay(_day, persons) {
      const map = new Map<string, DayMembership>();
      for (const chunk of chunksOf(persons)) {
        const ids = sql.join(chunk.map((id) => sql`${id}`), sql`, `);
        const rows = strictRowsOf(
          await raw.execute(sql`select u.id, u.role::text as role, u.school_id::text as school_id from users u where u.id in (${ids})`),
        ).map((row) => parseRow(membershipRowSchema, row));
        for (const row of rows) {
          const role = row.role === "STUDENT" || row.role === "TEACHER" || row.role === "ADMIN" ? row.role : "OTHER";
          map.set(row.id, { role, schoolId: row.school_id });
        }
      }
      return map;
    },
    async termKey() {
      return "none";
    },
  };
}

/**
 * Collects the day fact rows and the feed coverage of one Bangkok day (C-1 to C-10). A run always
 * recomputes its whole day and covers its own day only. Any error rejects the call, so a failed
 * run returns no rows and no coverage.
 * @param input.db The program database. The run only reads it.
 * @param input.day The Bangkok day, a real calendar date.
 * @param input.program The program. Only `primary` is supported.
 * @param input.view The view of the run. The default reads the current `users` rows.
 * @param input.now The clock of `last_run_at`.
 * @returns The day, the program, the rows sorted by school and person, the count of rejected events, and the coverage.
 * @throws {RangeError} When the day is not a real calendar date.
 * @throws {CollectStudentDayError} `program_not_supported` for another program, `negative_xp` when the XP sum of a student is below 0, or `query_response_invalid` when a query returns no row array.
 */
export async function collectStudentDay(input: CollectStudentDayInput): Promise<CollectStudentDayResult> {
  assertBangkokDay(input.day);
  const day: BangkokDay = input.day;
  const program: string = input.program ?? "primary";
  if (program !== "primary") throw new CollectStudentDayError("program_not_supported");

  const raw = createTenantDB(input.db, { schoolId: null }).unscoped(RAW_DB_REASON);
  const view = input.view ?? currentSchoolView(input.db);
  const now = input.now ?? new Date();

  const events = strictRowsOf(await raw.execute(studentDayEventsSql(day))).map((row) => parseRow(eventRowSchema, row));
  const memberships = events.length
    ? await view.membershipsOnDay(day, events.map((row) => row.person_id))
    : new Map<string, DayMembership>();
  if (!(memberships instanceof Map)) throw new CollectStudentDayError("query_response_invalid");

  let rejected = 0;
  const students: Array<{ schoolId: string; event: (typeof events)[number] }> = [];
  for (const event of events) {
    const membership = memberships.get(event.person_id);
    if (!membership) {
      rejected += event.events;
    } else if (membership.role === "STUDENT") {
      if (membership.schoolId === null) rejected += event.events;
      else students.push({ schoolId: normaliseSchoolId(membership.schoolId), event });
    }
  }

  if (students.some(({ event }) => event.xp < 0)) throw new CollectStudentDayError("negative_xp");

  const termKeys = new Map<string, string>();
  for (const { schoolId } of students) {
    if (!termKeys.has(schoolId)) termKeys.set(schoolId, await view.termKey(day, schoolId));
  }

  const rows = students
    .map(({ schoolId, event }) =>
      directoryStudentDayFactRowSchema.parse({
        day,
        school_id: schoolId,
        person_id: event.person_id,
        program: "primary",
        term_key: termKeys.get(schoolId),
        events: event.events,
        lessons_done: event.lessons,
        items_read: event.items,
        xp_earned: event.xp,
        last_event_at: event.last_event_at,
      }),
    )
    .sort((a, b) => compareText(a.school_id, b.school_id) || compareText(a.person_id, b.person_id));

  const covered: unknown = await view.coveredSchools(day);
  if (!Array.isArray(covered)) throw new CollectStudentDayError("query_response_invalid");
  const coveredSchools = [...new Set(covered.map(normaliseSchoolId))].sort(compareText);
  const coverage = coveredSchools.map((schoolId) =>
    directoryReportFeedDayRowSchema.parse({
      school_id: schoolId,
      program: "primary",
      day,
      last_run_at: now.toISOString(),
      rows_written: rows.filter((row) => row.school_id === schoolId).length,
    }),
  );

  return { day, program: "primary", rows, rejected, coverage };
}

/**
 * Compares two texts by code unit, so the sort does not depend on the locale.
 * @param a The first text.
 * @param b The second text.
 * @returns A negative, zero or positive sign.
 */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
