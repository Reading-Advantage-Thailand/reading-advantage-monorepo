# Track Specification: Directory Contract and Gates

Author model: claude-agent/sonnet#xhigh
Replaces: shared_accounts_20261009

**Track ID:** `directory_contract_20261207`
**Type:** specification (documents and new files only)
**Written:** 2026-12-10
**Source plan (read-only, outside the repository):** `/home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md`, sections 1 to 8. Detail is in the `-astra` and `-fable` files of the same folder.
**Status of the decisions:** every default below stands "default until Daniel answers". Work starts on the default.

Rule ids (`SES-1`, `ACC-1`, and so on) are stable. Tracks 2 to 12 cite them in test names.

## 1. What this spec replaces

This spec replaces `measure/tracks/shared_accounts_20261009/spec.md` (status: shelved). That file stays in place as history. The record session marks it superseded.

| Old item | Result in this spec |
|---|---|
| OD-1 cookie on `.reading-advantage.com` | Stays. The name becomes `__Secure-ra_session` (SES-1). |
| OD-2 new database on `cloud-sql` with its own role | Stays. The default name is `school_directory`, not `learner_identity`. |
| OD-3 Reading first, Primary second | Stays. Primary now moves last, in a school break (note of 2026-11-27 in `measure/tracks.md`). |
| OD-4 staff who teach use two accounts | Stays (USR-5). |
| OD-5 a licence adds an existing account by username | Replaced by memberships and seats in the directory (ACC-1, ACC-2). The licence check the old spec asked for is Q11 in section 16. |
| OD-6 Reading has no public sign-up | Stays. The route `apps/reading-advantage/app/api/auth/signup/route.ts` answers 410 today. |
| FR-1 identity database with five tables | Replaced by the wider directory (section 5). |
| FR-2 each app keeps role, school and licence | Replaced. The directory is the only writer (SYN-1). |
| FR-3 adapter with `AUTH_ACCOUNT_STORE=local\|shared` | The adapter stays. The setting becomes `local\|directory` (SES-9). |
| FR-4 cookie `ra_session` | Flags stay. The name changes (SES-1). |
| FR-5 student rules, `full` by default | Stays (SES-3, SES-5). |
| FR-6 class code, picture and card stay in each app | Replaced. They move into the directory (track 9). |
| FR-7 access by local row | Replaced by seat and licence (section 7). |
| FR-8 staff sign in to Primary and Reading first | Changed. The console uses Accounts first. Learning programs follow in track 12. The `staff-` rule stays (SES-8). |
| FR-9 Primary move, collision rule, bridge, 7-day window | Stays for track 10. The collision rule covers all programs (USR-1). |
| FR-10 Reading starts on shared accounts | Stays (track 7). |
| FR-11, FR-12 usernames and lifecycle | Stay and widen (section 9, MEM-3). |
| Out of scope: schools, classes, licences in the identity database | Reversed. They are in scope. |
| Connection gate and cookie-planting controls | Stay as tasks 1.4 and 1.5. |

## 2. Goal and non-goals

**Goal.** One contract that tracks 2 to 12 can build and test. Each person has one account in all learning programs. One session cookie serves all of them. The directory holds people, credentials, sessions, schools, memberships, classes, licences per subject, and day facts. Each program keeps its own database for learning data. One console reads only the directory.

| Non-goal | Why |
|---|---|
| Code, migration, production write, or deploy in track 1 | PM order of 2026-12-10: documents and new files only. |
| Google or social sign-in | Username and password only (Daniel, 2026-12-04). |
| A change to the Accounts sign-in of company staff | Staff keep Accounts. Codecamp, Sales, Marketing, Accounting and Workbooks do not change. |
| Parent accounts | Later. The role `GUARDIAN` is reserved (MEM-4). |
| A move of progress, XP, answers or mastery into the directory | Learning data stays in each program database. |
| Storytime and Tutor Advantage account change | Both stay outside now. |

## 3. Decisions that hold

The five questions of plan section 7. All five are **default until Daniel answers**.

| # | Question | Default (until Daniel answers) |
|---|---|---|
| Q1 | What is one subject? | Four subjects: `english`, `science`, `math`, `zhongwen`. Primary and Reading are both English. Storytime and Games come with English. Task 1.3 writes the map. |
| Q2 | Keep the 2026-10-09 decisions (parent-domain cookie, two accounts for staff who teach) with the wider scope? | Yes. |
| Q3 | Does each new subject program get its own database, as Reading does? | Yes. The directory is the shared part. This replaces Science D2 "one database". |
| Q4 | Console host name. | One console app with two areas at `school.reading-advantage.com`. A host name is public, so Daniel decides. **The default is never final.** No code hard-codes the host. It comes from the setting `CONSOLE_HOST`. |
| Q5 | Can company staff see student-level data? | No. The system area shows no name. A support view of one school needs a reason and writes an audit row (PRV-3). |

Decisions on record that this spec respects:

| Decision | Source |
|---|---|
| One program, one app, one container. | `AGENTS.md`, owner rule 2026-10-23 |
| Primary Advantage is last for every platform change. | `measure/tracks.md`, note of Daniel 2026-11-27 |
| Reading keeps its own database. | Reading branch decision D8 (taken from the Fable plan; the branch is not re-checked) |
| Do not change another program's production database to make a new program work. | `docs/deployment/gcp-cloud-run-monorepo-deployment.md` |
| Learners and teachers use the shared cookie. Staff use Accounts and never the shared cookie. | Plan section 1, items 3 and 5 |

## 4. Vocabulary

One word has one meaning in this spec.

| Word | Meaning |
|---|---|
| Person | One human with one row in `people`. One username. |
| School | One real school with one row in `schools`. It has the same id in every program. |
| Membership | One row that gives one person one role in one school, for one program or for all programs. |
| Class | One roster of one school. All programs use the same class. |
| Licence | The right of one school to one subject for one term, with a seat count. Prose uses `licence`. Existing app tables use `licenses`. Directory tables use `licences`. |
| Subject | The unit that a school buys: `english`, `science`, `math`, `zhongwen`. |
| Term | The dated period of one licence. The licence names it with `term_key`. |
| Seat | One named student in one licence. One row in `licence_seats`. |
| Program | One learning app: `primary`, `reading`, `science`, `math`, `zhongwen`, `storytime`, `games`. Each maps to one subject. |
| Directory | The new database `school_directory`. |
| Local copy | The row that a program keeps for a directory row, with the same id. |
| Day fact | One row of `report_student_day`. Counts only. |
| Console | The new app `apps/console`. It has a system area and a school area. |

## 5. The directory data model

### 5.1 Placement

- The directory schema lives in `packages/db/src/directory/schema/`. Its config lives in `packages/db/directory/drizzle.config.ts`. It follows `packages/db/company-identity/drizzle.config.ts` and `packages/db/drizzle.storytime.config.ts`.
- The directory schema is not exported from the barrel `packages/db/src/schema/index.ts`. The existing `tenant-coverage.test.ts` does not see it. A new coverage test does (MOD-3).
- Zod contracts live in `packages/types/src/directory/`. TypeScript types come from the Zod schemas.
- Each program has its own Postgres role. Track 3 sets the grants and the `doctor` check. A role writes `report_*` rows of its own program only. A test under that role must fail on a row with another program key.
- Secrets (names only): `DIRECTORY_DATABASE_URL`, `DIRECTORY_POOL_MAX`. Daniel creates the database and the roles (owner step, track 3).

### 5.2 Tables the directory owns

Tenant class is the class of `packages/domain/src/tenant-registry.ts`: FLAT has `school_id` and is scoped; EXEMPT is infrastructure or the school table itself.

| Table | Key | Main fields | Class | Today's source |
|---|---|---|---|---|
| `schools` | `id` uuid | `name`, `district`, `province`, `country`, `version` bigint default 0, `status`, timestamps | EXEMPT | `schools` in `packages/db/src/schema/users.ts` |
| `people` | `id` text | `username`, `display_username`, `name`, `email`, `image`, `email_verified`, `school_id`, `status`, timestamps | FLAT | `users` |
| `credentials` | `person_id` + `provider` | `password_hash` (Argon2id or bcrypt), `temporary_password_issued_at` | EXEMPT | `accounts` |
| `student_credentials` | `person_id` | `school_id`, `picture_hash`, `failed_count`, `locked_until`, `card_token_hash` unique, `rotated_at` | FLAT | `primary_student_credentials` |
| `sessions` | `id` text | `token_hash` unique, `person_id`, `expires_at`, `auth_strength`, `idle_timeout_seconds`, `last_seen_at`, `origin_program`, `ip_address`, `user_agent` | EXEMPT | `sessions` |
| `login_rate_limits` | `identifier` + `kind` | `failed_count`, `window_start`, `last_attempt_at` | EXEMPT | `login_attempts` |
| `directory_audit_events` | `id` | `at`, `actor_person_id` or `actor_staff_id`, `action`, `target_type`, `target_id`, `school_id`, `reason`, `metadata` | EXEMPT, append-only | `audit_events` |
| `memberships` | `id` | `person_id`, `school_id`, `program` (null = all), `role`, `starts_on`, `ends_on`, `revoked_at` | FLAT | `users.role`, `school_admins` |
| `classes` | `id` uuid | `school_id`, `name`, `teacher_id`, `grade`, `archived`, `class_code`, `code_expires_at`, `picture_password_enabled` | FLAT | `classrooms` |
| `class_members` | `class_id` + `person_id` | `school_id`, `role` (`student` or `teacher`) | FLAT | `classroom_students`, `classroom_teachers` |
| `class_login_sessions` | `id` uuid | `school_id`, `class_id`, `teacher_id`, `code_hash`, `starts_at`, `expires_at`, `closed_at` | FLAT | `primary_class_login_sessions` |
| `licences` | `id` uuid | `school_id`, `subject`, `term_key`, `seat_count`, `starts_on`, `ends_on`, `status` | FLAT | `licenses` (has no subject) |
| `licence_seats` | `id` uuid | `school_id`, `licence_id`, `person_id`, `subject`, `term_key`, `assigned_at`, `released_at` | FLAT | none (new) |
| `report_student_day` | `day` + `school_id` + `person_id` + `program` | `events`, `lessons_done`, `items_read`, `xp_earned`, `last_event_at` | FLAT | new (DSH-1) |
| `report_class_day` | `day` + `school_id` + `class_id` + `program` | `activities` | FLAT | new (DSH-7) |
| `report_feed_status` | `school_id` + `program` | `last_run_at`, `last_day`, `status` | FLAT | new (DSH-3) |
| `report_school_term` | `school_id` + `program` + `term_key` | school totals of the same counts | FLAT | new (PRV-4) |

### 5.3 Model rules

| Id | Rule |
|---|---|
| MOD-1 | `people.id` equals the program `users.id`. Ids never change. A student username never changes. |
| MOD-2 | Every person row carries `school_id` (not null). It is the current home school. A person with no real school uses the reserved school row of Reading decision D9 (taken from the Fable plan; not on master; not re-checked). |
| MOD-3 | Every FLAT directory table has `school_id` and goes through the tenant scope. A coverage test in `packages/db/src/directory/__tests__/` fails when a table has no class in `packages/db/src/directory/classification.ts`. |
| MOD-4 | Learning data (progress, XP, answers, mastery, recordings) never enters the directory. |
| MEM-1 | Roles in `memberships`: `STUDENT`, `TEACHER`, `ADMIN`. A school admin is scoped to the schools of the person's active `ADMIN` memberships. `SYSTEM` is a staff role. It has no membership. |
| MEM-2 | A program reads its own membership row. If none exists, it reads the row for all programs. The program row wins. An ended or revoked row never counts. |
| MEM-3 | A transfer is one transaction with six steps. End the old membership. Release the old seats. Remove the old `class_members`. Set `people.school_id`. Add the new membership. Raise both school versions. Old learning records stay in the old school. A removal from one program ends that membership only. |
| MEM-4 | Role `GUARDIAN` and a guardian-to-student link are reserved for the parent phase. No table now. |

### 5.4 What each program copies

Each program keeps these tables as local copies with the same ids. The 69 foreign keys that point to `users.id` (21 files under `packages/db/src/schema/`) do not change.

| Local table | Copied from | Columns the directory owns (sync overwrites) | Columns the program owns (sync never touches) |
|---|---|---|---|
| `users` | `people` + `memberships` | `id`, `username`, `display_username`, `name`, `email`, `image`, `email_verified`, `school_id`, `role`, `created_at` | `xp`, `level`, `cefr_level`, `grade_level`, `github_username`. The legacy `password`, `license_id`, `expired_date` stop counting in `directory` mode. |
| `schools` | `schools` | `id`, `name`, `district`, `province`, `country` | `contact_name`, `contact_email`, `owner_id` |
| `classrooms` | `classes` | `id`, `school_id`, `name`, `teacher_id`, `grade`, `archived`, `class_code`, `code_expires_at`, `picture_password_enabled` | `password_students` |
| `classroom_students` | `class_members` (student) | all columns | none |
| `classroom_teachers` | `class_members` (teacher) | all columns | none |

A program adds one table, `directory_sync_state` (`school_id`, `version`, `synced_at`, `last_count_check_at`). It is EXEMPT. Licences, seats and sessions are not copied. The access check reads them from the directory (ACC-1).

## 6. Sign-in and session

| Id | Rule |
|---|---|
| SES-1 | Cookie `__Secure-ra_session`, `Domain=.reading-advantage.com`, `Path=/`, `HttpOnly`, `Secure`, `SameSite=Lax`. The prefix `__Secure-` allows `Domain`. The prefix `__Host-` does not. Outside production the name is `ra_session` with no `Domain` and no `Secure`. One constant holds both names. |
| SES-2 | The token has 32 random bytes in hex. The directory stores only the SHA-256 hex hash in `sessions.token_hash`. The table has no raw `token` column. No token, hash, or password enters a log or an audit row. |
| SES-3 | A student session ends after 30 minutes idle, at 17:00 Bangkok (the next day after 17:00), and on a second device. A new student sign-in deletes the other sessions of the person in one transaction under a row lock on `people`. `last_seen_at` is written at most once a minute. The constants stay in `packages/auth/src/student-session-policy.ts`. |
| SES-4 | A teacher or school admin session lasts 7 days. A person has at most 10 live sessions. The oldest ends first. |
| SES-5 | Strength is `full` or `code_only`. A page needs `full` unless the page says `allowCodeOnly`. A session never gains strength. A `code_only` session of one program never opens another program as `full`. |
| SES-6 | A sign-out deletes the session row and clears the cookie with the same `Domain`. All programs then end the session. |
| SES-7 | One validation for each request: one directory query. No cache of a session or an access decision across requests. An error fails closed. |
| SES-8 | Staff keep Accounts (OIDC) and host-only `__Host-` cookies. Staff never read `__Secure-ra_session`. The console is an Accounts client from its first day, with the client code of `apps/workbooks/app/lib/company-oidc.ts`. Learning programs accept staff through Accounts in track 12. Then the local system passwords go away. The directory refuses a learner username that starts with `staff-`. |
| SES-9 | `AUTH_ACCOUNT_STORE=local\|directory`. The default is `local`. A change of mode is an environment change only. In `local` mode nothing changes (cookie `session_token`, host-only). The directory pool is 2 for a learner process and 1 for a job process. |
| SES-10 | Sign-in methods: username and password in all programs. Class code, picture password and QR card create a `code_only` session. They read the directory from track 9. Rate limits count the username and the IP address as two independent buckets. |
| SES-11 | Primary bridge (track 10): the adapter accepts the old `session_token` one time. It finds the copied session, issues a new token in `__Secure-ra_session`, and deletes the old cookie. |
| SES-12 | Four controls limit cookie planting. Task 1.5 lists the DNS records. No third-party host runs under the domain. Each subdomain has a content security policy. Each learner page shows the signed-in name. |
| SES-13 | Adapter surface: `auth.login()`, `auth.logout()`, `auth.getCurrentUser()`, `auth.requireUser()`, `auth.requireRole()`, `auth.changePassword()` (from `AGENTS.md`). Application code never reads the cookie, the store, or the hash. |

## 7. Access rule

| Id | Rule |
|---|---|
| ACC-1 | A **student** opens program P when four conditions hold. (1) An active `STUDENT` membership exists for P or for all programs. (2) The student has a seat with `released_at` null. (3) A licence with `status=active` exists for the subject of P. (4) Today (Bangkok) falls between `starts_on` and `ends_on`, both days included. One directory query decides, with the session check. |
| ACC-2 | A **teacher** or **school admin** opens program P when two conditions hold. (1) The school has an active licence for the subject of P. (2) The person has an active `TEACHER` or `ADMIN` membership for P or for all programs. |
| ACC-3 | With no access, the program shows the page "no access to this program". An API call returns 403. |
| ACC-4 | Staff access to learning programs is outside this rule. Accounts decides it (SES-8). |
| ACC-5 | A person with memberships in several schools selects the active school. The server derives the school from verified membership. A request parameter alone never sets it. |
| ACC-6 | A revoked membership, an ended licence, or a released seat denies access at the next request. |

## 8. Seat rules

| Id | Rule |
|---|---|
| SEAT-1 | One named seat per student per subject per term: unique `(person_id, subject, term_key)` where `released_at` is null. |
| SEAT-2 | A seat assignment is one database transaction. It locks the licence row `FOR UPDATE`, counts the active seats, refuses at `seat_count`, and inserts the seat. When two requests take the last seat, exactly one succeeds. |
| SEAT-3 | Teachers and school admins use no seat. |
| SEAT-4 | A release sets `released_at`. The seat frees at once. History stays. Each seat change writes an audit row. |
| SEAT-5 | Two programs of one subject use one seat. Primary and Reading share one English seat. |
| SEAT-6 | Today a seat is a `STUDENT` user of the school (`packages/domain/src/licenses/usage.ts`). In track 10 the move creates one English seat for each existing student. If the students exceed the seat count, the move stops for that school and the report names it. |

## 9. Username rule

| Id | Rule |
|---|---|
| USR-1 | A new username is free in the directory and in every program database that has not moved. The check is not case-sensitive. |
| USR-2 | The directory never merges two people by name or email. A collision refuses the new account and writes an audit row. |
| USR-3 | Student usernames have two words and two digits and never change (`packages/db/src/student-usernames.ts`). Teacher usernames are the e-mail in lower case. That teacher rule comes from the old spec FR-11 and is not re-checked in code. |
| USR-4 | The prefix `staff-` is reserved (SES-8). |
| USR-5 | A staff member who also teaches has two accounts: an Accounts account and a learner person. An admin links nothing by name or email. |
| USR-6 | Storytime usernames are outside the check until the guardian phase (question Q7). |

## 10. Sync

| Id | Rule |
|---|---|
| SYN-1 | The directory is the only writer of people, schools, classes, class members, memberships, licences and seats. Only functions in `packages/domain/src/directory/` write them. Each write raises `schools.version` of every school it touches, in the same transaction. |
| SYN-2 | The program stores the last copied version for each school in `directory_sync_state`. |
| SYN-3 | At session validation the adapter compares the two numbers. A difference starts `syncSchool(schoolId)`. A person with no local row waits for the sync. A failure shows a retry page. |
| SYN-4 | `syncSchool` copies the rows of one school in one transaction under one advisory lock for that school. A failed copy leaves the old version. |
| SYN-5 | The copy is idempotent. A second run on the same version changes no row. It overwrites directory-owned columns only (section 5.4). |
| SYN-6 | A copy never deletes a `users`, `schools` or `classrooms` row. It deletes `classroom_students` and `classroom_teachers` rows that the directory no longer holds. |
| SYN-7 | A daily check compares row counts for each school and table. A difference writes an audit row and shows in the console. |

## 11. Dashboards contract

| Id | Rule |
|---|---|
| DSH-1 | `report_student_day` has the key `(day, school_id, person_id, program)`. `day` is the Bangkok calendar day (`bangkokDay` in `packages/domain/src/primary-dashboards/activity.ts`). Columns: `events`, `lessons_done`, `items_read`, `xp_earned` (integers, not below 0) and `last_event_at`. Counts only. No name, answer, text, recording, device id or credential. |
| DSH-2 | One function `collectStudentDay(db, day)` in `packages/domain` generalises `activityEventsSql` of the Primary dashboards. Each program runs it each hour in school hours for today and once at night for yesterday. The write is an upsert on the key. A second run changes no row. |
| DSH-3 | Each run writes `report_feed_status`, also when it finds zero rows. Status values: `ok`, `late`, `missing`. The console shows the time of the last data. A missing feed shows as missing, never as 0. Track 4 sets the `late` limit (default: 3 hours in school hours). |
| DSH-4 | **System area** (`/system`, staff through Accounts) shows totals only. Items: schools, programs, subjects; seats sold and used; active students this week; last activity day; licence end day; schools that need a call. No route under `/system` returns a student row, name or id. |
| DSH-5 | The system area hides a group of fewer than 5 students (default; question Q6). A total that reveals a hidden group by subtraction hides the next smallest group too. |
| DSH-6 | **School area** (`/school`): a school admin sees the school. A teacher sees only the classes where the teacher is a member. Rows: one per subject, one per class (active percent per subject), one per student (days since last activity). A user of another school gets no row. Deep views stay in each program. |
| DSH-7 | A Storytime class account counts as one class activity in `report_class_day`. It never writes `report_student_day`. Storytime writes nothing until a school mapping exists. Home use is excluded. |
| DSH-8 | The console reads only the directory. It never opens a program database. |
| DSH-9 | The window "this week" is the last seven Bangkok days. Alert limits reuse `packages/domain/src/primary-dashboards/school-rules.ts` (low activity 30 percent, licence soon 30 days). |

## 12. Privacy and retention

| Id | Rule |
|---|---|
| PRV-1 | Every person row carries `school_id`. Every school query uses the tenant scope. |
| PRV-2 | Day facts hold ids, a day, a program and counts. The system area shows counts and no name. |
| PRV-3 | A staff support view of one school needs a typed reason and writes a `directory_audit_events` row with that reason. The pattern is `tenantDb.unscoped(reason)` in `packages/domain/src/db-contract.ts`. |
| PRV-4 | Day facts last for the licence term plus 1 year. A job then writes the school totals to `report_school_term` and deletes the student rows. |
| PRV-5 | Audit rows follow `docs/compliance/retention.md` (`AUDIT_RETENTION_DAYS`, default 2557 days, floor 365). |
| PRV-6 | One function exports or deletes one person: the directory rows first, then each program. The permission key `dsar:export` exists in `packages/auth/src/permissions.ts`. |
| PRV-7 | Assumption: the school is the data controller and the company is the processor. A legal check of the Thai PDPA roles, the notices, and the storage region (`asia-southeast1`) comes **before the school area opens to schools**. Not verified. |

## 13. Failure and rollback

| Id | Failure | Rule |
|---|---|---|
| FAIL-1 | The directory is unreachable. | Sign-in and validation fail closed. Public pages stay up. The program shows "sign-in is not available". |
| FAIL-2 | A program must leave `directory` mode. | Set `AUTH_ACCOUNT_STORE=local`. Every `__Secure-ra_session` session ends. Learning data stays. |
| FAIL-3 | Rollback after the Primary move. | A 7-day window. During it the adapter writes each credential change and each new local row to both stores. Rollback loses no credential. Users sign in again. |
| FAIL-4 | A sync fails. | The local copy keeps the old version. The next request retries. The daily check reports the difference. |
| FAIL-5 | A seat transaction fails. | No seat is written. A retry is safe. |
| FAIL-6 | A collector run fails. | The feed shows `late`, then `missing`. It never shows 0. |
| FAIL-7 | A session leaks or is planted. | Delete the rows of the person (or of all sessions). Reset the password. Each action writes an audit row. |
| FAIL-8 | The connection count fails (task 1.4). | Track 3 does not start. Pool sizes change or Daniel approves a pooler or a larger tier. |
| FAIL-9 | Track 1 itself. | Delete the branch. Nothing in production changed. |

## 14. Acceptance criteria for tasks 1.2 to 1.7

A reviewer checks each line by a command or by reading the named file.

### 1.2 Drizzle schema and Zod contracts (no migration run)

**Deliverable:** `packages/db/src/directory/schema/*.ts`, `packages/db/src/directory/classification.ts`, `packages/db/directory/drizzle.config.ts`, `packages/types/src/directory/*.ts`, and tests beside them, on branch `directory/contract-20261207`.

- Every table of section 5.2 exists with the named key.
- Every FLAT table has `school_id` not null. A test reads the table config to prove it.
- `sessions` has no `token` column. No output contract holds a hash or a password.
- Unique indexes exist for `people.username`, `people.display_username`, `student_credentials.card_token_hash`, and the active seat `(person_id, subject, term_key)`.
- The directory schema is absent from `packages/db/src/schema/index.ts`. `tenant-coverage.test.ts` passes unchanged.
- A new test fails when a directory table has no class (MOD-3).
- Zod contracts exist for the cookie, the session, the access decision (ACC-1, ACC-2), and the seat request. Each has a parse test with one valid and one invalid input.
- `pnpm turbo run check-types --filter=@reading-advantage/db --filter=@reading-advantage/types` exits 0.
- No `drizzle-kit migrate` or `push` ran. The folder `packages/db/directory/drizzle/` does not exist. No existing migration file changed.

### 1.3 Program-to-subject map

**Deliverable:** `measure/tracks/directory_contract_20261207/subject-map.md`.

- One row for each program key: `primary`, `reading`, `science`, `math`, `zhongwen`, `storytime`, `games`.
- One row for Codecamp, one for Tutor, and one for each staff app. These rows say "outside".
- Each row has the program key, subject, app directory under `apps/`, host (or "none"), database name source, and a file path as evidence.
- Where the code cannot prove a fact, the cell says "not verified". Today `apps/` has no Math, Zhongwen or console app. The map says so.
- The map states Q1 as a default and lists what Daniel must confirm for Storytime and Games.

### 1.4 Connection count

**Deliverable:** `measure/tracks/directory_contract_20261207/connection-count.md`.

- Line 1 is `Result: PASS` or `Result: FAIL`.
- A table lists each service, `max-instances`, pool size, rollout overlap, and the worst-case connections. The source of each number is a file path or a command.
- The table adds the directory pools of SES-9 for each learner process, the console, jobs, and an administration reserve of 5.
- The file states `max_connections` and `superuser_reserved_connections` with their source. A reviewer can redo the sum.
- PASS needs: worst case plus reserve is not above `max_connections` minus `superuser_reserved_connections`. If the limit cannot be read, the result is `FAIL` and the file says "limit not verified".
- Operations are read-only. The file holds no connection string and no secret.

### 1.5 DNS record list

**Deliverable:** `measure/tracks/directory_contract_20261207/dns-records.md`.

- One row for each name under `reading-advantage.com` found in `apps/*/cloudbuild*.yaml`, `docs/`, and `apps/accounts/lib/server/application-catalogue.ts`, and from public lookups.
- Columns: name, type, target, owner, purpose, receives the cookie, advice, and source. The owner is a program or a third party. Advice is keep, remove, or check. The source is a path or a command.
- A third-party host is flagged. A section "Needs the export from Daniel" lists what outside lookups cannot show. The zone is in Squarespace.
- The file holds no secret.

### 1.6 Two-school synthetic test set

**Deliverable:** `measure/tracks/directory_contract_20261207/fixtures/` with `README.md`, one JSON file for each entity of section 5.2 that the scenarios need, and `expected.json`.

- Every id starts with `fx-`. Names are labels (for example "Student A1"). E-mail addresses use `example.invalid`. No real person, school or username.
- Every scenario below has input data, an expected result in `expected.json`, and its rule ids.
- Every file parses as JSON. Files parse with the 1.2 Zod contracts where a contract exists.

| Id | Scenario | Rule ids |
|---|---|---|
| F-1 | Same-looking local ids in two schools | MOD-1, MOD-2 |
| F-2 | A student transfers from school A to school B | MEM-3 |
| F-3 | A licence ended yesterday | ACC-1 |
| F-4 | A teacher role is revoked | ACC-6 |
| F-5 | Two requests take the last seat | SEAT-2 |
| F-6 | A teacher with no seat opens a program | SEAT-3, ACC-2 |
| F-7 | A new account has the same name and e-mail as a person and a different username: refused, not merged | USR-2 |
| F-8 | A `code_only` session opens a page that needs `full` | SES-5 |
| F-9 | A school admin of school A reads school B and gets nothing | MEM-1 |
| F-10 | A Storytime class account sends activity | DSH-7 |
| F-11 | A group of 3 students in the system area | DSH-5 |
| F-12 | A missing feed and a feed with 0 rows | DSH-3 |

### 1.7 Failing tests for track 2 (the auth adapter)

**Deliverable:** Vitest files `packages/auth/src/__tests__/account-adapter/*.test.ts` on the branch, and `measure/tracks/directory_contract_20261207/red-tests.md`.

- Each test name starts with its rule id. Each of SES-1 to SES-7, SES-9, SES-13 and the rate-limit part of SES-10 has at least one test.
- The tests use a mocked database (`vi.fn()`, the pattern of `packages/domain/src/__tests__/mock-db.ts`). They need no Postgres and no secret.
- The tests import the adapter surface of SES-13 from a stub that throws `NotImplemented`. Each test fails with that error and with no other error. `red-tests.md` shows the run output.
- Existing suites in `packages/auth` and `packages/api/src/routes/auth/__tests__/` still pass.
- The tests do not merge to master until track 2 turns them green.

Task 1.8 (spec review) needs a reviewer from a family other than the author. The author model is on line 1.

## 15. Risks and controls

| Risk | Control | Rule ids |
|---|---|---|
| The Primary move harms live users (failed sign-in, dead QR cards). | Primary last, same ids, two rehearsals on a production copy, a school break, 7 days of double writes. | SES-11, FAIL-3, SEAT-6 |
| The instance runs out of connections. | Task 1.4 is a go or no-go gate. Directory pool of 1 or 2. One validation per request. | SES-7, SES-9, FAIL-8 |
| A weak subdomain receives or plants a learner session. | Clean DNS zone, no third-party host, short student sessions, staff keep host-only cookies. | SES-3, SES-8, SES-12 |
| Local copies drift from the directory. | One writer, a version per school, an idempotent sync under a lock, a daily count check. | SYN-1 to SYN-7 |
| The work collides with TypeScript 7, the Science demo freeze (2027-01-22), or the May 2027 programs. | Track 1 is documents only. The adapter lets a demo run in `local` mode. | SES-9 |
| Central student rows raise the privacy duty of the company. | Counts only, tenant scope, retention rule, legal check before the school area opens. | DSH-1, PRV-1 to PRV-7 |

## 16. Open questions with defaults

Q1 to Q5 are in section 3. The questions below came from the code check. Each default holds until Daniel answers.

| # | Question | Default |
|---|---|---|
| Q6 | How small is a hidden group in the system area? | Fewer than 5 students. |
| Q7 | Does the username check include Storytime usernames? | No, until the guardian phase. Storytime keeps its own username space. |
| Q8 | Who sets `term_key`, and what format? | Staff set it when they create the licence. Format: school year and term, for example `2026-T2`. |
| Q9 | Do Storytime and Games always count as English? | Yes. Confirm for each school contract. |
| Q10 | What is the directory database name and who creates it? | `school_directory`. Daniel creates it in track 3. |
| Q11 | Licence check asked by OD-5: can a licence add an existing account by username? | Not across programs today. `licenses` has no subject. `license_on_users` links a person to a licence inside one program database only. Memberships and seats solve it (ACC-1, ACC-2). |

## 17. Code facts and differences

Facts below come from the code on this branch (master at `e16d28b1b`). "Differs" means the plan or the old spec does not match the code.

| Fact (from the code) | Path | Plan or old spec | Result |
|---|---|---|---|
| The cookie is `session_token`, host-only, 7 days. `Secure` is set only in production. Students get `expires` = end of day. | `packages/auth/src/server.ts`, `packages/api/src/routes/auth/login.ts` | Target `__Secure-ra_session` | Target is new. |
| Reading reads `session_token` in `proxy.ts` and `lib/session.ts`. `middleware.ts` does not exist. | `apps/reading-advantage/proxy.ts:43` | Old spec and Fable plan name `middleware.ts` | Differs. |
| The Reading sign-up route answers 410. | `apps/reading-advantage/app/api/auth/signup/route.ts` | Fable plan: "a sign-up route exists" | Differs. OD-6 holds. |
| Student policy: 30 minutes idle, 17:00 Bangkok, one device. Class codes last 6 hours, 7 days, or until 17:00. | `packages/auth/src/student-session-policy.ts`, `packages/domain/src/student-login/class-session.ts` | Same | Same. |
| `createSession` caps live sessions at 10 and the table keeps a nullable raw `token` column that the code never sets. | `packages/auth/src/session.ts`, `packages/db/src/schema/users.ts` | Not stated | New: SES-2 drops the column. |
| The enum has 7 roles, including the staff roles `SALES_REP`, `SALES_ADMIN`, `INTERN`. | `packages/auth/src/roles.ts` | "One global list" | Same. |
| `assertTenantAccess` returns with no school check for `ADMIN` and `SYSTEM`. A table `school_admins` also exists. | `packages/auth/src/tenant.ts`, `packages/db/src/schema/primary.ts` | "School admin" is scoped | Differs. MEM-1 scopes `ADMIN` by membership. Track 2 tests cover it. |
| A licence has no subject. Seats are `max_users` of active licences. Seats used are `STUDENT` users of the school. | `packages/db/src/schema/licenses.ts`, `packages/domain/src/licenses/usage.ts` | Same | Same. |
| 69 references to `users.id` in 21 schema files. | `packages/db/src/schema/` | Old spec says 67 | Differs. The Fable plan says 69. |
| The Accounts catalogue lists three apps: marketing, sales, codecamp. Workbooks has its own `__Host-` cookie and no catalogue row. | `apps/accounts/lib/server/application-catalogue.ts`, `apps/workbooks/proxy.ts:4` | "Five staff apps use Accounts" | Differs for the catalogue. How Accounting and Workbooks get roles: not verified. |
| Storytime has `family`, `class`, `teacher` accounts, no `school_id`, cookie `__Host-st_session` for 1 year. Progress is a flag in `localStorage`. | `packages/db/src/schema/storytime/index.ts`, `apps/storytime/lib/auth/cookie.ts`, `apps/storytime/lib/done.ts` | Same | Same. DSH-7 follows. |
| Primary dashboards share one activity rule, Bangkok days, and alert limits. They have no small-group rule. | `packages/domain/src/primary-dashboards/` | "Hide small groups" | New rule: DSH-5. |
| `AUTH_ACCOUNT_STORE` does not exist in the code. | search of `packages/` and `apps/` | `local\|directory` | New: SES-9. |
| The default pool is 3 per process (`DATABASE_POOL_MAX`). The instance tier and its limit are not in the repository. | `packages/db/src/connection-options.ts` | "About 50", from the brief | Not verified. Task 1.4 reads it. |
| `apps/` has no console, Math or Zhongwen app. `science-advantage` and `advantage-games` have no Dockerfile. | `apps/*/Dockerfile` | Plan lists them as programs | Task 1.3 records this. |
| The Astra plan keeps a separate Accounts session for each app and links an employee who teaches to one person. The merged plan chose one cookie and two accounts. | `auth-dashboards-plan-astra-20261204.md` | PM choice | The merged plan wins (Q2, USR-5). |
| The Astra plan keeps pseudonymous events for 90 days. The merged plan keeps day facts for the term plus 1 year. | same | PM choice | The merged plan wins (PRV-4). |
