# Metric definitions

This file is the metric definition table for track `metric_definitions_20261211` (track 4 of the one sign-in and dashboards plan). It is the deliverable named in DSH-9 to DSH-13 of `measure/archive/directory_contract_20261207/spec.md`.

The table holds one row for each metric M-01 to M-19 of `spec.md` section 4. The Definition column is the one sentence a reviewer checks against `spec.md`. The Source query column names the tables, columns, filters and the Bangkok day expression, then the `file:line` of the Primary query that the metric generalises. The "Primary today" column says whether the Primary dashboard computes the metric now. The "Equality compared" column says whether section 6 of `spec.md` compares the metric on an equality day.

How to read a row:

1. Read the id and the name.
2. Check the definition against `spec.md` section 4.1.
3. Check the source query against the real schema.
4. Check the rule ids against the archived contract.
5. Check the test id against `spec.md` section 7.

Path shorthand. `activity.ts`, `platform.ts`, `platform-rules.ts`, `school.ts`, `school-rules.ts` and `window.ts` are under `packages/domain/src/primary-dashboards/`. `usage.ts` is `packages/domain/src/licenses/usage.ts`. `teacher-home.ts` and `teacher-contracts.ts` are under `packages/domain/src/primary-home/`. `entities.ts` and `summaries.ts` are under `packages/types/src/directory/`. `reports.ts` is `packages/db/src/directory/schema/reports.ts`.

The Bangkok day expression (D-1) is `to_char(date_trunc('day', (ts AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Bangkok'), 'YYYY-MM-DD')` (`activity.ts:35-37`). The activity tables store UTC timestamps without a zone.

## The table

| Id | Name | Definition | Unit | Window | Source query | Rules | Primary today | Equality compared | Test |
|---|---|---|---|---|---|---|---|---|---|
| M-01 | Events | Count of activity events of one student in one program on one Bangkok day. | integer, 1 or more | 1 day | `user_activity.user_id`, `created_at`; `xp_logs.user_id`, `created_at`; `primary_student_lesson_steps.student_id`, `done_at` (`status = 'done'`, `done_at` not null). Join `users` on `role = 'STUDENT'`. Bound `[day 00:00+07, day+1 00:00+07)`, Bangkok day D-1. Generalises `activityEventsSql` (`activity.ts:118-125`), `countActivityEvents` (`:208-214`), `school.ts:293`. | DSH-1, DSH-2, DSH-12 | Yes: `activity.ts:118-125`, `:208-214`; `school.ts:293` | Yes: the events number of section 6 (EQ-1) | T-10.1 |
| M-02 | Lessons done | Count of lesson steps that the student finished on the day. | integer, 0 or more | 1 day | Third branch of M-01 only: `primary_student_lesson_steps` with `status = 'done'` and `done_at` not null, `done_at` in the day, group by student. | DSH-1 | Yes: `activity.ts:123-124` (a branch, no count of its own) | Yes: the lessons number of section 6 | T-10.1 |
| M-03 | Items read | Count of articles that the student opened on the day. | integer, 0 or more | 1 day | `user_activity` rows with `activity_type = 'ARTICLE_READ'` and `created_at` in the day; join `users` on `role = 'STUDENT'`. Generalises `countArticlesOpened` (`activity.ts:223-232`), `platform.ts:49`. | DSH-1 | Yes: `activity.ts:223-232`; `platform.ts:49` | Yes: the items number of section 6 | T-10.1 |
| M-04 | XP earned | Sum of the XP that the student earned on the day. | integer, 0 or more | 1 day | `sum(xp_logs.xp_earned)` with `created_at` in the day. `user_activity.xp_earned` is not summed. Generalises `sumXpEarned` (`activity.ts:241-250`), `school.ts:287`. | DSH-1 | Yes: `activity.ts:241-250`; `school.ts:287` | Yes: the XP number of section 6 | T-10.1, T-11.1 |
| M-05 | Last event time | The newest event instant of the student on the day. | ISO 8601 instant | 1 day | `max` of the three M-01 instants of the student on the day. Generalises `getLastActivityByStudent` (`activity.ts:384-392`, all time). | DSH-1 | Yes: `activity.ts:384-392` (all time) | No: not one of the five numbers of section 6; the row parse is in T-10.1 | T-10.1 |
| M-06 | Term key | The `term_key` of the one licence that holds the day for the school and the subject; `none` when no licence holds it. | text | 1 day | Port member `termKey`. In the directory: `licences.term_key` with `status = 'active'` and `starts_on <= day <= ends_on`. Track 4 reads no licence table. | DSH-1, PRV-4 | No: the Primary `licenses` table has no term and no subject (`packages/db/src/schema/licenses.ts:8-31`) | No: no Primary number | T-10.5 |
| M-07 | This week | The 7 Bangkok days that end on day X, X included. | days | 7 days | `dashboardWindow(7, instant in X)`, no table (`window.ts:13-24`). Generalises `PLATFORM_WINDOW_DAYS` (`platform.ts:12`). | DSH-9 | Yes: `platform.ts:12` | No: a window, not a value; T-9.1 pins it | T-9.1, T-9.5 |
| M-08 | Alert window | The 30 Bangkok days that end on day X, X included. | days | 30 days | `dashboardWindow(30, instant in X)`, no table. Generalises `LOW_ACTIVITY_DAYS` (`school.ts:44,263`). | DSH-9 | Yes: `school.ts:44`, `:263` | No: a window, not a value; T-9.2 pins it | T-9.2, T-9.5 |
| M-09 | Active students | Students with one day fact row or more in the window, for one school and one subject; a student of two programs of one subject counts once. | students | M-07 or M-08 | `distinct report_student_day.person_id` with `day` in the window, `events >= 1`, one `school_id`, and the programs of the subject (`DIRECTORY_PROGRAM_SUBJECTS`, `packages/types/src/directory/common.ts:48-56`). Generalises `activeStudentIdsSql` (`activity.ts:144-146`), `countActiveStudents` (`:171-181`), `getPlatformSchoolActivity` (`:415-462`). | DSH-9, DSH-13 | Yes: `activity.ts:144-146`, `:171-181`, `:415-462` | Yes: the active students number of section 6 | T-9.3, T-9.5, T-10.1 |
| M-10 | Active percent, school row | M-09 divided by the seat holders of the subject on the last day of the window; whole percent; `no_seats` when no seat holder exists. | percent or null | M-07 or M-08 | M-09 restricted to `licence_seats.person_id` with `released_at` null in a live licence of the subject on the last day; denominator is the count of those seats; `Math.round(100 * a / b)`. Generalises `countActiveStudents` (`activity.ts:171-181`, denominator all `STUDENT` users), `platform.ts:48`, `lowActivityAlert` (`school-rules.ts:61-65`). | DSH-6, DSH-13 | Yes, with another denominator: `activity.ts:171-181`; `platform.ts:48`; `school-rules.ts:61-65` | No: percent is outside the compared set (section 6) | T-13.1, T-13.2, T-13.5 |
| M-11 | Active percent, class row | M-10 for the seat holders who also have a live link in the class on the last day. | percent or null | M-07 or M-08 | M-10 plus `class_members` with `role = 'student'`, `joined_on <= last day`, and `ends_on` null or `>= last day` (SYN-10). Generalises `countActiveStudentsByClass` (`activity.ts:348-357`) and `classMembersSql` (`:86-95`, current `classroom_students` links, no dates). | DSH-6, DSH-13 | Yes, with another link rule: `activity.ts:348-357`, `:86-95` | No: no production comparison; T-13.4 covers it on fixtures | T-13.4 |
| M-12 | Days since last activity | Day X minus the day of the newest day fact row of the student in the school; null when the student has no row. | days or null | all rows to X | Latest `report_student_day.day` of the person; subtract the day numbers (`calendarDayNumber`). Generalises `teacher-home.ts:159,172`, `teacher-contracts.ts:4` (from an instant). | DSH-6 | Yes: `teacher-home.ts:159,172`; `teacher-contracts.ts:4` (in `packages/domain/src/primary-home/`) | No: not a compared number | T-13.6 |
| M-13 | Last activity day | The newest day that has a day fact row of the school and subject. | day or null | all rows to X | `max(report_student_day.day)` of the school and subject. Generalises `lastActivityDay` (`platform.ts:53`), `last_by` (`activity.ts:432-440`). | DSH-4 | Yes: `platform.ts:53`; `activity.ts:432-440` | No: not a compared number | T-10.1 |
| M-14 | School needs a call | True when M-10 over M-08 is below `LOW_ACTIVITY_PERCENT`, or a live licence ends in `LICENSE_SOON_DAYS` days or fewer. | flag | M-08 | `lowActivityAlert` on M-10 over M-08; `licenseEndsSoonAlert` on M-19; the limits come from `school-rules.ts:6,10`. Generalises `school-rules.ts:61-65,72-75`, `school.ts:317-322`. | DSH-4, DSH-9 | Yes: `school-rules.ts:61-65,72-75`; `school.ts:317-322` | No: a flag, not a compared number | T-9.2, T-9.4 |
| M-15 | Feed day coverage | For a school, a program and a day: `covered` with a row count of 0 or more, or `absent`; a student cell shows `values`, `zero` or `no_data`. | state | 1 day | `report_feed_day` row `(school_id, program, day)` and its `rows_written`; a `report_student_day` row gives `values`; no row and a feed day row give `zero`; neither gives `no_data`. | DSH-12, DSH-13 | No: Primary reads live tables and has no coverage | No: no Primary number | T-12.2, T-12.3 |
| M-16 | Feed age | The age of the last run in school hours: `ok`, `late` or `missing`. | school hours | none | `report_feed_status.last_run_at` and the clock. School hours are 07:00 to 17:00 Bangkok, Monday to Friday. | DSH-3 | No | No: no Primary number | None in this spec; the function and test belong to track 5 |
| M-17 | Seats sold | Sum of `seat_count` of the live licences of the school and subject on day X. | seats | day X | Directory `licences.seat_count` with `status = 'active'` and `starts_on <= X <= ends_on`. Primary: `licenses.max_users` with `status = 'active'` and `expiry_date` from today (`usage.ts:50-61`, `:99-123`; `platform.ts:70-71`). | DSH-4, ACC-7 | Yes, without a subject: `usage.ts:50-61`, `:99-123`; `platform.ts:70-71` | No: seats are not in the compared set | T-13.7 |
| M-18 | Seats used | Count of seats of those licences with `released_at` null on day X. | seats | day X | Directory `licence_seats` with `released_at` null in those licences. Primary: the count of `STUDENT` users (`usage.ts:58`, `:115`; `platform.ts:50`). | DSH-4, SEAT-1 | Yes, with another rule: `usage.ts:58`, `:115`; `platform.ts:50` | No: seats are not in the compared set | T-13.7 |
| M-19 | Licence end day | The `ends_on` of the live licence of the school and subject; null when none. | day or null | day X | Directory `licences.ends_on` of the live licence. Primary: `LICENSE_END_DAY` (`usage.ts:39`, reads `licenses.expiry_date`), `getSchoolLicenseTiming` (`:71-88`), which gives days to the end. | DSH-4, REL-3 | Yes: `usage.ts:39`, `:71-88` (days to the end) | No: not a compared number | T-13.7 |

## Source queries

Each block is copyable pseudo-SQL for one source query. The real table and column names come from the schema files named under each block. Day `p_day` is a Bangkok date such as `2026-10-12`. The day bounds are `[p_day 00:00+07, p_day+1 00:00+07)` on the UTC columns, as `windowBoundsSql` builds them (`activity.ts:69-78`).

1. M-01 Events. Tables from `packages/db/src/schema/progress.ts:8` (`user_activity`), `packages/db/src/schema/analytics.ts:10` (`xp_logs`), `packages/db/src/schema/primary-books.ts:134` (`primary_student_lesson_steps`) and `packages/db/src/schema/users.ts:26` (`users`).

```sql
-- p_day = 'YYYY-MM-DD' in Asia/Bangkok
with stu as (
  select id from users where role = 'STUDENT'
),
ev as (
  select ua.user_id as person_id, ua.created_at as ts
  from user_activity ua join stu on stu.id = ua.user_id
  union all
  select x.user_id, x.created_at
  from xp_logs x join stu on stu.id = x.user_id
  union all
  select l.student_id, l.done_at
  from primary_student_lesson_steps l join stu on stu.id = l.student_id
  where l.status = 'done' and l.done_at is not null
)
select person_id,
       count(*) as events,
       max(ts) as last_event_at
from ev
where ts >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and ts <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by person_id;
```

2. M-02 Lessons done. Third branch of block 1 only.

```sql
select l.student_id as person_id, count(*) as lessons_done
from primary_student_lesson_steps l
join users u on u.id = l.student_id and u.role = 'STUDENT'
where l.status = 'done' and l.done_at is not null
  and l.done_at >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and l.done_at <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by l.student_id;
```

3. M-03 Items read. `user_activity.activity_type` holds `ARTICLE_READ` (`activity.ts:21`).

```sql
select ua.user_id as person_id, count(*) as items_read
from user_activity ua
join users u on u.id = ua.user_id and u.role = 'STUDENT'
where ua.activity_type = 'ARTICLE_READ'
  and ua.created_at >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and ua.created_at <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by ua.user_id;
```

4. M-04 XP earned. Reads `xp_logs.xp_earned` only.

```sql
select x.user_id as person_id, sum(x.xp_earned) as xp_earned
from xp_logs x
join users u on u.id = x.user_id and u.role = 'STUDENT'
where x.created_at >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and x.created_at <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by x.user_id;
```

5. M-05 Last event time. The `max` of the M-01 instants of the student on the day.

```sql
-- same CTE as block 1; then:
select person_id, max(ts) as last_event_at
from ev
where ts >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and ts <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by person_id;
```

6. M-06 Term key. Directory table from `packages/db/src/directory/schema/licences.ts:47`. Track 4 reads it through the port only.

```sql
select l.term_key
from licences l
where l.school_id = p_school_id
  and l.subject = p_subject
  and l.status = 'active'
  and l.starts_on <= p_day::date
  and l.ends_on >= p_day::date
limit 1;  -- no row gives 'none'
```

7. M-09 Active students. Day facts from `packages/db/src/directory/schema/reports.ts:30`, subject map from `packages/types/src/directory/common.ts:48-56`.

```sql
select count(distinct r.person_id) as active_students
from report_student_day r
where r.school_id = p_school_id
  and r.program in ('primary', 'reading', 'storytime', 'games')  -- subject english
  and r.events >= 1
  and r.day between p_start_day::date and p_last_day::date;
```

8. M-10 Seat holders. Seat and licence tables from `packages/db/src/directory/schema/licences.ts:47,112`.

```sql
with live as (
  select l.id, l.school_id, l.subject, l.term_key
  from licences l
  where l.school_id = p_school_id
    and l.subject = p_subject
    and l.status = 'active'
    and l.starts_on <= p_last_day::date
    and l.ends_on >= p_last_day::date
)
select count(*) as seat_holders
from licence_seats s
join live on live.id = s.licence_id
where s.released_at is null;
```

9. M-11 Class link filter. Class table from `packages/db/src/directory/schema/classes.ts:67`. `role` is lowercase `student` (`enums.ts:30-33`).

```sql
with holders as (
  -- person ids of block 8
  select s.person_id
  from licence_seats s
  join licences l on l.id = s.licence_id
  where l.school_id = p_school_id
    and l.subject = p_subject
    and l.status = 'active'
    and l.starts_on <= p_last_day::date
    and l.ends_on >= p_last_day::date
    and s.released_at is null
)
select m.class_id, count(*) as seat_holders
from class_members m
join holders h on h.person_id = m.person_id
where m.school_id = p_school_id
  and m.role = 'student'
  and m.joined_on <= p_last_day::date
  and (m.ends_on is null or m.ends_on >= p_last_day::date)
group by m.class_id;
```

10. M-17, M-18 and M-19 Seat metrics. Directory licence and seat tables; the Primary equivalent reads `licenses.max_users` and `licenses.expiry_date` (`packages/db/src/schema/licenses.ts:8-31`).

```sql
-- M-17 seats sold
select coalesce(sum(l.seat_count), 0) as seats_sold
from licences l
where l.school_id = p_school_id
  and l.subject = p_subject
  and l.status = 'active'
  and l.starts_on <= p_day::date
  and l.ends_on >= p_day::date;

-- M-18 seats used
select count(*) as seats_used
from licence_seats s
join licences l on l.id = s.licence_id
where l.school_id = p_school_id
  and l.subject = p_subject
  and l.status = 'active'
  and l.starts_on <= p_day::date
  and l.ends_on >= p_day::date
  and s.released_at is null;

-- M-19 licence end day
select l.ends_on
from licences l
where l.school_id = p_school_id
  and l.subject = p_subject
  and l.status = 'active'
  and l.starts_on <= p_day::date
  and l.ends_on >= p_day::date
limit 1;  -- no row gives null
```

Name notes for the blocks:

- The Primary table is `licenses` (US spelling, `packages/db/src/schema/licenses.ts:8`). The directory table is `licences` (`packages/db/src/directory/schema/licences.ts:47`). The names in `spec.md` M-17 to M-19 are the directory names.
- The Primary column is `licenses.max_users` (`licenses.ts:13`). The directory column is `licences.seat_count` (`licences.ts:56`).
- The Primary end column is `licenses.expiry_date` (`licenses.ts:27`). The directory column is `licences.ends_on` (`licences.ts:58`).
- The Primary start column is `licenses.start_date` (`licenses.ts:26`). The directory column is `licences.starts_on` (`licences.ts:57`).
- `users.role` is the enum `role` with uppercase values (`packages/db/src/schema/users.ts:5`). The directory `class_members.role` is lowercase `student` or `teacher` (`packages/db/src/directory/schema/enums.ts:30-33`).

## Known differences from the Primary dashboard

These are the four differences of `spec.md` section 6. Each holds on an equality day or is outside the compared set.

| Difference | Primary | Collector | File and line | Handling |
|---|---|---|---|---|
| School attribution | Current school, role `STUDENT` | School of the membership on the day (DSH-10) | `activity.ts:102-110` | The view port. The default view uses the current school, so EQ-3 holds in task 3.1. Fixture T-10.2 proves DSH-10. |
| Windows | System dashboard 7 days; school dashboard range 7, 30 or 90; alert 30 days | M-07 is 7 days, M-08 is 30 days | `platform.ts:12`, `school.ts:44,260-263` | Windows come from `dashboardWindow`. Each comparison uses windows of equal length. T-9.x pins the two constants. |
| Denominator | All `STUDENT` users of the school | Seat holders on the last day (DSH-13) | `activity.ts:176` | Percent is not in the compared set. Task 3.1 lists the Primary denominators. T-13.x tests DSH-13 on fixtures. |
| Class links | Current links with no dates | Dated live links (SYN-10) | `activity.ts:86-95` | The class row has no production comparison. T-13.4 covers it on fixtures. |

The Primary class link query reads `classroom_students` and `classrooms` (`packages/db/src/schema/classrooms.ts:7,27`). The collector reads `class_members` with `joined_on` and `ends_on` (`packages/db/src/directory/schema/classes.ts:67`).

## Check list for the review

One line for each metric. "Row" is the row in the table above. "Names" is that every table and column of the source query exists in the schema files. "Rules" is that every rule id exists in `measure/archive/directory_contract_20261207/spec.md`.

| Id | Row | Names | Rules |
|---|---|---|---|
| M-01 | Yes | Yes: `user_activity`, `xp_logs`, `primary_student_lesson_steps`, `users` | Yes: DSH-1, DSH-2, DSH-12 |
| M-02 | Yes | Yes: `primary_student_lesson_steps`, `users` | Yes: DSH-1 |
| M-03 | Yes | Yes: `user_activity`, `users` | Yes: DSH-1 |
| M-04 | Yes | Yes: `xp_logs`, `users` | Yes: DSH-1 |
| M-05 | Yes | Yes: the three event tables | Yes: DSH-1 |
| M-06 | Yes | Yes: `licences` (directory) | Yes: DSH-1, PRV-4 |
| M-07 | Yes | Yes: no table | Yes: DSH-9 |
| M-08 | Yes | Yes: no table | Yes: DSH-9 |
| M-09 | Yes | Yes: `report_student_day` | Yes: DSH-9, DSH-13 |
| M-10 | Yes | Yes: `licence_seats`, `licences` | Yes: DSH-6, DSH-13 |
| M-11 | Yes | Yes: `class_members`, `licence_seats`, `licences` | Yes: DSH-6, DSH-13 |
| M-12 | Yes | Yes: `report_student_day` | Yes: DSH-6 |
| M-13 | Yes | Yes: `report_student_day` | Yes: DSH-4 |
| M-14 | Yes | Yes: `licences`, `report_student_day` | Yes: DSH-4, DSH-9 |
| M-15 | Yes | Yes: `report_feed_day`, `report_student_day` | Yes: DSH-12, DSH-13 |
| M-16 | Yes | Yes: `report_feed_status` | Yes: DSH-3 |
| M-17 | Yes | Yes: `licences.seat_count`; Primary `licenses.max_users` | Yes: DSH-4, ACC-7 |
| M-18 | Yes | Yes: `licence_seats.released_at`; Primary `users.role` | Yes: DSH-4, SEAT-1 |
| M-19 | Yes | Yes: `licences.ends_on`; Primary `licenses.expiry_date` | Yes: DSH-4, REL-3 |

## Spec corrections

The spec is right on these points unless a line below says otherwise. These are the differences found when the schema and the code were opened.

1. M-12 path. `spec.md` writes `teacher-home.ts:159,172` and `teacher-contracts.ts:4`. The real files are `packages/domain/src/primary-home/teacher-home.ts` and `packages/domain/src/primary-home/teacher-contracts.ts`. The line numbers are right: line 159 is `todayNumber` and line 172 is the inactivity filter.
2. Licence table name. `spec.md` M-06 and M-17 to M-19 write `licences`. That name is the directory table (`packages/db/src/directory/schema/licences.ts:47`). The Primary table is `licenses` (`packages/db/src/schema/licenses.ts:8`). This file uses the real name in each context.
3. M-17 columns. `spec.md` M-17 writes `licences.seat_count` with `starts_on <= X <= ends_on`. The Primary query it cites (`usage.ts:55-57`) reads `licenses.max_users`, filters `status = 'active'`, and reads `expiry_date` from today. It reads no start day. The directory `seat_count` and `starts_on` are new fields.
4. M-19 column. `spec.md` M-19 writes `licences.ends_on`. The Primary query it cites reads `licenses.expiry_date` through `LICENSE_END_DAY` (`usage.ts:39`). The directory `ends_on` is the new field.
5. `activity.ts:432-440`. The `last_by` CTE starts on line 434, not line 432. The block is 434-440. The meaning is right.
