# Track Specification: Metric definitions and collector

Author model: claude-agent/sonnet#xhigh

**Track ID:** `metric_definitions_20261211`
**Type:** specification, then a read-side function with its tests. No write path. **Written:** 2026-12-11. Revised after review round 1 (Revision record). It replaces the short draft of the build session.
**Source:** PM order 2026-12-10 23:35, card 7. Plan: `/home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md` (section 5, track 4 row).
**Contract:** `measure/archive/directory_contract_20261207/spec.md` (DSH-1 to DSH-13, PRV-2, PRV-4, SYN-10, section 18.2).
**Decisions and precedence:** every default holds until the named person answers (section 12). The contract and the Zod and Drizzle files win over this spec. This spec wins over `metrics.md` until task 1.3 ends.

## 1. Goal and scope

**Goal.** Each dashboard metric has one written definition and one source query. For one Bangkok day, the collector gives the same numbers as the Primary dashboard under current attribution (EQ-3).

The card covers the **read side** only. It computes the day fact rows of each school and program from a read-only query.

| In scope | Out of scope (owner) |
|---|---|
| Definitions M-01 to M-19 in `metrics.md`. | Any write, the upsert, `report_feed_status` and `report_feed_day` writes (track 5). |
| `collectStudentDay({ db, day })`: reads one program database, returns `report_student_day` rows and the feed coverage of the day. | A table, a migration, the directory database (tracks 3 and 5). |
| Pure functions on rows (section 5.1). Windows, seat holders, school row, class row, days since last activity, seats, licence end day, day cell state, correction guard. | Id translation through `program_id_map` (MOD-5), track M and track 5. |
| One equality test on fixtures and one read-only production comparison. | Event sources of Reading and other programs (track 5). This card reads the Primary sources. |
| | `report_class_day` and Storytime (DSH-7), term totals and retention jobs (PRV-4, track 5). The card changes no retention job. Audit rows and the `SYSTEM` actor of a correction run (DSH-11, track 5). Console pages (tracks 6 and 11). |

Vocabulary. One word has one meaning.

| Word | Meaning |
|---|---|
| Day fact | One row of `report_student_day`: one student, one program, one Bangkok day. |
| Run | One call of `collectStudentDay` for one day. |
| View | The injected port that gives the role, school and term of a person on a day (`StudentDayView`, section 5). |
| Live | ACC-7 on day D. Licence: `status = 'active'` and `starts_on <= D <= ends_on`. Membership: `starts_on <= D`, `ends_on` null or `>= D`, and `revoked_at` null or on a Bangkok day after D (QM-10). Class link (SYN-10): `joined_on <= D` and `ends_on` null or `>= D`. |
| Seat holder | A person who holds a seat with `released_at` null in a live licence of the subject on the last day of a window. The person also holds a live `STUDENT` membership of the school on that day. The membership is for a program of the subject or for all programs (DSH-13, REL-2). |

## 2. Inputs

| Input | Path and line | Use |
|---|---|---|
| Event rule, day key, bounds | `packages/domain/src/primary-dashboards/activity.ts:118-125` (`activityEventsSql`), `:35-37` (`bangkokDay`), `:69-78` (`windowBoundsSql`) | The three event sources. The Bangkok day on UTC columns. |
| Windows | `window.ts:13-24` (`dashboardWindow`), `platform.ts:12` (7 days), `school.ts:44,260-263` (30 days; range 7, 30 or 90) | The window arithmetic. M-07, M-08. |
| Alert rules | `school-rules.ts:6,10,61-65,72-75` | `LOW_ACTIVITY_PERCENT`, `LICENSE_SOON_DAYS`, the two alert functions. |
| Tenant access | `platform.ts:30-32`, `activity.ts:56-61` | `createTenantDB(db, { schoolId: null }).unscoped(reason)`. |
| Row contracts and tables | `packages/types/src/directory/entities.ts:205-216,258-264`, `packages/db/src/directory/schema/reports.ts:30-63,179-198` | The output rows and their column limits. |
| Directory seat tables, subject map | `packages/db/src/directory/schema/licences.ts:47,112`, `memberships.ts:64`, `classes.ts:24,67`; `packages/types/src/directory/common.ts:48-56` | The schema lines are the `export const ... = pgTable(` declarations. The SQL table name sits on the next line. `DIRECTORY_PROGRAM_SUBJECTS`. |
| Fixture | `packages/domain/src/__tests__/helpers/dashboardSeed.ts:32-82` (`seedDashboard`, `NOW`) | Two schools on PGlite. |

## 3. Rules and the reading this card applies

| Rule | What this card builds | Reading made here |
|---|---|---|
| DSH-9 | Windows M-07 and M-08. | The two constants `THIS_WEEK_DAYS` and `ALERT_ACTIVITY_WINDOW_DAYS` do not exist in `school-rules.ts`. The card defines them (QM-5). |
| DSH-10 | The view and `rejected`. | The collector never reads the program row for the school or the role of a day. It asks the view. The SQL has no role filter. Only the default view reads the current `users` row (C-6). |
| DSH-11 | The full recompute and `assertDayCorrectable`. | A run always recomputes its whole day. The guard refuses a `frozen` or `completed` term. It also refuses a day past retention. For an `open` term the retention day is the term end plus 1 year. For `none` it is the day plus 1 year (PRV-4, P-8). |
| DSH-12 | Coverage and the cell state. | A run covers its own day only. It never fills an earlier day. |
| DSH-13 | M-09 to M-11. | Only seat holders (section 1) count in the numerator and the denominator. A teacher, an admin, a student with no seat and a student with no live membership never count (QM-7). |

## 4. Metrics

Privacy class `C` means counts, days, instants and state words. No metric holds a name, answer, text, recording, device id or credential (DSH-1, PRV-2). The ids `school_id` and `person_id` appear only in day fact rows.

### 4.1 Definitions

| Id | Name | Definition | Unit | Window | Rules | Class |
|---|---|---|---|---|---|---|
| M-01 | Events | Count of activity events of one person in one program on one Bangkok day. One action can add two events: an article read adds a `user_activity` row and an `xp_logs` row. | integer, 1 or more in a row | 1 day | DSH-1, DSH-2, DSH-12 | C |
| M-02 | Lessons done | Count of lesson steps that the student finished on the day. A lesson has up to 14 steps, so the count is steps (QM-1). | integer, 0 or more | 1 day | DSH-1 | C |
| M-03 | Items read | Count of articles that the student opened on the day. | integer, 0 or more | 1 day | DSH-1 | C |
| M-04 | XP earned | Sum of the XP that the student earned on the day. | integer, 0 or more | 1 day | DSH-1 | C |
| M-05 | Last event time | The newest event instant of the student on the day, in UTC with 3 millisecond digits and `Z`. | ISO 8601 instant | 1 day | DSH-1 | C |
| M-06 | Term key | The `term_key` of the one licence that holds the day for the school and the subject. `none` when no licence holds it. | text | 1 day | DSH-1, PRV-4 | C |
| M-07 | This week | The 7 Bangkok days that end on day X, X included. | days | 7 days | DSH-9 | C |
| M-08 | Alert window | The 30 Bangkok days that end on day X, X included. | days | 30 days | DSH-9 | C |
| M-09 | Active students | Students with one day fact row or more in the window, for one school and one subject. A student of two programs of one subject counts once. | students | M-07 or M-08 | DSH-9, DSH-13 | C |
| M-10 | Active percent, school row | M-09 restricted to seat holders, divided by the seat holders of the subject on the last day of the window. Whole percent. `no_seats` when no seat holder exists. | percent or null | M-07 or M-08 | DSH-6, DSH-13 | C |
| M-11 | Active percent, class row | M-10 for the seat holders who also have a live link in the class on the last day. One row for each class of the school that is not archived (QM-11). `no_seats` when the class has no such holder. | percent or null | M-07 or M-08 | DSH-6, DSH-13 | C |
| M-12 | Days since last activity | Day X minus the day of the newest day fact row of the student in the school, in any program, with `day <= X`. Null when the student has no such row. | days or null | rows up to X | DSH-6 | C |
| M-13 | Last activity day | The newest day, up to and including X, that has a day fact row of the school and subject. | day or null | rows up to X | DSH-4 | C |
| M-14 | School needs a call | For one school and subject. True when `lowActivityAlert` or `licenseEndsSoonAlert` fires. The first takes the raw M-10 numerator and denominator over M-08, not the rounded percent. The second takes the days from X to M-19. | flag | M-08 | DSH-4, DSH-9 | C |
| M-15 | Feed day coverage | For a school, a program and a day: `covered` with a row count of 0 or more, or `absent`. A student cell shows `values`, `zero` or `no_data`. | state | 1 day | DSH-12, DSH-13 | C |
| M-16 | Feed age | The age of the last run in school hours (07:00 to 17:00 Bangkok, Monday to Friday). `ok`: 3 hours or less. `late`: over 3 and up to 10. `missing`: over 10, or no run ever. Definition only (DSH-3, Q12, QM-4). | school hours | none | DSH-3 | C |
| M-17 | Seats sold | Sum of `seat_count` of the live licences of the school and subject on day X. | seats | day X | DSH-4, ACC-7 | C |
| M-18 | Seats used | Count of seat rows of those licences with `released_at` null on day X. It counts rows, not holders: a seat row still uses the seat (SEAT-1, REL-4). | seats | day X | DSH-4, SEAT-1 | C |
| M-19 | Licence end day | The `ends_on` of the live licence of the school and subject. Null when none. | day or null | day X | DSH-4, REL-3 | C |

### 4.2 Source queries

"Computes" means the Primary dashboard computes it today, in the named file. M-14 is true for a school when it is true for one of its subjects (QM-12).

| Id | Source query (tables and columns) | Primary query it generalises | Status |
|---|---|---|---|
| M-01 | Count rows of `user_activity.created_at`, `xp_logs.created_at` and `primary_student_lesson_steps.done_at` (`status = 'done'`, `done_at` not null) inside `[day 00:00+07, day+1 00:00+07)`. Group by person. No join to `users` and no role filter: the view gives role and school (C-2). | `activityEventsSql` `activity.ts:118-125`, `countActivityEvents` `:208-214`, `school.ts:293` | Computes, as a school total of current `STUDENT` users in a window. Grouping by person and day is new. |
| M-02 | The third branch of M-01 only. | `activity.ts:123-124`: one branch of `activityEventsSql`, no count of its own | No Primary count. The equality check takes a reference count from a read-only query of that branch (section 6). |
| M-03 | `user_activity` rows with `activity_type = 'ARTICLE_READ'` and `created_at` in the day. | `countArticlesOpened` `activity.ts:223-232`, `platform.ts:49` | Computes. |
| M-04 | `sum(xp_logs.xp_earned)` with `created_at` in the day. `user_activity.xp_earned` is not summed. | `sumXpEarned` `activity.ts:241-250`, `school.ts:287` | Computes. |
| M-05 | `max` of the M-01 instants of the person on the day. | `getLastActivityByStudent` `activity.ts:384-392` | Computes over all time. One day is new. |
| M-06 | Port member `termKey`. In the directory: `licences.term_key` with `status = 'active'` and the day between `starts_on` and `ends_on`. Track 4 reads no licence table. | None. `licenses` has no term. | New. |
| M-07 | `dashboardWindow(7, instant in X)`. No table. | `PLATFORM_WINDOW_DAYS` `platform.ts:12`, `window.ts:13-24` | Computes. |
| M-08 | `dashboardWindow(30, instant in X)`. No table. | `LOW_ACTIVITY_DAYS` `school.ts:44,263` | Computes. |
| M-09 | Distinct `person_id` of `report_student_day` with `day` in the window, `events >= 1`, one school, and the programs of the subject (`DIRECTORY_PROGRAM_SUBJECTS`). | `activeStudentIdsSql` `activity.ts:144-146`, `countActiveStudents` `:171-181`, `getPlatformSchoolActivity` `:415-462` | Computes with the current school, role `STUDENT` and no subject. |
| M-10 | M-09 restricted to seat holders (P-1). Seats: `licence_seats.person_id` with `released_at` null in a live licence of the school and subject on the last day. Membership: `memberships` with `role = 'STUDENT'`, the school, `program` null or of the subject, live on the last day. Denominator: the count of holders. `Math.round(100 * a / b)`. | `countActiveStudents` `activity.ts:171-181` (denominator: all `STUDENT` users), `platform.ts:48`, `lowActivityAlert` `school-rules.ts:61-65` | Computes with another denominator. |
| M-11 | M-10 and `class_members` with `role = 'student'` and a live link (SYN-10). The query starts at `classes` of the school with `archived = false` and left joins links and holders, so a class with no holder keeps its row. | `countActiveStudentsByClass` `activity.ts:348-357`, `classMembersSql` `:86-95` (current links, no dates) | Computes with another link rule. |
| M-12 | Latest `report_student_day.day` of the person, with `school_id` of the school and `day <= X`. Subtract the day numbers (`dayKeyNumber`). | `teacher-home.ts:159,170-173`, `TEACHER_HOME_INACTIVE_DAYS` `teacher-contracts.ts:4` (both in `packages/domain/src/primary-home/`) | Computes a threshold filter (7 days) on days since the last event. It returns no days-since value. |
| M-13 | `max(day)` of the rows of the school and the programs of the subject, with `day <= X`. | `lastActivityDay` `platform.ts:53`, `last_by` `activity.ts:434-440` | Computes, without a subject. |
| M-14 | `schoolNeedsCall`: `lowActivityAlert(active, total)` on the raw counts of M-10 over M-08. `licenseEndsSoonAlert(d)` with `d` = `dayKeyNumber(M-19) - dayKeyNumber(X)`, none without a live licence. `lowActivityAlert` tests `active * 100 < 30 * total`, so 29 of 98 fires although the percent rounds to 30. | `school-rules.ts:6,10,61-65,72-75`, `school.ts:317-322` | Computes in the school dashboard, with all `STUDENT` users as total. The system dashboard shows only `platformSchoolStatus` (`platform-rules.ts:13-21`). |
| M-15 | `report_feed_day` row `(school_id, program, day)` and its `rows_written`. Cell: a `report_student_day` row gives `values`. No row and a feed day row give `zero`. Neither gives `no_data`. | None. Primary reads live tables and has no coverage. | New. |
| M-16 | `report_feed_status.last_run_at` and the clock. School hours: 07:00 to 17:00 Bangkok, Monday to Friday. A null `last_run_at` gives `missing`. | None. | New. Function and test belong to track 5. |
| M-17 | Directory `licences.seat_count` with `status = 'active'` and `starts_on <= X <= ends_on`. Primary: `licenses.max_users` with `status = 'active'` and `expiry_date` null or from today. | `getSchoolSeatUsage` `usage.ts:55-57,60`, `getSeatUsageBySchool` `:112-113,117-120`, `platform.ts:42,71-72` | Computes, without subject (`max_users`). Primary counts a null expiry as live. The directory `ends_on` is never null (MAP-6 covers the mapping). |
| M-18 | `licence_seats` with `released_at` null in those licences. | `seatsUsed` is the count of `STUDENT` users: `usage.ts:58,60`, `:115,120`, `platform.ts:50,71` | Computes with another rule. |
| M-19 | Directory `licences.ends_on` of the live licence. Primary: `licenses.expiry_date`. | `LICENSE_END_DAY` `usage.ts:39`, `getSchoolLicenseTiming` `:71-88` | Computes the days to the nearest end within 30 days. The end day is new. Null expiry is never an end. |

## 5. The collector

```ts
collectStudentDay(input: { db: DB; day: string; program?: "primary"; view?: StudentDayView; now?: Date }):
  Promise<{ day: string; program: "primary"; rows: DirectoryStudentDayFactRow[];
            rejected: number; coverage: DirectoryReportFeedDayRow[] }>
type DayMembership = { role: "STUDENT" | "TEACHER" | "ADMIN" | "OTHER"; schoolId: string | null };
interface StudentDayView {
  coveredSchools(day: string): Promise<string[]>;   // schools with a live STUDENT membership on the day
  membershipsOnDay(day: string, persons: string[]): Promise<Map<string, DayMembership>>; // no entry = no membership
  termKey(day: string, schoolId: string): Promise<string>;   // PRV-4; "none" when no licence holds the day
}
class CollectStudentDayError extends Error { code: "negative_xp" | "program_not_supported" | "query_response_invalid" }
```

A raw query response that is not a row array fails closed with `query_response_invalid`; an empty array stays a valid empty read. The error carries only the code.

| Id | Rule of the function |
|---|---|
| C-1 | It reads with `SELECT` only, in one pass over the three event tables, for the bounds of the day. It opens the database with `createTenantDB(db, { schoolId: null }).unscoped(reason)` as `platform.ts:30-32` does. It opens no transaction. |
| C-2 | The SQL groups the events of the day by person. It joins no `users` row and has no role filter. `view.membershipsOnDay` gives the role and school of each person on `day`. Role `STUDENT` with a school gives a row. Any other role gives no row and no `rejected`. A `STUDENT` with no school, or a person with no entry, gets no row. The events of that person count in `rejected` (DSH-10). |
| C-3 | A row exists for each student with `events >= 1`. Each row parses with `directoryStudentDayFactRowSchema`. The rows sort by `school_id`, then `person_id`. |
| C-4 | `coverage` has one row for each school of `view.coveredSchools`. `rows_written` equals the rows of that school. `last_run_at` is `now`. A run covers its own day only. |
| C-5 | Any error rejects the call. A failed run returns no rows and no coverage (DSH-3, FAIL-6). |
| C-6 | The default view `currentSchoolView(db)` reads `users.role` and `users.school_id` as they are now. It gives an entry for each user row. A `users.role` outside `STUDENT`, `TEACHER` and `ADMIN` (for example `SYSTEM`) becomes `OTHER`. Its `termKey` is `none`. Its `coveredSchools` are the schools that have a `STUDENT` user. It cannot recover a past school or role. The membership view of the directory comes with track 5. |
| C-7 | The ids are the local ids of the program database (QM-2). Track 5 translates them through `program_id_map`. |
| C-8 | The XP sum of each student who gets a row is checked after the view. A sum below 0 rejects the run with code `negative_xp`. A sum of 0 gives a row. The function never clamps (QM-3). |
| C-9 | A `day` that is not a real calendar date rejects with `RangeError`. A `program` other than `primary` rejects with code `program_not_supported`. |
| C-10 | Two runs on unchanged data give equal rows (DSH-2). `last_event_at` is the newest event instant of the row, read as UTC (M-05). |

### 5.1 Pure functions and the Red stub list

`Day` is `BangkokDay`: a real calendar date `YYYY-MM-DD`. Any other string throws `RangeError`. The types `DirectorySubject`, `DirectoryProgram` and `BangkokDay` come from `@reading-advantage/types/directory`.

```ts
type Day = BangkokDay;
interface MetricWindow { startDay: Day; endDay: Day; days: number }              // endDay is X
interface FactRef { schoolId: string; personId: string; program: DirectoryProgram; day: Day }   // one day fact, events >= 1
interface LicenceIn { id: string; schoolId: string; subject: DirectorySubject; status: "active" | "expired" | "cancelled";
                      seatCount: number; startsOn: Day; endsOn: Day }
interface SeatIn { licenceId: string; personId: string; releasedAt: string | null }
interface MembershipIn { personId: string; schoolId: string; program: DirectoryProgram | null; role: "STUDENT" | "TEACHER" | "ADMIN";
                         startsOn: Day; endsOn: Day | null; revokedAt: string | null }
interface LinkIn { classId: string; personId: string; role: "student" | "teacher"; joinedOn: Day; endsOn: Day | null }
interface FeedDayIn { schoolId: string; program: DirectoryProgram; day: Day; rowsWritten: number }
type ActiveCell = { state: "ok"; active: number; total: number; percent: number } | { state: "no_seats"; active: 0; total: 0; percent: null };
type CorrectionTerm = { state: "open" | "frozen" | "completed"; termEndsOn: Day | null };   // null for the term key "none"

metricWindow({ day, days }): MetricWindow
seatHolders({ schoolId, subject, lastDay, licences, seats, memberships }): ReadonlySet<string>
activePercent(active: number, total: number): ActiveCell
schoolRow({ schoolId, subject, window, facts, holders }): { activeStudents: number; cell: ActiveCell }                 // M-09, M-10
classRow({ classId, schoolId, subject, window, facts, holders, links }): { classId: string; cell: ActiveCell }         // M-11
daysSinceLastActivity({ schoolId, personId, day, facts }): number | null                                               // M-12
lastActivityDay({ schoolId, subject, day, facts }): Day | null                                                         // M-13
schoolNeedsCall({ active, total, day, licenceEnd }): { lowActivity: boolean; licenceEndsSoon: boolean; needsCall: boolean }   // M-14
seatsSoldUsed({ schoolId, subject, day, licences, seats }): { sold: number; used: number }                             // M-17, M-18
licenceEndDay({ schoolId, subject, day, licences }): Day | null                                                       // M-19
feedDayState({ schoolId, program, day, personId, rows, feedDays }): { covered: boolean; rowsWritten: number | null; cell: "values" | "zero" | "no_data" }   // M-15
assertDayCorrectable({ day, today, term }: { day: Day; today: Day; term: CorrectionTerm }): void
class DayCorrectionError extends Error { code: "term_frozen" | "term_completed" | "beyond_retention" }
```

Each function takes one object, except `activePercent`: it takes two arguments, `active` and `total` (T-13.5). `facts` and `rows` are `FactRef[]`. `licences`, `seats`, `memberships`, `links` and `feedDays` are lists of `LicenceIn`, `SeatIn`, `MembershipIn`, `LinkIn` and `FeedDayIn`. `holders` is a `ReadonlySet<string>`. `window` is a `MetricWindow`. `licenceEnd` is `Day | null`.

| Id | Rule of the function |
|---|---|
| P-1 | `seatHolders` returns each `personId` that has a seat with `releasedAt` null in a live licence of the school and subject on `lastDay`. The person also needs a live `STUDENT` membership of the school on `lastDay`, with `program` null or of the subject. A person counts once. |
| P-2 | `metricWindow` gives `days` Bangkok days that end on `day`, as `dashboardWindow` does. The constants `THIS_WEEK_DAYS` (7) and `ALERT_ACTIVITY_WINDOW_DAYS` (30) name the two values. |
| P-3 | `schoolRow.activeStudents` is the distinct persons of `facts` of the school and subject inside the window (M-09). `cell` takes the numerator from those persons who are in `holders`, and the denominator from the size of `holders` (M-10). |
| P-4 | `activePercent` first throws `RangeError` when `active > total`. It gives `no_seats` when `total` is 0. It gives `Math.round(100 * active / total)` otherwise. |
| P-5 | `classRow` keeps the holders that have a `LinkIn` of role `student`, live on `window.endDay`, in the class. It calls `activePercent` on them (M-11). A class with no such holder gives `no_seats`. The caller passes every class id. |
| P-6 | `daysSinceLastActivity` uses the facts of the person in the school, in any program, with `day <= X`. `lastActivityDay` uses the facts of the school in the programs of the subject, with `day <= X`. |
| P-7 | `schoolNeedsCall` sets `lowActivity` from `lowActivityAlert(active, total)` and `licenceEndsSoon` from `licenseEndsSoonAlert(dayKeyNumber(licenceEnd) - dayKeyNumber(day))`. A null `licenceEnd` gives false. `needsCall` is one of them. Both functions come from `school-rules.ts`. |
| P-8 | `assertDayCorrectable` checks in this order. `completed` throws `term_completed`. `frozen` throws `term_frozen`. For `open`, the anchor is `termEndsOn`, or `day` when it is null. The retention day is the anchor plus 1 calendar year (29 February gives 28 February). A `today` after the retention day throws `beyond_retention` (QM-9). |
| P-9 | `seatsSoldUsed` and `licenceEndDay` use the licences that are live on `day` for the school and subject. `sold` sums their `seatCount`. `used` counts the seats of those licences with `releasedAt` null. `feedDayState` gives `values` when a row of the person, school, program and day exists. It gives `zero` when only a feed day exists, and `no_data` when neither exists. |

`collectStudentDay` never calls the guard. Track 5 calls it before a correction run.

## 6. Equality contract

For the day of the comparison, the numbers of the collector must equal the numbers of the Primary dashboard. **All** conditions must hold. The comparison in task 3.1 uses the default view only.

| Id | Condition |
|---|---|
| EQ-1 | Same event sources: the three tables and predicates of M-01. |
| EQ-2 | Same bounds: `[day 00:00+07, day+1 00:00+07)` on the UTC columns. The Primary side uses `dashboardWindow(1, instant in the day)`. |
| EQ-3 | Same attribution rule: the default view reads the current `users.school_id` and `users.role`, as Primary does (`activity.ts:102-110`). Task 3.1 proves parity under current attribution only. It does not show that no student moved after the day. |
| EQ-4 | Same person set: only a person with `users.role = 'STUDENT'` and a school gives a row. `currentSchoolView` applies this filter (C-6). The collector SQL has none (C-2). |
| EQ-5 | Same snapshot: both sides read in one transaction `REPEATABLE READ, READ ONLY`. In task 3.1 the day is closed (before today in Bangkok). |
| EQ-6 | Same compared set: the schools with one event or more. Both sides list the same schools. |

**What the test compares.** For each school, five integers. The allowed difference is 0. Any difference fails the test.

| Number | Collector | Primary dashboard |
|---|---|---|
| events | sum of `events` | `countActivityEvents` (`activity.ts:208`) |
| lessons | sum of `lessons_done` | No dashboard number. Reference: a read-only `count(*)` of the third branch of `activityEventsSql`: `primary_student_lesson_steps` with `status = 'done'`, `done_at` in the day, joined to `scopeStudentsSql` (`activity.ts:102`). |
| items | sum of `items_read` | `countArticlesOpened` (`activity.ts:223`) |
| XP | sum of `xp_earned` | `sumXpEarned` (`activity.ts:241`) |
| active students | count of rows | `countActiveStudents().active` (`activity.ts:171`) |

An identity check joins the sides: Primary events equal the three branch counts (`user_activity` rows, `xp_logs` rows, lesson steps done).

**The known differences.**

| Difference | Primary | Collector | How the card handles it |
|---|---|---|---|
| School attribution | Current school, role `STUDENT` (`activity.ts:102-110`). | School and role of the membership on the day (DSH-10). | The view port. Production parity holds under the default view only (EQ-3). T-10.2 and T-10.6 prove DSH-10 with a test view. |
| Windows | System dashboard 7 days. School dashboard range 7, 30 or 90. Alert 30 days. | M-07 is 7 days. M-08 is 30 days. | Windows come from `dashboardWindow`. Each comparison uses windows of equal length. T-9.x pins the two constants. |
| Denominator | All `STUDENT` users of the school (`activity.ts:176`). | Seat holders on the last day (DSH-13). | Percent is not in the compared set. Task 3.1 lists the Primary denominators. T-13.x tests DSH-13 on fixtures. |
| Class links | Current links with no dates (`activity.ts:86-95`). | Dated live links (SYN-10). | The class row has no production comparison. T-13.4 covers it on fixtures. |

**Transfer day (fixture only).** Student T leaves school A. The membership in school B starts on day D. Primary rewrites the school history of T. The collector does not (DSH-10). Before D, Collector(A) minus Primary(A) equals the facts of T, and Primary(B) minus Collector(B) equals the same facts. From D the sides agree. The sum over all schools is equal on every day. Only T-10.2 shows this. This card never changes the Primary query.

## 7. Tests

Each test name starts with its id. Each test is falsifiable: the last column names a wrong build that the test catches. The tests use PGlite, as `primary-dashboards-activity.pglite.test.ts` does. A test with a pure input needs no database.

| Fixture | Content |
|---|---|
| F-SEED | `seedDashboard`: schools A and B, `NOW` 2026-10-12 10:00 Bangkok. On 2026-10-12 student `s1` has 2 events (one `ARTICLE_READ`, 50 XP) and `sb1` has 2 events (1000 XP). Boundary events sit at 00:00 Bangkok on 2026-10-06 and 2026-10-13. A step `in_progress` has a `done_at`. |
| F-TRANSFER | Schools A and B. D is 2026-10-09. Student `sT` has 2 events on 2026-10-08 and 3 on D. `users.school_id` is B. A test view gives role `STUDENT` and school A before D, and school B from D. Students `sA` and `sB` stay. |
| F-FORMER | School A. Person `pf` held a `STUDENT` membership until 2026-10-08 and a `TEACHER` membership from 2026-10-09. `users.role` is `TEACHER`. `pf` has 2 events on 2026-10-08 and 1 on 2026-10-09. A test view gives the memberships. |
| F-NEG | F-SEED. Student `sn` has `xp_logs` rows of +10 and -30 on one day. Student `sz` has rows of +10 and -10 on another day. Each row has its own `activity_id`. |
| F-LATE | F-SEED. One `xp_logs` row at 2026-10-12T03:00:00Z, inserted after run 1. |
| F-COVERAGE | F-SEED. School C has student `sc1` with no event. Runs for 2026-10-10 and 2026-10-12. Day 2026-10-11 never runs, and `s2` has an event on it. |
| F-SEATS | Rows only. School A, subject `english`, X 2026-10-12. Licences: `english` live (`seat_count` 10, 2026-09-01 to 2027-02-28), `english` ended 2026-08-31, `science` cancelled, `math` live to 2026-11-11 with no seat. Unreleased seats of the live licence: `s1`, `s2`, `s3` (live `STUDENT` membership, all programs), `t1` (`TEACHER` membership only). Also unreleased: `s5` (`STUDENT` membership for `science` only), `s6` (`STUDENT` membership ended 2026-10-11). `s7` has a released seat. `s4` has no seat. Facts: `s1` on X in `primary` and in `reading`; `s2` on 2026-10-07; `s4` on 2026-10-10; `s7` on 2026-10-11. Classes, none archived: C1 links `s1`, `s3`, `s4` (live) and `s2` (ended 2026-10-11). C2 links `s1`, `s2` (live) and `s3` (starts 2026-10-13). C3 links `t1` (role `teacher`) and `s4`. C4 has no link. |
| F-FACTS | Rows only, X 2026-10-12. Person `p1`: school A `primary` on 2026-10-09; school A `science` on 2026-10-11; school A `primary` on 2026-10-14 (after X); school B `primary` on X. |
| F-TERMS | School A has term `2026-T2`. School B has no licence. |
| F-PRIVACY | F-SEED. Sentinel strings in `users.name`, `users.username`, `user_activity.metadata`, `user_activity.details` and `xp_logs.activity_id`. |

| Id | Rule | Case | Fixture | Assertion, and the wrong build it catches |
|---|---|---|---|---|
| T-2.1 | DSH-2 | Read side only | F-SEED, recording `db` | Each statement starts with `select` or `with`. No `insert`, `update`, `delete`, `truncate`, `create`, `alter` or `drop`. `program: "reading"` rejects with `program_not_supported`. `day: "2026-02-30"` rejects with `RangeError`. Two runs give equal rows. Catches a write or a loose input. |
| T-9.1 | DSH-9 | This week is 7 days, X included | F-SEED, X 2026-10-12 | `metricWindow` gives 2026-10-06 to 2026-10-12. `getPlatformOverview` at `NOW` gives the same `startDay` and `endDay`. Catches 6 or 8 days. |
| T-9.2 | DSH-9 | Alert window is 30 days | One school, one student, last event on X minus 29, then X minus 30 | `getSchoolDashboard` gives no `low-activity` alert for X minus 29 and the alert for X minus 30. The M-08 first day is X minus 29. Catches an off-by-one window. |
| T-9.3 | DSH-9 | The two windows | F-SEED, student `s3` active on 2026-09-20 only, X 2026-10-12 | M-09 of school A over M-07 excludes `s3`. M-09 over M-08 includes `s3`. Catches one window for both. |
| T-9.4 | DSH-9 | Limits come from `school-rules.ts` | `vi.mock` of the module `school-rules.js`; `schoolNeedsCall` under test | The test replaces `lowActivityAlert` and `licenseEndsSoonAlert` in the module. `schoolNeedsCall` calls `lowActivityAlert` with the raw active and total counts and `licenseEndsSoonAlert` with the day difference. No Primary code changes. Catches a copied limit. The limits themselves (30 percent, 30 days) are checked by T-9.6 and T-9.7 with real values. |
| T-9.5 | DSH-9 | Window equality | F-SEED, X 2026-10-12 | Seven daily runs: active students and items per school equal `getPlatformSchoolActivity` over `dashboardWindow(7, NOW)`. Thirty daily runs: active students equal `countActiveStudents` over 30 days. Catches a window that drifts. |
| T-9.6 | DSH-9 | M-14 uses raw counts | Pure inputs | `schoolNeedsCall` with 29 of 98 gives `lowActivity` true, while `activePercent(29, 98).percent` is 30. 30 of 100 gives false. `no_seats` (0 of 0) gives false. Catches the rounded percent as input. |
| T-9.7 | DSH-9 | Licence end boundary | Pure inputs, `licenceEnd` 2026-11-11 | `day` 2026-10-12 (30 days) gives `licenceEndsSoon` true. `day` 2026-10-11 (31 days) gives false. `licenceEnd` equal to `day` gives true. A null `licenceEnd` gives false. Catches a wrong day difference. |
| T-10.1 | DSH-10 | Equality under current attribution | F-SEED, each day 2026-09-20 to 2026-10-13, schools A and B | The five numbers of section 6 equal Primary, and the identity holds. A day with no event gives no row. Catches an `in_progress` step, a `<=` at midnight, a teacher counted. |
| T-10.2 | DSH-10 | Transfer day | F-TRANSFER, test view | Day D minus 1: the differences of section 6 hold exactly, and the sums are equal. Day D: both schools equal Primary. Catches the current school used for an old day. |
| T-10.3 | DSH-10 | Student with no school on the day | F-SEED, student `sx` with no school and 1 event | `rejected` is 1. No row for `sx`. Other rows do not change. Catches a silent drop or a row with a null school. |
| T-10.4 | DSH-10 | Role `STUDENT` only | F-SEED, a `TEACHER` with 1 `xp_logs` row on X | No row. `rejected` does not change. Catches a teacher counted. |
| T-10.5 | PRV-4 | Term key on the row | F-TERMS, F-SEED | Rows of school A hold `2026-T2`. Rows of school B hold `none`. Catches an empty or a fixed key. |
| T-10.6 | DSH-10 | A former student who is now a teacher | F-FORMER, test view | The run for 2026-10-08 gives one row for `pf` in school A with `events` 2. The run for 2026-10-09 gives no row and no `rejected`. The default view gives no row on both days. Catches a role filter in the SQL. |
| T-10.7 | DSH-10 | Negative XP sum | F-NEG | The run rejects with `negative_xp`. It returns no rows and no coverage. With `sn` removed, `sz` gets a row with `xp_earned` 0. Catches a clamp or a silent row. |
| T-10.8 | DSH-1 | Last event instant | F-SEED | `last_event_at` of `s1` on 2026-10-12 is `2026-10-12T02:00:00.000Z`. Of `s2` on 2026-10-08 (lesson step only) it is `2026-10-08T05:00:00.000Z`. Of `s2` on 2026-10-11 it is `2026-10-11T16:30:00.000Z`. Catches a null, a missing branch or a zone shift. |
| T-11.1 | DSH-11 | A run recomputes the whole day | F-LATE | Run 2 has events of run 1 plus 1, equal to Primary. Run 3 equals run 2. Catches an additive run. |
| T-11.2 | DSH-11 | A correction changes its own day only | F-SEED | A run for 2026-10-08 returns rows and coverage of 2026-10-08 only. Catches a spill to other days. |
| T-11.3 | DSH-11 | The guard refuses by state and by retention | Pure inputs | `completed` gives `term_completed`. `frozen` gives `term_frozen`, also past retention. `open`, `termEndsOn` 2025-12-10: `today` 2026-12-10 passes and 2026-12-11 gives `beyond_retention`. `termEndsOn` 2024-02-29: `today` 2025-02-28 passes and 2025-03-01 refuses. `none` (null): `day` 2025-12-11 passes and 2025-12-10 refuses at `today` 2026-12-11. Catches a passed frozen term or a skipped retention check. |
| T-12.1 | DSH-12 | No event, no row | F-SEED, day 2026-10-09 | `rows` is empty. No row has `events` 0. The contract refuses `events` 0. Catches a zero row. |
| T-12.2 | DSH-12 | Covered day with zero rows | F-COVERAGE, day 2026-10-12 | `coverage` lists school C with `rows_written` 0. `feedDayState` gives `sc1` the cell `zero`. `rows_written` of school A equals its rows. Catches a missing school or a wrong count. |
| T-12.3 | DSH-12 | A missed day, then a good run | F-COVERAGE | The cell of `s2` on 2026-10-11 is `no_data`. The cell of `s1` on 2026-10-12 is `values`. The run of 2026-10-12 has no row of 2026-10-11. Catches a back-fill or a shown 0. |
| T-12.4 | DSH-12 | A failed run is not a covered day | F-SEED, `db` that throws on the third statement | The call rejects. It returns no rows and no coverage. Catches a partial result. |
| T-13.1 | DSH-13 | Denominator is the seat holders | F-SEATS, M-07 | `seatHolders` is `s1`, `s2`, `s3`: denominator 3. The cell is `ok`, 2 of 3, 67 percent. `t1`, `s4`, `s5`, `s6` and `s7` never count. Catches all unreleased seat rows (6) or a seat with no live membership. |
| T-13.2 | DSH-13 | A subject with no seat | F-SEATS, subject `math` | The licence exists, no seat row exists: `no_seats`, percent null, not 0. Catches 0 percent. |
| T-13.3 | DSH-13 | Two programs, one subject | F-SEATS | `activeStudents` is 4 (`s1`, `s2`, `s4`, `s7`). `s1` has rows in `primary` and `reading` and counts once. Catches a double count. |
| T-13.4 | DSH-13 | School row and class rows | F-SEATS, M-07 | C1 is 1 of 2, 50 percent. C2 is 2 of 2, 100 percent. C3 and C4 give `no_seats`, and each class has a row. `s1` counts in C1, C2 and the school row. Catches an undated link or a student with no seat. |
| T-13.5 | DSH-13 | Rounding as Primary | Pure input 2 of 3, 1 of 3, 1 of 8 | 67, 33, 13, equal to `percentOf`. `activePercent(4, 3)` throws `RangeError`. Catches a floor or a percent above 100. |
| T-13.6 | DSH-13 | Days since last activity | F-SEED rows | `s1` on 2026-10-12 gives 0. `s3` gives 22. A student with no row gives null. Catches an off-by-one or a 0 for null. |
| T-13.7 | DSH-13 | Seats and licence end day | F-SEATS | `seatsSoldUsed` for `english` gives sold 10, used 6. `licenceEndDay` is the `ends_on` of the live licence. `science` gives sold 0 and no end day. Catches an ended or cancelled licence counted. |
| T-13.8 | DSH-13 | Last activity in scope | F-FACTS | M-12 of `p1` in A is 1. M-13 of A in `english` is 2026-10-09. M-13 of A in `science` is 2026-10-11. M-13 of B is 2026-10-12. Catches no school filter, no `day <= X` or no subject filter. |
| T-P.1 | PRV-2 | Counts only | F-PRIVACY | The JSON of the result holds no sentinel string. Each row has exactly the keys of the row contract. No key is named `name`, `username`, `answer`, `text`, `device`, `password` or `token`. Catches a leak. |

## 8. Files

The Red drafts import every name in the Content column marked "Stub" through `../index.js`. Green creates these names. Red creates no production file.

| Path | Content | Task |
|---|---|---|
| `measure/tracks/metric_definitions_20261211/metrics.md` | One row for each metric: id, name, definition, source query, window, rule ids. | 1.2 |
| `packages/domain/src/directory/collect-student-day.ts` | Stub: `collectStudentDay`, `currentSchoolView`, `CollectStudentDayError`, and the types `StudentDayView`, `DayMembership`, `CollectStudentDayInput`, `CollectStudentDayResult`. | 2.2 |
| `packages/domain/src/directory/student-day-sql.ts` | `studentDayEventsSql(day)`. No test imports it. It generalises `activityEventsSql` and reuses `windowBoundsSql` and `rowsOf`. | 2.2 |
| `packages/domain/src/directory/metrics.ts` | Stub: `THIS_WEEK_DAYS`, `ALERT_ACTIVITY_WINDOW_DAYS`, `metricWindow`, `seatHolders`, `activePercent`, `schoolRow`, `classRow`, `daysSinceLastActivity`, `lastActivityDay`, `schoolNeedsCall`, `seatsSoldUsed`, `licenceEndDay`, and the types of section 5.1. | 2.2 |
| `packages/domain/src/directory/feed-coverage.ts` | Stub: `feedDayState`. | 2.2 |
| `packages/domain/src/directory/correction-guard.ts` | Stub: `assertDayCorrectable`, `DayCorrectionError`. | 2.2 |
| `packages/domain/src/directory/index.ts` | One export line for each file above. Create the file with these lines if it does not exist. | 2.2 |
| `packages/domain/src/directory/__tests__/` | Drafts `dsh-2-read-side.pglite.test.ts.draft`, `dsh-9-windows.pglite.test.ts.draft`, `dsh-10-attribution.pglite.test.ts.draft`, `dsh-11-corrections.pglite.test.ts.draft`, `dsh-12-zero-absent.pglite.test.ts.draft`, `dsh-13-active-percent.test.ts.draft`, `student-day-privacy.pglite.test.ts.draft`. Each starts with `// @ts-nocheck DRAFT` as the other drafts of this folder do. | 2.1 |
| `packages/domain/src/directory/__tests__/fixtures/student-day-fixture.ts` | The fixtures F-TRANSFER to F-PRIVACY and the test views. A real file. It imports no stub name. | 2.1 |
| `measure/tracks/metric_definitions_20261211/evidence/equality-<day>.md` and `check-evidence.ts` | The evidence file and its checker (section 9, step 8). | 3.1 |

## 9. Production comparison (task 3.1)

The PM order of 2026-12-10 23:35 allows read-only access to production for this card.

**What this run proves.** Parity of the event rule, the bounds and the counts under current attribution (EQ-3). It does not prove DSH-10 or the absence of a transfer. The fixtures prove DSH-10 (T-10.2, T-10.6).

1. **Day.** Pick the closed Bangkok weekday (before today in Bangkok). It has the MOST events in the last 90 days, over the three sources. The day needs at least 1 school and at least 20 events. Ties go to the newest day. If no day qualifies, the verdict is ERROR with the stop reason `no_day`. The day probe also counts the distinct schools of the day. The rule does not search for a day that gives a pass: it is fixed before the comparison runs. A production day with 2 schools is not required. Multi-school attribution and a transfer day are proved on the fixtures F-TRANSFER and F-FORMER (T-10.1, T-10.2, T-10.6), as EQ-3 already says.
2. **Script.** `/tmp/metric-defs-3.1/compare.ts`. It stays outside the repository and is deleted after the run. It calls `createPrivilegedDb`, the Primary count functions and `collectStudentDay` with the default view. Run it from `packages/domain` with `tsx`. The import paths are fixed when the script is written.
3. **Access.** Set `DIRECT_DATABASE_URL` inside the one command. Read it from Secret Manager `PRIMARY_V2_DATABASE_URL` (project `primary-advantage`) through the Cloud SQL proxy, as the Access section of `measure/tracks/primary_levels_prod_import_20261210/plan.md` states. Print no URL. Write no URL to a file.
4. **Read only.** The script holds `SELECT` and `WITH` statements only. It runs all reads in one `db.transaction(fn, { isolationLevel: "repeatable read", accessMode: "read only" })`. The database refuses a write.
5. **Numbers, for each school.** The five numbers of section 6 on both sides. The identity. The active students of this week: seven daily runs against `getPlatformSchoolActivity` over `dashboardWindow(7, ...)`.
6. **Numbers, once.** `rejected` against the Primary count of events of `STUDENT` users with no school. The count of `xp_logs` rows with `xp_earned < 0` on the day. The Primary denominators. The elapsed time of the collector.
7. **Error handling.** One top-level `try` and `catch` wraps the script. It never prints or writes an error message, a stack, an input value or SQL text. A caught failure of any step gives the verdict `ERROR` with `step`, `error_class` and `error_code` from the fixed lists of step 8, and exits 1.
8. **Evidence.** The script prints labels `S1`, `S2` and so on, in order of Primary events. The file `evidence/equality-<day>.md` holds one title line and one fenced `json` block. The block holds only these fields. `check-evidence.ts` parses it with a strict `zod` schema (no extra key) built from this table.

| Field | Type and limit |
|---|---|
| `day`, `run_date` | Text `YYYY-MM-DD`. |
| `collector_commit` | 40 hexadecimal characters: the git commit of the collector. |
| `verdict`, `stop_reason` | `EQUAL`: every compared number equals. `MISMATCH`: a completed comparison whose numbers differ. `ERROR`: a caught failure of any step, or no usable day in step 1. `stop_reason` is `none`, `mismatch`, `error` or `no_day`. |
| `schools[]` | For each school: `label` (`S` and 1 or 2 digits). For each of `events`, `lessons`, `items`, `xp` and `active`, the row holds integers `collector`, `primary` and `diff` (collector minus primary). The row also holds integers `primary_total_students`, `week_active_collector` and `week_active_primary`. |
| `identity_ok` | Boolean. |
| `rejected`, `rejected_reference`, `negative_xp_rows`, `elapsed_ms` | Integers. |
| `error` | Only with `ERROR`: `error_class` is one of `query_error`, `schema_parse_error`, `collector_error`, `unexpected_error`. `error_code` is one of `negative_xp`, `program_not_supported`, `query_response_invalid` or `unknown`. `step` is an integer 1 to 8. The checker rejects any other string. |

The checker fails an `EQUAL` file unless every `diff` is 0, `identity_ok` is true and `negative_xp_rows` is 0. It requires an integer in each `collector`, `primary`, `diff`, `week_active_collector`, `week_active_primary`, `rejected` and `rejected_reference` field. It recomputes each `diff` as `collector` minus `primary` and fails a file that differs. A school block with a zero `diff` and different source counts fails. A UUID, a URL or a name cannot pass, because no field accepts free text.

9. **Stop rule.** Any difference in a completed comparison stops the task. Write the counts of the difference into the evidence file with the verdict `MISMATCH`. A caught failure of any step writes the verdict `ERROR` with `step`, `error_class` and `error_code`. A negative XP sum is a collector error: `error_class` `collector_error`, `error_code` `negative_xp`. Before any fix, the orchestrator reports the count of negative-XP rows to the PM (QM-3). Report the case to the orchestrator. Do not change Primary code. Do not search for another day to get a pass.

## 10. Hard limits

- Read only on production. One comparison run, task 3.1 only. No secret in any file, log, plan or commit.
- No write to any table. No new table. No migration. No directory database (tracks 3 and 5). No sign-in change. No retention job change. No edit of `packages/domain/src/primary-dashboards/`: the card imports it.

## 11. Risks and controls

| Risk | Control | Rule or section |
|---|---|---|
| The Primary query takes the current school and role. DSH-10 takes the membership on the day. | The view port. The default view is current attribution only. Production proves parity only. T-10.2 proves DSH-10. | DSH-10, EQ-3 |
| A former student who is now a teacher loses facts in a correction run. | The SQL has no role filter. T-10.6. | DSH-10, C-2 |
| Primary divides by all `STUDENT` users. DSH-13 divides by seat holders. A seat row can belong to a teacher. | Percent is outside the compared set. The seat holder needs a live `STUDENT` membership (P-1). T-13.1. | DSH-13 |
| A rounded percent hides an alert that Primary raises. | M-14 takes raw counts (P-7). T-9.6. | DSH-9 |
| An `open` term stays open after the retention limit. | The guard checks the term end plus 1 year (P-8). T-11.3. | DSH-11, PRV-4 |
| `lessons_done` counts steps, not lessons. | M-02 says "steps". QM-1 asks the PM. | M-02 |
| A late event changes a closed day. | The comparison reads one snapshot of a closed day. A run recomputes the whole day. T-11.1. | DSH-11, EQ-5 |
| The migrations hold no `created_at` index on `user_activity` or `xp_logs`. The live database is not verified. | Task 3.1 records the elapsed time. An index needs a migration, so it belongs to a later track. | C-1 |
| A negative `xp_logs` row breaks the row limit `xp_earned >= 0`. | The run fails (C-8). T-10.7. Task 3.1 counts such rows. | QM-3 |
| The production read exposes a student, a school or an error text. | Counts only. Labels `S1`, `S2`. Strict evidence schema. Safe error summary. `READ ONLY` transaction. The secret stays in the command. | PRV-2, section 9 |
| Another track creates `directory/index.ts` first. | Files import each other by path. Task 2.2 adds export lines only. | Section 8 |

## 12. Open questions

No question here touches money, a public date, Thai text or a deletion. Each default holds until the named person answers.

| # | Question | Default | Decided by |
|---|---|---|---|
| QM-1 | What does `lessons_done` count? | Lesson steps with `status = 'done'`. Primary has no lesson-complete row. The event rule already counts a step. | decided: PM 2026-12-11 (default accepted) |
| QM-2 | Which ids does the collector return before the id map exists? | The local ids of the program database. Primary school ids are UUIDs. Track 5 translates them through `program_id_map`. | decided: PM 2026-12-11 (default accepted) |
| QM-3 | What happens when the XP of one student on one day is below 0? | The run fails with `negative_xp`. Task 3.1 counts negative rows. If task 3.1 finds negative-XP rows on production, it reports the count to the orchestrator before the collector fails on them (PM 2026-12-11). | decided: PM 2026-12-11 (default accepted) |
| QM-4 | Do school hours (07:00 to 17:00 Bangkok, Monday to Friday) stay? Does the `missing` limit of 10 school hours of Q12 stay? | They stay as M-16 defines them. Track 4 has no data to test them. | decided: PM 2026-12-11 (default accepted) |
| QM-5 | Where do the two window constants live? | In `metrics.ts`. A test pins them to Primary behaviour. No Primary file changes. | decided: orchestrator 2026-12-11 (default) |
| QM-6 | How does 3.1 pick the day? | Default changed 2026-12-11 after the first probe found no day in 14 days. Primary production had no activity since 2026-11-24. The new default is the 90-day most-events rule of section 9 step 1. | decided: orchestrator 2026-12-11. |
| QM-7 | Does the numerator count only seat holders of the last day? | Yes. Percent never exceeds 100. This follows "students with no seat never count" (DSH-13). | decided: PM 2026-12-11 (default accepted) |
| QM-8 | Does M-12 look at all programs of the school? | Yes. A student active in any program is active. | decided: PM 2026-12-11 (default accepted) |
| QM-9 | Is the retention day (term end plus 1 year) still inside the window? | Yes. The guard refuses from the next day (P-8). PRV-4 says retention starts when that day "has passed". | decided: PM 2026-12-11 (default accepted) |
| QM-10 | When does a revoked membership stop to be live on a past day? | On the Bangkok day of `revoked_at`. A day before it stays live. ACC-7 compares `revoked_at` with the clock only. | decided: PM 2026-12-11 (default accepted) |
| QM-11 | Does the class row list archived classes? | No. Only classes with `archived = false` (DSH-6 says "one per class"). | decided: PM 2026-12-11 (default accepted) |
| QM-12 | Is M-14 per subject or per school? | Per school and subject. A school needs a call when one subject does (DSH-4). | decided: PM 2026-12-11 (default accepted) |

## 13. Acceptance criteria

A reviewer checks each line by a command or by reading the named file.

| Task | Deliverable | Acceptance |
|---|---|---|
| 1.1 | `spec.md` | Each metric M-01 to M-19 has a definition, unit, window, source, rule ids and class in section 4. Each rule DSH-9 to DSH-13 appears in section 7. Sections 1 to 13 exist. No count of tests appears. |
| 1.2 | `metrics.md` | One row for each id of section 4, with name, definition, source query, window and rule ids. Each Primary `file:line` opens on the named code. Each repository path exists. The definitions agree with `spec.md`. The M-16 row states the 3-hour and 10-hour limits and the no-run case. |
| 1.3 | Review record on the plan line | The reviewer model is from a family other than the author on line 3. Each finding has a severity. A Blocker reopens 1.1. Round 2 gives a verdict (closed or open) for each of F1 to F13. |
| 2.1 | Drafts and `student-day-fixture.ts` of section 8. No production stub. | Each id of section 7 starts exactly one `it` title in the drafts (`grep -c` gives 1). Each draft is a `*.test.ts.draft` file with the `@ts-nocheck DRAFT` line, and imports only `../index.js`, the fixture and test libraries. Each stub name of section 8 is imported by one draft or more. `git ls-files` lists none of the five `directory/` source files of section 8 (all but `index.ts`). The fixture file type-checks. The Red record names the missing export for each id. |
| 2.2 | The `directory/` files of section 8 | Green renames its drafts to `*.test.ts` and removes the `@ts-nocheck` line. `pnpm --filter @reading-advantage/domain exec vitest run src/directory/__tests__` exits 0. `check-types` and `lint` of the package exit 0. T-2.1 shows no write statement. `git diff` of `packages/domain/src/primary-dashboards/` is empty. Mutation check. Apply one edit at a time and revert it. Each edit must fail its test. Edit 1: `seatHolders` ignores the membership (T-13.1). Edit 2: `schoolNeedsCall` takes the rounded percent (T-9.6). Edit 3: the event SQL joins `users.role` (T-10.6). Edit 4: the guard skips the retention of an `open` term (T-11.3). Edit 5: `lastActivityDay` ignores the school (T-13.8). Edit 6: the collector clamps negative XP (T-10.7). |
| 3.1 | `evidence/equality-<day>.md` and `check-evidence.ts` | `check-evidence.ts` run on the file exits 0: one title line, one `json` block, strict schema of section 9, step 8. The verdict is `EQUAL` and each `diff` is 0. The checker rejects an `error_class` or `error_code` outside the lists of section 9, step 8. It recomputes each `diff` as `collector` minus `primary`. An `EQUAL` file with a zero `diff` and different source counts fails. `test ! -e /tmp/metric-defs-3.1` succeeds. `git diff` of `packages/domain/src/primary-dashboards/` is empty. If task 3.1 finds negative-XP rows on production, it reports the count to the orchestrator before the collector fails on them (PM 2026-12-11). |
| 3.2 | Closeout note on the plan line | Each task 1.1 to 3.1 has a result line. The note has a "facts changed" list. An empty list is valid. The answers to QM-1 to QM-12 are recorded. |

## Revision record

Round 1: five facts corrected from metrics.md (commit 025d4ad).

QM-1 to QM-4, QM-7 and QM-8 decided by the PM 2026-12-11; QM-5 and QM-6 decided by the orchestrator (defaults).

Round 2: findings F1 to F13 closed in the text; decisions: D1 to D10. D1: a seat holder needs a live `STUDENT` membership on the last day, so REL-2 wins over a bare seat count. D2: M-14 takes raw counts, so the Primary alert rule wins and M-10 stays a display percent. D3: the SQL has no role filter and the view gives the role, so DSH-10 wins over the old C-2 and EQ-4. D4: production proves parity under current attribution only, and EQ-3 no longer says "by construction". D5: the guard applies the PRV-4 retention to an `open` term, and the retention day stays inside (QM-9). D6: Red parks `.draft` files and writes no throwing stub, so the directory card convention wins over the old task 2.1 text. D7: a person with a role other than `STUDENT` gives no row and no `rejected`, and a person with no entry counts in `rejected`. D8: M-14 is per school and subject (QM-12). D9: class rows list the non-archived classes (QM-11). D10: the evidence is a strict JSON block with a checker, not a grep. Where each finding closed: F1 section 1, M-10, P-1, F-SEATS, T-13.1. F2 M-14, P-7, T-9.6, T-9.7. F3 C-2, C-6, EQ-4, T-10.6. F4 EQ-3, section 6 table, section 9 step 1 and its lead paragraph. F5 section 3, P-8, T-11.3. F6 section 5.1, section 8, task 2.1. F7 M-12, M-13, P-6, F-FACTS, T-13.8. F8 T-10.7, T-10.8. F9 section 4.2 rows M-02, M-12, M-17, section 6 lessons row. F10 M-16. F11 M-11, P-5, F-SEATS, T-13.4. F12 section 9 steps 7 and 8, task 3.1. F13 section 4.2 and section 2 citations, `metrics.md`.

Round 3 (after review round 2): F12, F14 and F15 fixed in the text; not reviewed again.

Round 4 (after the adversarial round): the error code `query_response_invalid` added; commit 26dd069.

Round 5 (task 3.1, 2026-12-11): the day rule of section 9 step 1 changed to the 90-day most-events rule (QM-6). The first probe at f1bb68c87 had returned no_day.

Phase 2 note (2026-12-11): the Red tests are normal *.test.ts files, not parked .draft files, because this branch merges only after Green passes. The .draft wording in section 8, section 13 (tasks 2.1 and 2.2) and decision D6 applies only to a card that merges with Red alone. Phase 2 was accepted at be17456.

QM-9 to QM-12 decided by the PM 2026-12-11 (defaults accepted); all twelve open questions are now decided.

Round 6 (2026-12-11): Editorial change e5690433e split 16 sentences of spec.md, metrics.md and red-tests.md to meet the ASD-STE100 length limits. The Phase 1 acceptance had found two sentences over the limit. No rule, number, id or decision changed. A second split of procedural sentences followed in the commit that records this entry.
