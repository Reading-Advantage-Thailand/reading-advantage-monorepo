# Metric definitions

This file is the metric definition table for track `metric_definitions_20261211` (track 4 of the one sign-in and dashboards plan). It is the deliverable named in DSH-9 to DSH-13 of `measure/archive/directory_contract_20261207/spec.md`.

The table holds one row for each metric M-01 to M-19 of `spec.md` section 4. The Definition column is the one sentence a reviewer checks against `spec.md`. The Source query column names the tables, columns, filters and the Bangkok day expression, then the `file:line` of the Primary query that the metric generalises. The "Primary today" column says whether the Primary dashboard computes the metric now. The "Equality compared" column says whether section 6 of `spec.md` compares the metric on the day of the comparison.

How to read a row:

1. Read the id and the name.
2. Check the definition against `spec.md` section 4.1.
3. Check the source query against the real schema.
4. Check the rule ids against the archived contract.
5. Check the test id against `spec.md` section 7.

Path shorthand. `activity.ts`, `platform.ts`, `platform-rules.ts`, `school.ts`, `school-rules.ts` and `window.ts` are under `packages/domain/src/primary-dashboards/`. `usage.ts` is `packages/domain/src/licenses/usage.ts`. `teacher-home.ts` and `teacher-contracts.ts` are under `packages/domain/src/primary-home/`. `entities.ts` and `common.ts` are under `packages/types/src/directory/`. `reports.ts`, `licences.ts`, `memberships.ts` and `classes.ts` are under `packages/db/src/directory/schema/`.

A schema line number in this file is the line of the `export const ... = pgTable(` declaration. For a multi-line declaration the SQL table name sits on the next line. For example, `licences.ts:47` declares `directoryLicences`, and the SQL name `licences` is on line 48. A column line holds the SQL column name on the same line.

The Bangkok day expression (D-1) is `to_char(date_trunc('day', (ts AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Bangkok'), 'YYYY-MM-DD')` (`activity.ts:35-37`). The activity tables store UTC timestamps without a zone.

## The table

| Id | Name | Definition | Unit | Window | Source query | Rules | Primary today | Equality compared | Test |
|---|---|---|---|---|---|---|---|---|---|
| M-01 | Events | Count of activity events of one person in one program on one Bangkok day. | integer, 1 or more | 1 day | `user_activity.user_id`, `created_at`; `xp_logs.user_id`, `created_at`; `primary_student_lesson_steps.student_id`, `done_at` (`status = 'done'`, `done_at` not null). Group by person. No join to `users` and no role filter: the view gives role and school (`spec.md` C-2). Bound `[day 00:00+07, day+1 00:00+07)`, Bangkok day D-1. Generalises `activityEventsSql` (`activity.ts:118-125`), `countActivityEvents` (`:208-214`), `school.ts:293`. | DSH-1, DSH-2, DSH-12 | Yes, for current `STUDENT` users in a window: `activity.ts:118-125`, `:208-214`; `school.ts:293` | Yes: the events number of section 6 (EQ-1), under the default view | T-10.1, T-10.6 |
| M-02 | Lessons done | Count of lesson steps that the student finished on the day. | integer, 0 or more | 1 day | Third branch of M-01 only: `primary_student_lesson_steps` with `status = 'done'` and `done_at` not null, `done_at` in the day, group by student. | DSH-1 | No standalone count: `activity.ts:123-124` is one branch of `activityEventsSql` | Yes: the lessons number of section 6, against a reference count of that branch | T-10.1 |
| M-03 | Items read | Count of articles that the student opened on the day. | integer, 0 or more | 1 day | `user_activity` rows with `activity_type = 'ARTICLE_READ'` and `created_at` in the day. Generalises `countArticlesOpened` (`activity.ts:223-232`), `platform.ts:49`. | DSH-1 | Yes: `activity.ts:223-232`; `platform.ts:49` | Yes: the items number of section 6 | T-10.1 |
| M-04 | XP earned | Sum of the XP that the student earned on the day. | integer, 0 or more | 1 day | `sum(xp_logs.xp_earned)` with `created_at` in the day. `user_activity.xp_earned` is not summed. A sum below 0 rejects the run (`spec.md` C-8). Generalises `sumXpEarned` (`activity.ts:241-250`), `school.ts:287`. | DSH-1 | Yes: `activity.ts:241-250`; `school.ts:287` | Yes: the XP number of section 6 | T-10.1, T-10.7, T-11.1 |
| M-05 | Last event time | The newest event instant of the student on the day, in UTC with 3 millisecond digits and `Z`. | ISO 8601 instant | 1 day | `max` of the three M-01 instants of the person on the day, formatted as `getLastActivityByStudent` does (`activity.ts:384-392`, all time). | DSH-1 | Yes: `activity.ts:384-392` (all time) | No: not one of the five numbers of section 6; T-10.8 checks the exact instants | T-10.8 |
| M-06 | Term key | The `term_key` of the one licence that holds the day for the school and the subject; `none` when no licence holds it. | text | 1 day | Port member `termKey`. In the directory: `licences.term_key` with `status = 'active'` and `starts_on <= day <= ends_on`. Track 4 reads no licence table. | DSH-1, PRV-4 | No: the Primary `licenses` table has no term and no subject (`packages/db/src/schema/licenses.ts:8-31`) | No: no Primary number | T-10.5 |
| M-07 | This week | The 7 Bangkok days that end on day X, X included. | days | 7 days | `dashboardWindow(7, instant in X)`, no table (`window.ts:13-24`). Generalises `PLATFORM_WINDOW_DAYS` (`platform.ts:12`). | DSH-9 | Yes: `platform.ts:12` | No: a window, not a value; T-9.1 pins it | T-9.1, T-9.5 |
| M-08 | Alert window | The 30 Bangkok days that end on day X, X included. | days | 30 days | `dashboardWindow(30, instant in X)`, no table. Generalises `LOW_ACTIVITY_DAYS` (`school.ts:44,263`). | DSH-9 | Yes: `school.ts:44`, `:263` | No: a window, not a value; T-9.2 pins it | T-9.2, T-9.5 |
| M-09 | Active students | Students with one day fact row or more in the window, for one school and one subject. A student of two programs of one subject counts once. | students | M-07 or M-08 | `distinct report_student_day.person_id` with `day` in the window, `events >= 1`, one `school_id`, and the programs of the subject (`DIRECTORY_PROGRAM_SUBJECTS`, `common.ts:48-56`). Generalises `activeStudentIdsSql` (`activity.ts:144-146`), `countActiveStudents` (`:171-181`), `getPlatformSchoolActivity` (`:415-462`). | DSH-9, DSH-13 | Yes: `activity.ts:144-146`, `:171-181`, `:415-462` | Yes: the active students number of section 6 | T-9.3, T-9.5, T-10.1, T-13.3 |
| M-10 | Active percent, school row | M-09 restricted to seat holders, divided by the seat holders of the subject on the last day of the window. Whole percent. `no_seats` when no seat holder exists. | percent or null | M-07 or M-08 | M-09 restricted to the seat holders (`spec.md` P-1). Seat: `licence_seats.person_id` with `released_at` null in a live licence of the school and subject on the last day. Membership: `memberships` with `role = 'STUDENT'`, the school, `program` null or of the subject, live on the last day (ACC-7). Denominator: the count of those holders. `Math.round(100 * a / b)`. Generalises `countActiveStudents` (`activity.ts:171-181`, denominator all `STUDENT` users), `platform.ts:48`, `lowActivityAlert` (`school-rules.ts:61-65`). | DSH-6, DSH-13 | Yes, with another denominator: `activity.ts:171-181`; `platform.ts:48`; `school-rules.ts:61-65` | No: percent is outside the compared set (section 6) | T-13.1, T-13.2, T-13.5 |
| M-11 | Active percent, class row | M-10 for the seat holders who also have a live link in the class on the last day. One row for each class of the school that is not archived. `no_seats` when the class has no such holder. | percent or null | M-07 or M-08 | M-10 plus `class_members` with `role = 'student'`, `joined_on <= last day`, and `ends_on` null or `>= last day` (SYN-10). The query starts at `classes` with `archived = false` and left joins links and holders, so a class with no holder keeps its row. Generalises `countActiveStudentsByClass` (`activity.ts:348-357`) and `classMembersSql` (`:86-95`, current `classroom_students` links, no dates). | DSH-6, DSH-13 | Yes, with another link rule: `activity.ts:348-357`, `:86-95` | No: no production comparison; T-13.4 covers it on fixtures | T-13.4 |
| M-12 | Days since last activity | Day X minus the day of the newest day fact row of the student in the school. The row can be of any program, with `day <= X`. Null when the student has no such row. | days or null | rows up to X | Latest `report_student_day.day` of the person with `school_id` of the school and `day <= X`; subtract the day numbers (`dayKeyNumber`). Generalises `teacher-home.ts:159,170-173` and `TEACHER_HOME_INACTIVE_DAYS` (`teacher-contracts.ts:4`), which filter on days since an instant. | DSH-6 | A threshold filter only: `teacher-home.ts:159,170-173` keeps students at 7 days or more; it returns no days-since value | No: not a compared number | T-13.6, T-13.8 |
| M-13 | Last activity day | The newest day, up to and including X, that has a day fact row of the school and subject. | day or null | rows up to X | `max(report_student_day.day)` with `school_id` of the school, `program` in the programs of the subject, and `day <= X`. Generalises `lastActivityDay` (`platform.ts:53`), `last_by` (`activity.ts:434-440`). | DSH-4 | Yes, without a subject: `platform.ts:53`; `activity.ts:434-440` | No: not a compared number | T-13.8 |
| M-14 | School needs a call | For one school and subject: true when `lowActivityAlert` or `licenseEndsSoonAlert` fires. | flag | M-08 | `lowActivityAlert(active, total)` on the raw M-10 numerator and denominator over M-08, not the rounded percent (`active * 100 < 30 * total`; 29 of 98 fires). `licenseEndsSoonAlert(d)` with `d` = `dayKeyNumber(M-19) - dayKeyNumber(X)`; no live licence gives no flag; no seat holder gives no low-activity flag. The limits come from `school-rules.ts:6,10`. Generalises `school-rules.ts:61-65,72-75`, `school.ts:317-322`. A school needs a call when one subject does (QM-12). | DSH-4, DSH-9 | Yes, with all `STUDENT` users as total: `school-rules.ts:61-65,72-75`; `school.ts:317-322` | No: a flag, not a compared number | T-9.2, T-9.4, T-9.6, T-9.7 |
| M-15 | Feed day coverage | For a school, a program and a day: `covered` with a row count of 0 or more, or `absent`. A student cell shows `values`, `zero` or `no_data`. | state | 1 day | `report_feed_day` row `(school_id, program, day)` and its `rows_written`; a `report_student_day` row gives `values`; no row and a feed day row give `zero`; neither gives `no_data`. | DSH-12, DSH-13 | No: Primary reads live tables and has no coverage | No: no Primary number | T-12.2, T-12.3 |
| M-16 | Feed age | The age of the last run in school hours: `ok`, `late` or `missing`. | school hours | none | `report_feed_status.last_run_at` and the clock. School hours are 07:00 to 17:00 Bangkok, Monday to Friday; age counts school hours only. `ok`: 3 school hours or less. `late`: more than 3 and up to 10. `missing`: more than 10, or no run ever (`last_run_at` null). A missing feed never shows 0 (DSH-3, Q12, QM-4). | DSH-3 | No | No: no Primary number | None in this spec; the function and test belong to track 5 |
| M-17 | Seats sold | Sum of `seat_count` of the live licences of the school and subject on day X. | seats | day X | Directory `licences.seat_count` with `status = 'active'` and `starts_on <= X <= ends_on`. Primary: `licenses.max_users` with `status = 'active'` and `expiry_date` null or from today (`usage.ts:55-57,60`; `:112-113,117-120`; `platform.ts:42,71-72`). | DSH-4, ACC-7 | Yes, without a subject: `usage.ts:55-57,60`; `:112-113,117-120`; `platform.ts:42,71-72`. A null expiry counts as live. | No: seats are not in the compared set | T-13.7 |
| M-18 | Seats used | Count of seat rows of those licences with `released_at` null on day X; it counts rows, not holders. | seats | day X | Directory `licence_seats` with `released_at` null in those licences. Primary: the count of `STUDENT` users (`usage.ts:58,60`; `:115,120`; `platform.ts:50,71`). | DSH-4, SEAT-1 | Yes, with another rule: `usage.ts:58,60`; `:115,120`; `platform.ts:50,71` | No: seats are not in the compared set | T-13.7 |
| M-19 | Licence end day | The `ends_on` of the live licence of the school and subject; null when none. | day or null | day X | Directory `licences.ends_on` of the live licence. Primary: `LICENSE_END_DAY` (`usage.ts:39`, reads `licenses.expiry_date`), `getSchoolLicenseTiming` (`:71-88`), which gives days to the nearest end within 30 days. A null Primary expiry never ends. | DSH-4, REL-3 | Yes: `usage.ts:39`, `:71-88` (days to the end) | No: not a compared number | T-13.7 |

## Source queries

Each block is copyable pseudo-SQL for one source query. The real table and column names come from the schema files named under each block. Day `p_day` is a Bangkok date such as `2026-10-12`. The day bounds are `[p_day 00:00+07, p_day+1 00:00+07)` on the UTC columns, as `windowBoundsSql` builds them (`activity.ts:69-78`). The event blocks join no `users` row. The role and the school of a person come from the view (`spec.md` C-2). The current role of a person must not remove the facts of a past day (DSH-10).

1. M-01 Events. Tables from `packages/db/src/schema/progress.ts:8` (`user_activity`), `packages/db/src/schema/analytics.ts:10` (`xp_logs`) and `packages/db/src/schema/primary-books.ts:134` (`primary_student_lesson_steps`).

```sql
-- p_day = 'YYYY-MM-DD' in Asia/Bangkok
with ev as (
  select ua.user_id as person_id, ua.created_at as ts from user_activity ua
  union all
  select x.user_id, x.created_at from xp_logs x
  union all
  select l.student_id, l.done_at
  from primary_student_lesson_steps l
  where l.status = 'done' and l.done_at is not null
)
select person_id,
       count(*) as events,
       to_char(max(ts), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as last_event_at  -- as activity.ts:388
from ev
where ts >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and ts <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by person_id;
```

2. M-02 Lessons done. Third branch of block 1 only.

```sql
select l.student_id as person_id, count(*) as lessons_done
from primary_student_lesson_steps l
where l.status = 'done' and l.done_at is not null
  and l.done_at >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and l.done_at <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by l.student_id;
```

3. M-03 Items read. `user_activity.activity_type` holds `ARTICLE_READ` (`activity.ts:21`).

```sql
select ua.user_id as person_id, count(*) as items_read
from user_activity ua
where ua.activity_type = 'ARTICLE_READ'
  and ua.created_at >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and ua.created_at <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by ua.user_id;
```

4. M-04 XP earned. Reads `xp_logs.xp_earned` only. A sum below 0 rejects the run; the query never clamps it.

```sql
select x.user_id as person_id, sum(x.xp_earned) as xp_earned
from xp_logs x
where x.created_at >= ((p_day || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
  and x.created_at <  (((p_day::date + 1) || 'T00:00:00+07:00')::timestamptz at time zone 'UTC')
group by x.user_id;
```

5. M-05 Last event time. This is the `last_event_at` column of block 1. It is the `max` of the three M-01 instants of the person on the day, as UTC text with 3 millisecond digits and `Z`.

6. M-06 Term key. Directory table declared at `licences.ts:47` (SQL name on line 48). Track 4 reads it through the port only.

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

7. M-09 Active students. Day facts declared at `reports.ts:30` (SQL name on line 31), subject map at `common.ts:48-56`.

```sql
select count(distinct r.person_id) as active_students
from report_student_day r
where r.school_id = p_school_id
  and r.program in ('primary', 'reading', 'storytime', 'games')  -- subject english
  and r.events >= 1
  and r.day between p_start_day::date and p_last_day::date;
```

8. M-10 Seat holders. Seat table declared at `licences.ts:112` (SQL name on line 113), licence table at `:47`, membership table at `memberships.ts:64` (SQL name on line 65). A seat row has no role column, so the query joins the holder to a live `STUDENT` membership on the last day (REL-2, ACC-7). The numerator is M-09 restricted to these `person_id` values.

```sql
with live as (
  select l.id from licences l
  where l.school_id = p_school_id
    and l.subject = p_subject
    and l.status = 'active'
    and l.starts_on <= p_last_day::date
    and l.ends_on >= p_last_day::date
)
select count(distinct s.person_id) as seat_holders
from licence_seats s
join live on live.id = s.licence_id
where s.released_at is null
  and exists (
    select 1 from memberships m
    where m.person_id = s.person_id
      and m.school_id = p_school_id
      and m.role = 'STUDENT'
      and (m.program is null or m.program in ('primary', 'reading', 'storytime', 'games'))  -- programs of p_subject
      and m.starts_on <= p_last_day::date
      and (m.ends_on is null or m.ends_on >= p_last_day::date)
      and (m.revoked_at is null or (m.revoked_at at time zone 'Asia/Bangkok')::date > p_last_day::date)  -- QM-10
  );
```

9. M-11 Class link filter. Class table declared at `classes.ts:24`, link table at `:67` (SQL name on line 68). `role` is lowercase `student` (`enums.ts:30-33`). The query starts at `classes`, so a class with no holder keeps its row and gives `no_seats` (QM-11).

```sql
with holders as (
  -- the person ids of block 8, one row for each holder
  select distinct s.person_id
  from licence_seats s
  join licences l on l.id = s.licence_id
  where l.school_id = p_school_id and l.subject = p_subject and l.status = 'active'
    and l.starts_on <= p_last_day::date and l.ends_on >= p_last_day::date
    and s.released_at is null
    and exists (select 1 from memberships m where m.person_id = s.person_id and m.school_id = p_school_id
                and m.role = 'STUDENT' and (m.program is null or m.program in ('primary', 'reading', 'storytime', 'games'))
                and m.starts_on <= p_last_day::date and (m.ends_on is null or m.ends_on >= p_last_day::date)
                and (m.revoked_at is null or (m.revoked_at at time zone 'Asia/Bangkok')::date > p_last_day::date))
)
select c.id as class_id, count(h.person_id) as seat_holders   -- 0 gives no_seats
from classes c
left join class_members m
  on m.class_id = c.id and m.school_id = c.school_id and m.role = 'student'
 and m.joined_on <= p_last_day::date and (m.ends_on is null or m.ends_on >= p_last_day::date)
left join holders h on h.person_id = m.person_id
where c.school_id = p_school_id and c.archived = false
group by c.id;
```

10. M-12 and M-13 Last activity. Both restrict to the school and to `day <= p_day`. M-13 adds the programs of the subject.

```sql
-- M-12: p_person_id, all programs of the school
select max(r.day) as last_day
from report_student_day r
where r.school_id = p_school_id and r.person_id = p_person_id and r.day <= p_day::date;
-- days since = p_day::date - last_day; no row gives null

-- M-13
select max(r.day) as last_activity_day
from report_student_day r
where r.school_id = p_school_id
  and r.program in ('primary', 'reading', 'storytime', 'games')  -- subject english
  and r.day <= p_day::date;
```

11. M-14 School needs a call. No query of its own. The inputs are the raw `active` and `total` counts. `active` is M-09 restricted to holders, over M-08. `total` is the holders of block 8 on the last day of M-08. The inputs also include the days from `p_day` to the M-19 end day. `lowActivityAlert(active, total)` fires when `total > 0` and `active * 100 < LOW_ACTIVITY_PERCENT * total` (`school-rules.ts:61-65`). `licenseEndsSoonAlert(days)` fires for 0 to `LICENSE_SOON_DAYS` days (`:72-75`).

12. M-17, M-18 and M-19 Seat metrics. Directory licence and seat tables; the Primary equivalent reads `licenses.max_users` and `licenses.expiry_date` (`packages/db/src/schema/licenses.ts:8-31`).

```sql
-- M-17 seats sold
select coalesce(sum(l.seat_count), 0) as seats_sold
from licences l
where l.school_id = p_school_id
  and l.subject = p_subject
  and l.status = 'active'
  and l.starts_on <= p_day::date
  and l.ends_on >= p_day::date;

-- M-18 seats used (seat rows, not holders)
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

- The Primary table is `licenses` (US spelling, `packages/db/src/schema/licenses.ts:8`). The directory table is `licences` (declared at `packages/db/src/directory/schema/licences.ts:47`, SQL name on line 48). The names in `spec.md` M-17 to M-19 are the directory names.
- The Primary column is `licenses.max_users` (`licenses.ts:13`). The directory column is `licences.seat_count` (`licences.ts:56`).
- The Primary end column is `licenses.expiry_date` (`licenses.ts:27`). The directory column is `licences.ends_on` (`licences.ts:58`). `expiry_date` can be null. `ends_on` is never null.
- The Primary start column is `licenses.start_date` (`licenses.ts:26`). The directory column is `licences.starts_on` (`licences.ts:57`).
- `users.role` is the enum `role` with uppercase values (`packages/db/src/schema/users.ts:5`). The directory `class_members.role` is lowercase `student` or `teacher` (`packages/db/src/directory/schema/enums.ts:30-33`). The directory `memberships.role` is uppercase (`enums.ts:23-27`).

## Known differences from the Primary dashboard

These are the four differences of `spec.md` section 6. Each holds on the day of the comparison or is outside the compared set.

| Difference | Primary | Collector | File and line | Handling |
|---|---|---|---|---|
| School attribution | Current school, role `STUDENT` | School and role of the membership on the day (DSH-10) | `activity.ts:102-110` | The view port. Production parity holds under the default view only (EQ-3); it does not show that no student moved. T-10.2 and T-10.6 prove DSH-10 with a test view. |
| Windows | System dashboard 7 days; school dashboard range 7, 30 or 90; alert 30 days | M-07 is 7 days, M-08 is 30 days | `platform.ts:12`, `school.ts:44,260-263` | Windows come from `dashboardWindow`. Each comparison uses windows of equal length. T-9.x pins the two constants. |
| Denominator | All `STUDENT` users of the school | Seat holders on the last day (DSH-13) | `activity.ts:176` | Percent is not in the compared set. Task 3.1 lists the Primary denominators. T-13.x tests DSH-13 on fixtures. |
| Class links | Current links with no dates | Dated live links (SYN-10) | `activity.ts:86-95` | The class row has no production comparison. T-13.4 covers it on fixtures. |

The Primary class link query reads `classroom_students` and `classrooms` (`packages/db/src/schema/classrooms.ts:7,27`). The collector reads `class_members` with `joined_on` and `ends_on` (`classes.ts:67`).

## Check list for the review

One line for each metric. "Row" is the row in the table above. "Names" is that every table and column of the source query exists in the schema files. "Rules" is that every rule id exists in `measure/archive/directory_contract_20261207/spec.md`.

| Id | Row | Names | Rules |
|---|---|---|---|
| M-01 | Yes | Yes: `user_activity`, `xp_logs`, `primary_student_lesson_steps`; no `users` join | Yes: DSH-1, DSH-2, DSH-12 |
| M-02 | Yes | Yes: `primary_student_lesson_steps` | Yes: DSH-1 |
| M-03 | Yes | Yes: `user_activity` | Yes: DSH-1 |
| M-04 | Yes | Yes: `xp_logs` | Yes: DSH-1 |
| M-05 | Yes | Yes: the three event tables | Yes: DSH-1 |
| M-06 | Yes | Yes: `licences` (directory) | Yes: DSH-1, PRV-4 |
| M-07 | Yes | Yes: no table | Yes: DSH-9 |
| M-08 | Yes | Yes: no table | Yes: DSH-9 |
| M-09 | Yes | Yes: `report_student_day` | Yes: DSH-9, DSH-13 |
| M-10 | Yes | Yes: `licence_seats`, `licences`, `memberships` | Yes: DSH-6, DSH-13 |
| M-11 | Yes | Yes: `classes`, `class_members`, `licence_seats`, `licences`, `memberships` | Yes: DSH-6, DSH-13 |
| M-12 | Yes | Yes: `report_student_day` (`school_id`, `person_id`, `day`) | Yes: DSH-6 |
| M-13 | Yes | Yes: `report_student_day` (`school_id`, `program`, `day`) | Yes: DSH-4 |
| M-14 | Yes | Yes: `licences`, `report_student_day`; `school-rules.ts` functions | Yes: DSH-4, DSH-9 |
| M-15 | Yes | Yes: `report_feed_day`, `report_student_day` | Yes: DSH-12, DSH-13 |
| M-16 | Yes: 3-hour and 10-hour limits and the no-run case stated | Yes: `report_feed_status` | Yes: DSH-3 |
| M-17 | Yes | Yes: `licences.seat_count`; Primary `licenses.max_users` | Yes: DSH-4, ACC-7 |
| M-18 | Yes | Yes: `licence_seats.released_at`; Primary `users.role` | Yes: DSH-4, SEAT-1 |
| M-19 | Yes | Yes: `licences.ends_on`; Primary `licenses.expiry_date` | Yes: DSH-4, REL-3 |

## Spec corrections

The spec is right on these points unless a line below says otherwise. These are the differences found when the schema and the code were opened.

1. M-12 path. The real files are `packages/domain/src/primary-home/teacher-home.ts` and `packages/domain/src/primary-home/teacher-contracts.ts`. Line 159 is `todayNumber`. The filter on days since the last event is lines 170-173.
2. Licence table name. `licences` is the directory table (declared at `packages/db/src/directory/schema/licences.ts:47`). The Primary table is `licenses` (`packages/db/src/schema/licenses.ts:8`). This file uses the real name in each context.
3. M-17 columns. The Primary query (`usage.ts:55-57`) reads `licenses.max_users`, filters `status = 'active'`, and reads `expiry_date` from today. A null `expiry_date` counts as live. It reads no start day. The directory `seat_count`, `starts_on` and a never-null `ends_on` are new fields.
4. M-19 column. The Primary query reads `licenses.expiry_date` through `LICENSE_END_DAY` (`usage.ts:39`). The directory `ends_on` is the new field.
5. `activity.ts:434-440`. The `last_by` CTE starts on line 434. `spec.md` and this file cite 434-440 since round 1, so no stale line number remains.
6. M-02 Primary status. `activity.ts:123-124` is one branch of `activityEventsSql`. It is no standalone count, so the equality check reads a reference count of that branch.
7. M-12 Primary status. `teacher-home.ts:159,170-173` is a threshold filter. It returns no days-since value.
8. Seat citations. The licensed totals are `platform.ts:71-72`. The seat usage return is `usage.ts:60` and `:117-120`. The used count reads are `usage.ts:58` and `:115`.
9. Event blocks. The blocks of M-01 to M-05 no longer join `users` with `role = 'STUDENT'`. The view gives the role (DSH-10). The default view applies the current role (`spec.md` C-6).
10. Seat denominator. A seat row has no role column. M-10 joins the holder to a live `STUDENT` membership on the last day, so a seat row of a teacher never counts.
