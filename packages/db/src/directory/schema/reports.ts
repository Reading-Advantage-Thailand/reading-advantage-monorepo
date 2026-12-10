import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import {
  directoryFeedStatusEnum,
  directoryProgramEnum,
  directoryTermStateEnum,
} from "./enums.js";
import { directoryClasses } from "./classes.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One day fact of one student in one program.
 *
 * The key is the day, the school id, the person id, and the program (DSH-1).
 * The row holds `term_key` as the term of the licence that holds the day, or
 * `none` (PRV-4). The row holds counts only. It holds no name, answer, text,
 * recording, device id, or credential.
 */
export const directoryReportStudentDay = pgTable(
  "report_student_day",
  {
    day: date("day").notNull(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    personId: text("person_id")
      .notNull()
      .references(() => directoryPeople.id),
    program: directoryProgramEnum("program").notNull(),
    termKey: text("term_key").notNull(),
    events: integer("events").default(0).notNull(),
    lessonsDone: integer("lessons_done").default(0).notNull(),
    itemsRead: integer("items_read").default(0).notNull(),
    xpEarned: integer("xp_earned").default(0).notNull(),
    lastEventAt: timestamp("last_event_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({
      name: "report_student_day_pkey",
      columns: [table.day, table.schoolId, table.personId, table.program],
    }),
    // DSH-12: a row exists only for a day with one event or more.
    check("report_student_day_events_check", sql`${table.events} >= 1`),
    check(
      "report_student_day_lessons_done_check",
      sql`${table.lessonsDone} >= 0`,
    ),
    check("report_student_day_items_read_check", sql`${table.itemsRead} >= 0`),
    check("report_student_day_xp_earned_check", sql`${table.xpEarned} >= 0`),
    index("report_student_day_school_day_idx").on(table.schoolId, table.day),
  ],
);

/**
 * One day fact of one class in one program.
 *
 * The key is the day, the school id, the class id, and the program (DSH-7).
 * The row holds the count of class activities.
 */
export const directoryReportClassDay = pgTable(
  "report_class_day",
  {
    day: date("day").notNull(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    classId: uuid("class_id")
      .notNull()
      .references(() => directoryClasses.id),
    program: directoryProgramEnum("program").notNull(),
    activities: integer("activities").default(0).notNull(),
  },
  (table) => [
    primaryKey({
      name: "report_class_day_pkey",
      columns: [table.day, table.schoolId, table.classId, table.program],
    }),
    check("report_class_day_activities_check", sql`${table.activities} >= 0`),
    index("report_class_day_school_day_idx").on(table.schoolId, table.day),
  ],
);

/**
 * The feed status of one school and one program.
 *
 * The key is the school id and the program. The row is written on every run,
 * also when the run finds no row (DSH-3).
 */
export const directoryReportFeedStatus = pgTable(
  "report_feed_status",
  {
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    program: directoryProgramEnum("program").notNull(),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    lastDay: date("last_day"),
    status: directoryFeedStatusEnum("status").default("missing").notNull(),
  },
  (table) => [
    primaryKey({
      name: "report_feed_status_pkey",
      columns: [table.schoolId, table.program],
    }),
  ],
);

/**
 * The term totals of one school and one program.
 *
 * The key is the school id, the program, and the term key. The row holds the
 * same counts as the day facts. A job writes it before it deletes the student
 * day rows (PRV-4).
 *
 * PRV-4: `state` moves from `open` to `frozen` to `completed`. The collector
 * creates the row as `open`, with the licence `ends_on` as `term_ends_on`
 * (null for the `none` term). Step A sets the totals and `frozen_at` on an
 * `open` row. Step B deletes the student rows and sets `completed_at`. The
 * check below keeps each state with its time.
 */
export const directoryReportSchoolTerm = pgTable(
  "report_school_term",
  {
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    program: directoryProgramEnum("program").notNull(),
    termKey: text("term_key").notNull(),
    students: integer("students").default(0).notNull(),
    events: integer("events").default(0).notNull(),
    lessonsDone: integer("lessons_done").default(0).notNull(),
    itemsRead: integer("items_read").default(0).notNull(),
    xpEarned: integer("xp_earned").default(0).notNull(),
    state: directoryTermStateEnum("state").default("open").notNull(),
    termEndsOn: date("term_ends_on"),
    frozenAt: timestamp("frozen_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({
      name: "report_school_term_pkey",
      columns: [table.schoolId, table.program, table.termKey],
    }),
    check("report_school_term_students_check", sql`${table.students} >= 0`),
    check("report_school_term_events_check", sql`${table.events} >= 0`),
    check(
      "report_school_term_lessons_done_check",
      sql`${table.lessonsDone} >= 0`,
    ),
    check("report_school_term_items_read_check", sql`${table.itemsRead} >= 0`),
    check("report_school_term_xp_earned_check", sql`${table.xpEarned} >= 0`),
    // PRV-4: each state carries its own time, and only its own time.
    check(
      "report_school_term_state_times_check",
      sql`(${table.state} = 'open' and ${table.frozenAt} is null and ${table.completedAt} is null) or (${table.state} = 'frozen' and ${table.frozenAt} is not null and ${table.completedAt} is null) or (${table.state} = 'completed' and ${table.frozenAt} is not null and ${table.completedAt} is not null)`,
    ),
  ],
);

/**
 * One covered day of one feed of one school and one program (DSH-12, DSH-13).
 *
 * The key is the school id, the program, and the day. A run for day X writes
 * or updates the row of X, also when it finds zero student rows. The console
 * shows 0 for a day only when this row exists, and "no data" when it does not.
 * `rows_written` is the count of the last run for that day, 0 or more.
 */
export const directoryReportFeedDay = pgTable(
  "report_feed_day",
  {
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    program: directoryProgramEnum("program").notNull(),
    day: date("day").notNull(),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    rowsWritten: integer("rows_written").default(0).notNull(),
  },
  (table) => [
    primaryKey({
      name: "report_feed_day_pkey",
      columns: [table.schoolId, table.program, table.day],
    }),
    index("report_feed_day_school_day_idx").on(table.schoolId, table.day),
    check("report_feed_day_rows_written_check", sql`${table.rowsWritten} >= 0`),
  ],
);
