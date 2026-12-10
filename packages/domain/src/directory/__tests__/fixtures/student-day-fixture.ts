/**
 * Fixtures and test views for the collector tests (task 2.1).
 *
 * The files of `packages/domain/src/directory/` do not exist yet, so this file
 * imports no stub name. The input shapes below are the shapes of section 5.1
 * of the track specification. The tests build the pure inputs from them and
 * the PGlite tests seed the real Primary tables.
 */
import { sql } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import type {
  BangkokDay,
  DirectoryProgram,
  DirectoryStudentDayFactRow,
  DirectorySubject,
} from "@reading-advantage/types/directory";
import {
  countActiveStudents,
  countActivityEvents,
  countArticlesOpened,
  rowsOf,
  sumXpEarned,
  toInt,
  windowBoundsSql,
} from "../../../primary-dashboards/activity.js";
import { dashboardWindow } from "../../../primary-dashboards/window.js";
import { SCHOOL_A, SCHOOL_B } from "../../../__tests__/helpers/dashboardSeed.js";
import type { TestDb } from "../../../__tests__/helpers/testDb.js";

export { SCHOOL_A, SCHOOL_B };

/** The comparison day X of the fixtures. */
export const X: BangkokDay = "2026-10-12";

/** One Bangkok day, as the specification writes it. */
type Day = BangkokDay;

/** One day fact row, as the pure functions read it (section 5.1). */
export interface FactRef {
  schoolId: string;
  personId: string;
  program: DirectoryProgram;
  day: Day;
}

/** One licence, as the pure functions read it (section 5.1). */
export interface LicenceIn {
  id: string;
  schoolId: string;
  subject: DirectorySubject;
  status: "active" | "expired" | "cancelled";
  seatCount: number;
  startsOn: Day;
  endsOn: Day;
}

/** One seat row, as the pure functions read it (section 5.1). */
export interface SeatIn {
  licenceId: string;
  personId: string;
  releasedAt: string | null;
}

/** One membership row, as the pure functions read it (section 5.1). */
export interface MembershipIn {
  personId: string;
  schoolId: string;
  program: DirectoryProgram | null;
  role: "STUDENT" | "TEACHER" | "ADMIN";
  startsOn: Day;
  endsOn: Day | null;
  revokedAt: string | null;
}

/** One class link row, as the pure functions read it (section 5.1). */
export interface LinkIn {
  classId: string;
  personId: string;
  role: "student" | "teacher";
  joinedOn: Day;
  endsOn: Day | null;
}

/** One covered feed day, as the pure functions read it (section 5.1). */
export interface FeedDayIn {
  schoolId: string;
  program: DirectoryProgram;
  day: Day;
  rowsWritten: number;
}

/** One membership of a person on a day, as the view gives it (section 5). */
export interface DayMembership {
  role: "STUDENT" | "TEACHER" | "ADMIN" | "OTHER";
  schoolId: string | null;
}

/** The injected port that gives the role, school and term of a person on a day. */
export interface TestDayView {
  coveredSchools(day: Day): Promise<string[]>;
  membershipsOnDay(day: Day, persons: string[]): Promise<Map<string, DayMembership>>;
  termKey(day: Day, schoolId: string): Promise<string>;
}

/** The five numbers of the equality contract (section 6). */
export interface FiveNumbers {
  events: number;
  lessons: number;
  items: number;
  xp: number;
  active: number;
}

/** Builds one fact row. */
export function fact(schoolId: string, personId: string, program: DirectoryProgram, day: Day): FactRef {
  return { schoolId, personId, program, day };
}

/**
 * The F-SEED rows of school A that the pure tests read. The seed events are
 * on 6, 8, 11 and 12 October, plus s3 on 20 September.
 */
export const SEED_FACTS: FactRef[] = [
  fact(SCHOOL_A, "s1", "primary", "2026-10-12"),
  fact(SCHOOL_A, "s2", "primary", "2026-10-08"),
  fact(SCHOOL_A, "s2", "primary", "2026-10-11"),
  fact(SCHOOL_A, "s5", "primary", "2026-10-06"),
  fact(SCHOOL_A, "s3", "primary", "2026-09-20"),
];

/** The F-FACTS rows of person p1 (section 7). */
export const FACTS_P1: FactRef[] = [
  fact(SCHOOL_A, "p1", "primary", "2026-10-09"),
  fact(SCHOOL_A, "p1", "science", "2026-10-11"),
  fact(SCHOOL_A, "p1", "primary", "2026-10-14"),
  fact(SCHOOL_B, "p1", "primary", "2026-10-12"),
];

/** The class ids of F-SEATS. */
export const CLASS_C1 = "20000000-0000-4000-8000-0000000000c1";
export const CLASS_C2 = "20000000-0000-4000-8000-0000000000c2";
export const CLASS_C3 = "20000000-0000-4000-8000-0000000000c3";
export const CLASS_C4 = "20000000-0000-4000-8000-0000000000c4";

/** The F-SEATS rows (section 7). */
export const SEATS: {
  licences: LicenceIn[];
  seats: SeatIn[];
  memberships: MembershipIn[];
  links: LinkIn[];
  facts: FactRef[];
} = {
  licences: [
    {
      id: "lic-english-live",
      schoolId: SCHOOL_A,
      subject: "english",
      status: "active",
      seatCount: 10,
      startsOn: "2026-09-01",
      endsOn: "2027-02-28",
    },
    {
      id: "lic-english-ended",
      schoolId: SCHOOL_A,
      subject: "english",
      status: "active",
      seatCount: 5,
      startsOn: "2026-01-01",
      endsOn: "2026-08-31",
    },
    {
      id: "lic-science-cancelled",
      schoolId: SCHOOL_A,
      subject: "science",
      status: "cancelled",
      seatCount: 3,
      startsOn: "2026-01-01",
      endsOn: "2027-01-01",
    },
    {
      id: "lic-math-live",
      schoolId: SCHOOL_A,
      subject: "math",
      status: "active",
      seatCount: 4,
      startsOn: "2026-09-01",
      endsOn: "2026-11-11",
    },
  ],
  seats: [
    { licenceId: "lic-english-live", personId: "s1", releasedAt: null },
    { licenceId: "lic-english-live", personId: "s2", releasedAt: null },
    { licenceId: "lic-english-live", personId: "s3", releasedAt: null },
    { licenceId: "lic-english-live", personId: "t1", releasedAt: null },
    { licenceId: "lic-english-live", personId: "s5", releasedAt: null },
    { licenceId: "lic-english-live", personId: "s6", releasedAt: null },
    { licenceId: "lic-english-live", personId: "s7", releasedAt: "2026-10-01T00:00:00Z" },
  ],
  memberships: [
    { personId: "s1", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
    { personId: "s2", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
    { personId: "s3", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
    { personId: "s4", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
    { personId: "t1", schoolId: SCHOOL_A, program: null, role: "TEACHER", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
    { personId: "s5", schoolId: SCHOOL_A, program: "science", role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
    { personId: "s6", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: "2026-10-11", revokedAt: null },
    { personId: "s7", schoolId: SCHOOL_A, program: null, role: "STUDENT", startsOn: "2026-01-01", endsOn: null, revokedAt: null },
  ],
  links: [
    { classId: CLASS_C1, personId: "s1", role: "student", joinedOn: "2026-01-01", endsOn: null },
    { classId: CLASS_C1, personId: "s3", role: "student", joinedOn: "2026-01-01", endsOn: null },
    { classId: CLASS_C1, personId: "s4", role: "student", joinedOn: "2026-01-01", endsOn: null },
    { classId: CLASS_C1, personId: "s2", role: "student", joinedOn: "2026-01-01", endsOn: "2026-10-11" },
    { classId: CLASS_C2, personId: "s1", role: "student", joinedOn: "2026-01-01", endsOn: null },
    { classId: CLASS_C2, personId: "s2", role: "student", joinedOn: "2026-01-01", endsOn: null },
    { classId: CLASS_C2, personId: "s3", role: "student", joinedOn: "2026-10-13", endsOn: null },
    { classId: CLASS_C3, personId: "t1", role: "teacher", joinedOn: "2026-01-01", endsOn: null },
    { classId: CLASS_C3, personId: "s4", role: "student", joinedOn: "2026-01-01", endsOn: null },
  ],
  facts: [
    fact(SCHOOL_A, "s1", "primary", X),
    fact(SCHOOL_A, "s1", "reading", X),
    fact(SCHOOL_A, "s2", "primary", "2026-10-07"),
    fact(SCHOOL_A, "s4", "primary", "2026-10-10"),
    fact(SCHOOL_A, "s7", "primary", "2026-10-11"),
  ],
};

/** The F-TRANSFER test view: sT moves from school A to school B on 9 October. */
export const TRANSFER_DAY: Day = "2026-10-09";
export const transferView: TestDayView = {
  async coveredSchools() {
    return [SCHOOL_A, SCHOOL_B];
  },
  async membershipsOnDay(day, persons) {
    const map = new Map<string, DayMembership>();
    for (const person of persons) {
      if (person === "sT") {
        map.set(person, { role: "STUDENT", schoolId: day < TRANSFER_DAY ? SCHOOL_A : SCHOOL_B });
      } else if (person === "sA") {
        map.set(person, { role: "STUDENT", schoolId: SCHOOL_A });
      } else if (person === "sB") {
        map.set(person, { role: "STUDENT", schoolId: SCHOOL_B });
      }
    }
    return map;
  },
  async termKey() {
    return "none";
  },
};

/** The F-FORMER test view: pf is a STUDENT on 8 October and a TEACHER from 9 October. */
export const formerView: TestDayView = {
  async coveredSchools(day) {
    return day === "2026-10-08" ? [SCHOOL_A] : [];
  },
  async membershipsOnDay(day, persons) {
    const map = new Map<string, DayMembership>();
    if (persons.includes("pf")) {
      map.set("pf", {
        role: day === "2026-10-08" ? "STUDENT" : "TEACHER",
        schoolId: SCHOOL_A,
      });
    }
    return map;
  },
  async termKey() {
    return "none";
  },
};

/**
 * Builds the F-TERMS view over the F-SEED users: school A holds `2026-T2`,
 * school B holds `none`.
 * @param termKeyBySchool The term key of each school.
 * @returns The view of the run.
 */
export function seedTermView(
  termKeyBySchool: Record<string, string> = { [SCHOOL_A]: "2026-T2", [SCHOOL_B]: "none" },
): TestDayView {
  const schoolOf: Record<string, string> = {
    s1: SCHOOL_A,
    s2: SCHOOL_A,
    s3: SCHOOL_A,
    s4: SCHOOL_A,
    s5: SCHOOL_A,
    sb1: SCHOOL_B,
  };
  return {
    async coveredSchools() {
      return [SCHOOL_A, SCHOOL_B];
    },
    async membershipsOnDay(_day, persons) {
      const map = new Map<string, DayMembership>();
      for (const person of persons) {
        const schoolId = schoolOf[person];
        if (schoolId) map.set(person, { role: "STUDENT", schoolId });
      }
      return map;
    },
    async termKey(_day, schoolId) {
      return termKeyBySchool[schoolId] ?? "none";
    },
  };
}

/** Runs a list of raw SQL statements. */
async function runStatements(h: TestDb, statements: string[]): Promise<void> {
  for (const statement of statements) await h.db.execute(sql.raw(statement));
}

/**
 * Seeds the F-TRANSFER fixture: schools A and B, sT in school B with 2 events
 * on 8 October and 3 on 9 October, and sA and sB with one event on 9 October.
 * @param h The test database.
 */
export async function seedTransfer(h: TestDb): Promise<void> {
  await runStatements(h, [
    "set session_replication_role = replica",
    `insert into schools (id, name) values ('${SCHOOL_A}', 'School A'), ('${SCHOOL_B}', 'School B')`,
    `insert into users (id, username, display_username, name, role, school_id, created_at) values
      ('sT', 'sT', 'sT', 'Name sT', 'STUDENT', '${SCHOOL_B}', '2026-01-01T00:00:00'),
      ('sA', 'sA', 'sA', 'Name sA', 'STUDENT', '${SCHOOL_A}', '2026-01-01T00:00:00'),
      ('sB', 'sB', 'sB', 'Name sB', 'STUDENT', '${SCHOOL_B}', '2026-01-01T00:00:00')`,
    `insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
      ('sT', 5, 'sT-1', 'article', '2026-10-08T02:00:00'),
      ('sT', 5, 'sT-2', 'article', '2026-10-08T03:00:00'),
      ('sT', 5, 'sT-3', 'article', '2026-10-09T02:00:00'),
      ('sT', 5, 'sT-4', 'article', '2026-10-09T03:00:00'),
      ('sT', 5, 'sT-5', 'article', '2026-10-09T04:00:00'),
      ('sA', 7, 'sA-1', 'article', '2026-10-09T02:00:00'),
      ('sB', 3, 'sB-1', 'article', '2026-10-09T02:00:00')`,
    "set session_replication_role = origin",
  ]);
}

/**
 * Seeds the F-FORMER fixture: school A, pf with current role TEACHER and 2
 * events on 8 October and 1 on 9 October.
 * @param h The test database.
 */
export async function seedFormer(h: TestDb): Promise<void> {
  await runStatements(h, [
    "set session_replication_role = replica",
    `insert into schools (id, name) values ('${SCHOOL_A}', 'School A')`,
    `insert into users (id, username, display_username, name, role, school_id, created_at) values
      ('pf', 'pf', 'pf', 'Name pf', 'TEACHER', '${SCHOOL_A}', '2026-01-01T00:00:00')`,
    `insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
      ('pf', 5, 'pf-1', 'article', '2026-10-08T02:00:00'),
      ('pf', 5, 'pf-2', 'article', '2026-10-08T03:00:00'),
      ('pf', 7, 'pf-3', 'article', '2026-10-09T02:00:00')`,
    "set session_replication_role = origin",
  ]);
}

/**
 * Adds the F-NEG students to a seeded database: sn has +10 and -30 XP on
 * 12 October, sz has +10 and -10 on 11 October.
 * @param h The test database.
 */
export async function addNegativeStudents(h: TestDb): Promise<void> {
  await runStatements(h, [
    "set session_replication_role = replica",
    `insert into users (id, username, display_username, name, role, school_id, created_at) values
      ('sn', 'sn', 'sn', 'Name sn', 'STUDENT', '${SCHOOL_A}', '2026-01-01T00:00:00'),
      ('sz', 'sz', 'sz', 'Name sz', 'STUDENT', '${SCHOOL_A}', '2026-01-01T00:00:00')`,
    `insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
      ('sn', 10, 'sn-1', 'article', '2026-10-12T02:00:00'),
      ('sn', -30, 'sn-2', 'article', '2026-10-12T03:00:00'),
      ('sz', 10, 'sz-1', 'article', '2026-10-11T02:00:00'),
      ('sz', -10, 'sz-2', 'article', '2026-10-11T03:00:00')`,
    "set session_replication_role = origin",
  ]);
}

/**
 * Adds the F-COVERAGE school C and its student sc1, who has no event.
 * @param h The test database.
 */
export const SCHOOL_C = "10000000-0000-4000-8000-00000000000c";
export async function addCoverageSchool(h: TestDb): Promise<void> {
  await runStatements(h, [
    "set session_replication_role = replica",
    `insert into schools (id, name) values ('${SCHOOL_C}', 'School C')`,
    `insert into users (id, username, display_username, name, role, school_id, created_at) values
      ('sc1', 'sc1', 'sc1', 'Name sc1', 'STUDENT', '${SCHOOL_C}', '2026-01-01T00:00:00')`,
    "set session_replication_role = origin",
  ]);
}

/**
 * Adds one late xp_logs row for s1 at 2026-10-12T03:00:00Z (F-LATE).
 * @param h The test database.
 */
export async function addLateXp(h: TestDb): Promise<void> {
  await runStatements(h, [
    "set session_replication_role = replica",
    `insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
      ('s1', 3, 'late-1', 'article', '2026-10-12T03:00:00')`,
    "set session_replication_role = origin",
  ]);
}

/** The sentinel strings of F-PRIVACY. */
export const PRIVACY_SENTINELS = [
  "SENTINEL-NAME-1",
  "SENTINEL-USER-1",
  "SENTINEL-META-1",
  "SENTINEL-DETAIL-1",
  "SENTINEL-ACT-1",
] as const;

/**
 * Writes the F-PRIVACY sentinels into the user and event rows of a seeded
 * database.
 * @param h The test database.
 */
export async function addPrivacySentinels(h: TestDb): Promise<void> {
  await runStatements(h, [
    `update users set name = '${PRIVACY_SENTINELS[0]}', username = '${PRIVACY_SENTINELS[1]}' where id = 's1'`,
    `update user_activity set metadata = '${PRIVACY_SENTINELS[2]}', details = '{"note":"${PRIVACY_SENTINELS[3]}"}'::jsonb where target_id = 'a1'`,
    `update xp_logs set activity_id = '${PRIVACY_SENTINELS[4]}' where activity_id = 'x1'`,
  ]);
}

/** Counts one school's five numbers from the collector rows of a run. */
/**
 * Counts one school's five numbers from the collector rows of a one-day run.
 * A run has one row for each person of the school, so the active count is the
 * count of rows (not a fresh distinct-person set): a duplicate row must fail.
 * @param rows The collector rows.
 * @param schoolId The school.
 * @returns The five numbers.
 */
export function collectorNumbers(rows: DirectoryStudentDayFactRow[], schoolId: string): FiveNumbers {
  const mine = rows.filter((row) => row.school_id === schoolId);
  return {
    events: mine.reduce((total, row) => total + row.events, 0),
    lessons: mine.reduce((total, row) => total + row.lessons_done, 0),
    items: mine.reduce((total, row) => total + row.items_read, 0),
    xp: mine.reduce((total, row) => total + row.xp_earned, 0),
    active: mine.length,
  };
}

/** Maps the collector rows to the fact references of the pure functions. */
export function factRefs(rows: DirectoryStudentDayFactRow[]): FactRef[] {
  return rows.map((row) => ({
    schoolId: row.school_id,
    personId: row.person_id,
    program: row.program,
    day: row.day,
  }));
}

/** Maps the coverage rows to the feed day inputs of the pure functions. */
export function feedDayRefs(
  rows: Array<{ school_id: string; program: DirectoryProgram; day: Day; rows_written: number }>,
): FeedDayIn[] {
  return rows.map((row) => ({
    schoolId: row.school_id,
    program: row.program,
    day: row.day,
    rowsWritten: row.rows_written,
  }));
}

/** Runs one Primary query for the day of one school. */
function dayWindow(day: Day) {
  return dashboardWindow(1, new Date(`${day}T10:00:00+07:00`));
}

/** Counts the lesson-step branch of the Primary event rule in one day. */
async function primaryLessonCount(db: DB, schoolId: string, day: Day): Promise<number> {
  const bounds = windowBoundsSql(dayWindow(day));
  const rows = rowsOf<{ n: unknown }>(
    await db.execute(sql`
      select count(*)::int as n
      from primary_student_lesson_steps l
      join users u on u.id = l.student_id
      where u.school_id = ${schoolId}::uuid and u.role = 'STUDENT'
        and l.status = 'done' and l.done_at is not null
        and l.done_at >= ${bounds.utcStart} and l.done_at < ${bounds.utcEnd}`),
  );
  return toInt(rows[0]?.n);
}

/**
 * Reads the five numbers of section 6 from the Primary dashboard functions
 * for one school and one Bangkok day.
 * @param db The database.
 * @param schoolId The school.
 * @param day The Bangkok day.
 * @returns The five numbers.
 */
export async function primaryDayNumbers(db: DB, schoolId: string, day: Day): Promise<FiveNumbers> {
  const window = dayWindow(day);
  const scope = { kind: "school" as const, schoolId };
  const [events, items, xp, active, lessons] = await Promise.all([
    countActivityEvents({ db, scope, window }),
    countArticlesOpened({ db, scope, window }),
    sumXpEarned({ db, scope, window }),
    countActiveStudents({ db, scope, window }),
    primaryLessonCount(db, schoolId, day),
  ]);
  return { events, lessons, items, xp, active: active.active };
}

/**
 * Counts the three branches of the Primary event rule for one school and one
 * day, so the identity check of section 6 can join the sides.
 * @param db The database.
 * @param schoolId The school.
 * @param day The Bangkok day.
 * @returns The count of each branch.
 */
export async function primaryBranchCounts(
  db: DB,
  schoolId: string,
  day: Day,
): Promise<{ userActivity: number; xpLogs: number; lessonSteps: number }> {
  const bounds = windowBoundsSql(dayWindow(day));
  const rows = rowsOf<{ ua: unknown; xp: unknown; steps: unknown }>(
    await db.execute(sql`
      select
        (select count(*) from user_activity ua join users u on u.id = ua.user_id
          where u.school_id = ${schoolId}::uuid and u.role = 'STUDENT'
            and ua.created_at >= ${bounds.utcStart} and ua.created_at < ${bounds.utcEnd})::int as ua,
        (select count(*) from xp_logs x join users u on u.id = x.user_id
          where u.school_id = ${schoolId}::uuid and u.role = 'STUDENT'
            and x.created_at >= ${bounds.utcStart} and x.created_at < ${bounds.utcEnd})::int as xp,
        (select count(*) from primary_student_lesson_steps l join users u on u.id = l.student_id
          where u.school_id = ${schoolId}::uuid and u.role = 'STUDENT'
            and l.status = 'done' and l.done_at is not null
            and l.done_at >= ${bounds.utcStart} and l.done_at < ${bounds.utcEnd})::int as steps`),
  );
  const row = rows[0];
  return { userActivity: toInt(row?.ua), xpLogs: toInt(row?.xp), lessonSteps: toInt(row?.steps) };
}
