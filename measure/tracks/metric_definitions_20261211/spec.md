# Track Specification: Metric definitions and collector

Author model: claude-agent/sonnet#xhigh

**Track ID:** `metric_definitions_20261211`
**Type:** specification, then a read-side function with its tests. No write path. **Written:** 2026-12-11. It replaces the short draft of the build session.
**Source:** PM order 2026-12-10 23:35, card 7. Plan: `/home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md` (section 5, track 4 row).
**Contract:** `measure/archive/directory_contract_20261207/spec.md` (DSH-1 to DSH-13, PRV-2, PRV-4, SYN-10, section 18.2).
**Decisions and precedence:** every default holds until the named person answers (section 12). The contract and the Zod and Drizzle files win over this spec. This spec wins over `metrics.md` until task 1.3 ends.

## 1. Goal and scope

**Goal.** Each dashboard metric has one written definition and one source query. For one Bangkok day, the collector gives the same numbers as the Primary dashboard.

The card covers the **read side** only. It computes the day fact rows of each school and program from a read-only query.

| In scope | Out of scope (owner) |
|---|---|
| Definitions M-01 to M-19 in `metrics.md`. | Any write, the upsert, `report_feed_status` and `report_feed_day` writes (track 5). |
| `collectStudentDay({ db, day })`: reads one program database, returns `report_student_day` rows and the feed coverage of the day. | A table, a migration, the directory database (tracks 3 and 5). |
| Pure functions on rows: windows, active percent, school row, class row, days since last activity, seats, licence end day, day cell state, correction guard. | Id translation through `program_id_map` (MOD-5), track M and track 5. |
| One equality test on fixtures and one read-only production comparison. | Event sources of Reading and other programs (track 5). This card reads the Primary sources. |
| | `report_class_day` and Storytime (DSH-7), term totals and retention jobs (PRV-4, track 5). |
| | Audit rows and the `SYSTEM` actor of a correction run (DSH-11, track 5). Console pages (tracks 6 and 11). |

Vocabulary. One word has one meaning.

| Word | Meaning |
|---|---|
| Day fact | One row of `report_student_day`: one student, one program, one Bangkok day. |
| Run | One call of `collectStudentDay` for one day. |
| View | The injected port that gives the school of a student on a day (`StudentDayView`, section 5). |
| Seat holder | A student with a live seat for the subject on the last day of a window (DSH-13). |
| Equality day | A day on which section 6 requires equal numbers. |

## 2. Inputs

| Input | Path and line | Use |
|---|---|---|
| Event rule, day key, bounds | `packages/domain/src/primary-dashboards/activity.ts:118-125` (`activityEventsSql`), `:35-37` (`bangkokDay`), `:69-78` (`windowBoundsSql`) | The three event sources. The Bangkok day on UTC columns. |
| Windows | `window.ts:13-24` (`dashboardWindow`) | The window arithmetic. |
| Alert limits | `school-rules.ts:6,10,61-65,72-75` | `LOW_ACTIVITY_PERCENT`, `LICENSE_SOON_DAYS`, the two alerts. |
| Dashboard windows | `platform.ts:12` (7 days), `school.ts:44,260-263` (30 days; range 7, 30 or 90) | M-07, M-08. |
| Tenant access | `platform.ts:30-32`, `activity.ts:56-61` | `createTenantDB(db, { schoolId: null }).unscoped(reason)`. |
| Row contracts and tables | `packages/types/src/directory/entities.ts:205-216,258-264`, `packages/db/src/directory/schema/reports.ts:30-63,179-198` | The output rows and their column limits. |
| Subject map | `packages/types/src/directory/common.ts:48-56` | `DIRECTORY_PROGRAM_SUBJECTS`. |
| Fixture | `packages/domain/src/__tests__/helpers/dashboardSeed.ts:32-82` (`seedDashboard`, `NOW`) | Two schools on PGlite. |

## 3. Rules and the reading this card applies

| Rule | What this card builds | Reading made here |
|---|---|---|
| DSH-9 | Windows M-07 and M-08. | The two constants `THIS_WEEK_DAYS` and `ALERT_ACTIVITY_WINDOW_DAYS` do not exist in `school-rules.ts`. The card defines them (QM-5). |
| DSH-10 | The view and `rejected`. | The collector never reads the program row for the school of a day. It asks the view. |
| DSH-11 | The full recompute and `assertDayCorrectable`. | A run always recomputes its whole day. The guard refuses a frozen or completed term, and a `none` day older than 1 year (PRV-4). |
| DSH-12 | Coverage and the cell state. | A run covers its own day only. It never fills an earlier day. |
| DSH-13 | M-09 to M-11. | A student with no seat on the last day counts in neither the numerator nor the denominator (QM-7). |

## 4. Metrics

Privacy class `C` means counts, days, instants and state words. No metric holds a name, answer, text, recording, device id or credential (DSH-1, PRV-2). The ids `school_id` and `person_id` appear only in day fact rows.

### 4.1 Definitions

| Id | Name | Definition | Unit | Window | Rules | Class |
|---|---|---|---|---|---|---|
| M-01 | Events | Count of activity events of one student in one program on one Bangkok day. One action can add two events: an article read adds a `user_activity` row and an `xp_logs` row. | integer, 1 or more in a row | 1 day | DSH-1, DSH-2, DSH-12 | C |
| M-02 | Lessons done | Count of lesson steps that the student finished on the day. A lesson has up to 14 steps, so the count is steps (QM-1). | integer, 0 or more | 1 day | DSH-1 | C |
| M-03 | Items read | Count of articles that the student opened on the day. | integer, 0 or more | 1 day | DSH-1 | C |
| M-04 | XP earned | Sum of the XP that the student earned on the day. | integer, 0 or more | 1 day | DSH-1 | C |
| M-05 | Last event time | The newest event instant of the student on the day. | ISO 8601 instant | 1 day | DSH-1 | C |
| M-06 | Term key | The `term_key` of the one licence that holds the day for the school and the subject. `none` when no licence holds it. | text | 1 day | DSH-1, PRV-4 | C |
| M-07 | This week | The 7 Bangkok days that end on day X, X included. | days | 7 days | DSH-9 | C |
| M-08 | Alert window | The 30 Bangkok days that end on day X, X included. | days | 30 days | DSH-9 | C |
| M-09 | Active students | Students with one day fact row or more in the window, for one school and one subject. A student of two programs of one subject counts once. | students | M-07 or M-08 | DSH-9, DSH-13 | C |
| M-10 | Active percent, school row | M-09 divided by the seat holders of the subject on the last day of the window. Whole percent. `no_seats` when no seat holder exists. | percent or null | M-07 or M-08 | DSH-6, DSH-13 | C |
| M-11 | Active percent, class row | M-10 for the seat holders who also have a live link in the class on the last day. | percent or null | M-07 or M-08 | DSH-6, DSH-13 | C |
| M-12 | Days since last activity | Day X minus the day of the newest day fact row of the student in the school. Null when the student has no row. | days or null | all rows to X | DSH-6 | C |
| M-13 | Last activity day | The newest day that has a day fact row of the school and subject. | day or null | all rows to X | DSH-4 | C |
| M-14 | School needs a call | True when M-10 over M-08 is below `LOW_ACTIVITY_PERCENT`, or a live licence ends in `LICENSE_SOON_DAYS` days or fewer. | flag | M-08 | DSH-4, DSH-9 | C |
| M-15 | Feed day coverage | For a school, a program and a day: `covered` with a row count of 0 or more, or `absent`. A student cell shows `values`, `zero` or `no_data`. | state | 1 day | DSH-12, DSH-13 | C |
| M-16 | Feed age | The age of the last run in school hours: `ok`, `late` or `missing` (Q12 limits). Definition only. | school hours | none | DSH-3 | C |
| M-17 | Seats sold | Sum of `seat_count` of the live licences of the school and subject on day X. | seats | day X | DSH-4, ACC-7 | C |
| M-18 | Seats used | Count of seats of those licences with `released_at` null on day X. | seats | day X | DSH-4, SEAT-1 | C |
| M-19 | Licence end day | The `ends_on` of the live licence of the school and subject. Null when none. | day or null | day X | DSH-4, REL-3 | C |

### 4.2 Source queries

"Computes" means the Primary dashboard computes it today, in the named file.

| Id | Source query (tables and columns) | Primary query it generalises | Status |
|---|---|---|---|
| M-01 | Count rows of `user_activity.created_at`, `xp_logs.created_at` and `primary_student_lesson_steps.done_at` (`status = 'done'`, `done_at` not null) inside `[day 00:00+07, day+1 00:00+07)`. Group by student. Join `users` with `role = 'STUDENT'`. | `activityEventsSql` `activity.ts:118-125`, `countActivityEvents` `:208-214`, `school.ts:293` | Computes, as a school total in a window. Grouping by student and day is new. |
| M-02 | The third branch of M-01 only. | `activity.ts:123-124` (a branch, no count of its own) | New as a number. |
| M-03 | `user_activity` rows with `activity_type = 'ARTICLE_READ'` and `created_at` in the day. | `countArticlesOpened` `activity.ts:223-232`, `platform.ts:49` | Computes. |
| M-04 | `sum(xp_logs.xp_earned)` with `created_at` in the day. `user_activity.xp_earned` is not summed. | `sumXpEarned` `activity.ts:241-250`, `school.ts:287` | Computes. |
| M-05 | `max` of the M-01 instants of the student. | `getLastActivityByStudent` `activity.ts:384-392` | Computes over all time. One day is new. |
| M-06 | Port member `termKey`. In the directory: `licences.term_key` with `status = 'active'` and the day between `starts_on` and `ends_on`. Track 4 reads no licence table. | None. `licenses` has no term. | New. |
| M-07 | `dashboardWindow(7, instant in X)`. No table. | `PLATFORM_WINDOW_DAYS` `platform.ts:12`, `window.ts:13-24` | Computes. |
| M-08 | `dashboardWindow(30, instant in X)`. No table. | `LOW_ACTIVITY_DAYS` `school.ts:44,263` | Computes. |
| M-09 | Distinct `person_id` of `report_student_day` with `day` in the window, `events >= 1`, one school, and the programs of the subject (`DIRECTORY_PROGRAM_SUBJECTS`). | `activeStudentIdsSql` `activity.ts:144-146`, `countActiveStudents` `:171-181`, `getPlatformSchoolActivity` `:415-462` | Computes with the current school, role `STUDENT` and no subject. |
| M-10 | M-09 restricted to `licence_seats.person_id` with `released_at` null in a live licence of the subject on the last day, divided by the count of those seats. `Math.round(100 * a / b)`. | `countActiveStudents` `activity.ts:171-181` (denominator: all `STUDENT` users), `platform.ts:48`, `lowActivityAlert` `school-rules.ts:61-65` | Computes with another denominator. |
| M-11 | M-10 and `class_members` with `role = 'student'`, `joined_on <= last day`, and `ends_on` null or `>= last day` (SYN-10). | `countActiveStudentsByClass` `activity.ts:348-357`, `classMembersSql` `:86-95` (current links, no dates) | Computes with another link rule. |
| M-12 | Latest `day` of the rows of the person. Subtract the day numbers (`calendarDayNumber`). | `packages/domain/src/primary-home/teacher-home.ts:159,172`, `TEACHER_HOME_INACTIVE_DAYS` `packages/domain/src/primary-home/teacher-contracts.ts:4` | Computes in the teacher home, from an instant. |
| M-13 | `max(day)` of the rows of the school. | `lastActivityDay` `platform.ts:53`, `last_by` `activity.ts:434-440` | Computes. |
| M-14 | `lowActivityAlert` on M-10 over M-08. `licenseEndsSoonAlert` on M-19. | `school-rules.ts:6,10,61-65,72-75`, `school.ts:317-322` | Computes in the school dashboard. The system dashboard shows only `platformSchoolStatus` (`platform-rules.ts:13-21`). |
| M-15 | `report_feed_day` row `(school_id, program, day)` and its `rows_written`. Cell: a `report_student_day` row gives `values`. No row and a feed day row give `zero`. Neither gives `no_data`. | None. Primary reads live tables and has no coverage. | New. |
| M-16 | `report_feed_status.last_run_at` and the clock. School hours: 07:00 to 17:00 Bangkok, Monday to Friday. | None. | New. Function and test belong to track 5. |
| M-17 | Directory `licences.seat_count` with `status = 'active'` and `starts_on <= X <= ends_on`. Primary: `licenses.max_users` with `status = 'active'` and `expiry_date` from today. | `getSchoolSeatUsage` `usage.ts:50-61`, `getSeatUsageBySchool` `:99-123`, `platform.ts:70-71` | Computes, without subject (`max_users`). |
| M-18 | `licence_seats` with `released_at` null in those licences. | `seatsUsed` is the count of `STUDENT` users: `usage.ts:58,115`, `platform.ts:50` | Computes with another rule. |
| M-19 | Directory `licences.ends_on` of the live licence. Primary: `licenses.expiry_date`. | `LICENSE_END_DAY` `usage.ts:39`, `getSchoolLicenseTiming` `:71-88` | Computes days to the end (30 days). The end day is new. |

## 5. The collector

```ts
collectStudentDay(input: { db: DB; day: string; program?: "primary"; view?: StudentDayView; now?: Date }):
  Promise<{ day: string; program: "primary"; rows: DirectoryStudentDayFactRow[];
            rejected: number; coverage: DirectoryReportFeedDayRow[] }>
interface StudentDayView {
  coveredSchools(day): Promise<string[]>;        // schools with a live STUDENT membership on the day
  schoolsOnDay(day, persons): Promise<Map<string, string>>; // person id to school id; no entry = no membership
  termKey(day, schoolId): Promise<string>;       // PRV-4; "none" when no licence holds the day
}
```

| Id | Rule of the function |
|---|---|
| C-1 | It reads with `SELECT` only, in one pass over the three event tables, for the bounds of the day. It opens the database with `createTenantDB(db, { schoolId: null }).unscoped(reason)` as `platform.ts:30-32` does. It opens no transaction. |
| C-2 | The SQL keeps events of users with `role = 'STUDENT'`. `view.schoolsOnDay` gives the school. A student with no entry gets no row. The run result counts the events of that student in `rejected` (DSH-10). |
| C-3 | A row exists for each student with `events >= 1`. Each row parses with `directoryStudentDayFactRowSchema`. The rows sort by `school_id`, then `person_id`. |
| C-4 | `coverage` has one row for each school of `view.coveredSchools`. `rows_written` equals the rows of that school. `last_run_at` is `now`. A run covers its own day only. |
| C-5 | Any error rejects the call. A failed run returns no rows and no coverage (DSH-3, FAIL-6). |
| C-6 | The default view `currentSchoolView(db)` reads `users.school_id` and `role = 'STUDENT'`. Its `termKey` is `none`. Its `coveredSchools` are the schools that have a `STUDENT` user. The membership view of the directory comes with track 5. |
| C-7 | The ids are the local ids of the program database (QM-2). Track 5 translates them through `program_id_map`. |
| C-8 | A day sum of XP below 0 rejects the run with `negative_xp`. The function never clamps (QM-3). |
| C-9 | A `day` that is not a real Bangkok date throws. A `program` other than `primary` throws `program_not_supported`. |
| C-10 | Two runs on unchanged data give equal rows (DSH-2). |

## 6. Equality contract

On an equality day, the numbers of the collector must equal the numbers of the Primary dashboard. **All** conditions must hold.

| Id | Condition |
|---|---|
| EQ-1 | Same event sources: the three tables and predicates of M-01. |
| EQ-2 | Same bounds: `[day 00:00+07, day+1 00:00+07)` on the UTC columns. The Primary side uses `dashboardWindow(1, instant in the day)`. |
| EQ-3 | Same school: for each student with an event on the day, the school of the view equals the current `users.school_id`. No transfer of that student is dated after the day. |
| EQ-4 | Same role: the student has `users.role = 'STUDENT'` now. The program keeps no role history. |
| EQ-5 | Same snapshot: both sides read in one transaction `REPEATABLE READ, READ ONLY`. In task 3.1 the day is closed (before today in Bangkok). |
| EQ-6 | Same compared set: the schools with one event or more. Both sides list the same schools. |

**What the test compares.** For each school, five integers. The allowed difference is 0. Any difference fails the test.

| Number | Collector | Primary dashboard |
|---|---|---|
| events | sum of `events` | `countActivityEvents` (`activity.ts:208`) |
| lessons | sum of `lessons_done` | No dashboard number. The reference count of the third branch of `activityEventsSql`. |
| items | sum of `items_read` | `countArticlesOpened` (`activity.ts:223`) |
| XP | sum of `xp_earned` | `sumXpEarned` (`activity.ts:241`) |
| active students | count of rows | `countActiveStudents().active` (`activity.ts:171`) |

An identity check joins the sides: Primary events equal the three branch counts (`user_activity` rows, `xp_logs` rows, lesson steps done).

**The known differences.**

| Difference | Primary | Collector | How the card handles it |
|---|---|---|---|
| School attribution | Current school, role `STUDENT` (`activity.ts:102-110`). | School of the membership on the day (DSH-10). | The view port. The default view uses the current school, so EQ-3 holds by construction in task 3.1. Fixture T-10.2 proves DSH-10. |
| Windows | System dashboard 7 days. School dashboard range 7, 30 or 90. Alert 30 days. | M-07 is 7 days. M-08 is 30 days. | Windows come from `dashboardWindow`. Each comparison uses windows of equal length. T-9.x pins the two constants. |
| Denominator (found in this card) | All `STUDENT` users of the school (`activity.ts:176`). | Seat holders on the last day (DSH-13). | Percent is not in the compared set. Task 3.1 lists the Primary denominators. T-13.x tests DSH-13 on fixtures. |
| Class links (found in this card) | Current links with no dates (`activity.ts:86-95`). | Dated live links (SYN-10). | The class row has no production comparison. T-13.4 covers it on fixtures. |

**Transfer day.** Student T leaves school A. The membership in school B starts on day D. On a day before D with events of T, the two sides differ by those events. From D they agree.

| Day X | Result |
|---|---|
| X is D or later | The two sides attribute T to school B. Numbers are equal for each school. |
| X is before D | Collector(A, X) minus Primary(A, X) equals the facts of T on X. Primary(B, X) minus Collector(B, X) equals the same facts. |
| Any day | The sum over all schools of each of the five numbers is equal. |

Primary rewrites the school history of T. The collector does not (DSH-10). This card never changes the Primary query.

## 7. Tests

Each test name starts with its rule id. Each test is falsifiable: the last column names a wrong build that the test catches. The tests use PGlite, as `primary-dashboards-activity.pglite.test.ts` does.

| Fixture | Content |
|---|---|
| F-SEED | `seedDashboard`: schools A and B, `NOW` 2026-10-12 10:00 Bangkok. On 2026-10-12 student `s1` has 2 events (one `ARTICLE_READ`, 50 XP) and `sb1` has 2 events (1000 XP). Boundary events sit at 00:00 Bangkok on 2026-10-06 and 2026-10-13. A step `in_progress` has a `done_at`. |
| F-TRANSFER | Schools A and B. D is 2026-10-09. Student `sT` has 2 events on 2026-10-08 and 3 on D. `users.school_id` is B. The view gives A to D minus 1 and B from D. Students `sA` and `sB` stay. |
| F-LATE | F-SEED. One `xp_logs` row at 2026-10-12T03:00:00Z, inserted after run 1. |
| F-COVERAGE | F-SEED. School C has student `sc1` with no event. Runs for 2026-10-10 and 2026-10-12. Day 2026-10-11 never runs, and `s2` has an event on it. |
| F-SEATS | Rows only. Seat holders of school A, subject `english`: `s1`, `s2`, `s3`. `s4` has rows and no seat. A teacher has a seat row by error. Class C1 holds `s1`, `s2`. Class C2 holds `s1`, `s3`. The link of `s2` in C1 ends the day before the last day. The link of `s3` in C2 starts the day after. |
| F-TERMS | Term states `open`, `frozen`, `completed`. School A has term `2026-T2`. School B has no licence. |
| F-PRIVACY | F-SEED. Sentinel strings in `users.name`, `users.username`, `user_activity.metadata`, `user_activity.details` and `xp_logs.activity_id`. |

| Id | Rule | Case | Fixture | Assertion, and the wrong build it catches |
|---|---|---|---|---|
| T-2.1 | DSH-2 | Read side only | F-SEED, recording `db` | Each statement starts with `select` or `with`. No `insert`, `update`, `delete`, `truncate`, `create`, `alter` or `drop`. `program: "reading"` and `day: "2026-02-30"` throw. Two runs give equal rows. Catches a write or a loose input. |
| T-9.1 | DSH-9 | This week is 7 days, X included | F-SEED, X 2026-10-12 | `metricWindow` gives 2026-10-06 to 2026-10-12. `getPlatformOverview` at `NOW` gives the same `startDay` and `endDay`. Catches 6 or 8 days. |
| T-9.2 | DSH-9 | Alert window is 30 days | One school, one student, last event on X minus 29, then X minus 30 | `getSchoolDashboard` gives no `low-activity` alert for X minus 29 and the alert for X minus 30. The M-08 first day is X minus 29. Catches an off-by-one window. |
| T-9.3 | DSH-9 | The two windows (case 7) | F-SEED, student `s3` active on 2026-09-20 only, X 2026-10-12 | M-09 of school A over M-07 excludes `s3`. M-09 over M-08 includes `s3`. Catches one window for both. |
| T-9.4 | DSH-9 | Limits come from `school-rules.ts` | `vi.mock` of `LOW_ACTIVITY_PERCENT` and `LICENSE_SOON_DAYS` | M-14 flips when a mocked limit moves. Catches a copied number. |
| T-9.5 | DSH-9 | Window equality | F-SEED, X 2026-10-12 | Seven daily runs: active students and items per school equal `getPlatformSchoolActivity` over `dashboardWindow(7, NOW)`. Thirty daily runs: active students equal `countActiveStudents` over 30 days. Catches a window that drifts. |
| T-10.1 | DSH-10 | No-transfer equality (case 1) | F-SEED, each day 2026-09-20 to 2026-10-13, schools A and B | The five numbers of section 6 equal Primary, and the identity holds. A day with no event gives no row. Catches an `in_progress` step, a `<=` at midnight, a teacher counted. |
| T-10.2 | DSH-10 | Transfer day (case 2) | F-TRANSFER | Day D minus 1: the differences of section 6 hold exactly, and the sums are equal. Day D: both schools equal Primary. Catches the current school used for an old day. |
| T-10.3 | DSH-10 | Student with no school on the day | F-SEED, student `sx` with no school and 1 event | `rejected` is 1. No row for `sx`. Other rows do not change. Catches a silent drop or a row with a null school. |
| T-10.4 | DSH-10 | Role `STUDENT` only | F-SEED, a `TEACHER` with 1 `xp_logs` row on X | No row. `rejected` does not change. Catches a teacher counted. |
| T-10.5 | PRV-4 | Term key on the row | F-TERMS, F-SEED | Rows of school A hold `2026-T2`. Rows of school B hold `none`. Catches an empty or a fixed key. |
| T-11.1 | DSH-11 | A run recomputes the whole day (case 3) | F-LATE | Run 2 has events of run 1 plus 1, equal to Primary. Run 3 equals run 2. Catches an additive run. |
| T-11.2 | DSH-11 | A correction changes its own day only | F-SEED | A run for 2026-10-08 returns rows and coverage of 2026-10-08 only. Catches a spill to other days. |
| T-11.3 | DSH-11 | Frozen day refused | F-TERMS | `assertDayCorrectable` gives `term_frozen`, `term_completed`, and `beyond_retention` for a `none` day older than 1 year. An `open` term passes. Catches a passed frozen term. |
| T-12.1 | DSH-12 | No event, no row | F-SEED, day 2026-10-09 | `rows` is empty. No row has `events` 0. The contract refuses `events` 0. Catches a zero row. |
| T-12.2 | DSH-12 | Covered day with zero rows | F-COVERAGE, day 2026-10-12 | `coverage` lists school C with `rows_written` 0. The cell of `sc1` is `zero`. `rows_written` of school A equals its rows. Catches a missing school or a wrong count. |
| T-12.3 | DSH-12 | A missed day, then a good run (case 5) | F-COVERAGE | The cell of `s2` on 2026-10-11 is `no_data`. The cell of `s1` on 2026-10-12 is `values`. The run of 2026-10-12 has no row of 2026-10-11. Catches a back-fill or a shown 0. |
| T-12.4 | DSH-12 | A failed run is not a covered day | F-SEED, `db` that throws on the third statement | The call rejects. It returns no rows and no coverage. Catches a partial result. |
| T-13.1 | DSH-13 | Denominator is the seat holders | F-SEATS, school A, M-07 | Denominator 3. A student with rows and no seat, and the teacher, never count. Percent is `Math.round(100 * active / 3)`. Catches a student count as denominator. |
| T-13.2 | DSH-13 | A subject with no seat | F-SEATS, a school with rows and no seat | Percent is null with `no_seats`, not 0. Catches 0 percent. |
| T-13.3 | DSH-13 | Two programs, one subject | F-SEATS, `s1` with rows in `primary` and `reading` | `s1` counts once in `english`. Catches a double count. |
| T-13.4 | DSH-13 | School row and class row (case 6) | F-SEATS | `s1` counts once in C1, once in C2 and once in the school row. `s2` is not in C1. `s3` is not in C2. Catches an undated link. |
| T-13.5 | DSH-13 | Rounding as Primary | Pure input 2 of 3, 1 of 3, 1 of 8 | 67, 33, 13. Equal to `countActiveStudents` for the same counts. Catches a floor. |
| T-13.6 | DSH-13 | Days since last activity | F-SEED rows | `s1` on 2026-10-12 gives 0. `s3` gives 22. A student with no row gives null. Catches an off-by-one or a 0 for null. |
| T-13.7 | DSH-13 | Seats and licence end day | F-SEATS licences: live `english`, ended, cancelled | M-17 counts the live licence only. M-18 counts unreleased seats only. M-19 is its `ends_on`. Each subject has its own value. Catches an ended licence counted. |
| T-P.1 | PRV-2 | Counts only | F-PRIVACY | The JSON of the result holds no sentinel string. Each row has exactly the keys of the row contract. No key is named `name`, `username`, `answer`, `text`, `device`, `password` or `token`. Catches a leak. |

## 8. Files

| Path | Content | Task |
|---|---|---|
| `measure/tracks/metric_definitions_20261211/metrics.md` | One row for each metric: id, name, definition, source query, window, rule ids. | 1.2 |
| `packages/domain/src/directory/collect-student-day.ts` | `collectStudentDay`, `currentSchoolView`, `StudentDayView`, `CollectStudentDayInput`, `CollectStudentDayResult`. | 2.1, 2.2 |
| `packages/domain/src/directory/student-day-sql.ts` | `studentDayEventsSql(day)`. It generalises `activityEventsSql` and reuses `windowBoundsSql` and `rowsOf`. | 2.2 |
| `packages/domain/src/directory/metrics.ts` | `THIS_WEEK_DAYS`, `ALERT_ACTIVITY_WINDOW_DAYS`, `metricWindow({ day, days })` over `dashboardWindow`. Pure functions: `activeStudents`, `activePercent`, `schoolRow`, `classRow`, `daysSinceLastActivity`, `lastActivityDay`, `schoolNeedsCall`, `seatsSoldUsed`, `licenceEndDay`. | 2.2 |
| `packages/domain/src/directory/feed-coverage.ts` | `feedDayState`. | 2.2 |
| `packages/domain/src/directory/correction-guard.ts` | `assertDayCorrectable`. | 2.2 |
| `packages/domain/src/directory/index.ts` | One export line for each file above. Create the file with these lines if it does not exist. | 2.2 |
| `packages/domain/src/directory/__tests__/` | `dsh-2-read-side.pglite.test.ts`, `dsh-9-windows.pglite.test.ts`, `dsh-10-attribution.pglite.test.ts`, `dsh-11-corrections.pglite.test.ts`, `dsh-12-zero-absent.pglite.test.ts`, `dsh-13-active-percent.test.ts`, `student-day-privacy.pglite.test.ts`. | 2.1 |
| `packages/domain/src/directory/__tests__/fixtures/student-day-fixture.ts` | The fixtures F-TRANSFER to F-PRIVACY. | 2.1 |
| `measure/tracks/metric_definitions_20261211/evidence/equality-<day>.md` | Counts only (section 9). | 3.1 |

## 9. Production comparison (task 3.1)

The PM order of 2026-12-10 23:35 allows read-only access to production for this card.

1. **Day.** Take the newest closed Bangkok weekday on which Primary has events in two schools or more. A probe reads the event count of each of the last 14 days (counts only). If no day fits, stop and report to the orchestrator.
2. **Script.** `/tmp/metric-defs-3.1/compare.ts`. It stays outside the repository and is deleted after the run. It calls `createPrivilegedDb`, the Primary count functions and `collectStudentDay`. Run it from `packages/domain` with `tsx`. The import paths are fixed when the script is written.
3. **Access.** Set `DIRECT_DATABASE_URL` inside the one command. Read it from Secret Manager `PRIMARY_V2_DATABASE_URL` (project `primary-advantage`) through the Cloud SQL proxy, as the Access section of `measure/tracks/primary_levels_prod_import_20261210/plan.md` states. Print no URL. Write no URL to a file.
4. **Read only.** The script holds `SELECT` and `WITH` statements only. It runs all reads in one `db.transaction(fn, { isolationLevel: "repeatable read", accessMode: "read only" })`. The database refuses a write.
5. **Numbers, for each school.** The five numbers of section 6 on both sides. The identity. The active students of this week: seven daily runs against `getPlatformSchoolActivity` over `dashboardWindow(7, ...)`.
6. **Numbers, once.** `rejected` against the Primary count of events of `STUDENT` users with no school. The count of `xp_logs` rows with `xp_earned < 0` on the day. The Primary denominators. The elapsed time of the collector.
7. **Output and evidence.** Labels `S1`, `S2` and so on, in order of Primary events. No school id, user id or name. The script prints counts and the verdict `EQUAL` or `MISMATCH`. The file `evidence/equality-<day>.md` holds the day, the run date, the commit of the collector, the table and the verdict.
8. **Stop rule.** Any difference, any `negative_xp`, or any parse failure stops the task. Write the counts of the difference into the evidence file with the verdict `MISMATCH`. Report to the orchestrator. Do not change Primary code. Do not search for another day to get a pass.

## 10. Hard limits

- Read only on production. One comparison run, task 3.1 only. No secret in any file, log, plan or commit.
- No write to any table. No new table. No migration. No directory database (tracks 3 and 5). No sign-in change. No edit of `packages/domain/src/primary-dashboards/`: the card imports it.

## 11. Risks and controls

| Risk | Control | Rule or section |
|---|---|---|
| The Primary query takes the current school. DSH-10 takes the membership on the day. They differ on a transfer. | The view port. The transfer table of section 6. T-10.2. | DSH-10, EQ-3 |
| Primary divides by all `STUDENT` users. DSH-13 divides by seat holders. | Percent is outside the compared set. The evidence lists the Primary denominators. T-13.1. | DSH-13 |
| `THIS_WEEK_DAYS` and `ALERT_ACTIVITY_WINDOW_DAYS` do not exist in the code. | The card defines them. T-9.1 and T-9.2 pin them to Primary behaviour. | DSH-9, QM-5 |
| `lessons_done` counts steps, not lessons. | M-02 says "steps". QM-1 asks the PM. | M-02 |
| A late event changes a closed day. | The comparison reads one snapshot of a closed day. A run recomputes the whole day. T-11.1. | DSH-11, EQ-5 |
| The migrations hold no `created_at` index on `user_activity` or `xp_logs`. The live database is not verified. | Task 3.1 records the elapsed time. An index needs a migration, so it belongs to a later track. | C-1 |
| A negative `xp_logs` row breaks the row limit `xp_earned >= 0`. | The run fails (C-8). Task 3.1 counts such rows. | QM-3 |
| The production read exposes a student or a school. | Counts only. Labels `S1`, `S2`. `READ ONLY` transaction. The secret stays in the command. | PRV-2 |
| Another track creates `directory/index.ts` first. | Files import each other by path. Task 2.2 adds export lines only. | Section 8 |

## 12. Open questions

No question here touches money, a public date, Thai text or a deletion. Each default holds until the named person answers.

| # | Question | Default | Decided by |
|---|---|---|---|
| QM-1 | What does `lessons_done` count? | Lesson steps with `status = 'done'`. Primary has no lesson-complete row. The event rule already counts a step. | PM |
| QM-2 | Which ids does the collector return before the id map exists? | The local ids of the program database. Primary school ids are UUIDs. Track 5 translates them through `program_id_map`. | PM |
| QM-3 | What happens when the XP of one student on one day is below 0? | The run fails with `negative_xp`. Task 3.1 counts negative rows. | PM |
| QM-4 | Do school hours (07:00 to 17:00 Bangkok, Monday to Friday) and the `missing` limit of 10 school hours of Q12 stay? | They stay as M-16 defines them. Track 4 has no data to test them. | PM |
| QM-5 | Where do the two window constants live? | In `metrics.ts`. A test pins them to Primary behaviour. No Primary file changes. | Orchestrator |
| QM-6 | How does 3.1 pick the day? | The rule of section 9, step 1. | Orchestrator |
| QM-7 | Does the numerator count only seat holders of the last day? | Yes. Percent never exceeds 100. This follows "students with no seat never count" (DSH-13). | PM |
| QM-8 | Does M-12 look at all programs of the school? | Yes. A student active in any program is active. | PM |

## 13. Acceptance criteria

A reviewer checks each line by a command or by reading the named file.

| Task | Deliverable | Acceptance |
|---|---|---|
| 1.1 | `spec.md` | Each metric M-01 to M-19 has a definition, unit, window, source, rule ids and class in section 4. Each rule DSH-9 to DSH-13 appears in section 7. Sections 1 to 13 exist. No count of tests appears. |
| 1.2 | `metrics.md` | One row for each id of section 4, with name, definition, source query, window and rule ids. Each Primary `file:line` opens on the named code. Each repository path exists. The definitions agree with `spec.md`. |
| 1.3 | Review record on the plan line | The reviewer model is from a family other than the author on line 3. Each finding has a severity. A Blocker reopens 1.1. |
| 2.1 | Test files and `student-day-fixture.ts` of section 8, with a stub of `collectStudentDay` that throws `NotImplemented` | Each test of section 7 loads and fails. The Red record names the failure of each test. `Cannot find module` alone does not count. |
| 2.2 | The `directory/` files of section 8 | `pnpm --filter @reading-advantage/domain exec vitest run src/directory/__tests__` exits 0. `check-types` and `lint` of the package exit 0. T-2.1 shows no write statement. `git diff` of `packages/domain/src/primary-dashboards/` is empty. |
| 3.1 | `evidence/equality-<day>.md` | The verdict is `EQUAL`. Each school row shows equal numbers. The file has no UUID, URL or name (a `grep` finds none). `/tmp/metric-defs-3.1/` is deleted. |
| 3.2 | Closeout note on the plan line | Each task 1.1 to 3.1 has a result line. The note has a "facts changed" list. An empty list is valid. The answers to QM-1 to QM-8 are recorded. |

## Revision record

Round 1: five facts corrected from metrics.md (commit 025d4ad).
