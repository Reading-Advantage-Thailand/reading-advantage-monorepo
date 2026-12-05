# P5.5 cutover rehearsal evidence

Track: `reading_standard_base_20261126`. Task: P5.5. Repo HEAD at start: `77b7bf496`.
Dates: 2026-12-03, 02:50 to 08:11 ICT (about 2 h 40 min of work after the PM grant at 05:30; about 45 min of
that was waiting for the shared heavy-run lock). Databases: Cloud SQL `reading_advantage_legacy_rehearsal`
(source copy, read only except 2 synthetic inserts), Cloud SQL `reading_advantage_cutover_rehearsal` (target),
login `reading_rehearsal`, proxy `127.0.0.1:15434`. Production `reading_advantage` and every other database were
never touched. No password, URL with a password, token, or real personal value is in this file; real users appear
only as counts. The dump stayed in `/home/daniebo/review-p48/p55/` and nothing from it is in the repo.

## Status: P5.5 passes. Every check passed on the Cloud rehearsal copy, and Google sign-in is MOVED to the P5.7 smoke.

Round 1 found four data findings in the real transform. Green `6c4d07024` fixed them (orchestrator decisions in the plan P5.5
Red line; the PM may reverse). Round 2 reran the rehearsal local to local with the real CLI. Round 3 (2026-12-03,
12:41 to 13:01 ICT, proxy reopened by the PM at 12:38) restored the real-CLI dump into the Cloud target and ran the checks
there. Ownership step done: the audit objects are owned by `durable_job_audit_owner` on the Cloud copy.

## Round 3: Cloud restore and checks

| Step | Result | Time |
| --- | --- | --- |
| Empty the Cloud target (audit objects through `SET ROLE durable_job_audit_owner`, then `DROP OWNED BY reading_rehearsal`) | PASS: 0 tables, 0 extra schemas, pgcrypto present | 8 s |
| `pg_restore -j 4 --no-owner --role=reading_rehearsal` of `target-local.dump` (116,908,902 bytes, real-CLI dump taken before any sign-in), extension entries removed | PASS: 0 errors, log clean | 848 s |
| Ownership and privilege step | PASS: audit tables and `durable_job_reject_audit_mutation()` owned by `durable_job_audit_owner`; `INSERT, SELECT` for `durable_job_queue_runtime`; `EXECUTE` revoked from PUBLIC on the 9 reject and sync functions | 17 s |
| Owners and ACLs versus the local reference | PASS: the only differences are the grantor label of the 9 function ACLs (`postgres` locally, `reading_rehearsal` on Cloud) and the Cloud SQL default entry `cloudsqlsuperuser` on schema `public`; the audit objects match | 1 s |
| Schema shape | PASS: 164 tables, 404 indexes, 645 constraints; drizzle journal 77 rows (max id 77) | 1 s |
| Repo `migrate` on the Cloud copy | PASS: no-op, ledger stays 77 | 15 s |
| Cloud checks (below), counts and XP and references | all PASS | 58 s |
| Cloud reader checks (MCQ, xp-logs, game) | all PASS | 39 s |
| Sign-in checks on the Cloud copy, last | PASS | 56 s |

Cloud checks (identical to the local results of round 2):

| Check | Result | Detail |
| --- | --- | --- |
| Row counts per table (34 tables) | PASS | equal except the stated differences: `schools` +2, `xp_logs` -39, `ai_insights` -115; `accounts` 176; `game_completions` 27 |
| `users.xp` equals the legacy value, per user | PASS | 1,968 users, 0 differences |
| Per-user ledger sum equals the legacy ledger sum | PASS | 467 users, 0 differences |
| `user_activity.xp_earned` per user | PASS | 478 users, 0 differences |
| `users.license_id` nulls | PASS | 257 null = 109 legacy + 148 missing-license users |
| Classes per teacher, students per class, questions per article | PASS | 0 differences each |
| F11 | PASS | 10 chapter-shaped values (all `CHAPTER_READ`), 0 unresolved; 0 in `xp_logs` |
| MCQ answer history and `correct_answer` | PASS | 128 activities resolve; 156,092 questions, 0 mismatches |
| xp-logs reader | PASS | by id 217, by target 6,942, unresolved 387 (same as local) |
| Game completion | PASS | 27 rows, 9 game ids, XP 337, leaderboard row present |
| Password sign-in, plain-text and bcrypt synthetic users (email), wrong password, username | PASS | 200 with a session cookie; wrong password 401; bcrypt rehashed to Argon2id on Cloud |
| Google sign-in | MOVED | to the P5.7 cutover smoke on reading-advantage.com |

Cloud timings for the cutover estimate: empty 8 s, restore 848 s, ownership 17 s, no-op migrate 15 s, checks about 2 minutes,
sign-in 1 minute. With the local steps of round 2 (load 10 s, migrate 3 s, CLI 44 s, dump 11 s) the rehearsed chain from a
loaded legacy copy to a checked Cloud target is about 20 minutes. The legacy export is not part of that (about 6 minutes
in the rehearsal, from the file times of the export). The restore is the long step and grows with the data size.

The PM revokes the rehearsal grant now (`~/review-p48/p55/grant.sh revoke`).

## Round 2: real CLI, local to local (2026-12-03, 10:08 to 10:20 ICT)

| Step | Result | Time |
| --- | --- | --- |
| Local Postgres 17.12 container `p55-local` on 127.0.0.1:55447 | started, databases `reading_advantage_legacy_local` and `reading_advantage_cutover_rehearsal` | few seconds |
| Load of the dump (one pass, incl. the 17 materialized views) | PASS: users 1966, XPLogs 7585, MCQ 156092, article 15766, UserActivity 10044 equal to `legacy-rehearsal-counts.txt`; 17 of 17 views populated | 10 s |
| Two synthetic users into the LOCAL source only | inserted (source then holds 1,968 users) | 1 s |
| Local migrate 0000-0076 | PASS: 77 applied, 164 tables | 3 s |
| Real `legacy-reading-transform`, first run | PASS, exit 0: 30 tables written, `verified: table counts and invariants` | 44 s |
| Idempotent rerun of the real CLI (before any sign-in) | PASS, exit 0: 0 tables written, 30 already present, verified. It needed `NODE_OPTIONS=--max-old-space-size=8192`: with the default heap the rerun stopped with a Node out-of-memory error after 26 s (finding F-H) | 20 s |
| Local checks (below) | all PASS | about 40 s |
| Sign-in checks (after the dump) | PASS | 3 s |
| `pg_dump -Fc --no-owner --no-privileges` of the local target | PASS: `/home/daniebo/review-p48/p55/target-local.dump`, 116,908,902 bytes (111.5 MiB), 1,054 restore entries without the extension entries (`restore-list-noext.txt`) | 11 s |

Expected differences the run reported (counts only, no user data): merged duplicate `xp_logs` rows: 33 groups, 39 surplus rows;
`users.license_id` set to null for 148 users (141 users with an empty license id, and 1, 3 and 3 users on three license ids
with no license row); `ai_insights` excluded 115 rows (the user is not in `users`).

Round 2 checks (local copy; the code is the real CLI):

| Check | Result | Detail |
| --- | --- | --- |
| Row counts per table (34 tables) | PASS | all equal except the stated filters: `schools` +2 (reserved school, migration-seeded school), `xp_logs` -39 (merge), `ai_insights` -115 (exclusion). `accounts` 176 = 50 + 126 credential accounts. `game_completions` 27 = `game_rankings` 27 |
| `users.xp` equals the legacy value, per user | PASS | 1,968 users, 0 differences |
| Sum of `xp_logs` per user equals the legacy ledger sum | PASS | 467 users, 0 differences; the merge keeps the sums (total ledger 29,402,693) |
| Sum of `user_activity.xp_earned` per user equals the ledger sums matched by activity | PASS | 478 users, 0 differences |
| `users.license_id` | PASS | null for the 109 legacy nulls plus 148 missing-license users (257); no non-null license without a row |
| Classes per teacher, students per class, questions per article | PASS | 0 differences each |
| F11 chapter-shaped references that name no mapped story | PASS | 10 shaped values (all `CHAPTER_READ`), 0 unresolved; 0 in `xp_logs.activity_id`; no SA or LA history of that shape exists |
| Sign-in, migrated plain-text user and migrated bcrypt user (email), wrong password, username | PASS | status 200 with a session cookie; wrong password 401; the bcrypt credential is rehashed to Argon2id |
| MCQ answer history and `correct_answer` | PASS | 128 activities resolve in both copies; 156,092 questions, 0 mismatches |
| xp-logs reader (id, then type and target) | PASS | by id 217, by target 6,942, unresolved 387 in both copies |
| Game completion | PASS | 27 rows, 9 current game ids, XP 337; the leaderboard query returns a row |
| Google sign-in | MOVED | to the P5.7 cutover smoke (PM default) |

New findings: F-H, the CLI needs a larger Node heap for a rerun (the first run fits the default heap, the rerun reads all
existing target rows and needs about 8 GB; the run command must set `NODE_OPTIONS=--max-old-space-size=8192`; streaming
would remove the need). F-I, cosmetic: 141 users carry an empty-string license id; the report line shows it with a blank id.

Expected Cloud restore (the measured value is in round 3): `pg_restore -j 4` 796 s last time (it included a heavy-run lock wait;
plan on 13 to 15 minutes), plus the empty step 7 s, the ownership and privilege step under 1 s, the Cloud checks about 35 s
and the no-op migrate 11 s: about 15 minutes in total, up to 25 minutes if the lock is busy. The Cloud copy then needs the
sign-in checks again (a Cloud rehash changes only the Cloud copy).

## Round 1 (history)

## Steps and timings

| Step | Result | Time |
| --- | --- | --- |
| Build `packages/db` and `packages/auth` | PASS | 13 s |
| Cloud migrate 0000-0076, repo migrations unchanged, as `reading_rehearsal` with SET on `durable_job_audit_owner` (PM grant 05:30) | PASS: 77 applied, last `0076_xp_ledger_activity_type_key`, 164 public tables, audit tables owned by `durable_job_audit_owner`, pgcrypto kept | 415 s |
| Cloud migrate from a scratch copy without `SET ROLE` (orchestrator interim plan, before the grant arrived) | ran once, then discarded: the target was reset (`DROP OWNED BY reading_rehearsal`, pgcrypto checked) before the real migrate. Not part of the final state | 394 s |
| Cloud transform, CLI against Cloud source | FAIL twice: `CONNECTION_CLOSED` after about 590 s, then the heavy-run watchdog stopped an idle job. The proxy resets long reads (article table 118 MB took 246 to 533 s per attempt with retries, MCQ 110 MB 326 to 635 s). A paged, retrying reader loaded the source in 855 s | - |
| Local Postgres 17.12 container `p55-local` (127.0.0.1, own port), load of the dump | PASS: counts match `legacy-rehearsal-counts.txt` (users 1966, XPLogs 7585, MCQ 156092, article 15766, UserActivity 10044) | 28 s |
| Local matview tail (17 materialized views) | PASS, all populated (the dump's `ALTER DEFAULT PRIVILEGES` line for the production role is filtered with the GRANT lines) | 3 s |
| Local migrate 0000-0076 as superuser | PASS: 77 applied, 164 tables, audit tables owned by `durable_job_audit_owner` | 3 s |
| Real CLI `legacy-reading-transform`, local to local (first use of the real connection wiring) | reads and maps 23 tables, then fails closed (finding F-A), exit 1, 0 rows written | 14 s |
| Exploratory transform, local to local (four relaxations) | PASS: 30 tables written, pre-commit verification passed | about 25 s |
| Idempotent rerun of the exploratory transform | PASS: 0 tables written, 30 tables already present, verification passed, exit 0 (this must run before any sign-in test: a sign-in rehashes a bcrypt credential, which the rerun check rightly reports as divergent afterwards) | about 25 s |
| `pg_dump -Fc` of the local target (117 MB) | PASS | 170 s (includes lock wait) |
| Empty the Cloud target (audit objects through `SET ROLE durable_job_audit_owner`, then `DROP OWNED BY reading_rehearsal`) | PASS: 0 tables, pgcrypto present and working | 7 s |
| `pg_restore -j 4 --no-owner --role=reading_rehearsal`, extension entries skipped, through the proxy | PASS: 0 errors | 796 s (includes lock wait) |
| Ownership and privilege step on the Cloud copy | PASS: audit tables and the audit function owned by `durable_job_audit_owner`, `INSERT, SELECT` for `durable_job_queue_runtime`, `EXECUTE` revoked from PUBLIC on the 9 reject functions | under 1 s |
| Schema comparison local versus Cloud | PASS: 164 tables, 404 indexes, 645 constraints, 12 triggers, 12 functions, 21 enums, ledger 77 rows, all equal | 1 s |
| Repo `migrate` on the restored Cloud copy | PASS: no-op, ledger stays 77 | 11 s |

## Findings of round 1 (closed by Green `6c4d07024`, decisions per the plan P5.5 Red line)

- F-A (blocks the real transform). 182 xp ledger rows (`MC_QUESTION` 76, `SA_QUESTION` 75, `LA_QUESTION` 31) carry a
  story id as `activity_id`, the raw target the story question readers write. The ledger precedence rule fails closed
  on them because stories are not among the tables of a question type. Stories must be accepted for the three
  question types.
- F-B. 148 users point at 4 license ids that have no `licenses` row. `users.license_id` has no foreign key. The runner
  rejects this (F3 rule). A decision is needed: keep the text, or set null. The exploratory copy skipped the check.
- F-C. The ledger holds 33 duplicate groups on (user, activity, type): 72 rows, 39 surplus rows, surplus XP 189,178.
  The target unique key `xp_logs_user_activity_unique` refuses them (`23505`, rolled back). A decision is needed:
  merge by summing, or keep the first row. The exploratory copy kept the first row. `users.xp` is stored separately
  and is not changed by either choice.
- F-D. 115 of 367 `ai_insights` rows name a `user_id` that is not in `users`; the target has a foreign key on it
  (`23503`). The same table has 25 classroom and 41 license references without a parent (no foreign key). A decision
  is needed: drop, or set null. The exploratory copy dropped the 115 rows.
- F-E (CLI). A database error that Drizzle wraps shows `code=none`: the PostgreSQL code sits on `error.cause`. The CLI
  should print `cause.code`, `table_name` and `constraint_name`.
- F-F (CLI and procedure). Reading the source through the Cloud SQL proxy in one long read-only transaction fails. The
  PM procedure (local to local, then restore) avoids it. A paged reader would still help.
- F-G (baseline, not a defect). In the legacy data `users.xp` and the ledger disagree: total `users.xp` 60,551,243
  against ledger 29,220,634 (after the stated duplicate drop); `users.xp` equals the ledger sum for 1,539 of 1,968
  users. The transform keeps `users.xp` equal to the legacy value for every user, as required. The plan wording
  "users.xp = sum xp_logs" cannot hold for the legacy data.

## Check list (exploratory copy; local and Cloud copies give the same result)

| Check | Result | Detail |
| --- | --- | --- |
| Row counts per table, source versus target (34 tables) | PASS | all equal. Stated differences: `schools` +2 (reserved school and the migration-seeded school), `xp_logs` -39 (duplicates, F-C), `ai_insights` -115 (F-D). `accounts` 176 = 50 legacy + 126 credential accounts for users with a password. `game_completions` 27 = `game_rankings` 27. Excluded by design: `sessions`, `_prisma_migrations` |
| `users.xp` equals the legacy value, per user | PASS | 1,968 users (1,966 legacy + 2 synthetic), 0 differences |
| Sum of `xp_logs` per user equals the legacy ledger sum | PASS | 467 users with a ledger, 0 differences (after F-C) |
| Sum of `user_activity.xp_earned` per user equals the ledger sums matched by activity | PASS | 478 users with activity, 0 differences |
| Classes per teacher | PASS | 0 differences |
| Students per class | PASS | 0 differences |
| Questions per article (MCQ, SAQ, LAQ) | PASS | 0 differences |
| F11: chapter-shaped references that name no mapped story | PASS | 10 chapter-shaped `user_activity.target_id` values (all `CHAPTER_READ`), 0 unresolved; 0 in `xp_logs.activity_id`. No chapter-shaped SA or LA reference exists in this data, so there was no SA or LA history of that shape to open |
| Email and password sign-in, migrated plain-text user | PASS | through the shared login handler (`packages/api`) against the target: status 200 with a session cookie; wrong password 401; sign-in by username 200 |
| Email and password sign-in, migrated bcrypt user | PASS | 200 with a session cookie; wrong password 401; the credential is rehashed to Argon2id afterwards |
| MCQ answer history | PASS | 128 MC activities found by `details.articleId` in both copies, articles and questions resolve; `correct_answer` index equals the stored answer for 156,092 questions |
| xp-logs reader (activity id, then type and target) | PASS | by id 217, by target 6,942, unresolved 387 in both copies |
| Game completion | PASS | 27 rows in 9 current game ids, XP 337, equal to the rankings; the leaderboard query returns a row for a migrated user |
| Idempotent rerun | PASS | 0 tables written (exploratory copy) |
| Google sign-in | MOVED | per the PM default: Google rejects an unregistered redirect URI on localhost, so this item moves to the P5.7 cutover smoke on reading-advantage.com |

Method note for the app checks: the sign-in checks call the repo's shared login handler directly with the target
database; the MCQ, xp-logs and game checks replay the reader lookups of `question-controller`, `user-controller`
and the domain leaderboard query in SQL and compare legacy with target. The HTTP routes and the full app were not
started. The synthetic users (`rehearsal-plain@example.invalid`, `rehearsal-bcrypt@example.invalid`) exist in both
legacy copies; their passwords are only in a mode-600 file under `/home/daniebo/review-p48/p55/`.

## What differs between the local and the Cloud copy

- Nothing in row data or schema (checks identical, schema counts equal).
- Cloud `public` schema has the extra ACL entry `cloudsqlsuperuser=UC` (a Cloud SQL default).
- Function ACL grantors read `postgres` locally and `reading_rehearsal` on Cloud (the migrating login); the model
  (owner only, no PUBLIC execute) is the same.
- pgcrypto is owned by `pm_review_admin` on Cloud and was kept; the restore skipped the extension entries.

## Rehearsal-only deviation: audit-owner role

The migration into the Cloud target ran unchanged after the PM grant (SET on `durable_job_audit_owner`, INHERIT
false, the same grant `reading-advantage-production` holds), so the audit tables were owned by `durable_job_audit_owner`
in the first Cloud migrate. The interim scratch-copy migration (audit objects owned by `reading_rehearsal`) ran once
and was discarded; it is not in the final state. The final Cloud state came from the dump restore plus the
ownership and privilege step, which gives the same owners and ACLs as the local migrate. The PM revokes the
rehearsal grant when P5.5 ends (`~/review-p48/p55/grant.sh revoke`).

## Cleanup

Round 2: the local container was removed again (`docker rm -f p55-local`, own container only; none remain) and the local superuser password file was deleted. The dump of the transformed target (`target-local.dump`) stays in `/home/daniebo/review-p48/p55/` for the Cloud restore (not in the repo).

Round 1: the local container `p55-local` was removed (`docker rm -f p55-local`, own container only). The local row cache, the
local dump of the transformed target, and the local superuser password file were deleted. The exploratory code copy,
the logs, and the helper scripts stay in `/home/daniebo/review-p48/p55/` (no dump content). No second proxy was started and no
`gcloud` was run.
