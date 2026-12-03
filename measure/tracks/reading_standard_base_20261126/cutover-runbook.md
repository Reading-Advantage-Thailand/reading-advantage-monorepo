# Reading night cutover runbook (P5.7)

Track: `reading_standard_base_20261126`. Status: complete. Document only.
No agent runs `gcloud`, `psql` against Cloud, a migration against Cloud, or a
deploy. No production state changes when this file is committed. The PM runs
every `gcloud` and `psql` block below; an agent runs only the local transform
commands in step 4, in the foreground, one at a time.

Target `reading_advantage_v2` on instance `reading-advantage:asia-southeast1:cloud-sql`
(PostgreSQL 17), built by monorepo migrations 0000-0076 plus the transform.
The legacy database `reading_advantage` is never changed in place.

## One-page checklist

- [ ] 0 Prerequisites: release merge decided; PV-1 to PV-8 answered; image built (PV-9); v2 URL secret exists; v2 empty with pgcrypto; 0054 grant state confirmed (PM)
- [ ] 1 Freeze announced; method chosen (default: short night write gap) (PM)
- [ ] 2 Fresh export of `reading_advantage` + sha256 recorded (PM)
- [ ] 3 Local load in Postgres 17, counts match the dump count file (agent + PM)
- [ ] 4 Local migrate 0000-0076, real CLI transform with 8 GB heap, idempotent rerun writes nothing, local checks pass (agent)
- [ ] 5 `pg_dump -Fc` of the local target recorded with sha256 (agent)
- [ ] 6 Restore into `reading_advantage_v2` through the proxy, ownership and privilege step, schema and journal check, repo migrate no-op (PM)
- [ ] 7 Data checks on v2 pass (the P5.5 list) (PM, agent reads the outputs)
- [ ] 7b Smoke user created on v2 after the checks pass (PM)
- [ ] 8 No-traffic tagged revision of `reading-advantage-web` against v2 deployed, PV-10 proof recorded (PM, G4)
- [ ] 9 Tag-URL smoke passes, no Google (PM)
- [ ] 10 Traffic moved to the new revision (Daniel/PM gate, G5)
- [ ] 11 Production smoke passes including Google sign-in (PM)
- [ ] 12 Rollback path ready at every step after 8; v2 export taken before any rollback (PM, G7)
- [ ] 13 After cutover: rehearsal grant revoked if present; rehearsal databases removed only on the PM's word; P5.8 checks (PM; deletion gate: Daniel)

Total time estimate: data steps about 26 minutes from the rehearsal (export 6 min,
load 10 s, migrate 3 s, transform 44 s, rerun 20 s, local checks 40 s, dump 11 s,
empty target 8 s, restore 848 s, ownership 17 s, migrate no-op 15 s, Cloud checks
3 min). The restore is 70 percent and scales with data growth since 2026-12-02.
Add the image build (about 10 minutes), the no-traffic deploy and proofs (about
15 minutes), the two smokes (about 20 minutes), and the traffic move with its
watch window (about 15 minutes). Night window: 3 hours with buffer. The rollback
decision window after the traffic move is 30 minutes of watch before sign-off.

## Orchestrator defaults (2026-12-03, PM board rule "Never write deferred:pm. Decide and continue."; the PM may reverse each)

1. Release source: the `reading/standard-base` branch at the HEAD that passes
   P5 phase acceptance (P5.0-P5.7); `APP_SHA` is that HEAD. The image builds
   after that acceptance. Final acceptance and closeout follow P5.8 (PM
   decision, pv-answers.md:19). No merge to master is part of the cutover
   (merging and pushing stay the PM's call).
2. Freeze method: a short night write gap with the final export after it. Data
   written on the legacy app during the gap is in the export. Data written on
   v2 after the traffic move is lost on rollback unless exported first
   (step 12).
3. Export bucket: `gs://backupsqldatabase/reading-cutover/` (same bucket as
   the rehearsal, new folder).
4. Smoke account: a dedicated smoke user created on v2 by the PM right after
   the restore, disabled (not deleted; deletion is Daniel's gate) after P5.8.
5. Connection budget: `DATABASE_POOL_MAX` and instance min/max keep the live
   service's values from PV-2 until PV-3 shows a limit.

Kept as PM/Daniel gates: PV-1 to PV-8 answers, G1 secrets and IAM, G5 traffic
move, G6 public statements, G7 rollback execution, rehearsal grant revoke,
rehearsal database removal.

## Night decisions (PM, 2026-12-03 16:50)

- Night: Friday 2026-12-04. The write gap starts 23:00 ICT (step 1).
- The PM runs the traffic move (step 10, gate G5) and any rollback (step 12,
  gate G7). Daniel gets the time in advance; he does not need to act.
- The PM accepts the five orchestrator defaults above: release source and
  `APP_SHA`, the short write gap, the export bucket
  `gs://backupsqldatabase/reading-cutover/`, the dedicated smoke user
  (created on v2 after the restore, disabled after P5.8, never deleted), and
  the connection budget (new revision min 0, max 4 instances,
  `DATABASE_POOL_MAX=3`).
- No public announcement of the cutover (gate G6: none).
- The rehearsal grant is revoked after the cutover. The rehearsal databases
  stay (removal is a deletion, Daniel's gate, later).

## 0. Prerequisites (who: PM)

- P5.6a/b/c/d merged into the release branch. The PM decides the merge or the
  release branch name; agents do not merge. `APP_SHA` follows the deploy-plan
  rule: a fixed value written into the evidence; every commit after it touches
  `measure/` only; it holds the P5.6a fix and Next.js 16.4.6 or later; no
  migration change since the rehearsal journal 0000-0076.
- PV-1 to PV-8 answered and pasted into the night record: PV-1 image
  repository project; PV-2 live service settings and traffic rule; PV-3
  `max_connections` and the connection budget (`max instances x
  DATABASE_POOL_MAX` plus the legacy revision and the other apps stays below
  it); PV-4 load, runtime, and owner logins; PV-5 domain path and
  `TRUST_PROXY_COUNT`; PV-6 the v2 database-URL secret (proposed name
  `ra-web-database-url-v2`); PV-7 every section 4 secret name and the service
  account read grant; PV-8 `CLASSROOM_REDIRECT_URI`, `NEXT_PUBLIC_APP_URL`,
  `FIREBASE_PROJECT_ID`, and the Google OAuth redirect URI
  `https://app.reading-advantage.com/api/auth/callback/google` listed in the
  console.
- The image is built with `apps/reading-advantage/cloudbuild-web.yaml` from the
  repo root (deploy plan section 3, gate G2). The PM runs it; the running
  build `3d2b603b-03bd-43e1-9fa2-a960307a661e` used the git-archive form,
  which is the reproducible form (clean archive of APP_SHA, no worktree
  state):

```bash
git archive --format=tar.gz -o /tmp/reading-app-sha.tar.gz e2e3e618d0a7022cc02df8af6e2f6cee6832549d
gcloud builds submit /tmp/reading-app-sha.tar.gz --config=apps/reading-advantage/cloudbuild-web.yaml --substitutions=_AR_REPO=web,_APP_SHA=e2e3e618d0a7022cc02df8af6e2f6cee6832549d --project=reading-advantage --region=asia-southeast1
```

- Plain repo-root form (same result and substitutions; works now that the
  root `.gcloudignore` re-includes `apps/reading-advantage`):

```bash
gcloud builds submit --config=apps/reading-advantage/cloudbuild-web.yaml --substitutions=_AR_REPO=web,_APP_SHA=e2e3e618d0a7022cc02df8af6e2f6cee6832549d --project=reading-advantage --region=asia-southeast1 .
```

- Expected output:
  `gcloud builds describe` reports `SUCCESS`,
  `value(substitutions,results.images)` shows the tag
  `asia-southeast1-docker.pkg.dev/$PROJECT_ID/$_AR_REPO/reading-advantage-web:$_APP_SHA`
  with a digest, and no secret in the build record (PV-9). Stop condition: any
  other status, a missing digest, or a secret name in the record.
- Recorded release result (PM 21:20 2026-12-03): build
  `3d2b603b-03bd-43e1-9fa2-a960307a661e` SUCCEEDED; image
  `asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web:e2e3e618d0a7022cc02df8af6e2f6cee6832549d`
  with digest
  `sha256:5dbf5d6d0c89d61e6e8de40981439bb9b788cea06c873fcdf40df1909dfc990a`;
  PV-9 holds: the build record carries only `_AR_REPO` and `_APP_SHA`.
  Transcript: `evidence/release-build-3d2b603b.log` (908 lines, secret-grep
  clean). The night stays Friday 2026-12-04, write gap from 23:00 ICT.
- The v2 database-URL secret exists (socket form to `reading_advantage_v2`)
  and the service account can read it (G1).
- `reading_advantage_v2` exists empty on the same instance, owned by the load
  login (PV-4). `pgcrypto` already exists in it (the load login cannot create
  extensions). Expected output: `\dx` lists pgcrypto; `pg_class` count in
  `public` is 0. Stop condition: a non-empty target (empty it only by the
  documented step 6 path, never by dropping the database without the PM).
- Grant state (PM, 2026-12-03 05:30): 'production needs no new grant for
  migration 0054 (checked 05:35: reading-advantage-production has SET on
  durable_job_audit_owner). The production login has no membership in
  durable_job_queue_runtime, and 0052 does not need it.'
- Expected output: this section pasted into the night record with every value
  filled. Stop condition: any unanswered PV item or a missing secret, grant,
  or redirect URI.

Elapsed estimate: 30 minutes of reads (all read-only).

## 1. Announce and freeze writes (who: PM)

- Options: (a) a maintenance banner on the legacy app, (b) Cloud Run ingress
  restriction for the duration, (c) accept a short write gap at night with the
  final export taken after it.
- Default: (c), a short write gap at night with the final export after it.
  Data written to the legacy app during the gap lands in the export; data
  written to v2 after the traffic move is lost on rollback (see step 12).
- Expected output: the announcement timestamp and the chosen method recorded.
- Stop condition: writes are still possible under method (a) or (b) when
  tested, or no announcement went out.

Elapsed estimate: 10 minutes.

## 2. Fresh export of `reading_advantage` (who: PM)

```bash
gcloud sql export sql CLOUD_SQL_INSTANCE "gs://backupsqldatabase/reading-cutover/reading_advantage-YYYYMMDD-HHMM.sql.gz" --project=reading-advantage --database=reading_advantage
gcloud storage cp "gs://backupsqldatabase/reading-cutover/reading_advantage-YYYYMMDD-HHMM.sql.gz" ./reading_advantage-YYYYMMDD-HHMM.sql.gz
sha256sum "reading_advantage-YYYYMMDD-HHMM.sql.gz" | tee export.sha256
```

- The export bucket is fixed by PM decision 3:
  `gs://backupsqldatabase/reading-cutover/` (same bucket as the rehearsal,
  new folder).
- Expected output: the export operation reports SUCCESS; the local `.gz`
  downloads with the recorded sha256.
- Stop condition: export failure, a checksum mismatch on download, or a file
  far smaller than the rehearsal 117 MB without an explained reason.

Elapsed estimate: about 6 minutes (rehearsal file times).

## 3. Local load in a Postgres 17 container (who: agent, PM watches)

```bash
read -r -s -p "Local Postgres superuser password: " PGPASSWORD
export PGPASSWORD
export PGPORT=55432 PGUSER=postgres
export PG_CONTAINER=cutover-pg LEGACY_DB=reading_advantage_legacy_local
docker run -d --name "$PG_CONTAINER" -p 127.0.0.1:55432:5432 \
  -e POSTGRES_PASSWORD="$PGPASSWORD" postgres:17.12
```

- Target guard: every command in steps 3 to 5 touches only the loopback
  container (`127.0.0.1:55432`, container `cutover-pg`) and the databases
  named below. No Cloud URL appears in any command.
- Then load the dump and replay the materialized-view refresh tail with the
  copied helpers (`measure/tracks/reading_standard_base_20261126/scripts/`):

```bash
export DUMP_GZ="reading_advantage-YYYYMMDD-HHMM.sql.gz"
export PG_CONTAINER=cutover-pg LEGACY_DB=reading_advantage_legacy_local
bash measure/tracks/reading_standard_base_20261126/scripts/local-load.sh
grep -n 'REFRESH MATERIALIZED VIEW' "$DUMP_GZ" | head -2
export TAIL_FROM_LINE=<first refresh-tail line of the night dump>
bash measure/tracks/reading_standard_base_20261126/scripts/local-tail.sh
```

- The load filters the `GRANT`, `REVOKE`, and `ALTER DEFAULT PRIVILEGES`
  lines that name production roles, then replays the refresh tail (rehearsed).
- Expected output: `LOAD_OK`, then `TAIL_OK`; row counts equal the dump's own
  count file (rehearsal: users 1966, XPLogs 7585, MCQ 156092, articles 15766,
  UserActivity 10044); all 17 materialized views populated.
- Stop condition: a `LOAD_FAIL`/`TAIL_FAIL` line, any count mismatch, or an
  unpopulated view.

Elapsed estimate: 10 s load (rehearsal) plus count comparison.

## 4. Local migrate and the real CLI transform (who: agent)

```bash
test "$PGPORT" = "55432" || { echo "STOP: PGPORT is $PGPORT, not the local container port"; exit 1; }
test "${PGHOST:-127.0.0.1}" = "127.0.0.1" || { echo "STOP: PGHOST is $PGHOST, not the loopback host"; exit 1; }
createdb -h 127.0.0.1 -p "$PGPORT" -U postgres reading_advantage_v2
DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:${PGPORT}/reading_advantage_v2" pnpm --filter @reading-advantage/db migrate
export SRC_DB=reading_advantage_legacy_local TGT_DB=reading_advantage_v2
NODE_OPTIONS=--max-old-space-size=8192 \
  SOURCE_DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:${PGPORT}/reading_advantage_legacy_local" \
  TARGET_DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:${PGPORT}/reading_advantage_v2" \
  pnpm --filter @reading-advantage/db legacy-reading-transform
NODE_OPTIONS=--max-old-space-size=8192 \
  SOURCE_DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:${PGPORT}/reading_advantage_legacy_local" \
  TARGET_DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:${PGPORT}/reading_advantage_v2" \
  pnpm --filter @reading-advantage/db legacy-reading-transform
PGPASSWORD="$PGPASSWORD" node measure/tracks/reading_standard_base_20261126/scripts/checks-local.mjs
PGPASSWORD="$PGPASSWORD" node measure/tracks/reading_standard_base_20261126/scripts/readers-local.mjs
```

- The migrate `DATABASE_URL` names the local target exactly
  (`reading_advantage_v2` on `127.0.0.1:55432`); the transform CLI allowlist
  accepts only `reading_advantage_v2` and
  `reading_advantage_cutover_rehearsal`, so a wrong name fails closed.
- Keep the 8 GB heap on every run: the rerun reads the existing target rows
  and stopped with a Node out-of-memory error at the default heap (finding F-H).
- Run the idempotent rerun (it must write nothing) and the local check
  list before any sign-in test, because a sign-in rehashes a bcrypt credential.
- Expected output: migrate 0000-0076 as the local superuser; first run writes
  30 tables and passes its own verification; rerun writes nothing; local
  checks print `PASS` on every P5.5 line in step 7.
- Stop condition: a failed verification, a rerun that writes, or any local
  check red.

Elapsed estimate: migrate 3 s; first run 44 s; rerun 20 s; local checks 40 s.

## 5. `pg_dump -Fc` of the local target (who: agent)

```bash
export PG_CONTAINER=cutover-pg TARGET_DB=reading_advantage_v2 OUT=target-v2.dump
bash measure/tracks/reading_standard_base_20261126/scripts/dump-local.sh
```

- Expected output: `DUMP_OK` with a dump near the rehearsal 117 MB and its sha256 recorded (`target-v2.dump.sha256`).
- Stop condition: checksum cannot be reproduced by a second dump of the same
  target, or the size collapses without reason.

Elapsed estimate: 11 s (rehearsal).

## 6. Restore into `reading_advantage_v2` through the proxy (who: PM)

- Target guard: every psql and `pg_restore` command in this step connects
  only to `reading_advantage_v2` on `127.0.0.1:15433`. No other database
  name appears in any command.
- Start the proxy in its own terminal (v2 `cloud-sql-proxy`; the v1
  `cloud_sql_proxy -instances=` form is obsolete):
  `cloud-sql-proxy --address 127.0.0.1 --port 15433 "$FULL_CONNECTION"`,
  where `FULL_CONNECTION` is `reading-advantage:asia-southeast1:cloud-sql`.
- Precondition before the empty step (read-only): the live service still
  serves 100 % from the legacy revision `reading-advantage-web-00794-sdj`
  and no revision serves v2 yet (this step runs before the step 8 deploy):

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

- Expected output: either a pin of 100 % on `reading-advantage-web-00794-sdj`,
  or the latest rule (`latestRevision: true` per PV-2) whose latest revision
  is `reading-advantage-web-00794-sdj`. Stop condition: any other split, or
  a latest revision that is not the legacy revision. A repeat after the
  traffic move would empty live v2, so the drop runs only under this output.
- `DROP OWNED BY` also revokes the load role's grants on shared objects
  such as databases, so record every database ACL before and after
  the empty step and paste both into the night record:

```bash
PGPASSWORD="$ADMIN_PASS" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=${LOAD_ROLE} sslmode=disable" -tAc "SELECT datname, datacl FROM pg_database ORDER BY 1" | tee datacl-before.txt
```

- Empty the target FIRST, exactly in this rehearsed order (round 3):
  prove the connection lands on the empty target as the restore login,
  set the audit-owner role, refuse a non-empty target before the drop,
  drop what the load login owns, then check that
  `pgcrypto` still works and that no users row (and no table) remains:

```bash
PGPASSWORD="$ADMIN_PASS" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=${LOAD_ROLE} sslmode=disable" -v ON_ERROR_STOP=1 -v load_role="$LOAD_ROLE" <<'SQL'
SELECT current_database() AS db, current_user AS usr;
BEGIN;
SET LOCAL ROLE durable_job_audit_owner;
DO $$
DECLARE
  user_rows integer := 0;
  journal_rows integer := 0;
BEGIN
  IF to_regclass('public.users') IS NOT NULL THEN
    SELECT count(*) INTO user_rows FROM users;
  END IF;
  IF to_regclass('drizzle.__drizzle_migrations') IS NOT NULL THEN
    SELECT count(*) INTO journal_rows FROM drizzle.__drizzle_migrations;
  END IF;
  IF user_rows > 0 OR journal_rows > 0 THEN
    RAISE EXCEPTION 'STOP: target is not empty (users=%, journal=%)', user_rows, journal_rows;
  END IF;
END
$$;
DROP OWNED BY :"load_role";
SELECT CASE WHEN count(*) = 1 THEN 'pgcrypto ok' ELSE 'pgcrypto MISSING' END FROM pg_extension WHERE extname = 'pgcrypto';
SELECT count(*) AS public_tables FROM pg_tables WHERE schemaname = 'public';
SELECT CASE WHEN to_regclass('public.users') IS NULL THEN 0 ELSE (SELECT count(*) FROM users) END AS user_rows;
COMMIT;
SQL
```

- Expected output: `db = reading_advantage_v2`, `usr` is the restore login,
  `pgcrypto ok`, `public_tables = 0`, `user_rows = 0`. Stop condition: any
  other output (a non-empty target stops the night here; never drop the
  database itself). The DO block gates the drop: it raises before DROP OWNED,
  so a non-empty target stops before any grant or object is touched. The
  reads after the drop only confirm the empty result; they cannot prevent it.
- After the empty step, capture every database ACL again and compare, then
  paste both into the night record:

```bash
PGPASSWORD="$ADMIN_PASS" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=${LOAD_ROLE} sslmode=disable" -tAc "SELECT datname, datacl FROM pg_database ORDER BY 1" | tee datacl-after.txt
diff datacl-before.txt datacl-after.txt
```

- Stop condition: any change on the live `reading_advantage` row, or any
  change beyond the removal of the load role's own grants on the v2 row
  (the audit-owner grants from the ownership step must still match
  the rehearsal).
- Restore with the extension entries removed from the list (rehearsed):
  `pg_restore -j 4 --no-owner --role="$LOAD_ROLE"` against
  `host=127.0.0.1 port=15433 dbname=reading_advantage_v2`.
- Expected output: 0 errors (rehearsal: 848 s including a lock wait).
- Then the ownership and privilege step (rehearsed: no drop here — the drop
  happened in the empty step above): grant `INSERT, SELECT` on the two audit
  tables to `durable_job_queue_runtime` and revoke from PUBLIC (grant `CREATE`
  on schema `public` to `durable_job_audit_owner` for the owner change, then
  revoke it); revoke `EXECUTE` from PUBLIC on the 9 reject and sync
  functions; `ALTER ... OWNER TO durable_job_audit_owner` on the two audit
  tables and `durable_job_reject_audit_mutation()`. Expected output: owners
  and ACLs match the local target except the Cloud SQL default ACL entry and
  the grantor name (rehearsal: 17 s).
- Then the schema and journal check: 164 tables, 404 indexes, 645 constraints,
  12 triggers, 12 functions, 21 enums, and 77 journal rows, all equal to local.
  Run the repo `migrate` once: it must be a no-op (rehearsal: 11 to 15 s).
- Stop condition: any restore error, an owner or ACL difference beyond the two
  stated ones, a schema or journal mismatch, or a migrate that is not a no-op.

Elapsed estimate: restore about 15 minutes; ownership and checks about 5 minutes.

## 7. Data checks on v2 (who: PM runs, agent reads the outputs)

The P5.5 list, each with 0 unexplained differences:

- Row counts per table equal, with the stated filters (schools +2, xp_logs
  -39, ai_insights -115; `accounts` 176; `game_completions` 27; sessions and
  `_prisma_migrations` excluded).
- `users.xp` equals the legacy value per user; the per-user ledger sum equals
  the legacy ledger sum; `user_activity.xp_earned` per user matches.
- Classes per teacher, students per class, questions per article: 0 differences.
- F11: 0 unresolved chapter-shaped references (`user_activity.target_id` and
  `xp_logs.activity_id`); open one migrated SA and one LA history if such rows
  exist.
- A teacher class roster intact; an MCQ answer with `correct_answer`;
  a game completion; the xp-logs reader (by id, then type and target).
- Password sign-in for a migrated plain-text user and a migrated bcrypt user
  (synthetic users in the rehearsal DB only; on the night use the PM test
  account): 200 with a session cookie, wrong password 401, username sign-in 200.
- Grant check as the runtime login: one `SELECT` on `users`; one `INSERT` and
  `DELETE` on a scratch `verification_tokens` row inside a rolled-back
  transaction; a refused `CREATE TABLE`.

Expected output: every line PASS with its counts pasted. Stop condition: any
red line.

Elapsed estimate: about 3 minutes (rehearsal Cloud checks).

## 7b. Create the smoke user on v2 (who: PM)

Only after the step 7 checks pass, so the migrated counts stay exact. The
script refuses any database name other than `reading_advantage_v2` or
`reading_advantage_cutover_rehearsal`, is idempotent, never logs the password,
and prints only the user id. After P5.8 the same script disables the user
(no delete).

```bash
read -r -s -p "Smoke user password: " SMOKE_PASSWORD
export SMOKE_PASSWORD
export SMOKE_SCHOOL_ID="<reserved-school-uuid>"
export SMOKE_EMAIL="smoke-cutover@reading-advantage.invalid"
export SMOKE_USERNAME="smoke-cutover"
DATABASE_URL="postgresql://USER:PASSWORD@127.0.0.1:15433/reading_advantage_v2" pnpm --filter reading-advantage smoke-user
```

Disable after P5.8 (same environment, no password needed):

```bash
DATABASE_URL="postgresql://USER:PASSWORD@127.0.0.1:15433/reading_advantage_v2" pnpm --filter reading-advantage smoke-user --disable
```

- Expected output: one printed user id; a rerun prints the same id and changes nothing.
- Stop condition: a refusal error (wrong database name), a missing school id, or a second user or account row for the smoke email.
- Record the printed user id in the night record: P5.8 compares account for
  the smoke writes, and step 13 disables this exact user.

Elapsed estimate: 1 minute.

## 8. No-traffic tagged deploy of the monorepo image (who: PM, gate G4)

- Pin traffic first if the service follows the latest revision: pin 100 % to
  `reading-advantage-web-00794-sdj` (deploy plan section 7 step 1, gate G3).
- Deploy (deploy plan section 6; human gate, shown for review, not run by an
  agent):

```bash
gcloud run deploy reading-advantage-web \
  --project=reading-advantage --region=asia-southeast1 \
  --image=asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web@sha256:5dbf5d6d0c89d61e6e8de40981439bb9b788cea06c873fcdf40df1909dfc990a \
  --no-traffic --tag="mono-${APP_SHA:0:7}" \
  --min-instances=0 --max-instances=4 \
  --add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com,NEXT_PUBLIC_APP_URL=https://app.reading-advantage.com,TRUST_PROXY_COUNT=1,CLIENT_IP_FROM=xff-rightmost,DATABASE_POOL_MAX=3,..." \
  --set-secrets="DATABASE_URL=ra-web-database-url-v2:latest,AUTH_GOOGLE_SECRET=ra-web-auth-google-secret:latest,..."
```

- Read-only trigger check (PM runs it here and again right before step 10):
  no Cloud Build trigger may redeploy the legacy build after the move.

```bash
gcloud builds triggers list --project=reading-advantage --region=global --format='value(name,filename,disabled)' | grep -i -E 'reading-advantage|web' || echo "no reading-advantage triggers listed"
gcloud builds triggers list --project=reading-advantage --region=global --format='value(name,filename,disabled)'
gcloud builds triggers list --project=reading-advantage --region=asia-southeast1 --format='value(name,filename,disabled)' | grep -i -E 'reading-advantage|web' || echo "no reading-advantage triggers listed"
gcloud builds triggers list --project=reading-advantage --region=asia-southeast1 --format='value(name,filename,disabled)'
```

- Expected output: the filtered plus the full listing for each region,
  every trigger named, with its config file and disabled flag pasted into
  the night record. The global pair matters: `gcloud` lists global triggers
  when `--region` is unset, so a global trigger such as the legacy Main
  appears only here.
- Stop condition: disable or note any trigger that would redeploy the legacy
  build after the move (PM action: a trigger pointing at the retired
  `cloudbuild.yaml`, the legacy repo, or a `latest`-traffic deploy of
  `reading-advantage-web`). A trigger left armed without a note stops the
  night here and before step 10.

- `--set-env-vars` and `--set-secrets` replace the whole set with exactly the
  section 4 names; no legacy name carries over; no `--update-*` flags.
- Expected output (PV-10): the new revision has 0 % traffic and the tag
  `mono-<sha7>`; its min instances are 0 and its max instances are 4; its
  environment names equal the section 4 list exactly; no
  section 4.3 name is present; the image digest equals the PV-9 build digest.
  Read the tag URL from `describe`.
- Scale and environment proof (PV-10): the services describe shows traffic,
  the tag, and the image only, so read scale and env names from the
  revision itself (names only; no secret value is printed):

```bash
gcloud run revisions describe NEW_REVISION --project=reading-advantage --region=asia-southeast1 --format='value(metadata.annotations,spec.containers[0].env.name)'
```

- Expected output: the autoscaling annotations show min 0 and max 4; the
  env names equal the section 4 list exactly with no section 4.3 name.
- Stop condition: any traffic on the new revision, a missing or extra
  environment name, a digest other than the recorded release digest
  `sha256:5dbf5d6d0c89d61e6e8de40981439bb9b788cea06c873fcdf40df1909dfc990a`,
  or a scale other than min 0 max 4.

Elapsed estimate: 15 minutes with proofs.

## 9. Tag-URL smoke, no Google (who: PM)

Decision (orchestrator 2026-12-03; the PM may reverse): the tag-URL smoke is
limited to same-origin flows. Callers that build an absolute URL from
`NEXT_PUBLIC_BASE_URL` or `NEXT_PUBLIC_APP_URL` reach the public host, which
still serves the legacy app during the smoke, so the tag smoke never mounts
or submits through them. The full list lives below; the post-move smoke
(step 11) covers those flows with the rollback ready.

Same-origin tag-smoke list (each stays on the tag revision and its v2 data):

- Sign-in page 200; email plus password sign-in for the smoke user
  (relative `/api/auth/login`, `/api/auth/session` in
  `packages/auth-client/src/provider.tsx`).
- Article read with Thai translation; questions render (server components
  read through `server/services/article-service.ts`, direct database, no HTTP).
- An MCQ answer (relative `/api/v1/articles/...` in the question cards).
- A game completion once with `xpEarned` and a `duplicate:true` retry
  (relative `/api/v1/apk/content` and `/api/v1/apk/complete`).
- `xp-logs` 200 (relative GET on `/api/v1/users/[id]/xp-logs`, direct database).
- A rating through the `submitRating` server action (runs on the tag
  revision, writes v2).
- Forged-header probe (blocking): send
  `X-Forwarded-For: 1.2.3.4, 203.0.113.9` with a login attempt. Show the
  rate-limit key and audit log client IP. Both must use `203.0.113.9`, the
  rightmost entry appended by Google's front end. If either uses `1.2.3.4`,
  stop, keep traffic at 0 %, and review the setting before any traffic move.
- Writes go to v2 only. Google sign-in cannot run here: the redirect URI
  points at `https://app.reading-advantage.com`, so it moves to step 11. Do not
  register the tag URL with the OAuth client.
- Record every smoke-write account and row so P5.8 compares account for them.
- Expected output: each item PASS with its transcript. Stop condition: any
  smoke item red.

Flows that reach the public host (absolute `NEXT_PUBLIC_BASE_URL` or
`NEXT_PUBLIC_APP_URL` self-calls; not testable on the tag URL):

- Server-side: `utils/fetch-data.ts` (teacher student-progress and
  class-roster history, student stories and history pages, handle-passages);
  `lib/fetchMoreArticles.ts` (`/api/v1/passage` on teacher passage pages);
  `lib/classroom-utils.ts` (classroom roster, students, teachers reads and an
  `activitylog` POST); `actions/flashcard.ts` and `actions/pratice.ts`
  (flashcard decks, sentences-for-ordering); system `schooldashboard`
  (licenses, users, activity); teacher class-roster history and student pages;
  teacher create-new-student (classroom and classroom/students POSTs); admin
  management, dashboard, and reports pages; Google OAuth start/callback and
  the classroom OAuth callback redirect (OAuth only completes on the
  registered app host).
- Client-side (baked at build time, so they call the public host from any
  page that mounts them): `hooks/teacher/useClassroomActions.ts` (classroom
  reads and the reset-all-progress POST); `store/classroom-store.ts`;
  `components/user-role-management.tsx` (admin user writes);
  `components/handle-article.tsx` (passage list on teacher/system pages);
  teacher components (`my-students`, `edit-student`, `assignment-page`,
  `stories-select`), dashboard and license components, and
  `client/services/create-firestore-service.ts`.
- The tag smoke must not write through these callers: a write would land on
  the legacy database, not v2. The post-move smoke (step 11) covers them,
  with the rollback ready.

Elapsed estimate: 10 minutes.

## 10. Move traffic (who: PM runs, Daniel gets the time in advance, gate G5)

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=NEW_REVISION=100
```

- Data boundary: legacy writes after the step 2 export never reach v2; the
  write gap makes the export the cutoff, and step 7 compares only with the
  export. Anything written on the legacy app after the export is lost on
  cutover. On rollback, the v2 dump runs before traffic returns to the
  legacy revision, preserving post-move v2 writes for later analysis
  (step 12).
- Expected output: `describe` shows 100 % on the new revision.
- Stop condition: any other percent, the revision name differs, or a
  legacy-deploy trigger is still armed without a note (re-run the step 8
  global and regional trigger checks before moving traffic).
- Watch window: 30 minutes before sign-off.

Elapsed estimate: 5 minutes plus the 30-minute watch.

## 11. Production smoke including Google sign-in (who: PM)

- On `https://app.reading-advantage.com`: Google sign-in with a test account (the
  MOVED P5.5 item); email plus password sign-in; lesson read; question answer;
  game completion; XP ledger write; a rating (P5.6a/c).
- Expected output: each item PASS. Stop condition: any red item triggers the
  rollback decision (step 12, gate G7).

Elapsed estimate: 10 minutes.

## 12. Rollback path (who: PM decides and executes, gate G7)

- Rollback covers every step after step 8. For a failure at step 8 or 9,
  before any traffic moved, the rollback is to delete the tag revision or
  leave it at 0 % traffic; the legacy revision never lost traffic. From step
  10 on, rollback returns traffic to `reading-advantage-web-00794-sdj` with
  the untouched legacy database:

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00794-sdj=100
```

- Expected output: 100 % on `reading-advantage-web-00794-sdj`, verified by two
  consecutive `describe` reads.
- Data written on v2 after the move (new sign-ups, ratings, activity, XP) is
  lost on rollback. Export it first through the proxy before moving traffic
  back:

```bash
pg_dump "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=${SQL_ADMIN_USER} sslmode=disable" -Fc --no-owner --no-privileges -f v2-postmove.dump
```

- Stop conditions that trigger rollback: any step 11 smoke item red; 5xx rate
  above the legacy baseline in the watch window; traffic percent not exactly
  100 % on the intended revision; a data check that turns red after the move;
  a severed Cloud SQL attachment on the new revision.
- Rollback is available until the P5.8 sign-off; after sign-off the legacy
  database stays read-only for 7 days before any deletion discussion (Daniel's
  deletion gate).

Elapsed estimate: export time scales with post-move writes; traffic move 5 minutes.

## 13. After cutover (who: PM; deletion gate: Daniel)

- Revoke the rehearsal grant if still present.
- Remove the rehearsal databases only on the PM's word (deletion gate: Daniel).
- P5.8 checks: sign-in, lesson read, question answer, game completion, XP
  ledger write, and the row-count and XP-per-user compares against the legacy
  DB, accounting for the recorded smoke writes. Record each result.
- Expected output: P5.8 lines all PASS or carry an owner decision.
- Stop condition: a P5.8 failure without an owner decision.

## Scheduled-job note

No scheduler step runs on the night. The legacy trigger `Main` stays as is;
the monorepo build ships no Cloud Scheduler change in this track.
