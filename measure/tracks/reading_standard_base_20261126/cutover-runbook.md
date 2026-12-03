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
   Rehearsal time: load 28 s, tail 3 s (dump of 112 MB, 1,966 users).
2. Local transform. Create the target database in the same container (name `reading_advantage_cutover_rehearsal` or
   `reading_advantage_v2`, as the CLI allowlist requires), migrate 0000-0076 as the local superuser (3 s), and run
   `pnpm --filter @reading-advantage/db legacy-reading-transform` local to local (14 s up to the first fail-closed
   stop; about 25 s for a full run). Run the idempotent rerun here (it must write nothing) and run the check list
   before any sign-in test, because a sign-in rehashes a bcrypt credential.
3. Restore into Cloud SQL. Empty the target (audit objects through `SET ROLE durable_job_audit_owner`, then `DROP OWNED
   BY` the load role; check that pgcrypto still works). `pg_dump -Fc --no-owner --no-privileges` the local target
   (117 MB, 170 s), then `pg_restore -j 4 --no-owner --role=<load role>` with the extension entries removed from the
   list, through the proxy (796 s including a lock wait; 0 errors). Then run the ownership and privilege step: grant
   `INSERT, SELECT` on the two audit tables to `durable_job_queue_runtime` and revoke from PUBLIC (grant `CREATE` on
   schema `public` to `durable_job_audit_owner` for the owner change, then revoke it), revoke `EXECUTE` from PUBLIC on
   the 9 reject and sync functions, and `ALTER ... OWNER TO durable_job_audit_owner` on the two audit tables and
   `durable_job_reject_audit_mutation()`. Compare owners and ACLs with the local target (the only differences were the
   Cloud SQL default ACL entry and the grantor name). Compare schema counts (tables, indexes, constraints, triggers,
   functions, enums, ledger rows). Run the repo `migrate` once: it must be a no-op (11 s).
4. Checks on the Cloud copy: the P5.5 check list (see `rehearsal-p55.md`), then Google sign-in on reading-advantage.com.

Do not read the legacy source through the proxy row by row: a single long read-only transaction over the Cloud SQL
Auth Proxy failed with `CONNECTION_CLOSED` (article table 118 MB took 246 to 533 s per attempt, and resets happened).

## Open items before the cutover

- The real transform fails closed on four data findings (F-A to F-D in `rehearsal-p55.md`); they need a Red/Green round.
- The three decisions inside them: duplicate ledger rows (merge or keep first), users with an unknown license (keep or
  null), insights with an unknown user (drop or null).
