# Reading cutover runbook (P5.7 draft)

Track: `reading_standard_base_20261126`. This file starts with the prerequisites and the rehearsed procedure.
The night schedule and the rollback steps are still to be written in P5.7.

## Prerequisites

- Migration 0054 needs a login that can `SET ROLE durable_job_audit_owner`. PM, 2026-12-03 05:30: 'production needs no
  new grant for migration 0054 (checked 05:35: reading-advantage-production has SET on durable_job_audit_owner). The
  production login has no membership in durable_job_queue_runtime, and 0052 does not need it.'
- The Cloud SQL role used for the load must own the target database. `pgcrypto` must already exist in it (the role
  cannot create extensions); the restore skips the extension entries.
- Production data stays untouched: the transform reads a restored copy, never `reading_advantage`.

## Procedure (rehearsed 2026-12-03, three steps)

1. Fresh export and local source. Dump the legacy database, start a local Postgres 17 container bound to 127.0.0.1,
   and load the dump into a database there. Filter the `GRANT`, `REVOKE` and `ALTER DEFAULT PRIVILEGES` lines that name
   production roles, then run the materialized view refresh tail. Compare the counts with the dump's own count file.
   Also filter `ALTER DEFAULT PRIVILEGES` lines, so one pass runs to the end and refreshes the views.
   Rehearsal time: 10 s for the whole load (dump of 112 MB, 1,966 users; 17 views populated).
2. Local transform. Create the target database in the same container (name `reading_advantage_cutover_rehearsal` or
   `reading_advantage_v2`, as the CLI allowlist requires), migrate 0000-0076 as the local superuser (3 s), and run
   `NODE_OPTIONS=--max-old-space-size=8192 SOURCE_DATABASE_URL=... TARGET_DATABASE_URL=... pnpm --filter @reading-advantage/db legacy-reading-transform`
   local to local (44 s for a full run: 30 tables written, verified). Keep the heap option on every run: the rerun reads
   the existing target rows and stopped with a Node out-of-memory error at the default heap (finding F-H). Run the idempotent rerun here (it must write nothing) and run the check list
   before any sign-in test, because a sign-in rehashes a bcrypt credential.
3. Restore into Cloud SQL. Empty the target (audit objects through `SET ROLE durable_job_audit_owner`, then `DROP OWNED
   BY` the load role; check that pgcrypto still works). `pg_dump -Fc --no-owner --no-privileges` the local target
   (117 MB, 11 s), then `pg_restore -j 4 --no-owner --role=<load role>` with the extension entries removed from the
   list, through the proxy (796 s including a lock wait; 0 errors). Then run the ownership and privilege step: grant
   `INSERT, SELECT` on the two audit tables to `durable_job_queue_runtime` and revoke from PUBLIC (grant `CREATE` on
   schema `public` to `durable_job_audit_owner` for the owner change, then revoke it), revoke `EXECUTE` from PUBLIC on
   the 9 reject and sync functions, and `ALTER ... OWNER TO durable_job_audit_owner` on the two audit tables and
   `durable_job_reject_audit_mutation()`. Compare owners and ACLs with the local target (the only differences were the
   Cloud SQL default ACL entry and the grantor name). Compare schema counts (tables, indexes, constraints, triggers,
   functions, enums, ledger rows). Run the repo `migrate` once: it must be a no-op (11 s).
4. Ownership step, then the checks on the Cloud copy: the P5.5 check list (see `rehearsal-p55.md`), then Google sign-in on reading-advantage.com.

Do not read the legacy source through the proxy row by row: a single long read-only transaction over the Cloud SQL
Auth Proxy failed with `CONNECTION_CLOSED` (article table 118 MB took 246 to 533 s per attempt, and resets happened).

## Open items before the cutover

- Findings F-A to F-E are fixed (Green `6c4d07024`) under three orchestrator defaults that the PM may reverse: duplicate
  ledger rows merge by summing (33 groups, 39 surplus rows in the rehearsal data), users with a license that has no
  license row get a null license (148 users), insights of users that are not in `users` are left out (115 rows).
- The rehearsal passed on the Cloud copy (P5.5): counts, XP, references, sign-in, MCQ, xp-logs, game completion. Google
  sign-in moves to the P5.7 smoke on reading-advantage.com.
- Cosmetic follow-ups are in `followups.md` (F-I). The production build, deploy plan, and the night schedule with the
  rollback steps are P5.6 and P5.7.

## Rehearsed timings (2026-12-03)

| Step | Local or Cloud | Time |
| --- | --- | --- |
| Legacy export (dump to a file) | Cloud SQL | about 6 min (file times of the rehearsal export) |
| Load into the local container, 17 views refreshed | local | 10 s |
| Migrate 0000-0076 | local | 3 s |
| `legacy-reading-transform` first run | local | 44 s |
| Idempotent rerun (heap 8 GB) | local | 20 s |
| Local checks | local | about 40 s |
| `pg_dump -Fc` (117 MB) | local | 11 s |
| Empty the Cloud target | Cloud | 8 s |
| `pg_restore -j 4` | Cloud through the proxy | 848 s |
| Ownership and privilege step | Cloud | 17 s |
| Repo `migrate` no-op | Cloud | 15 s |
| Cloud checks, readers, sign-in | Cloud | about 3 min |

Total estimate for the data steps, from a loaded legacy copy to a checked target: about 20 minutes. With the export
about 26 minutes. The restore is 70 percent of it and scales with the data volume; the rehearsal data is the production
copy of 2026-12-02, so the estimate stands unless the data grows a lot before the cutover. The estimate leaves out
the build and deploy of the app (P5.6), DNS or traffic switching, the Google sign-in smoke, and the rollback decision.
