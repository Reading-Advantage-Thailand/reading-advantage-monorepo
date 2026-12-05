# Review-DB migration without the production audit-owner role

Track: `reading_standard_base_20261126`. Task: P4.8a. Phase: P4.
PM order: 2026-12-02. Design owner: the orchestrator.

## 1. The failure

The review migration job fails with `PostgresError 42501`, `must be able to SET ROLE "durable_job_audit_owner"`.
The run is `reading-advantage-review-db-migrate-d6l8p`.

The review login is `reading_review_runtime`. It is `NOSUPERUSER`, `NOCREATEDB`, and `NOCREATEROLE`.
It owns the database `reading_advantage_demo_review`.

The review login must never join `durable_job_audit_owner`.
That role is instance-wide. It owns objects that production uses.
`PUBLIC` has `CONNECT` on the instance databases by default.
A membership grant would let the review login act with production object ownership.

## 2. Repository evidence

### 2.1 Migration 0052 creates both roles and sets ownership

`packages/db/drizzle/0052_durable_jobs.sql`:

- Lines 179-190 create `durable_job_audit_owner` and `durable_job_queue_runtime` when absent.
  Both roles are `NOLOGIN` and `NOINHERIT`.
- Lines 192-212 raise an exception when either role has any elevated attribute.
  The check reads `rolsuper`, `rolcreatedb`, `rolcreaterole`, `rolcanlogin`, `rolreplication`, `rolbypassrls`, and `rolinherit`.
- Lines 214-217 revoke table privileges from `PUBLIC` and grant `INSERT, SELECT` to `durable_job_queue_runtime`.
- Lines 244-245 grant `CREATE` on schema `public` to `durable_job_audit_owner`.
- Lines 247-249 set `OWNER TO durable_job_audit_owner` on two tables and one function.
- Line 251 revokes `CREATE` on schema `public` from `durable_job_audit_owner`.

The exception in section 1 comes from `0054_chunky_dazzler.sql`.
That file runs `SET ROLE durable_job_audit_owner` four times.
The `SET ROLE` statements are at lines 29, 40, 56, and 67.
Each block ends with `RESET ROLE` at lines 34, 45, 61, and 72.

### 2.2 Every occurrence in `packages/db/drizzle`

`grep -rn "durable_job_audit_owner\|durable_job_queue_runtime" packages/db/drizzle` reports:

| File | Line | Identifier |
| --- | ---: | --- |
| `0052_durable_jobs.sql` | 181 | `durable_job_audit_owner` |
| `0052_durable_jobs.sql` | 182 | `durable_job_audit_owner` |
| `0052_durable_jobs.sql` | 183 | `durable_job_audit_owner` |
| `0052_durable_jobs.sql` | 185 | `durable_job_queue_runtime` |
| `0052_durable_jobs.sql` | 186 | `durable_job_queue_runtime` |
| `0052_durable_jobs.sql` | 187 | `durable_job_queue_runtime` |
| `0052_durable_jobs.sql` | 197 | both names |
| `0052_durable_jobs.sql` | 216 | `durable_job_queue_runtime` |
| `0052_durable_jobs.sql` | 217 | `durable_job_queue_runtime` |
| `0052_durable_jobs.sql` | 245 | `durable_job_audit_owner` |
| `0052_durable_jobs.sql` | 247 | `durable_job_audit_owner` |
| `0052_durable_jobs.sql` | 248 | `durable_job_audit_owner` |
| `0052_durable_jobs.sql` | 249 | `durable_job_audit_owner` |
| `0052_durable_jobs.sql` | 251 | `durable_job_audit_owner` |
| `0054_chunky_dazzler.sql` | 29 | `durable_job_audit_owner` |
| `0054_chunky_dazzler.sql` | 40 | `durable_job_audit_owner` |
| `0054_chunky_dazzler.sql` | 56 | `durable_job_audit_owner` |
| `0054_chunky_dazzler.sql` | 67 | `durable_job_audit_owner` |

No other file under `packages/db/drizzle` holds either name.
The count of `durable_job_audit_owner` occurrences is 13.
Nine occurrences are in 0052. Four occurrences are in 0054.

### 2.3 Does the migrate path hash the SQL files?

Yes. The migrate path hashes the exact bytes of each SQL file.

- `packages/db/src/migration-files.ts:177-195` reads each journal tag and its SQL file.
  Line 191 computes `sha256` over the file text.
- `packages/db/src/migration.ts:110-166` validates the ledger before it applies migrations.
  Lines 136-145 compare the stored hash with the committed hash.
  The comparison applies only to timestamps at or above `HASH_VALIDATION_FLOOR`.
  `HASH_VALIDATION_FLOOR` is `1779120003000` (`migration.ts:19`).
- The journal stamps for the two files are `1786685217468` for 0052 and `1787388964938` for 0054.
  Both stamps are above the floor, so the hash comparison applies to both files.

The failure mode is bounded. A fresh review database has no ledger rows.
The first run inserts the hash of the copied file. A re-run of the same job reads the same copied hash and passes.
A later migrate from the repository copy against the same review database fails closed with `Migration ledger hash mismatch`.

### 2.4 Does the review job run a doctor hash check?

No. The review job command is `migrate` then `db:seed:small` then `db:seed:demo` (`measure/tracks/reading_standard_base_20261126/review-deploy.md:631`).
The job does not run `pnpm --filter @reading-advantage/db doctor`.
The doctor script exists. `packages/db/scripts/migration-ledger-doctor.ts:106-110` hashes the local `packages/db/drizzle` files.
Lines 399-405 fail a required-tag gate when the ledger hash differs from that local hash.
`DRIZZLE_DIR` is fixed to `packages/db/drizzle` (`migration-ledger-doctor.ts:16`). It has no folder override.

Therefore: the review job does not hash the migration files today.
If a doctor step is added later, it must run against the rewritten copy.
Otherwise it reports a false mismatch for 0052 and 0054.
This is open point O1.

## 3. Chosen design: Option R

Leave the repository SQL untouched. The repository files stay byte-identical.
The review migrate image prepares a rewritten copy at job start.

The steps are:

1. Copy `packages/db/drizzle` to a scratch directory.
2. Rewrite the identifier `durable_job_audit_owner` to the review role name in the copy only.
   The default name is `review_audit_owner`.
   The value comes from an environment variable.
3. Run the migrator on the rewritten copy.
4. Delete the scratch directory.

The PM's review-DB setup creates the review-only role. The review login has no `CREATEROLE`.
The setup runs as the approved admin. It runs these statements:

```sql
CREATE ROLE review_audit_owner NOLOGIN NOINHERIT;
GRANT review_audit_owner TO reading_review_runtime WITH INHERIT FALSE, SET TRUE;
```

`INHERIT FALSE` keeps the review login from holding the audit-owner privileges by default.
`SET TRUE` lets the login run `SET ROLE` and `RESET ROLE` in 0054.
Migration 0052 then finds the role. The `IF NOT EXISTS` branch skips `CREATE ROLE`.
The unprivileged check at 0052:192-212 passes, because the role is `NOLOGIN` and `NOINHERIT`.
The `CREATE` grant, the three `OWNER TO` statements, and the `REVOKE` all apply to `review_audit_owner`.
The four `SET ROLE` statements in 0054 switch to `review_audit_owner` and back.
The `durable_job_queue_runtime` role is not touched by this rewrite. See O2.

### 3.1 Rewrite rules

The rewrite must be exact-token.
It must match the full identifier and reject a partial match.
It must fail closed in three cases:

- The production name still appears in the copied file after the rewrite.
- The number of replacements differs from the expected count.
- The target name equals any production role name.

The expected count comes from the actual copy. The value 13 is a guard, not a constant to trust.
The forbidden target names are `durable_job_audit_owner` and `durable_job_queue_runtime`.
Add every other production role name from the instance to the forbidden list.

The rewrite must write the copy only. A check must prove the repository files are unchanged.
Use `git diff --quiet -- packages/db/drizzle` or a byte compare against the image source.

### 3.2 Rejected options

- Option M: edit 0052 and 0054 to read a session setting.
  Rejected. It changes applied migrations and risks the fail-closed ledger.
- Option G: grant `durable_job_audit_owner` to the review login.
  Forbidden. The role is instance-wide and owns production objects.
- Skip `SET ROLE` when the role is missing.
  It does not help. The role exists instance-wide, so the branch never runs.

## 4. Read-only PM preflight: PUBLIC CONNECT

Run this block as the approved admin. It reads state only.
It lists each database and whether `PUBLIC` holds `CONNECT`.

```sql
SELECT datname,
       datacl,
       has_database_privilege('public', datname, 'CONNECT') AS public_can_connect
  FROM pg_database
 WHERE datistemplate = false
 ORDER BY datname;

SELECT d.datname,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,
       a.privilege_type
  FROM pg_database d
  CROSS JOIN LATERAL aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
 WHERE a.privilege_type = 'CONNECT'
 ORDER BY d.datname, grantee;
```

A `datacl` value of `NULL` means the default ACL applies. The default grants `CONNECT` to `PUBLIC`.
So a `NULL` row is the open case.

## 5. PM-decision item: revoke PUBLIC CONNECT

This is a production change. It is not a step of P4.8a.
The PM decides. Daniel holds the decision for any production change.

Proposed statement, one database at a time:

```sql
REVOKE CONNECT ON DATABASE reading_advantage FROM PUBLIC;
```

Rollback:

```sql
GRANT CONNECT ON DATABASE reading_advantage TO PUBLIC;
```

Before the revoke, grant `CONNECT` explicitly to every app role that must connect.
A revoke without those grants blocks those logins.
The Option R design does not depend on this revoke. It works with `PUBLIC CONNECT` open.

## 6. Runbook bugs to fix in Green

`measure/tracks/reading_standard_base_20261126/review-deploy.md` holds three bugs:

1. The job service account is read from the wrong object.
   The v1 `serviceAccountName` sits on the nested task spec (`task`), not on `tplspec`.
   Lines 682 and 685 read `tplspec.get("serviceAccountName")`.
   The correct read is `task.get("serviceAccountName")`.
2. The `DATABASE_URL` secret binding shape is wrong at line 691.
   Cloud Run uses `env[].valueFrom.secretKeyRef.name`.
   The runbook checks `valueFrom.secretRef.secretKeyRef`.
   The assertion can never match the real job config.
3. `FULL_CONNECTION` is not set before section 6.3.
   Section 0 sets it in one shell (line 77). Sections 2.3 and 2.4 set it again.
   Section 6.3 uses it at line 630. A new shell has it unset.
   `set -u` then aborts, or the guard builds `/cloudsql/` with an empty value.
   Section 6.3 must set and export `FULL_CONNECTION` before the guard.

The runbook also derives the service account as `${SERVICE}-cloud-run`. The PM built a different name. See section 7.

## 7. PM-built names

| Item | Value |
| --- | --- |
| Service account | `reading-review-run` |
| Review database | `reading_advantage_demo_review` |
| Review login | `reading_review_runtime` |
| Migration job | `reading-advantage-review-db-migrate` |
| Database URL secret | `reading-review-database-url` |
| Base URL secret | `reading-review-next-public-base-url` |
| Project | `primary-advantage` |
| Region | `asia-southeast1` |

The runbook must use these names. It currently derives `reading-advantage-review-cloud-run`.

## 8. Open points for Red

- O1: No migration-folder override exists.
  `packages/db/scripts/migrate.ts:4-21` passes no folder. `packages/db/src/migration.ts:174-179` accepts `migrationsFolder`.
  `DRIZZLE_DIR` in the doctor is fixed at `packages/db/scripts/migration-ledger-doctor.ts:16`.
  Green must add a path override or a review wrapper that calls `migrateProductDatabase` with `migrationsFolder`.
  Red must test the override and the rewritten-copy path.
- O2: `durable_job_queue_runtime` also appears in 0052 (lines 185-187, 197, 216-217).
  The review login lacks `CREATEROLE`. If that role is absent at run time, `CREATE ROLE` fails with 42501.
  Production normally holds the role, so `IF NOT EXISTS` skips the create.
  Do not depend on that. Either rewrite this name too, with `review_queue_runtime` created by the PM setup, or prove the role exists before the job.
  Red must cover the absent-role case.
- O3: The ledger records the rewritten hash for 0052 and 0054 in the review DB only.
  A later repository-copy migrate or doctor against the review DB fails closed with a hash mismatch.
  This is acceptable for a disposable review DB. Record it in the runbook.
  If a doctor step is added to the review job, it must run against the rewritten copy.
- O4: The exact replacement count is 13 today. Red must compute the count from the copy and reject a drift.
  Do not hardcode 13 without a guard.
- O5: Confirm the `SET ROLE` privilege.
  `GRANT review_audit_owner TO reading_review_runtime WITH INHERIT FALSE, SET TRUE` must allow `SET ROLE` inside the migration transaction.
  Red must prove that `SET ROLE` works and that `RESET ROLE` restores the login.
- O6: The review login owns the database. It owns schema `public` through `pg_database_owner`.
  Prove that it can run `GRANT CREATE ON SCHEMA public` and the three `OWNER TO` statements.
  A refusal blocks Option R and needs a new PM decision.
- O7: Fix the three runbook bugs in section 6, and use the PM names in section 7.
  Red writes the runbook checks. Green fixes the text.
