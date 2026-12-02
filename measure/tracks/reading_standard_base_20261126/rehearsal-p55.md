# P5.5 cutover rehearsal evidence

Track: `reading_standard_base_20261126`. Task: P5.5. Repo HEAD at start: `77b7bf496`.
Run date: 2026-12-03, 02:50 to 03:00 ICT (about 10 minutes of work).
Databases: legacy copy `reading_advantage_legacy_rehearsal` (read-only use so far), empty target
`reading_advantage_cutover_rehearsal`, login role `reading_rehearsal`, Cloud SQL Auth Proxy at
`127.0.0.1:15434`. Production `reading_advantage` was never touched. No password, URL with a password,
token, or personal value appears in this file. Real users appear only as counts.

## Status: BLOCKED at step 2 (migrate). Steps 3 to 6 not run. P5.5 stays `[~]`.

| Step | Result | Duration |
| --- | --- | --- |
| 1. Build `packages/db` and `packages/auth` | PASS (`tsc` exit 0, `dist` present) | 13 s |
| 2. Migrate the target 0000 to 0076 (`pnpm --filter @reading-advantage/db migrate`) | FAIL, exit 1, target rolled back to zero tables | 391 s |
| 3. Synthetic sign-in users in the legacy copy | not run (the target is not ready; the source stays at 1966 users) | - |
| 4. Transform | not run | - |
| 5. Check list | not run | - |
| 6. Idempotent rerun | not run | - |

Applied migrations: 0. Last applied migration: none. After the failure the target holds 0 public
tables and no `drizzle` schema (checked with a count query).

## Finding for the next round

- Error: PostgreSQL `42501`, routine `check_can_set_role`, message "must be able to SET ROLE
  durable_job_audit_owner".
- Statement: migration `drizzle/0054_chunky_dazzler.sql` line 29, `SET ROLE durable_job_audit_owner;`
  (four `SET ROLE` and `RESET ROLE` pairs in that file; no other migration uses `SET ROLE`).
- Cause: roles are cluster-wide. `durable_job_audit_owner` already exists on the instance (created by
  migration 0052 in production). The login `reading_rehearsal` is not a member of it, and it has no
  `CREATEROLE`. The role list on the instance shows `durable_job_audit_owner` granted with the SET option to
  `postgres`, `reading-advantage-production`, `sales_migration`, and `marketing_migration`.
- The repository's review path (`pnpm --filter @reading-advantage/db review-migrate`) rewrites those role
  names, but it only accepts the database `reading_advantage_demo_review` and the login
  `reading_review_runtime` (`review-role-rewrite.ts`), so it cannot run on the rehearsal database without a code change.
- Nothing was patched in the database or the repository.

## What the PM or an admin can do (one of)

1. As `postgres` (or `sales_migration`, which holds the admin option), run on the instance:
   `GRANT durable_job_audit_owner TO reading_rehearsal WITH SET TRUE;` Then rerun step 2. After the
   rehearsal, `REVOKE durable_job_audit_owner FROM reading_rehearsal;`. This grants no table rights; the
   role owns only the two durable-job audit tables of the rehearsal database.
2. Run the migration as `postgres` against the rehearsal database (the production deploy also needs a
   login that can `SET ROLE durable_job_audit_owner`, so this rehearses the real prerequisite).
3. Or ask for a code change so the review role rewrite accepts the rehearsal database (a Green task).

Also record for P5.6 and P5.7: the production migration login must be able to `SET ROLE
durable_job_audit_owner` (`reading-advantage-production` has the SET option), or migration 0054 fails the
same way.

## Proxy

The proxy is needed again after the grant. It is open until about 08:55 ICT; the remaining steps need about
60 to 90 minutes (migrate about 6.5 minutes, transform and checks longer).
