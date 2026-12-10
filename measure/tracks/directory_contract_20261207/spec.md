# Track Specification: Directory Contract and Gates

Author model: claude-agent/sonnet#xhigh
Replaces: shared_accounts_20261009

**Track ID:** `directory_contract_20261207`
**Type:** specification (documents and new files only)
**Written:** 2026-12-10. Revision round 1 on 2026-12-10, after the spec review of base `1f1ac1f`. Round 3 on 2026-12-10, after the Red draft tests.
**Source plan (read-only, outside the repository):** `/home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md`, sections 1 to 8. Detail is in the `-astra` and `-fable` files of the same folder.
**Status of the decisions:** every default below stands "default until Daniel answers". A question marked "decided by the PM 2026-12-10" is closed. Work starts on the default.
**Precedence:** this spec and the Zod and Drizzle files win over the fixture. The fixture follows in a later round (PM decision 2026-12-10).

Rule ids (`SES-1`, `ACC-1`, and so on) are stable. Tracks 2 to 12 cite them in test names.

## 1. What this spec replaces

This spec replaces `measure/tracks/shared_accounts_20261009/spec.md` (status: shelved). That file stays in place as history. The record session marks it superseded.

| Old item | Result in this spec |
|---|---|
| OD-1 cookie on `.reading-advantage.com` | Stays. The name becomes `__Secure-ra_session` (SES-1). The apex precondition is section 6.2. |
| OD-2 new database on `cloud-sql` with its own role | Stays. The default name is `school_directory`, not `learner_identity`. |
| OD-3 Reading first, Primary second | Stays. Primary now moves last, in a school break (note of 2026-11-27 in `measure/tracks.md`). |
| OD-4 staff who teach use two accounts | Stays (USR-5). |
| OD-5 a licence adds an existing account by username | Replaced by memberships and seats in the directory (ACC-1, ACC-2). The licence check the old spec asked for is Q11 in section 16. |
| OD-6 Reading has no public sign-up | Stays. The route `apps/reading-advantage/app/api/auth/signup/route.ts` answers 410 today. |
| FR-1 identity database with five tables | Replaced by the wider directory (section 5). |
| FR-2 each app keeps role, school and licence | Replaced. The directory is the only writer (SYN-1). |
| FR-3 adapter with `AUTH_ACCOUNT_STORE=local\|shared` | The adapter stays. The setting becomes `local\|directory` (SES-9). |
| FR-4 cookie `ra_session`; FR-5 student rules, `full` by default | The flags and rules stay (SES-3, SES-5). The cookie name changes (SES-1). |
| FR-6 class code, picture and card stay in each app | Replaced. They move into the directory (track 9). |
| FR-7 access by local row | Replaced by seat and licence (section 7). |
| FR-8 staff sign in to Primary and Reading first | Changed. The console uses Accounts first. Learning programs follow in track 12. The `staff-` rule stays (SES-8). |
| FR-9 Primary move, collision rule, bridge, 7-day window | Stays for track 10. Section 13 holds the rollback contract. The collision rule covers all programs (USR-1). |
| FR-10 Reading starts on shared accounts; FR-11, FR-12 usernames and lifecycle | FR-10 stays (track 7). FR-11 and FR-12 stay and widen (section 9, MEM-3). |
| Out of scope: schools, classes, licences in the identity database | Reversed. They are in scope. |
| Connection gate and cookie-planting controls | Stay as tasks 1.4 and 1.5. |

## 2. Goal and non-goals

**Goal.** One contract that tracks 2 to 12 can build and test. Each person has one account in all learning programs. One session cookie serves all of them. The directory holds people, credentials, sessions, schools, memberships, classes, licences per subject, and day facts. Each program keeps its own database for learning data. One console reads only the directory.

| Non-goal | Why |
|---|---|
| Code, migration, production write, or deploy in track 1 | PM order of 2026-12-10: documents and new files only. A stub of the adapter is not allowed in production code (task 1.7). |
| A spend decision or a Task in track 1 | PM decision 2026-12-10. FAIL-8 lists the no-spend options first. |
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
| Q5 | Can company staff see student-level data? | No. The system area shows no name. A support view of one school needs a reason, shows ids and counts only, and writes an audit row (PRV-3). |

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
| School | One real school with one row in `schools`. After the move it has the same id in every program. |
| Home school | The school in `people.school_id`. |
| Active school | The one school in which a request acts. The session stores it (ACC-5). |
| Membership | One row that gives one person one role in one school, for one program or for all programs. |
| Class | One roster of one school. All programs use the same class. |
| Licence | The right of one school to one subject for one term, with a seat count. Prose uses `licence`. Existing app tables use `licenses`. Directory tables use `licences`. |
| Subject | The unit that a school buys: `english`, `science`, `math`, `zhongwen`. |
| Term | The dated period of one licence. The licence names it with `term_key`. |
| Seat | One named student in one licence. One row in `licence_seats`. |
| Program | One learning app: `primary`, `reading`, `science`, `math`, `zhongwen`, `storytime`, `games`. Each maps to one subject. |
| Directory | The new database `school_directory`. |
| Local copy | The row that a program keeps for a directory row (section 5.4). |
| Mirror row | A directory row that copies a program row before the program moves. It has no credential (MAP-2). |
| Stage | S0 mirror, S1 window, S2 closed (section 13). |
| Day fact | One row of `report_student_day`. Counts only. |
| Console | The new app `apps/console`. It has a system area and a school area. |

## 5. The directory data model

### 5.1 Placement

- The directory schema lives in `packages/db/src/directory/schema/`. Its config lives in `packages/db/directory/drizzle.config.ts`. It follows `packages/db/company-identity/drizzle.config.ts` and `packages/db/drizzle.storytime.config.ts`.
- The directory schema is not exported from the barrel `packages/db/src/schema/index.ts`. The existing `tenant-coverage.test.ts` does not see it. A new coverage test does (MOD-3).
- Zod contracts live in `packages/types/src/directory/`. TypeScript types come from the Zod schemas (CON-1 to CON-3).
- Domain operations live in `packages/domain/src/directory/`. The auth adapter lives in `packages/auth/src/account-adapter/` (section 6.1).
- Each program has its own Postgres role. Track 3 sets the grants and the `doctor` check. A role writes `report_*` rows of its own program only. A test under that role must fail on a row with another program key.
- Secrets (names only): `DIRECTORY_DATABASE_URL`, `DIRECTORY_POOL_MAX`. Daniel creates the database and the roles (owner step, track 3).

### 5.2 Tables the directory owns

Tenant class is the class of `packages/domain/src/tenant-registry.ts`: FLAT has `school_id` and is scoped; EXEMPT is infrastructure or the school table itself. PRV-8 states how the directory scope uses these classes.

| Table | Key | Main fields | Class | Today's source |
|---|---|---|---|---|
| `schools` | `id` uuid | `name`, `district`, `province`, `country`, `version` bigint default 0, `status`, timestamps | EXEMPT | `schools` in `packages/db/src/schema/users.ts` |
| `people` | `id` text | `username`, `display_username`, `name`, `email`, `image`, `email_verified`, `school_id` (home school), `status`, timestamps | FLAT | `users` |
| `credentials` | `person_id` + `provider` | `password_hash` (Argon2id or bcrypt), `temporary_password_issued_at`. Provider `credential` or `legacy` (the old `users.password` hash). | EXEMPT | `accounts`, `users.password` |
| `student_credentials` | `person_id` | `school_id`, `picture_hash`, `failed_count`, `locked_until`, `card_token_hash` unique, `rotated_at` | FLAT | `primary_student_credentials` |
| `sessions` | `id` text | `token_hash` unique, `person_id`, `expires_at`, `auth_strength`, `idle_timeout_seconds`, `last_seen_at`, `origin_program`, `active_school_id`, `class_id`, `class_login_session_id`, `ip_address`, `user_agent` | EXEMPT | `sessions` |
| `login_rate_limits` | `identifier` + `kind` | `failed_count`, `window_start`, `last_attempt_at` | EXEMPT | `login_attempts` |
| `directory_audit_events` | `id` | `at`, `actor_person_id` or `actor_staff_id`, `action`, `target_type`, `target_id`, `school_id`, `reason`, `metadata`. No foreign key on a person, staff or target id (PRV-5). | EXEMPT, append-only | `audit_events` |
| `memberships` | `id` | `person_id`, `school_id`, `program` (null = all), `role`, `starts_on`, `ends_on`, `revoked_at`. Constraints REL-5, REL-6. | FLAT | `users.role`, `school_admins` |
| `classes` | `id` uuid | `school_id`, `name`, `teacher_id` not null (CLS-1), `grade`, `archived`, `class_code`, `code_expires_at`, `picture_password_enabled` | FLAT | `classrooms` |
| `class_members` | `class_id` + `person_id` | `school_id`, `role` (`student` or `teacher`), `joined_on`, `ends_on` | FLAT | `classroom_students`, `classroom_teachers` |
| `class_login_sessions` | `id` uuid | `school_id`, `class_id`, `teacher_id`, `code_hash`, `starts_at`, `expires_at`, `closed_at` | FLAT | `primary_class_login_sessions` |
| `licences` | `id` uuid, unique `(id, school_id, subject, term_key)` | `school_id`, `subject`, `term_key`, `seat_count`, `starts_on`, `ends_on`, `status`. Constraint REL-3. | FLAT | `licenses` (has no subject) |
| `licence_seats` | `id` uuid | `school_id`, `licence_id`, `person_id`, `subject`, `term_key`, `assigned_at`, `released_at`. No date column. Constraint REL-1. | FLAT | none (new) |
| `report_student_day` | `day` + `school_id` + `person_id` + `program` | `term_key`, `events`, `lessons_done`, `items_read`, `xp_earned`, `last_event_at` | FLAT | new (DSH-1) |
| `report_class_day` | `day` + `school_id` + `class_id` + `program` | `activities` | FLAT | new (DSH-7) |
| `report_feed_status` | `school_id` + `program` | `last_run_at`, `last_day`, `status` | FLAT | new (DSH-3) |
| `report_school_term` | `school_id` + `program` + `term_key` | `students` and the school totals of the same counts | FLAT | new (PRV-4) |
| `program_id_map` | `kind` + `program` + `local_id` | `directory_id`, `school_id`, `state`, `mapped_at`. `kind` is `person` or `school`. | FLAT | new (MOD-5) |
| `username_claims` | `canonical` + `program` | `school_id`, `person_id` or `local_id`, `kind` (`person` or `local`, USR-9), `claimed_at` | FLAT | new (USR-1) |
| `directory_outbox` | `id` uuid | `school_id`, `program`, `kind`, `person_id`, `state`, `attempts`, `created_at`, `done_at`, `last_error_code` | FLAT | new (STG-2) |

### 5.3 Model rules

| Id | Rule |
|---|---|
| MOD-1 | `people.id` equals the program `users.id` when that id is free. The programs keep their ids in move order: Reading first (track 7), Primary second (track 10), later programs after. An id never changes after the move. A student username never changes after the move. |
| MOD-2 | Every person row carries `school_id` (not null). It is the home school. A person with no real school uses the reserved school row of Reading decision D9 (taken from the Fable plan; not on master; not re-checked). |
| MOD-3 | Every FLAT directory table has `school_id` and goes through the tenant scope (PRV-8). A coverage test in `packages/db/src/directory/__tests__/` fails when a table has no class in `packages/db/src/directory/classification.ts`. |
| MOD-4 | Learning data (progress, XP, answers, mastery, recordings) never enters the directory. |
| MOD-5 | `program_id_map` holds, for each program, the local id and the directory id of each school and person. Equal ids give a row that says so. A local person id that already names another person gets a new directory id. A local school row links to a directory school only by a staff decision, never by name alone. The program row keeps its local id. The adapter translates ids with the map. The 69 foreign keys never change. One transaction writes the map row and the person row. A move report names translated rows by count only. |
| MOD-6 | A person with memberships in several schools has one `people` row and one local `users` row for each program. SYN-8 states what the local row holds. |
| CLS-1 | A class has one owner, `teacher_id`, not null. The local `classrooms.teacher_id` is not null too. A change that removes the owner archives or reassigns the class in the same transaction. |
| MEM-1 | Roles in `memberships`: `STUDENT`, `TEACHER`, `ADMIN`. A school admin is scoped to the schools of the person's live `ADMIN` memberships. `SYSTEM` is a staff role. It has no membership. |
| MEM-2 | A program resolves the membership of a person in school S on day D like this. Take the live rows of S with `program` equal to the program. If one exists, it wins. Else take the live row with `program` null. A row is live under ACC-7. An ended or revoked row never counts and never blocks the fallback. |
| MEM-3 | A transfer on day D is one transaction. It takes the locks in LCK-1 order. It ends the old membership and the `class_members` rows at D minus 1. It releases the old seats. It sets `people.school_id`. It adds the new membership from D. It raises both school versions and writes an audit row. The transfer may carry seat requests for the new school. Each is a SEAT-2 call, and one refusal fails the transfer. A teacher with owned classes that are not archived cannot transfer (CLS-1). Old learning records stay in the old school. |
| MEM-4 | Role `GUARDIAN` and a guardian-to-student link are reserved for the parent phase. No table now. |
| MEM-5 | Overlap and precedence. A person has at most one live `STUDENT` membership in all schools. A `STUDENT` row never overlaps a `TEACHER` or `ADMIN` row of the same person. Two live rows of one person, school, program key and role never overlap. When `TEACHER` and `ADMIN` rows overlap at the same specificity, the effective role is `ADMIN`. A program row wins over an all-programs row of another role. |
| MEM-6 | A removal from one program ends that program row. For an all-programs row, the function ends it at D minus 1 and adds one row for each other program from D. One transaction. One audit row. |

### 5.4 What each program copies

Each program keeps these tables as local copies. The 69 foreign keys that point to `users.id` (21 files under `packages/db/src/schema/`) do not change. The key of a local row is the local id from `program_id_map` (MOD-5).

| Local table | Copied from | Columns the directory owns (sync overwrites) | Columns the program owns (sync never touches) |
|---|---|---|---|
| `users` | `people` + `memberships` | `id`, `username`, `display_username`, `name`, `email`, `image`, `email_verified`, `school_id` (home school, SYN-8), `role` (projection, SYN-8), `created_at` | `xp`, `level`, `cefr_level`, `grade_level`, `github_username`. The legacy `password`, `license_id`, `expired_date` stop counting in `directory` mode. |
| `schools` | `schools` | `id`, `name`, `district`, `province`, `country` | `contact_name`, `contact_email`, `owner_id` |
| `classrooms` | `classes` | `id`, `school_id`, `name`, `teacher_id`, `grade`, `archived`, `class_code`, `code_expires_at`, `picture_password_enabled` | `password_students`, `created_by` |
| `classroom_students` | `class_members` (student) | `classroom_id`, `student_id`, `joined_at`. The row `id` is a stable join id (SYN-9). | none |
| `classroom_teachers` | `class_members` (teacher) | `classroom_id`, `teacher_id`. The row `id` is a stable join id (SYN-9). | `role` (default `member`), `created_at` |

A program adds one table, `directory_sync_state` (`school_id`, `version`, `synced_at`, `last_count_check_at`). It is EXEMPT. Licences, seats and sessions are not copied. The access check reads them from the directory (ACC-1).

### 5.5 Contract layers

| Id | Rule |
|---|---|
| CON-1 | A persisted-row contract (`*Row`) has exactly the columns of its table. A test compares the two key sets. A field with no column is a defect of the contract. |
| CON-2 | A projected summary (`*Summary`, `*Decision`, `*Check`) is a separate contract in a separate file. It may add derived fields. Example: the `school_id` of a session summary is `active_school_id`. Example: a seat summary may carry the `starts_on` and `ends_on` of its licence. It never serves as a row contract. |
| CON-3 | A stored id is a valid UUID where the column is `uuid`. A fixture label (`fx-...`) is a separate field and never a stored id. |
| CON-4 | A call contract (`*Request`, `*Result`, `*Refusal`) belongs to one operation of section 18. A refusal holds a reason from a closed list. It never names another person, school or hash. |

## 6. Sign-in and session

| Id | Rule |
|---|---|
| SES-1 | Cookie `__Secure-ra_session`, `Domain=.reading-advantage.com`, `Path=/`, `HttpOnly`, `Secure`, `SameSite=Lax`. The prefix `__Secure-` allows `Domain`. The prefix `__Host-` does not. Outside production the name is `ra_session` with no `Domain` and no `Secure`. One constant holds both names. |
| SES-2 | The token has 32 random bytes in hex. The directory stores only the SHA-256 hex hash in `sessions.token_hash`. The table has no raw `token` column. No token, hash, or password enters a log or an audit row. |
| SES-3 | A student session ends after 30 minutes idle, at 17:00 Bangkok (the next day after 17:00), and on a second device. A new student sign-in deletes the other sessions of the person in one transaction under a row lock on `people`. The constants stay in `packages/auth/src/student-session-policy.ts`. SES-15 states the boundaries. |
| SES-4 | A teacher or school admin session lasts 7 days. A person has at most 10 live sessions. The oldest ends first. |
| SES-5 | Strength is `full` or `code_only`. A page needs `full` unless the page says `allowCodeOnly`. A session never gains strength. SES-14 states the scope of a `code_only` session. |
| SES-6 | A sign-out deletes the session row and clears the cookie with the same `Domain`. All programs then end the session. |
| SES-7 | One validation for each request: one read query. No cache of a session or an access decision across requests. An error fails closed. SES-15 lists the only writes allowed. |
| SES-8 | Staff keep Accounts (OIDC) and host-only `__Host-` cookies. Staff never read `__Secure-ra_session`. The console is an Accounts client from its first day, with the client code of `apps/workbooks/app/lib/company-oidc.ts`. Learning programs accept staff through Accounts in track 12. Then the local system passwords go away. The directory refuses a learner username that starts with `staff-`. |
| SES-9 | `AUTH_ACCOUNT_STORE=local\|directory`. The default is `local`. A change of mode is an environment change only. In `local` mode nothing changes (cookie `session_token`, host-only). The directory pool is 2 for a learner process and 1 for a job process. |
| SES-10 | Sign-in methods: see the table below. Rate limits follow SES-16. They read the directory from track 9 for class sign-in. |
| SES-11 | Primary bridge (track 10): the adapter accepts the old `session_token` one time. It finds the copied session, issues a new token in `__Secure-ra_session`, and deletes the old cookie. |
| SES-12 | Four controls limit cookie planting. Task 1.5 lists the DNS records. No third-party host runs under the domain. Each subdomain has a content security policy. Each learner page shows the signed-in name. Section 6.2 holds the precondition of the apex. |
| SES-13 | The adapter has the six calls of `AGENTS.md`: `login`, `logout`, `getCurrentUser`, `requireUser`, `requireRole`, `changePassword`. It also owns session create, validate and delete, the rate limit, and the audit call. Application code never reads the cookie, the store, or the hash. Section 6.1 holds the modules and the signatures. |
| SES-14 | A `code_only` session has `class_id`, `class_login_session_id` and `origin_program`, all not null. It opens a page only when the page allows code-only, names the same class, and runs in the same program. It ends at the first of: SES-3 end, `class_login_sessions.expires_at`, or `closed_at`. A close of the class login deletes its `code_only` sessions in the same transaction. A restart makes a new class login and never revives old sessions. The class login lifetimes stay: 6 hours (default), 7 days, or until 17:00 Bangkok (refused from 17:00 on). |
| SES-15 | Boundaries. See the table below the rules. |
| SES-16 | Rate limits: a username bucket and an IP bucket, independent. Refuse when `failed_count` is at the maximum and `now - window_start` is below the window, before the password check. Username: 5 in 15 minutes. IP: 30 in 15 minutes (`DEFAULT_RATE_LIMIT_CONFIG`, `DEFAULT_IP_RATE_LIMIT_CONFIG` in `packages/auth/src/rate-limit.ts:99-110`). Student-login buckets keep the limits of `packages/domain/src/student-login/rate-limits.ts:5-21`. A database error counts no failure and returns 503 (`login.ts`). The adapter keeps both in `login_rate_limits`. |

Sign-in methods (SES-10). Strength is the strength of today's code. Each row names its path.

| Method | Strength | Today's code |
|---|---|---|
| Username and password | `full` | `packages/api/src/routes/auth/login.ts` |
| Class code and picture password | `full` | `packages/domain/src/student-login/picture-password.ts:150` |
| QR card | `full` | `packages/domain/src/student-login/card-token.ts:86` |
| Class code and name only (picture password off for the class) | `code_only` | `packages/domain/src/student-login/picture-password.ts:185` |

Picture and QR sign-in keep `full` unless the owner approves a change (Q13).

Boundaries (SES-15):

| Boundary | Rule |
|---|---|
| Session end | A session is valid while `expires_at` is not before now. The first request after `expires_at` deletes the row. |
| Student day end | A sign-in before 17:00:00 Bangkok ends at 17:00 the same day. A sign-in at or after 17:00:00 ends at 17:00 the next day (`schoolDayEnd`, `student-session-policy.ts:21-29`). |
| Idle | A session with `idle_timeout_seconds` ends when `now - last_seen_at` is more than the limit. The value falls back to `created_at`. Exactly 30 minutes is still valid. |
| Last seen write | At most once a minute: written when `now - last_seen_at` is 60 seconds or more. |
| Cookie lifetime | The cookie `Expires` equals `expires_at`. A sign-out sends `Max-Age=0` with the same `Domain` and `Path`. |
| Teacher and admin | 7 days from creation. No idle limit. The cap of 10 counts rows with `expires_at` after now. |
| Creation | One transaction under a row lock on `people` for every role, as `session.ts:72-99` does. A student session deletes the other sessions. The cap deletes the oldest. |
| Validation | One read query returns the session, the person, the active school, the access rows, and the school version. Its only writes: the throttled `last_seen_at` update and the lazy delete of an ended session. |
| Sync and updates | `syncSchool` and every update in the program database run after validation. They never run inside the one query and do not count against SES-7. |

### 6.1 Adapter port: modules and signatures

The domain operations and the auth adapter are two modules. Auth does not import domain. The adapter reaches the directory only through `DirectoryPort`, which `packages/auth/src/account-adapter/port.ts` defines. `packages/domain/src/directory/port.ts` implements it with `createDirectoryPort({ db })`. The app wires the two. Section 18 lists every member, its contracts and its reasons.

| Module | Operation | Shape (all take one object) | Rules |
|---|---|---|---|
| `packages/auth/src/account-adapter/` | `createAccountAdapter` | `(deps: { store, production, db: DirectoryPort, audit, rateLimit, now? }) => AccountAdapter` | SES-9 |
| same | `login` | `({ username, password, program, ip, userAgent }) => LoginResult` | SES-10, SES-16 |
| same | `logout` | `({ token, program }) => LogoutResult` (returns the cookie clear) | SES-6 |
| same | `getCurrentUser`, `requireUser`, `requireRole` | `({ token, program, page?, ip?, userAgent? }) => CurrentUser \| null`; `requireRole` adds `roles`; the `require` calls throw | SES-7, SES-14, MEM-1 |
| same | `changePassword` | `({ token, program, currentPassword, newPassword }) => void` | SES-13 |
| same | `adapter.session` | `create`, `validate`, `delete`, `chooseSchool`, `closeClassLogin` | SES-2 to SES-4, SES-14 |
| same | `deps.rateLimit` | The full set is two calls. `consume(DirectoryRateLimitRequest) => DirectoryRateLimitCheck` reads one bucket, counts nothing, and refuses at the maximum. `recordFailure(DirectoryRateLimitRequest) => void` counts one failure. No call resets a bucket. A bucket ends with its window. | SES-16 |
| same | `deps.audit.record`, helpers | `({ action, actorPersonId, schoolId, ... }) => void`; `SESSION_COOKIE_NAMES`, `resolveAccountStore`, `resolveSessionCookie`, `directoryPoolMax`, `AccountAdapterError` (`statusCode`, `code`) | SES-1, SES-9, SES-13 |
| `packages/domain/src/directory/` | the operations of section 18.2 | `({ db, input })` or `({ db, actor, input })` | section 18.2 |

- The adapter never exports a domain operation, and a domain function never imports the adapter. A refused rule returns a value with a reason from a closed list. A failed permission check throws `DirectoryPermissionError` with the code `actor_not_allowed`. An infrastructure error rejects, and the caller fails closed (SES-7).
- `local` mode keeps the contracts of `packages/api/src/routes/auth/login.ts`: the options `legacyUsersPasswordFallback`, `studentSessionPolicy` and `temporaryPasswordChange` (Primary only), the 403 code `PASSWORD_CHANGE_REQUIRED`, and the cookie `session_token`.
- `directory` mode reads the temporary-password flag from `credentials.temporary_password_issued_at` and the legacy hash from the `legacy` provider. It adopts a legacy hash into the `credential` provider on the first good sign-in, as today. The student policy applies to every program, not to Primary only.

### 6.2 The apex precondition of the cookie

The apex `reading-advantage.com` answers from a Squarespace site (A records in `dns-records.md`). A browser sends a cookie with `Domain=.reading-advantage.com` to the apex, so Squarespace receives the learner session cookie. The live zone is Google Cloud DNS (`ns-cloud-e1` to `ns-cloud-e4.googledomains.com`), not Squarespace. The old spec had it wrong.

This is a precondition of the cookie track (track 7). The owner is the PM. No code sets the `Domain` before step 4.

| Step | Action | Owner | Done when |
|---|---|---|---|
| 1 | Export the full zone. The console path is in `dns-records.md`, section "How the PM can export the full zone". | PM | The PM stores the export outside the repository. The record list matches it. |
| 2 | Remediate the zone: the apex stops answering from Squarespace (remove the apex address records, or move the apex to our own Cloud Run). Add an explicit `accounts` record before any wildcard removal. Add a CAA record. | PM | A lookup shows the changed zone. |
| 3 | The release owner of track 7 verifies the zone against the export and signs in to Accounts as staff. | Release owner of track 7 | The record names both checks. Staff sign-in is preserved. |
| 4 | Track 7 sets `Domain=.reading-advantage.com`. | Track 7 | Steps 1 to 3 are done. |

Whether the apex change is a public change that needs Daniel is a decision of the PM (Q17). Track 1 changes no DNS record.

## 7. Access rule

Day D is the Bangkok calendar day of the request time. ACC-7 defines "live".

| Id | Rule |
|---|---|
| ACC-1 | A **student** opens program P in the active school S when all of these hold. (1) The person and S have status `active`. (2) A live `STUDENT` membership resolves for P (MEM-2). (3) A seat exists in S for the subject of P with `released_at` null. (4) The licence of that seat has `status=active` and D between `starts_on` and `ends_on`. One directory query decides, with the session check. |
| ACC-2 | A **teacher** or **school admin** opens program P in the active school S when all of these hold. (1) The person and S have status `active`. (2) A live `TEACHER` or `ADMIN` membership resolves for P (MEM-2). (3) S has a licence for the subject of P with `status=active` and D between `starts_on` and `ends_on`. No seat. |
| ACC-3 | With no access, the program shows the page "no access to this program". An API call returns 403. |
| ACC-4 | Staff access to learning programs is outside this rule. Accounts decides it (SES-8). |
| ACC-5 | Active school. The session stores `active_school_id`. A person with one live school gets it at sign-in. A person with several gets the answer "school choice required" and a session that opens only the choice page. A student always has the home school. A `code_only` session takes the school of its class. The choice is a POST that checks a live membership, writes one update, and writes an audit row. Every request checks that a live membership still exists for `active_school_id`. If not, the session asks for a choice again. It never picks another school. A request parameter or header never sets the school. |
| ACC-6 | A revoked membership, an ended licence, or a released seat denies access at the next request. A revoked teacher does not change the access of the teacher's students. |
| ACC-7 | Date bounds. A membership is live when three things hold: `starts_on` is on or before D; `ends_on` is null or on or after D; `revoked_at` is null or after now. A licence is live when `status=active` and D is between `starts_on` and `ends_on`, both days included. A seat has no date of its own. It lives while `released_at` is null and its licence is live. |
| ACC-8 | The console school area needs a live `ADMIN` or `TEACHER` membership and no licence. An admin can see an ended licence there (DSH-6). `checkSchoolArea` decides it. The function ignores the program key of the row (Q21). |
| ACC-9 | Reasons. The caller sends `DirectoryAccessRequest` and no subject, term or day. The function reads the subject of the program from `DIRECTORY_PROGRAM_SUBJECTS` (Q1) and the day D from the instant. The decision names the first failed condition, in the order of this list. 1: `school_not_selected` (no active school; the function never picks one, ACC-5). 2: `person_inactive`. 3: `school_inactive`. 4: the membership (`membership_missing`, `membership_ended`, `membership_revoked`). 5: the seat of a student (`seat_missing`, `seat_released`). 6: `licence_missing`. 7: `licence_inactive` (status `expired` or `cancelled`). 8: `licence_out_of_term` (a live licence whose dates exclude D). The term check applies to a teacher and an admin (ACC-2 (3)). `rule` and `role` are null when no live membership resolves. |

Relationships (REL) and locks (LCK):

| Id | Rule |
|---|---|
| REL-1 | `licence_seats (licence_id, school_id, subject, term_key)` is a composite foreign key to `licences (id, school_id, subject, term_key)`. A seat never names a school, subject or term other than its licence. |
| REL-2 | At assignment, the seat holder is an active person. The holder's home school is the seat school. The holder has a live `STUDENT` membership in that school for a program of the subject, or for all programs. |
| REL-3 | `(school_id, subject, term_key)` is unique among licences that are not `cancelled`. Date ranges of such licences of one school and subject never overlap (exclusion constraint on the day range, both ends included). The directory refuses a change that breaks this. |
| REL-4 | A change that cancels or shortens a licence, or lowers `seat_count`, takes the licence lock. The directory refuses a `seat_count` below the live seats. A cancelled licence keeps its seats. They stop counting (ACC-7). |
| REL-5 | Two live rows with equal person, school, program key and role never overlap in dates (exclusion constraint). |
| REL-6 | A person never holds a live `STUDENT` row in two schools. A person never holds a `STUDENT` row and a `TEACHER` or `ADMIN` row at the same time (MEM-5). |
| LCK-1 | A write that touches several rows takes locks in this order: person, schools by ascending id, licences by ascending id, seats. Seat assignment, release, transfer and session creation follow it. |

Boundary tests that track 2 and track 3 must carry (each names its rule id):

| Case | Expected |
|---|---|
| Membership: D equals `starts_on`. D equals `ends_on`. D is the day after `ends_on`. D is the day before `starts_on`. | live, live, not live, not live |
| Membership revoked at the request instant, one second earlier, one second later. | not live, not live, live |
| Licence: D equals `starts_on`. D equals `ends_on`. D is one day after. | live, live, not live |
| Licence with status `expired` and D after `ends_on`. Licence with status `active` and D after `ends_on`. | `licence_inactive`; `licence_out_of_term` (ACC-9) |
| Program row revoked, all-programs row live. | the all-programs row applies |
| Program row `STUDENT`, all-programs row `ADMIN`, same school. | `STUDENT` (MEM-5) |
| `TEACHER` and `ADMIN` rows overlap. | `ADMIN` |
| Two licences of one school and subject with overlapping dates. | the second is refused (REL-3) |
| A seat for a school other than its licence. | refused (REL-1) |

## 8. Seat rules

| Id | Rule |
|---|---|
| SEAT-1 | One named seat per student per subject per term: unique `(person_id, subject, term_key)` where `released_at` is null. |
| SEAT-2 | A seat assignment is one transaction. It locks the person row, then the licence row `FOR UPDATE` (LCK-1). It then checks in this order. REL-2 gives `person_not_a_student`. A missing licence gives `licence_missing`. A status other than `active` gives `licence_inactive`. D outside the term gives `licence_out_of_term`. A live seat of the person in another licence gives `seat_held`. Live seats at `seat_count` give `licence_full`. Then it inserts the seat and an audit row. A repeat request for the held seat returns it with `already_held` true and changes nothing. When two requests take the last seat, exactly one succeeds. |
| SEAT-3 | Teachers and school admins use no seat. |
| SEAT-4 | A release sets `released_at`. The seat frees at once. History stays. A second release changes nothing. Each seat change writes an audit row. Ending a `STUDENT` membership releases the seats of that school in the same transaction. |
| SEAT-5 | Two programs of one subject use one seat. Primary and Reading share one English seat. |
| SEAT-6 | Today a seat is a `STUDENT` user of the school (`packages/domain/src/licenses/usage.ts`). In track 10 the move creates one English seat for each existing student. If the students exceed the seat count, the move stops for that school and the report names it. |
| SEAT-7 | A new term needs new seats. A staff function copies the seats of the students who still hold a live `STUDENT` membership. No copy happens by itself. |

## 9. Username rule

| Id | Rule |
|---|---|
| USR-1 | Canonical form: Unicode NFKC, trimmed, lower case (locale-independent). The check compares canonical forms. A new username is free when no `people` row and no `username_claims` row of any program has that canonical form. `people.username` holds the canonical form. The check is not case-sensitive. |
| USR-2 | The directory never merges two people by name or e-mail. The directory refuses a claim that meets a taken username (`username_taken`) or an equal e-mail address of another person (`email_in_use`, F-7, Q20), and it writes an audit row. A name alone never refuses a claim. A link of two accounts of one human is an operator action (Q14), never automatic. |
| USR-3 | A student username is one adjective, one noun and two digits, all lower case, with no separator, for example `bluetiger47`. The pattern is `^(adjective)(noun)(NN)$`. The words come from `STUDENT_USERNAME_ADJECTIVES` and `STUDENT_USERNAME_NOUNS`. `NN` is 10 to 99 without 69 and 88. The generator `generateStudentUsername` and the validator `isStudentUsername` are in `packages/db/src/student-usernames.ts`. The validator is the authority: `fixturefox42` fails it. Every student username of the fixture passes it. `claimUsername` does not test this shape. The caller generates the name, and a moved name keeps its form (MOD-1). The student username never changes. |
| USR-4 | Reserved prefixes: `staff-` (SES-8) and `mirror-` (MAP-2). One constant in `packages/domain/src/directory/` lists them. The directory refuses a new username with a reserved prefix. |
| USR-5 | A staff member who also teaches has two accounts: an Accounts account and a learner person. An admin links nothing by name or email. |
| USR-6 | Storytime usernames are outside the check until the guardian phase (question Q7). |
| USR-7 | The username of a person with the role `TEACHER` or `ADMIN` is the e-mail address: trimmed and lower case. `claimUsername` tests this form for a `person` claim only; a `local` claim copies the name as it is (USR-8). These paths do this today (verified): `apps/primary-advantage/app/api/upload/csv/route.ts:297-312` and `apps/primary-advantage/app/api/upload/classes/route.ts:566,746`. The character set is ASCII after NFKC. The address has one `@` and 254 characters or fewer. The directory refuses a non-ASCII address until the PM adds a rule. No check of look-alike characters exists. |
| USR-8 | Authority in the transition. In `local` mode nothing changes (SES-9): a program creates its accounts as today. The mirror job copies every canonical username into `username_claims` each hour in school hours. At a move, `claimUsername` decides each collision. A collision stops the move for that school until an operator resolves it (Q14). After the move, the directory decides every new username at once. |
| USR-9 | The input of `claimUsername` is `DirectoryUsernameClaimRequest`. Its fields: `username` (the raw name or e-mail), `kind`, `role`, `program`, `school_id`, `person_id` or `local_id`, and `email` if the account has one. `kind` has two values, as the column has. `person`: a directory person owns the claim, and `person_id` is set. `local`: a program row that has not moved owns it, and `local_id` is set. Student and teacher are values of `role` (`STUDENT`, `TEACHER`, `ADMIN`), never of `kind`. `role` picks the shape rule (USR-3, USR-7). The checks run in this order: empty name (`username_empty`), reserved prefix (`reserved_prefix`, USR-4), e-mail form of a `person` claim (`address_invalid`, USR-7), `username_taken` (USR-1), `email_in_use` (USR-2). Scenario sc_30 (F-7) is a `local` claim of the role `TEACHER`. It has a legacy username and the e-mail of an existing person. The name of that person is a label only. The directory refuses it with `email_in_use`. The refusal never names the other holder. The audit row holds ids. Storytime returns the canonical form and stores nothing (USR-6). |

## 10. Sync

| Id | Rule |
|---|---|
| SYN-1 | The directory is the only writer of people, schools, classes, class members, memberships, licences and seats, from stage S1 on (STG-1). Only functions in `packages/domain/src/directory/` write them. Each write raises `schools.version` of every school it touches, in the same transaction. In stage S0 the program is the writer and the mirror job copies one way, into the directory (MAP-2). |
| SYN-2 | The program stores the last copied version for each school in `directory_sync_state`. |
| SYN-3 | At session validation the adapter compares the two numbers for the active school. A difference starts `syncSchool({ db, schoolId })`. A person with no local row waits for the sync. A failure shows a retry page. |
| SYN-4 | `syncSchool` reads the directory in one read-only transaction with `REPEATABLE READ`. It reads the school version first, then the rows, in the same snapshot. It writes the local copy in one transaction under one advisory lock for that school. It stores the snapshot version, not a later one. A failed copy leaves the old version and no partial rows. |
| SYN-5 | The copy is idempotent. A second run on the same version changes no row. It overwrites directory-owned columns only (section 5.4). |
| SYN-6 | A copy never deletes a `users`, `schools` or `classrooms` row. A local row that the directory no longer holds for the school is a retained row. It stays. An archived or deleted class sets `archived` on the `classrooms` row. A copy deletes `classroom_students` and `classroom_teachers` rows that the directory no longer holds for the class. |
| SYN-7 | A daily check runs for each school and table. `expected` is the number of directory rows in the projected set of the school and program. `matched` is the number of local rows whose key is in that set. A mismatch means `expected` differs from `matched`. A local row outside the set is `retained`. It never counts as a mismatch. A mismatch writes one audit row with `expected`, `matched` and `retained`, and shows in the console. |
| SYN-8 | Role and school projection. `users.school_id` is the home school. `users.role` is the effective role in the home school for the program (MEM-2, MEM-5). The sync of the home school writes both. The sync of another school only inserts a missing `users` row, with the home school and home role, so that foreign keys hold. In `directory` mode program code takes the school and role from the adapter (`getCurrentUser`), never from the local row. A person with no live membership keeps the old local row (retained). |
| SYN-9 | The local join id is stable. `classroom_students.id` and `classroom_teachers.id` are UUIDv5 of the class id and the person id, with one fixed namespace constant in `packages/domain/src/directory/`. |
| SYN-10 | The projected set. For a program and school: `users` are persons with a live membership (MEM-2) or a class link in the school. `classrooms` are the non-deleted classes. Join tables are the `class_members` rows not ended. |

Reconciliation tests that track 3 must add (domain code, mocked database, names carry the rule id). Track 5 runs the same cases in the count check on a production copy.

| Test | Rule |
|---|---|
| A second run on one version changes no row. | SYN-5 |
| A transferred student: join rows go, the `users` row stays as retained. | SYN-6 |
| A retained row never raises a mismatch in the count check. | SYN-7 |
| The version moves during the copy: the stored version is the snapshot version, and the next request syncs again. | SYN-4 |
| A failed copy leaves the old version and no partial rows. | SYN-4 |
| A teacher in two schools: the sync of the second school keeps `school_id` and `role`. | SYN-8 |
| Two runs give equal join ids. | SYN-9 |
| A class with no owner is refused. | CLS-1 |
| A local id that differs from the directory id is translated by the map. | MOD-5 |

## 11. Dashboards contract

| Id | Rule |
|---|---|
| DSH-1 | `report_student_day` has the key `(day, school_id, person_id, program)`. `day` is the Bangkok calendar day (`bangkokDay` in `packages/domain/src/primary-dashboards/activity.ts`). Columns: `term_key`, `events`, `lessons_done`, `items_read`, `xp_earned` (integers, not below 0) and `last_event_at`. Counts only. No name, answer, text, recording, device id or credential. |
| DSH-2 | One function `collectStudentDay({ db, day })` in `packages/domain/src/directory/` generalises `activityEventsSql` of the Primary dashboards. Each program runs it each hour in school hours for today and once at night for yesterday. The write is an upsert on the key that sets the values. A second run changes no row. |
| DSH-3 | Each run writes `report_feed_status`, also when it finds zero rows. A failed run writes nothing. The console derives the shown status from `last_run_at` and the clock, never from the stored value alone. School hours: 07:00 to 17:00 Asia/Bangkok, Monday to Friday. Age counts school hours only. `ok`: age of 3 school hours or less (Q12). `late`: more than 3 and up to 10 school hours. `missing`: more than 10 school hours, or no run ever. A missing feed shows as missing, never as 0. The console shows the time of the last data. |
| DSH-4 | **System area** (`/system`, staff through Accounts) shows totals only. Items: schools, programs, subjects; seats sold and used; active students this week; last activity day; licence end day; schools that need a call. No route under `/system` returns a student row, name or id. |
| DSH-5 | The system area hides a group of fewer than 5 students (Q6). A total that reveals a hidden group by subtraction hides the next smallest group too. |
| DSH-6 | **School area** (`/school`): a school admin sees the school. A teacher sees only the classes where the teacher is a member. Rows: one per subject, one per class (active percent per subject), one per student (days since last activity). A user of another school gets no row. ACC-8 states the access. Deep views stay in each program. |
| DSH-7 | A Storytime class account counts as one class activity in `report_class_day`. It never writes `report_student_day`. Storytime writes nothing until a school mapping exists. Home use is excluded. |
| DSH-8 | The console reads only the directory. It never opens a program database. |
| DSH-9 | Two windows. "This week" is the last seven Bangkok days, today included (`THIS_WEEK_DAYS` = 7). The activity alert window is 30 days (`ALERT_ACTIVITY_WINDOW_DAYS` = 30), as in `packages/domain/src/primary-dashboards/school-rules.ts` (`LOW_ACTIVITY_PERCENT` 30, `LICENSE_SOON_DAYS` 30). The alert limits reuse that file and add no number. |
| DSH-10 | Attribution at event time. A day fact belongs to the school where the student held a live `STUDENT` membership on `day`. The directory write function resolves the school from that membership, not from the program row. The write function rejects an event of a student with no such membership. The run result counts it as `rejected`. |
| DSH-11 | Corrections. The nightly run recomputes yesterday in full and sets the values. An earlier day changes only by a correction run. `SYSTEM` staff start it with a reason. It writes an audit row and runs inside the retention window. The function refuses a day of a frozen term (PRV-4). |
| DSH-12 | Zero and absent. A student with no event on a day has no row. A row has `events` of 1 or more. The console shows 0 for a student only when the feed of that school, program and day is `ok`. Otherwise it shows "no data". |
| DSH-13 | Active percent. A student is active in a window when a day-fact row with `events` of 1 or more exists in it. The denominator is the students with a live seat for the subject on the last day of the window. Teachers, admins and students with no seat never count. A subject with no seat shows "no seats", not 0 percent. |

Track 4 owns DSH-9 to DSH-13. Its deliverable is `measure/tracks/<track 4 id>/metrics.md`. It has one row for each metric: name, definition, source query, window and rule ids. The track adds one test for each rule. The cases: the collector equals the Primary dashboard on a day with no transfer. A transfer day. A correction. Zero versus absent. The denominator. The two windows.

### 11.1 Before the identity move (MAP)

Tracks 5 and 6 run before tracks 7, 8 and 10 move identity. `report_student_day` needs directory school and person ids (`reports.ts` foreign keys). So the reports depend on a verified mapping.

| Id | Rule |
|---|---|
| MAP-1 | A new track M (id mapping and mirror) comes before track 5. The PM places it. No session edits `plan.md` of this track. |
| MAP-2 | Track M creates mirror rows from Primary and Reading. The rows are: schools, student people, student memberships, classes and class members. They also include one licence for each school and subject from the program licence table, and one seat for each student (SEAT-6). A mirror person has no credential and no teacher row. Its `username` is `mirror-` plus the person id. Mirror rows open nothing. The directory never reads a program database in a request. |
| MAP-3 | Track M verifies before track 5 writes a day fact. For each program, the count of mirror rows equals the count of source rows for each school and table (the predicate of SYN-7). The report lists every unmapped row by reason and count. It holds no real id. |
| MAP-4 | The mirror job refreshes each hour in school hours until the program moves. At the move, the mirror row becomes a real row. The real username goes through `claimUsername` (USR-8). |
| MAP-5 | Downstream dependencies: track 5 needs 3, 4 and M. Track 6 needs 5. Track 7 needs 2, 3, M and the apex precondition (section 6.2). Track 8 needs 7. Track 9 needs 8. Track 10 needs 2, 3, 8, 9 and M. Track 11 needs 5, 8 and 10. Track 12 needs 10. |

## 12. Privacy and retention

| Id | Rule |
|---|---|
| PRV-1 | Every person row carries `school_id`. Every school query uses the tenant scope (PRV-8). |
| PRV-2 | Day facts hold ids, a day, a program and counts. The system area shows counts and no name. |
| PRV-3 | A staff support view of one school. Route: `/support/{school_id}` in the console, not under `/system`. Role: `SYSTEM`, signed in through Accounts. The caller types a reason of at least 20 characters. The function writes the audit row first, in the same transaction as the read, and grants the view for 60 minutes for that one school. The view shows ids and counts and no student name (Q5). The pattern is `tenantDb.unscoped(reason)` in `packages/domain/src/db-contract.ts`. |
| PRV-4 | Each `report_student_day` row has a `term_key`. The collector sets it when it writes the row. The value is the term of the one licence that holds `day` for the school and the subject of the program (REL-3). If no licence holds `day`, the value is `none`. A change of licence dates never re-assigns a stored row. Retention: the licence `ends_on` plus 1 year, or `day` plus 1 year for `none`. A job first writes the school totals of the term to `report_school_term`, then deletes the student rows. It is idempotent. Totals count the rows present at job time. A person deletion before the job lowers them. |
| PRV-5 | Audit rows follow `docs/compliance/retention.md` (`AUDIT_RETENTION_DAYS`, default 2557 days, floor 365). Audit rows are the exception to a person deletion. They hold ids only: no name, e-mail, username, token or password. They have no foreign key to `people`. A deleted person leaves a pseudonymous id until the purge job `audit:retention_purge` removes the row. |
| PRV-6 | `exportPerson` and `deletePerson` take an `operation_id`. They run the steps below in order. They write one audit row for each finished step. A rerun continues after the last finished step and changes no finished step. The permission key `dsar:export` exists in `packages/auth/src/permissions.ts`. Export lists rows by table and never a hash. |
| PRV-7 | Assumption: the school is the data controller and the company is the processor. A legal check of the Thai PDPA roles, the notices, and the storage region (`asia-southeast1`) comes **before the school area opens to schools**. Not verified. |
| PRV-8 | Directory scope: `createDirectoryScope({ db, tenant })` in `packages/domain/src/directory/scope.ts`. It reads the class of each table from `packages/db/src/directory/classification.ts`. `tenant-registry.ts` holds the main schema only, and `db-contract.ts:5,72` uses it. For a FLAT table the scope adds `school_id` to select, update and delete, and sets or checks it on insert. An unclassified table throws. A generic query on an EXEMPT table throws. Each EXEMPT table has a named access path, below. Track 3 gives each path its own Postgres role, so the database enforces the list. |
| PRV-9 | `report_school_term` rows stay 5 years after the term end. Then the job deletes them (Q15). |
| PRV-10 | Every production run of a deletion (person or retention) needs the owner deletion gate (Q16). A written school request and the approval are audit rows. A deleted row has no undelete. After a restore from backup, the deletion audit rows replay before the directory serves requests. |

Deletion steps of PRV-6:

| Step | Action |
|---|---|
| 1 | Freeze. Set `people.status` to `archived`. Delete the sessions and credentials. Refuse while the person owns a non-archived class (CLS-1). |
| 2 | Each program deletes the learning data and the local `users` row. It finds the row by the map. |
| 3 | The directory deletes `report_student_day`, `licence_seats`, `class_members`, `class_login_sessions` of the person, `memberships`, `student_credentials`, `username_claims`, `program_id_map` and `directory_outbox` rows. |
| 4 | The directory deletes the `people` row last. It writes the audit row `person_deleted` with the id only. |

Access paths of EXEMPT tables (PRV-8):

| Table | Who may touch it |
|---|---|
| `schools` | Directory domain functions, by id, in LCK-1 order. Each write raises `version` (SYN-1). |
| `credentials`, `sessions`, `login_rate_limits` | The auth adapter only (`packages/auth/src/account-adapter/`), with its own role. |
| `directory_audit_events` | `deps.audit.record` and the domain audit writer. Insert only. No update or delete grant. |

Tests of PRV-8 (track 3): `packages/domain/src/directory/__tests__/directory-scope.test.ts` runs the real `createDirectoryScope` over a mocked client and reads the built SQL. The cases are listed here. A FLAT read, update and delete carry the school filter. The scope refuses an insert for another school. An unclassified table throws. A generic EXEMPT query throws. Tenant B reads no row of school A. Track 6 adds `support-view.test.ts`: no reason, a non-`SYSTEM` role, and an expired grant each refuse; the audit row exists before the read.

## 13. Failure, stages and rollback

### 13.1 Stages of one program (STG)

| Id | Rule |
|---|---|
| STG-1 | S0 mirror: mode `local`. The program database is authoritative for people, schools, classes and credentials. The mirror job copies one way, into the directory (MAP-2). S1 window: mode `directory`. The directory is authoritative and is the commit point of every write. S2 closed: the window is over. A rollback by setting is no longer allowed. |
| STG-2 | In S1 each credential change and each new local row goes to the directory first, in one transaction with one `directory_outbox` row. A replay job reads the current directory row and writes the local row. It is idempotent. The outbox row holds ids and a kind, never a hash or a password. A failed local write leaves the row `pending`. A failed directory write writes nothing. |
| STG-3 | The window of Primary is 7 days (FR-9). Reading uses the same window unless the PM says otherwise. |

### 13.2 Rollback of a program (FAIL-2, FAIL-3)

| Item | Rule |
|---|---|
| Eligibility | The stage is S1. The outbox of the program has no `pending` or `failed` row, after a replay run. A last `syncSchool` has brought every school of the program to its current version. |
| Switch | Set `AUTH_ACCOUNT_STORE=local`. Every `__Secure-ra_session` session ends. Users sign in again. Learning data stays. |
| Passwords | The replay copies `temporary_password_issued_at` to the local `accounts` row. The adapter never writes or deletes the local legacy `users.password` in S1. Its delete is an S2 cleanup under the owner deletion gate. |
| Picture and card credentials | The replay copies `student_credentials` to `primary_student_credentials`: the hashes, `failed_count` and `locked_until`. A rollback never resets a lock. |
| Failed secondary write | The outbox row stays `pending`. The console shows the pending count and the oldest age. The rollback waits until the count is 0. |
| Re-entry | After a rollback, stage S0 returns. The mirror job reconciles first. It lists each difference. An operator decides. Nothing is overwritten by default. |
| Handoff | Track 10 builds the replay job, the eligibility check and these cases as tests, and rehearses them twice on a production copy. |

### 13.3 Failures

| Id | Failure | Rule |
|---|---|---|
| FAIL-1 | The directory is unreachable. | Sign-in and validation fail closed. Public pages stay up. The program shows "sign-in is not available". |
| FAIL-2 | A program must leave `directory` mode. | Section 13.2. |
| FAIL-3 | Rollback after the Primary move. | Section 13.2 and STG-2. The directory is the commit point. The local store follows by the outbox. Rollback loses no credential. |
| FAIL-4 | A sync fails. | The local copy keeps the old version. The next request retries. The daily check reports the difference. |
| FAIL-5 | A seat transaction fails. | The transaction writes no seat. A retry is safe. |
| FAIL-6 | A collector run fails. | It writes nothing. The console derives `late`, then `missing` from the age (DSH-3). It never shows 0. The console needs no status write to detect a failed job. |
| FAIL-7 | A session leaks or is planted. | Delete the rows of the person (or of all sessions). Reset the password. Each action writes an audit row. |
| FAIL-8 | The connection count fails (task 1.4). | Track 3 stays blocked until a revised count passes. Choose a no-spend option first (below). A spend decision goes to Daniel only when a build track needs it and no no-spend option fits. Track 1 opens no Task. |
| FAIL-9 | Track 1 itself. | Delete the branch. Nothing in production changed. |

No-spend options of FAIL-8. The figures come from `connection-count.md` at commit `a55ff0cc5`. The application budget is 42 (50 minus 3 superuser slots minus an administration reserve of 5). The capped services need 1,302 in the steady case and 2,604 with rollout. The directory pools add 2 per learner process. With 13 jobs and proxies, the worst case is 1,315 steady and 2,617 with rollout. Headroom is -1,273 steady and -2,575 with rollout. The revised file is the authority.

| Option | Numbers | Fit |
|---|---|---|
| Smaller pools per process (pool of 1) | The cap set needs 115 against 42 (`connection-count.md`, section 10, option 1). | Does not fit: headroom 42 - 115 = -73. Needs code changes in Storytime and the Primary evidence pool. |
| Fewer instances of an app (the cap set of 1 to 2 instances) | 177 against 42 at today's pool sizes (`connection-count.md`, section 10, option 3). | Does not fit alone: headroom 42 - 177 = -135. |
| One shared pooler in transaction mode | 39 against 42, with server pool N = 16 and 7 direct connections (`connection-count.md`, section 10, option 2). Client pools stop counting. `connection-options.ts:69` already sets `prepare: false`. | Fits with 3 to spare. Counts as no-spend only if it runs on capacity we already pay for. |
| Options 1 and 3 together | 73 against 42 (`connection-count.md`, section 10, "Combination that fits with no spend"). | Does not fit: headroom 42 - 73 = -31. |

A raise of the instance tier is a spend option (`db-n1-standard-1`: 100 connections, 92 for applications from `connection-count.md`). It is not chosen here (Q18).

## 14. Acceptance criteria for tasks 1.2 to 1.7

A reviewer checks each line by a command or by reading the named file.

### 1.2 Drizzle schema and Zod contracts (no migration run)

**Deliverable:** `packages/db/src/directory/schema/*.ts`, `packages/db/src/directory/classification.ts`, `packages/db/directory/drizzle.config.ts`, `packages/types/src/directory/*.ts`, and tests beside them, on branch `directory/contract-20261207`. A fix round follows this revision, because the spec wins over the files that exist (PM decision 2026-12-10).

- Every table of section 5.2 exists with the named key, including `program_id_map`, `username_claims` and `directory_outbox`.
- Every FLAT table has `school_id` not null. A test reads the table config to prove it.
- `sessions` has no `token` column. It has `active_school_id`, `class_id` and `class_login_session_id`. No output contract holds a hash or a password.
- Unique indexes exist for `people.username`, `people.display_username`, `student_credentials.card_token_hash`, and the active seat `(person_id, subject, term_key)`. The constraints REL-1, REL-3, REL-5 and CLS-1 exist. If Drizzle cannot express an exclusion constraint, the schema file holds the SQL in a comment and a test names it.
- A test compares the keys of each `*Row` contract with the columns of its table (CON-1). Summaries sit in separate files (CON-2).
- The directory schema is absent from `packages/db/src/schema/index.ts`. `tenant-coverage.test.ts` passes unchanged. A new test fails when a directory table has no class (MOD-3).
- Zod contracts exist for the cookie, the session, the access request and decision (ACC-1, ACC-2, ACC-9), the seat and seat release requests, the username claim, the licence and membership writers, the transfer, the school area check, the actor and the rate limit calls (section 18). Each has a parse test with one valid and one invalid input.
- `pnpm turbo run check-types --filter=@reading-advantage/db --filter=@reading-advantage/types` exits 0, and the run output is in the plan line of task 1.2.
- No `drizzle-kit migrate` or `push` ran. The folder `packages/db/directory/drizzle/` does not exist. No existing migration file changed.

### 1.3 Program-to-subject map

**Deliverable:** `measure/tracks/directory_contract_20261207/subject-map.md`.

- One row for each program key: `primary`, `reading`, `science`, `math`, `zhongwen`, `storytime`, `games`. The key column holds the key, not the display name.
- One row for Codecamp, one for Tutor, and one for each staff app. These rows say "outside".
- Each row has the program key, subject, app directory under `apps/`, host (or "none"), database name source, and a file path as evidence. A database name from an example file is marked "example". A verified name is marked "verified".
- Where the code cannot prove a fact, the cell says "not verified". Today `apps/` has no Math, Zhongwen or console app. The map says so.
- The map states Q1 as a default. It lists what Daniel must confirm for Storytime and Games (Q9).

### 1.4 Connection count

**Deliverable:** `measure/tracks/directory_contract_20261207/connection-count.md`.

- Line 1 is `Result: PASS` or `Result: FAIL`.
- A table lists each service, `max-instances`, pool size, rollout overlap, and the worst-case connections. The source of each number is a file path or a command.
- The table adds the directory pools of SES-9 for each learner process, the console, the jobs (day facts and the mirror job of MAP-2), and an administration reserve of 5.
- The file states `max_connections` and `superuser_reserved_connections` with their source. A reviewer can redo the sum. It lists the proposed service caps.
- PASS needs: worst case plus reserve is not above `max_connections` minus `superuser_reserved_connections`. If the limit cannot be read, the result is `FAIL` and the file says "limit not verified".
- The file lists the no-spend options of FAIL-8 first, with their numbers, and ends with a dated section "Gate decision" (date, result, next step).
- Operations are read-only. The file holds no connection string and no secret.

### 1.5 DNS record list

**Deliverable:** `measure/tracks/directory_contract_20261207/dns-records.md`.

- One row for each name under `reading-advantage.com` found in `apps/*/cloudbuild*.yaml`, `docs/`, and `apps/accounts/lib/server/application-catalogue.ts`, and from public lookups.
- Columns: name, type, target, owner, purpose, receives the cookie, advice, and source. Every row has all eight. The owner is a program or a third party. Advice is keep, remove, or check. The source is a path or a command.
- A third-party host is flagged. A section "Needs the export from Daniel" lists what outside lookups cannot show. The live zone is Google Cloud DNS. The file states the apex precondition of section 6.2 and its owner, the PM.
- The file holds no secret.

### 1.6 Two-school synthetic test set

**Deliverable:** `measure/tracks/directory_contract_20261207/fixtures/` with `README.md`, one JSON file for each entity of section 5.2 that the scenarios need, and `expected.json`.

- Every record has a `label` field that starts with `fx-`. The `id` is a valid UUID where the column is `uuid`. Names are labels (for example "Student A1"). E-mail addresses use `example.invalid`. No real person, school or username.
- Rows follow the contracts: `people` have `username` and `display_username`. Roles are `STUDENT`, `TEACHER`, `ADMIN`. Licences have `term_key` and `seat_count`. Seats have `released_at` and no status or date. Sessions carry `origin_program`, `class_id` and `class_login_session_id`. Storytime class accounts are not people or memberships. Student usernames pass `isStudentUsername` (USR-3). Each username attempt holds the fields of `DirectoryUsernameClaimRequest` (USR-9).
- Every scenario below has input data, an expected result in `expected.json`, and its rule ids.
- The rows that break REL-3, REL-5 or REL-6 on purpose (sc_40 to sc_43) are separate scenario-only rows. Each scenario has its own persons or its own pair of licences. No good-path scenario shares a person, a program row or a licence with them.
- A licence with status `expired` gives `licence_inactive`. `licence_out_of_term` applies only to a live licence whose dates exclude the day. So sc_05 expects `licence_inactive`, or its licence has status `active` with past dates. A scenario that a function decides uses the reasons of section 18.2: sc_15 and sc_16 expect `username_taken`. Scenario sc_30 follows USR-9.
- Every file parses as JSON, and every array parses with the 1.2 contracts. No test expects a parse failure.

| Id | Scenario | Expected | Rule ids |
|---|---|---|---|
| F-1 | Equal-looking local ids in two programs or schools map to two persons. | two `person_id` values | MOD-1, MOD-5 |
| F-2 | A student transfers from school A to school B on day D. | old membership ends D-1; old seat released; new membership from D | MEM-3 |
| F-3 | A licence ended yesterday. | denied | ACC-1, ACC-7 |
| F-4 | A teacher role is revoked. | teacher denied; students keep access | ACC-6 |
| F-5 | Two requests take the last seat. A third request meets a full licence. | one success, one `licence_full`; then `licence_full` | SEAT-2 |
| F-6 | A teacher with no seat opens a program. | allowed | SEAT-3, ACC-2 |
| F-7 | A new account has the same name and e-mail as a person and a different username. | refused, not merged, audit row | USR-2 |
| F-8 | A `code_only` session opens a page that needs `full`, a page of another class, and a page of another program. | denied each time | SES-5, SES-14 |
| F-9 | A school admin of school A reads school B. | no rows | MEM-1, PRV-8 |
| F-10 | A Storytime class account sends activity. | one class activity; no student row | DSH-7 |
| F-11 | A group of 3 students in the system area. | hidden | DSH-5 |
| F-12 | A missing feed and a feed with 0 rows. | missing shows "missing"; 0 rows shows 0 | DSH-3, DSH-12 |
| F-13 | A teacher is `TEACHER` in school A and `ADMIN` in school B. | the role follows the active school | ACC-5, MOD-6 |
| F-14 | Overlapping `TEACHER` and `ADMIN` rows; a revoked program row beside a live all-programs row. | `ADMIN`; the all-programs row applies | MEM-2, MEM-5 |

### 1.7 Failing tests for track 2 (the auth adapter)

**Deliverable:** Vitest files `packages/auth/src/__tests__/account-adapter/*.test.ts` on the branch, and `measure/tracks/directory_contract_20261207/red-tests.md`. In track 1 these tests are drafts. They are not proof of Red.

- Each test name starts with its rule id. Each of SES-1 to SES-7, SES-9, SES-13 and SES-16 has at least one test.
- The tests use a mocked database (`vi.fn()`, the pattern of `packages/domain/src/__tests__/mock-db.ts`). They need no Postgres and no secret. The four domain operations leave the adapter surface (section 6.1). Track 2 moves those draft calls and records the move.
- Today the tests fail because the module `packages/auth/src/account-adapter/index.ts` does not exist. A stub is production code, so track 1 adds none. A stub may live only in a test file, or it does not exist.
- Track 2 supplies the stub first. It makes the stub throw `NotImplemented`. Before any implementation, track 2 runs the suite and records each intended Red failure in `red-tests.md`: the test, the rule id, and the error. Track 2 fixes first any test that fails for another reason.
- Existing suites in `packages/auth` and `packages/api/src/routes/auth/__tests__/` still pass.
- The tests do not merge to master until track 2 turns them green.

Task 1.8 (spec review) needs a reviewer from a family other than the author. The author model is on line 3, the `Author model` line.

## 15. Risks and controls

| Risk | Control | Rule ids |
|---|---|---|
| The Primary move harms live users (failed sign-in, dead QR cards). | Primary last, same ids, two rehearsals on a production copy, a school break, 7 days of outbox replay, an eligibility check before a rollback. | SES-11, FAIL-3, STG-2, SEAT-6 |
| The instance runs out of connections. | Task 1.4 is a go or no-go gate. No-spend options first. Directory pool of 1 or 2. One validation per request. | SES-7, SES-9, FAIL-8 |
| A weak subdomain or the Squarespace apex receives or plants a learner session. | Clean DNS zone, no third-party host, the apex precondition with the PM as owner, short student sessions, staff keep host-only cookies. | SES-3, SES-8, SES-12 |
| Local copies drift from the directory. | One writer, a version per school, an idempotent sync in one snapshot under a lock, a daily count check with a retained-row rule. | SYN-1 to SYN-10 |
| The work collides with TypeScript 7, the Science demo freeze (2027-01-22), or the May 2027 programs. | Track 1 is documents only. The adapter lets a demo run in `local` mode. | SES-9 |
| Central student rows raise the privacy duty of the company. | Counts only, tenant scope, retention rule, deletion order, legal check before the school area opens. | DSH-1, PRV-1 to PRV-10 |
| Reports need directory ids before identity moves. | Track M mirrors ids and is verified before track 5. | MAP-1 to MAP-5 |

## 16. Open questions with defaults

Q1 to Q5 are in section 3. The questions below came from the code check and the review. Each default holds until the named person answers.

| # | Question | Default | Decided by |
|---|---|---|---|
| Q6 | How small is a hidden group in the system area? | Fewer than 5 students. | Decided by the PM 2026-12-10. |
| Q7 | Does the username check include Storytime usernames? | No, until the guardian phase. Storytime keeps its own username space. | Decided by the PM 2026-12-10. |
| Q8 | Who sets `term_key`, and what format? | Staff set it when they create the licence. Format: school year and term, for example `2026-T2`. | Decided by the PM 2026-12-10. |
| Q9 | Do Storytime and Games always count as English? | Yes. Confirm for each school contract. | Decided by the PM 2026-12-10. |
| Q10 | What is the directory database name and who creates it? | `school_directory`. Daniel creates it in track 3. | Decided by the PM 2026-12-10. |
| Q11 | Licence check asked by OD-5: can a licence add an existing account by username? | Not across programs today. `licenses` has no subject. `license_on_users` links a person to a licence inside one program database only. Memberships and seats solve it (ACC-1, ACC-2). | Decided by the PM 2026-12-10. |
| Q12 | Late limit of a feed, and school hours. | `late` after 3 school hours (decided by the PM 2026-12-10). School hours 07:00 to 17:00 Bangkok, Monday to Friday, and `missing` after 10 school hours: default until track 4 confirms. | PM (limit decided; hours and missing limit open) |
| Q13 | Should picture and QR sign-in become `code_only` on the shared cookie? | No. They keep `full`, as today. | Daniel |
| Q14 | May an operator link two accounts of one human across programs, for example a teacher in Primary and Reading? | Yes, only by an operator, with proof (the person signs in to both, or the school admin confirms in writing), and an audit row. Never automatic. | PM |
| Q15 | How long do `report_school_term` totals stay? | 5 years after the term end. | PM |
| Q16 | Does a retention or person deletion run need the owner gate each time? | Yes, each production run, until Daniel approves a standing rule. | Daniel |
| Q17 | Is the apex DNS change a public change that needs Daniel? | The PM decides. No zone work starts before that answer. | PM |
| Q18 | A spend decision on the instance tier or a managed pooler. | None now. It goes to Daniel only when a build track needs it and no no-spend option fits. | Daniel |
| Q19 | Who may call each writer? | Licence writers: `SYSTEM`. `assignSeat`, `releaseSeat`, `claimUsername`, `addMembership`, `removeMembership`: `SYSTEM` or a live `ADMIN` of the school. `transferPerson`: `SYSTEM` or a live `ADMIN` of both schools. | PM |
| Q20 | Does an equal e-mail address refuse a new account (sc_30, F-7)? | Yes, with `email_in_use`. A name never refuses. An operator links two accounts (Q14). | PM |
| Q21 | Does a program-scoped `TEACHER` or `ADMIN` row open the school area (ACC-8)? | Yes. The program key is ignored. DSH-6 still limits a teacher to the classes of the teacher. | PM |

## 17. Code facts and differences

Facts below come from the code on this branch (master at `e16d28b1b`). "Differs" means the plan or the old spec does not match the code.

| Fact (from the code) | Path | Plan or old spec | Result |
|---|---|---|---|
| The cookie is `session_token`, host-only, 7 days. `Secure` is set only in production. The student cookie policy (`expires` at end of day) applies only to Primary today, through the option `studentSessionPolicy`. | `packages/auth/src/server.ts`, `packages/api/src/routes/auth/login.ts:69-73` | Target `__Secure-ra_session` | Target is new. Section 6.1 widens the policy to all programs. |
| Reading reads `session_token` in `proxy.ts` and `lib/session.ts`. `middleware.ts` does not exist. | `apps/reading-advantage/proxy.ts:43` | Old spec and Fable plan name `middleware.ts` | Differs. |
| The Reading sign-up route answers 410. | `apps/reading-advantage/app/api/auth/signup/route.ts` | Fable plan: "a sign-up route exists" | Differs. OD-6 holds. |
| Student policy: 30 minutes idle, 17:00 Bangkok (a sign-in at or after 17:00 gets the next day), one device. Class codes last 6 hours, 7 days, or until 17:00. | `packages/auth/src/student-session-policy.ts:21-29`, `packages/domain/src/student-login/class-session.ts` | Same | Same. SES-15 states the boundaries. |
| `createSession` locks the user row for every role and caps live sessions at 10. The table keeps a nullable raw `token` column that the code never sets. Idle expiry is "more than" the limit. | `packages/auth/src/session.ts:72-99,207-216`, `packages/db/src/schema/users.ts` | Not stated | New: SES-2 drops the column. SES-15 reuses the behaviour. |
| Picture and QR sign-in create `full` sessions. Name-only sign-in creates `code_only`. | `picture-password.ts:150,185`, `card-token.ts:86` | Old plan: class code, picture and card create `code_only` | Differs. SES-10 and Q13. |
| Teacher e-mail is trimmed and lower-cased and used as the username. | `apps/primary-advantage/app/api/upload/csv/route.ts:297-312`, `upload/classes/route.ts:566,746` | FR-11, not re-checked | Verified. USR-7. |
| Student usernames: adjective, noun, two digits. | `packages/db/src/student-usernames.ts:38-62` | "two words and two digits" | Same. USR-3. |
| The enum has 7 roles, including the staff roles `SALES_REP`, `SALES_ADMIN`, `INTERN`. | `packages/auth/src/roles.ts` | "One global list" | Same. |
| `assertTenantAccess` returns with no school check for `ADMIN` and `SYSTEM`. A table `school_admins` also exists. | `packages/auth/src/tenant.ts`, `packages/db/src/schema/primary.ts` | "School admin" is scoped | Differs. MEM-1 scopes `ADMIN` by membership. Track 2 tests cover it. |
| A licence has no subject. Seats are `max_users` of active licences. Seats used are `STUDENT` users of the school. | `packages/db/src/schema/licenses.ts`, `packages/domain/src/licenses/usage.ts` | Same | Same. |
| `users.id` is a text primary key. `classrooms.teacher_id` is not null. Join tables have uuid `id` columns. | `packages/db/src/schema/users.ts:29`, `packages/db/src/schema/classrooms.ts:7-50` | Not stated | New: MOD-5, CLS-1, SYN-9. |
| 69 references to `users.id` in 21 schema files. | `packages/db/src/schema/` | Old spec says 67 | Differs. The Fable plan says 69. |
| The activity query takes the current school and the student role. The activity alert window is 30 days. | `packages/domain/src/primary-dashboards/activity.ts:102-125`, `school-rules.ts:5-10,56-63` | "This week" is 7 days | Differs. DSH-9, DSH-10. |
| The tenant registry classifies the main schema only. | `packages/domain/src/tenant-registry.ts`, `packages/domain/src/db-contract.ts:5,72` | Not stated | New: PRV-8. |
| The Accounts catalogue lists three apps: marketing, sales, codecamp. Workbooks has its own `__Host-` cookie and no catalogue row. | `apps/accounts/lib/server/application-catalogue.ts`, `apps/workbooks/proxy.ts:4` | "Five staff apps use Accounts" | Differs for the catalogue. How Accounting and Workbooks get roles: not verified. |
| Storytime has `family`, `class`, `teacher` accounts, no `school_id`, cookie `__Host-st_session` for 1 year. Progress is a flag in `localStorage`. | `packages/db/src/schema/storytime/index.ts`, `apps/storytime/lib/auth/cookie.ts`, `apps/storytime/lib/done.ts` | Same | Same. DSH-7 follows. |
| Primary dashboards share one activity rule, Bangkok days, and alert limits. They have no small-group rule. | `packages/domain/src/primary-dashboards/` | "Hide small groups" | New rule: DSH-5. |
| `AUTH_ACCOUNT_STORE` does not exist in production code. It occurs only in the new tests. | `packages/auth/src/__tests__/account-adapter/mode-selection.test.ts` | `local\|directory` | New: SES-9. |
| The default pool is 3 per process (`DATABASE_POOL_MAX`). The instance tier and its limit are not in the repository. | `packages/db/src/connection-options.ts` | "About 50", from the brief | Not verified. Task 1.4 reads it. `connection-count.md` at commit `7f0d036a8` sets the application budget at 42 (50 - 3 - 5). |
| `apps/` has no console, Math or Zhongwen app. `science-advantage` and `advantage-games` have no Dockerfile. | `apps/*/Dockerfile` | Plan lists them as programs | Task 1.3 records this. |
| The live DNS zone is on Google Cloud DNS. The apex answers from Squarespace. | `dns-records.md` | Old spec and deploy doc place the zone at Squarespace | Differs. Section 6.2. |
| The Astra plan keeps a separate Accounts session for each app. It links an employee who teaches to one person. It keeps pseudonymous events for 90 days. The merged plan chose one cookie, two accounts, and day facts for the term plus 1 year. | `auth-dashboards-plan-astra-20261204.md` | PM choice | The merged plan wins (Q2, USR-5, PRV-4). |

## 18. Annex: members of the ports

### 18.1 `DirectoryPort`

The auth adapter defines the port. A member that rejects makes the adapter fail closed (SES-7). No member returns a refusal reason: a missing row is null. Inputs are object types in `port.ts`, and outputs name a contract of `packages/types/src/directory/` where one exists. A password hash leaves the directory only in `findLoginSubject`. It never enters a log or an audit row (SES-2).

| Member | Input | Output | Rules |
|---|---|---|---|
| `transaction`, `lockPerson` | `(run)`, `{ personId }` | the result of `run` (a throw rolls back); void (`FOR UPDATE` on the `people` row) | SES-3, SES-14, LCK-1 |
| `findLoginSubject` | `{ canonical }` | `{ person: DirectoryPersonRow, credentials: [{ provider, password_hash, temporary_password_issued_at }] }` or null | SES-10 |
| `adoptLegacyCredential`, `replaceCredential` | `{ personId, passwordHash }` | void | section 6.1 |
| `resolveSignIn` | `{ personId, program, now }` | `{ role, schools: [{ school_id, version }], activeSchoolId, access: DirectoryAccessDecision or null }` | ACC-5, MEM-2 |
| `resolveStudentLogin` | `{ method, program, now, ... }` | `{ person, classLogin: DirectoryClassLoginSessionSummary or null }` or null | SES-10, SES-14 |
| `createSession` | `{ token_hash, person_id, expires_at, auth_strength, idle_timeout_seconds, origin_program, active_school_id, class_id, class_login_session_id, ip_address, user_agent }` | `{ id }` | SES-2, SES-14 |
| `countLiveSessions`, `deleteOtherSessions`, `deleteOldestSessions`, `deleteSessionByTokenHash`, `deleteSessionsByClassLogin`, `deleteExpiredSession` | `{ personId, now }`, `{ personId }`, `{ personId, keep }`, `{ tokenHash }`, `{ classLoginSessionId }`, `{ sessionId }` | a count, then void for each other member | SES-3, SES-4, SES-6, SES-14, SES-15 |
| `validateSession` | `{ tokenHash, program, now }` | `{ session: DirectorySessionSummary, person: DirectoryPersonSummary, role, liveMembershipForActiveSchool, access: DirectoryAccessDecision, schoolVersion, classLogin }` or null. One read, no write. | SES-7, SES-15 |
| `touchSession`, `setActiveSchool`, `getRateLimit`, `putRateLimit` | `{ sessionId, lastSeenAt }`, `{ sessionId, schoolId }`, `{ kind, identifier }`, `DirectoryLoginRateLimitRow` | void, void, the row or null, void | SES-15, ACC-5, SES-16 |

### 18.2 Domain operations and writers

All live in `packages/domain/src/directory/`, exported by `index.ts`. The writers sit in `licence-writers.ts` (`createLicence`, `changeLicence`), `membership-writers.ts` (`addMembership`, `removeMembership`) and `transfer.ts` (`transferPerson`). `checkAccess` makes one read: the person, the school, and the memberships, licences and seats of the person. It derives `DirectoryAccessInput`. That contract stays as the internal view of the pure function `directoryAccessDecision`, and the adapter never sends it. With no live row, the reason is `membership_revoked` or `membership_ended` from the latest row of the school, else `membership_missing`.

| Operation | Who may call (Q19) | Input contract | Output contract | Refusal reasons | Rules |
|---|---|---|---|---|---|
| `checkAccess` | the adapter | `DirectoryAccessRequest` | `DirectoryAccessDecision` | none; the decision holds the reason | ACC-1 to ACC-7, ACC-9 |
| `checkSchoolArea` | the console | `DirectorySchoolAreaRequest` | `DirectorySchoolAreaDecision` | `person_inactive`, `school_inactive`, `membership_missing`, `membership_ended`, `membership_revoked` | ACC-8 |
| `assignSeat` | school `ADMIN`, `SYSTEM` | `DirectorySeatRequest` | `DirectorySeatResult` or `DirectorySeatRefusal` | `person_not_a_student`, `licence_missing`, `licence_inactive`, `licence_out_of_term`, `seat_held`, `licence_full` | SEAT-1 to SEAT-5, REL-1, REL-2 |
| `releaseSeat` | school `ADMIN`, `SYSTEM` | `DirectorySeatReleaseRequest` | `DirectorySeatReleaseResult` or `DirectorySeatReleaseRefusal` | `seat_not_found` | SEAT-4 |
| `claimUsername` | school `ADMIN`, `SYSTEM`, the move | `DirectoryUsernameClaimRequest` | `DirectoryUsernameClaimResult` or `DirectoryUsernameClaimRefusal` | `username_empty`, `reserved_prefix`, `address_invalid`, `username_taken`, `email_in_use` | USR-1 to USR-9 |
| `createLicence` | `SYSTEM` | `DirectoryLicenceCreateRequest` | `DirectoryLicenceWriteResult` or `DirectoryLicenceRefusal` | `licence_term_exists`, `licence_overlap` | REL-3 |
| `changeLicence` | `SYSTEM` | `DirectoryLicenceChangeRequest` | the same | `licence_not_found`, `licence_overlap`, `seat_count_below_live_seats` | REL-3, REL-4 |
| `addMembership` | school `ADMIN`, `SYSTEM` | `DirectoryMembershipAddRequest` | `DirectoryMembershipAddResult` or `DirectoryMembershipAddRefusal` | `person_inactive`, `school_inactive`, `membership_overlap`, `student_in_two_schools`, `student_and_staff_overlap` | REL-5, REL-6, MEM-5 |
| `removeMembership` | school `ADMIN`, `SYSTEM` | `DirectoryMembershipRemoveRequest` | `DirectoryMembershipRemoveResult` or `DirectoryMembershipRemoveRefusal` | `membership_not_found`, `membership_not_live`, `program_not_in_membership` | MEM-6, SEAT-4 |
| `transferPerson` | `SYSTEM`, or `ADMIN` of both schools | `DirectoryTransferRequest` | `DirectoryTransferResult` or `DirectoryTransferRefusal` | the `addMembership` reasons, `membership_missing`, `owns_open_classes`, `seat_refused` (with the SEAT-2 refusal) | MEM-3, CLS-1 |
| `syncSchool`, `collectStudentDay`, `exportPerson`, `deletePerson` | the sync, the jobs, `SYSTEM` | contracts come with tracks 3 to 6 | | | SYN-4, DSH-2, PRV-6 |

Every writer takes `{ db, actor: DirectoryActor, input }` and takes the locks of LCK-1. A `SYSTEM` actor holds a `staff_id` and no `person_id`. A writer raises `schools.version` and writes an audit row (SYN-1). The name `transferPerson` replaces `transferStudent`, because MEM-3 covers a teacher too.

### 18.3 Tests that the writers need

The drafts of track 2 add these tests. They use a mocked database. Each name carries its rule id. Folder: `packages/domain/src/directory/__tests__/`.

| File | Cases | Rules |
|---|---|---|
| `licence-writers.test.ts` | Overlapping days are refused (sc_40). A second active licence of one school, subject and term is refused. A seat count below the live seats is refused. A cancel keeps its seats. | REL-3, REL-4 |
| `membership-writers.test.ts` | Overlapping rows of one person, school, program and role are refused (sc_41). A second live `STUDENT` school is refused (sc_42). A `STUDENT` row and an overlapping `TEACHER` row are refused (sc_43). A program removal ends an all-programs row at D minus 1 and adds the other programs from D. The last `STUDENT` row of a subject releases its seat. | REL-5, REL-6, MEM-5, MEM-6, SEAT-4 |
| `transfer.test.ts` | Old rows end at D minus 1, the old seat is released, new rows start at D (sc_09 to sc_11). A teacher with an open class is refused. One refused seat request fails the whole transfer and writes nothing. Both school versions rise. | MEM-3, CLS-1, SYN-1 |
| `school-area.test.ts` | A live `TEACHER` row opens the area with an ended licence. A revoked row, an ended row, and a student-only person do not. | ACC-8, DSH-6 |
| `usernames.test.ts` | The `it.todo` of sc_30 becomes a test: an equal e-mail is refused with `email_in_use`, an audit row exists, nothing merges. | USR-2, USR-9 |

## Revision record

Round 1 answers the spec review of base `1f1ac1f` (findings F1 to F24). Commit `72887bef5`, header `docs(measure): revise the directory spec after review`.

Connection figures aligned to `connection-count.md` at commit `7f0d036a8`.

Connection figures re-aligned to `connection-count.md` at commit `a55ff0cc5`.
Round 3: Red gaps closed, commit `cee5136d8`. Contracts: commit `89537eb3d`.

| Findings | Where this file closes them |
|---|---|
| F3, F24 | Task 1.7 (drafts, stub in track 2). The `Author model` line. The Primary-only cookie policy and `AUTH_ACCOUNT_STORE` in section 17. |
| F4 | SES-12, section 6.2, Q17: apex precondition, owner the PM, release check, zone location corrected. |
| F5, F10 | MOD-1, MOD-5, MOD-6, section 11.1 (MAP-1 to MAP-5): id cohort, id map, mirror, dependency list. |
| F6 | SYN-4 to SYN-10: join ids, role projection, retained rows, snapshot version, count predicate, tests. |
| F7, F8 | ACC-1 to ACC-8, REL-1 to REL-6, LCK-1, MEM-2, MEM-5, MEM-6, SEAT-2, boundary tests. |
| F9 | SES-10, SES-14, Q13: `code_only` scope and lifecycle; picture and QR keep `full`. |
| F11 | Section 13: stages, outbox, rollback eligibility, credential and roster reconciliation. |
| F12 | PRV-4 to PRV-6, PRV-9, PRV-10: term assignment, retention, deletion order and gate. |
| F13 | Section 6.1: modules and signatures. Domain operations leave the adapter. |
| F14 | USR-1 to USR-8: cited paths, normalisation, reserved prefixes, transition authority. |
| F15, F17 | FAIL-8 and task 1.4 (spec side). DSH-3 and Q12. |
| F18, F19, F21 | DSH-9 to DSH-13 and track 4. PRV-3 and PRV-8. SES-15 and SES-16. |
| F2, F20 | CON-1 to CON-3 and task 1.6 (spec side). |
| Red gaps 1 to 10 | Section 6.1 and section 18 (port members, request contracts, writers, tests). ACC-9 (reasons, staff term, inactive person or school). USR-2, USR-3, USR-9 (claim input, one `kind` vocabulary, sc_30, student format). Task 1.6 (conflict rows, expired licence). Q19 to Q21. |

Not closed here: F1 (the fixture follows the spec in a later round, PM decision 2026-12-10), F16 (`subject-map.md`), F22 (`dns-records.md`), F23 (`plan.md`). The acceptance lines of tasks 1.3, 1.5 and 1.6 state what those files must hold.
