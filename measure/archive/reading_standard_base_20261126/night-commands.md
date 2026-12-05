# Night commands for the P5.10 content-only cutover (PM runs)

Track: `reading_standard_base_20261126`. Night: Saturday 2026-12-05 from 23:00 ICT.
Scope: content-only. The legacy database `reading_advantage` stays untouched as the archive.

The PM runs every command below. No agent runs `gcloud`, cloud `psql`, a cloud
migration, or a deploy. No secret value is written in this file. Placeholders
such as `<LOAD_PASSWORD>` are entered by the PM at the prompt or come from
Secret Manager. The PM never pastes a value into a file or a chat log.

## Night faults (2026-12-05)

- F-N1 (step 0): Cloud SQL `postgres` is not a superuser, so it cannot run
  the owner change directly. Run `GRANT "reading-advantage-production" TO
  postgres` before the `ALTER DATABASE ... OWNER TO`, then `REVOKE
  "reading-advantage-production" FROM postgres` after it.
- F-N2 (step 6): the load login owns the tables and holds SET on
  `durable_job_audit_owner`, so run the `ALTER ... OWNER` lines without
  `SET ROLE` or `RESET ROLE`.
- F-N3 (step 1): the tail grep must anchor at line start
  (`grep -n '^REFRESH MATERIALIZED VIEW'`). Take the section header line
  before the first match (the night used 301817). A plain grep matched
  REFRESH inside a function body at line 257 and the first tail run wrote
  nothing.

## PM shell setup (one terminal, run first)

```bash
export PROJECT=reading-advantage REGION=asia-southeast1 INSTANCE=cloud-sql
export SERVICE=reading-advantage-web LEGACY_REV=reading-advantage-web-00794-sdj
export FULL_CONNECTION="reading-advantage:asia-southeast1:cloud-sql"
export LOAD_ROLE=reading-advantage-production
export TAG=mono-494c8b6
export IMAGE=asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web@sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741
export SERVICE_ACCOUNT=1090865515742-compute@developer.gserviceaccount.com
read -s -p "Load login password: " LOAD_PASSWORD; echo
```

Expected output: no output; the prompt returns. Stop if any name above is
unknown; each is fixed by PV-1, PV-2, PV-4, or the release record.

## Cross-check mismatches (read before the night)

- PV-2 (2026-12-03) lists `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` on the
  live service. P5.9 removed Google sign-in, so step 8 omits every
  `AUTH_GOOGLE_*` name. This difference is intended.
- Deploy plan section 7 step 4 still names synthetic users and step 5 still
  names a Google smoke. Both are superseded: step 7 below creates the system
  accounts and step 9 follows the P5.10 runbook smoke. No Google check runs.
- Deploy plan section 5 ends with a grant check that expects a refused
  `CREATE TABLE`. That check assumed a least-privilege runtime login. PV-4
  and PV-6 give one login (`reading-advantage-production`) for restore and
  service, and it owns the schema, so `CREATE TABLE` succeeds. Step 6 records
  the result instead of stopping on it.
- Night-notes F32 (global plus regional trigger lists), F33 (`psql -X`),
  F34 (traffic form with `--project`), and N3 (post-drop reads confirm only)
  were folded into the old runbook steps. The P5.10 rewrite dropped the
  trigger-list text. This file restores the F32 lists in step 8 and before
  step 10. Every `psql` below carries `-X`. Every `gcloud` below carries
  `--project=reading-advantage`.
- Night-notes release lines (`e2e3e618d`, build `3d2b603b`) are superseded by
  the P5.10 release (`494c8b636`, build `0a4cdc49`), already recorded in the
  runbook. No old image or digest is used below.
- PV answers still say Friday 2026-12-04 with a write gap. The night moved to
  Saturday 2026-12-05 from 23:00 ICT with no write gap and no final user
  export. Steps 1 to 3 run from 21:30; the traffic move stays the PM gate.
- Rehearsal counts (34 tables, `xp_logs` -39, `ai_insights` -115, 1,968
  users) do not apply to a content-only target. Step 4 uses the content
  counts. Step 6 keeps the schema, journal, and no-op migrate checks, which
  are schema-level and still hold.

## Local steps 1 to 3 (agent, from 21:30, PM watches)

The agent runs runbook steps 1 to 3 verbatim in the worktree
(`/home/daniebo/Desktop/rama-worktrees/reading-standard-base`, branch
`reading/standard-base`): restore the PM export
(`/home/daniebo/review-p48/p55/reading_advantage-20261202T1932Z.sql.gz`,
checked against `dump.sha256`), migrate 0000-0076 to the fresh local target,
run the content-only transform with `LEGACY_TRANSFORM_SCOPE=content`, then
`content-checks-local.mjs`. Expected output: `LOAD_OK`, `TAIL_OK`, one
`scope: content` line, and PASS on every content check. The PM checks the
nine content counts before step 5. F-N3: the tail grep must anchor at line
start (`grep -n '^REFRESH MATERIALIZED VIEW'`, runbook step 1); take the
section header line before the first match (the night used 301817). Stop on
any red line.

## Step 0. Create `reading_advantage_v2` (PM)

The database does not exist yet (PM fact 2026-12-05 18:40). Create it; never
drop anything.

```bash
gcloud sql databases list --instance=cloud-sql --project=reading-advantage --format='value(name)' | grep -x reading_advantage_v2; echo "present=$?"
```

Expected output: `present=1` (no match). Stop if the name matches: the
database already exists, so stop the night instead of dropping it.

```bash
gcloud sql databases create reading_advantage_v2 --instance=cloud-sql --project=reading-advantage
```

Expected output: a created message naming `reading_advantage_v2`. Stop on
any error, including an already-exists error.

Start the proxy in its own terminal (it stays up through step 7):

```bash
cloud-sql-proxy --address 127.0.0.1 --port 15433 "$FULL_CONNECTION"
```

Expected output: the proxy reports ready on 127.0.0.1:15433. Stop if it
exits or refuses the connection string.

Set the owner and the extension. PM decides: the instance admin login
(default: the Cloud SQL default superuser `postgres`).

```bash
read -s -p "Admin password: " ADMIN_PASSWORD; echo
PGPASSWORD="$ADMIN_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=postgres user=postgres sslmode=disable" -v ON_ERROR_STOP=1 -c 'GRANT "reading-advantage-production" TO postgres;'
PGPASSWORD="$ADMIN_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=postgres user=postgres sslmode=disable" -v ON_ERROR_STOP=1 -c 'ALTER DATABASE reading_advantage_v2 OWNER TO "reading-advantage-production";'
PGPASSWORD="$ADMIN_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=postgres user=postgres sslmode=disable" -v ON_ERROR_STOP=1 -c 'REVOKE "reading-advantage-production" FROM postgres;'
PGPASSWORD="$ADMIN_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=postgres sslmode=disable" -v ON_ERROR_STOP=1 -c 'CREATE EXTENSION IF NOT EXISTS pgcrypto;'
PGPASSWORD="$ADMIN_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=postgres sslmode=disable" -tAc "SELECT datname, pg_get_userbyid(datdba) FROM pg_database WHERE datname='reading_advantage_v2';"
PGPASSWORD="$ADMIN_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=postgres sslmode=disable" -tAc "SELECT count(*) FROM pg_extension WHERE extname='pgcrypto';"
```

Expected output: `GRANT`, `ALTER DATABASE`, `REVOKE`, `CREATE EXTENSION`,
`reading_advantage_v2|reading-advantage-production`, and `1`. F-N1: the
GRANT comes first because Cloud SQL `postgres` is not a superuser and the
REVOKE returns the membership after the change. Stop on any other output.

## Step 5. Dump check and restore (PM)

The agent hands over `target-v2.dump` with `target-v2.dump.sha256`. Verify
the checksum, then confirm the empty target.

```bash
sha256sum -c target-v2.dump.sha256
```

Expected output: `target-v2.dump: OK`. Stop on a mismatch; dump again from
the verified local target.

```bash
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "SELECT count(*) FROM pg_tables WHERE schemaname='public';"
```

Expected output: `0`. Stop on any other count; the database must be empty
(the PM fact says it is new). Never drop the database itself.

Build the restore list without the extension entries (rehearsal form):

```bash
pg_restore -l target-v2.dump > restore-list-full.txt
grep -v "EXTENSION" restore-list-full.txt > restore-list-noext.txt
test "$(grep -c EXTENSION restore-list-noext.txt || true)" = "0" && echo "LIST_OK"
```

Expected output: `LIST_OK` plus the recorded entry count. Stop if an
extension entry remains.

```bash
PGPASSWORD="$LOAD_PASSWORD" pg_restore -j 4 --no-owner --role="reading-advantage-production" -h 127.0.0.1 -p 15433 -U reading-advantage-production -d reading_advantage_v2 -L restore-list-noext.txt target-v2.dump
```

Expected output: exit 0 with no errors (rehearsal: about 15 minutes; the
restore is the long step). Stop on any restore error. A retry after a
failed partial restore has no documented override; the PM states the
recovery step before rerunning.

## Step 6. Ownership, checks, and no-op migrate (PM)

Record the database ACLs before the ownership change (F27):

```bash
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "SELECT datname, datacl FROM pg_database ORDER BY 1;" | tee datacl-before.txt
```

Apply the rehearsed ownership and privilege step (migration 0052 block; the
load login holds SET on `durable_job_audit_owner` per the PM 05:30 grant):

```bash
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;
REVOKE ALL PRIVILEGES ON TABLE durable_job_audit_events FROM PUBLIC;
REVOKE ALL PRIVILEGES ON TABLE review_job_adoption_audit_events FROM PUBLIC;
GRANT INSERT, SELECT ON TABLE durable_job_audit_events TO durable_job_queue_runtime;
GRANT INSERT, SELECT ON TABLE review_job_adoption_audit_events TO durable_job_queue_runtime;
REVOKE EXECUTE ON FUNCTION durable_job_reject_audit_mutation() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.standard_pack_successor_commitments_reject_mutation() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.standard_pack_successor_admission_receipts_reject_mutation() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sales_mastery_reject_mutation() FROM PUBLIC;
GRANT CREATE ON SCHEMA public TO durable_job_audit_owner;
ALTER TABLE durable_job_audit_events OWNER TO durable_job_audit_owner;
ALTER TABLE review_job_adoption_audit_events OWNER TO durable_job_audit_owner;
ALTER FUNCTION durable_job_reject_audit_mutation() OWNER TO durable_job_audit_owner;
REVOKE CREATE ON SCHEMA public FROM durable_job_audit_owner;
COMMIT;
SQL
```

F-N2: no `SET ROLE` or `RESET ROLE` around the `ALTER` lines. The load
login owns the tables and holds SET on `durable_job_audit_owner`, and the
night showed the SET ROLE form fails and rolls back.

Expected output: GRANT, REVOKE, ALTER, and RESET lines with no error.
Stop on any error. The four REVOKE lines re-apply every
`REVOKE EXECUTE ON FUNCTION` in `packages/db/drizzle` (currently 4); if the
repo gains one, add its line here.

Verify owners and privileges, then record the ACLs again:

```bash
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "SELECT tablename, tableowner FROM pg_tables WHERE schemaname='public' AND tablename IN ('durable_job_audit_events','review_job_adoption_audit_events');"
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "SELECT has_table_privilege('durable_job_queue_runtime','durable_job_audit_events','INSERT, SELECT'), has_table_privilege('PUBLIC','durable_job_audit_events','SELECT');"
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "SELECT datname, datacl FROM pg_database ORDER BY 1;" | tee datacl-after.txt
diff datacl-before.txt datacl-after.txt && echo "DATACL_SAME"
```

Expected output: both tables owned by `durable_job_audit_owner`, `t|f`,
and `DATACL_SAME` (the step touches table owners, not database ACLs). The
only accepted Cloud difference elsewhere is the default `cloudsqlsuperuser`
entry and the grantor name (rehearsal finding). Stop on any other
difference.

Compare schema and journal counts, local versus Cloud (each pair must be
equal; rehearsal values: 164 tables, 404 indexes, 645 constraints,
77 journal rows):

```bash
for Q in "SELECT count(*) FROM pg_tables WHERE schemaname='public'" "SELECT count(*) FROM pg_indexes WHERE schemaname='public'" "SELECT count(*) FROM drizzle.\"__drizzle_migrations\""; do echo "local=$(PGPASSWORD="$PGPASSWORD" psql -X -h 127.0.0.1 -p 55432 -U postgres -d reading_advantage_v2 -tAc "$Q") cloud=$(PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "$Q") :: $Q"; done
```

Expected output: every local and cloud pair equal. Stop on any difference.

Run the repo migrate once against the Cloud target:

```bash
DATABASE_URL="postgresql://reading-advantage-production:<LOAD_PASSWORD>@127.0.0.1:15433/reading_advantage_v2" pnpm --filter @reading-advantage/db migrate
```

Expected output: no migration applied (no-op); the journal stays at 77
rows. Stop if any migration applies. N3: post-restore reads confirm only;
they never repair a failed step.

Grant check as the service login (read-only except the scratch row, which
rolls back):

```bash
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -v ON_ERROR_STOP=1 <<'SQL'
SELECT count(*) FROM users;
BEGIN;
INSERT INTO verification_tokens (identifier, token, expires) VALUES ('smoke','smoke', now());
DELETE FROM verification_tokens WHERE identifier='smoke';
ROLLBACK;
SQL
```

Expected output: `0` (no users yet; step 7 creates the two system
accounts), then INSERT 1, DELETE 1, ROLLBACK. Note: `CREATE TABLE` would
succeed here because the login owns the schema, so the refused-CREATE probe
from the old plan does not apply; record the three results above instead.
Stop on any failure.

## Step 7. System accounts (PM)

The two secrets do not exist yet (PM fact). Create them by typing each
value at the prompt (nothing is stored in a file):

```bash
gcloud secrets create ra-web-system-admin-password --project=reading-advantage --replication-policy=automatic --data-file=-
gcloud secrets create ra-web-system-demo-password --project=reading-advantage --replication-policy=automatic --data-file=-
```

Expected output: `Created version [1]` for each. Stop on an already-exists
error; the PM decides whether to add a version instead of overwriting.

Grant the service account read access to both secrets:

```bash
gcloud secrets add-iam-policy-binding ra-web-system-admin-password --project=reading-advantage --member=serviceAccount:1090865515742-compute@developer.gserviceaccount.com --role=roles/secretmanager.secretAccessor
gcloud secrets add-iam-policy-binding ra-web-system-demo-password --project=reading-advantage --member=serviceAccount:1090865515742-compute@developer.gserviceaccount.com --role=roles/secretmanager.secretAccessor
```

Expected output: an updated IAM policy for each secret. Stop on a binding
error.

Look up the reserved school id through the proxy:

```bash
PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "SELECT id FROM schools WHERE name = 'Reserved school (no school)';"
```

Expected output: exactly one UUID. Stop on an empty or multiple result.

Create the two accounts from the worktree root (passwords come from the
environment only for this one run):

```bash
read -s -p "SYSTEM_ADMIN_PASSWORD: " SYSTEM_ADMIN_PASSWORD; echo
read -s -p "SYSTEM_DEMO_PASSWORD: " SYSTEM_DEMO_PASSWORD; echo
export SYSTEM_SCHOOL_ID=<uuid-from-the-lookup>
DATABASE_URL="postgresql://reading-advantage-production:<LOAD_PASSWORD>@127.0.0.1:15433/reading_advantage_v2" \
SYSTEM_SCHOOL_ID="$SYSTEM_SCHOOL_ID" \
SYSTEM_ADMIN_PASSWORD="$SYSTEM_ADMIN_PASSWORD" \
SYSTEM_DEMO_PASSWORD="$SYSTEM_DEMO_PASSWORD" \
pnpm --filter reading-advantage system-accounts
```

Expected output: `admin: created <uuid>` and `demo: created <uuid>`.
Stop if the script refuses the database, school, or environment.

## Step 8. Pin traffic, then deploy no-traffic (PM, gate G4)

The service follows the latest revision at 100 % (PM fact 18:40), so the
first gate is to pin 100 % to the legacy revision (deploy plan 7.1, G3):

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: latest-revision routing at 100 % (F34 accepted form).
Stop and re-check if the rule already differs.

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00794-sdj=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: a pin on `reading-advantage-web-00794-sdj` at 100 % with
no latest-revision routing. Stop on any other split.

List the build triggers in both regions (F32); a trigger that would
redeploy the legacy build and stays armed without a note stops the night
here and again before step 10:

```bash
gcloud builds triggers list --project=reading-advantage --region=asia-southeast1
gcloud builds triggers list --project=reading-advantage --region=global
```

Expected output: no armed trigger that rebuilds the legacy revision.
Stop and note any such trigger.

Outcome 2026-12-05: the PM disabled the legacy global Cloud Build trigger
Main (repository reading-advantage, push branch pattern `^main$`); the
export `trigger-main-before.yaml` stays beside the night record, so the
change is reversible.

Deploy the P5.10 image by digest with no traffic (PM decides: the two
live plain values `CLASSROOM_CLIENT_ID` and `VERTEX_CLIENT_EMAIL`; default
for each is the live plain value copied from the live service describe):

```bash
gcloud run deploy reading-advantage-web \
  --project=reading-advantage --region=asia-southeast1 \
  --image=asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web@sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741 \
  --no-traffic --tag=mono-494c8b6 \
  --service-account=1090865515742-compute@developer.gserviceaccount.com \
  --add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql \
  --min-instances=0 --max-instances=4 \
  --cpu=1 --memory=1Gi --concurrency=80 --timeout=3600s --cpu-boost \
  --port=8080 --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com,NEXT_PUBLIC_APP_URL=https://app.reading-advantage.com,CLASSROOM_CLIENT_ID=<live-plain-value>,CLASSROOM_REDIRECT_URI=https://app.reading-advantage.com/api/v1/classroom/oauth2/callback,VERTEX_CLIENT_EMAIL=<live-plain-value>,FIREBASE_PROJECT_ID=reading-advantage,NEXTAUTH_URL=https://app.reading-advantage.com,TRUST_PROXY_COUNT=1,CLIENT_IP_FROM=xff-rightmost,DATABASE_POOL_MAX=3" \
  --set-secrets="DATABASE_URL=ra-web-database-url-v2:latest,ACCESS_KEY=ra-web-access-key:latest,DISCORD_WEBHOOK_URL=ra-web-discord-webhook-url:latest,GOOGLE_TEXT_TO_SPEECH_API_KEY=ra-web-google-text-to-speech-api-key:latest,CLASSROOM_CLIENT_SECRET=ra-web-classroom-client-secret:latest,OPENAI_API_KEY=ra-web-openai-api-key:latest,VERTEX_PRIVATE_KEY=ra-web-vertex-private-key:latest,SERVICE_ACCOUNT_KEY=ra-web-service-account-key:latest,NEXTAUTH_SECRET=ra-web-nextauth-secret:latest"
```

No code in the release build reads `FIREBASE_CLIENT_EMAIL` or
`FIREBASE_PRIVATE_KEY` (repo-wide search, no match), so the new revision
does not carry the Firebase key that the credential rotation removes.
`FIREBASE_PROJECT_ID=reading-advantage` stays: `utils/google.ts:9` reads it
as the Vertex project.

Expected output: a new revision with tag `mono-494c8b6` at 0 % traffic;
the legacy revision keeps 100 %. The `--set-env-vars` and `--set-secrets`
lists replace the whole set, so they name every section 4 name and no
`AUTH_GOOGLE_*` name. `DATABASE_URL` comes from `ra-web-database-url-v2`.
Stop on any deploy error.

Prove the revision (PV-10; names only, never values):

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format="yaml(status.traffic)"
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].image)'
gcloud run revisions describe <NEW_REVISION> --project=reading-advantage --region=asia-southeast1 --format='value(spec.containers[0].env.name)'
```

Expected output: a traffic entry with tag `mono-494c8b6` at 0 % and its
URL (record it as `TAG_URL`); the image equals the digest above; the env
name set equals the section 4 list exactly with no section 4.3 name.
`<NEW_REVISION>` comes from the deploy output
(`status.latestCreatedRevisionName`). Stop on any mismatch.

## Step 9. Tag-URL smoke (PM)

The service allows unauthenticated requests (PV-2: public), so no identity
token header is needed; the app signs users in itself. Keep every call on
the tag revision.

```bash
export TAG_URL=<tag-url-from-step-8>
curl -s -o /dev/null -w '%{http_code}\n' "$TAG_URL/en/auth/signin"
curl -s "$TAG_URL/en/auth/signin" | grep -c "Sign in"
```

Expected output: `200`, then a count of at least 1. Stop on any other
status and keep traffic unchanged.

```bash
read -s -p "Demo password: " DEMO_PASSWORD; echo
read -s -p "Admin password: " ADMIN_PASSWORD; echo
curl -s -c cookies-demo.txt -D headers-demo.txt -o /dev/null -w '%{http_code}\n' -X POST "$TAG_URL/api/auth/login" -H 'Content-Type: application/json' -d "{\"username\":\"demo\",\"password\":\"$DEMO_PASSWORD\"}"
grep -ci '^set-cookie:' headers-demo.txt
curl -s -c cookies-admin.txt -o /dev/null -w '%{http_code}\n' -X POST "$TAG_URL/api/auth/login" -H 'Content-Type: application/json' -d "{\"username\":\"admin\",\"password\":\"$ADMIN_PASSWORD\"}"
```

Expected output: `200`, at least 1 cookie, `200`. A wrong password gives
401. Stop on any other status.

```bash
curl -s -b cookies-demo.txt "$TAG_URL/api/v1/articles" -o articles.json -w '%{http_code}\n'
ARTICLE_ROW=$(PGPASSWORD="$PGPASSWORD" psql -X -h 127.0.0.1 -p 55432 -U postgres -d reading_advantage_v2 -tAc "SELECT article_id || ' ' || id FROM multiple_choice_questions WHERE article_id IS NOT NULL LIMIT 1")
export ARTICLE_ID=$(echo "$ARTICLE_ROW" | cut -d' ' -f1) MCQ_ID=$(echo "$ARTICLE_ROW" | cut -d' ' -f2)
SAQ_ROW=$(PGPASSWORD="$PGPASSWORD" psql -X -h 127.0.0.1 -p 55432 -U postgres -d reading_advantage_v2 -tAc "SELECT article_id || ' ' || id FROM short_answer_questions WHERE article_id IS NOT NULL LIMIT 1")
export SAQ_ARTICLE_ID=$(echo "$SAQ_ROW" | cut -d' ' -f1) SAQ_ID=$(echo "$SAQ_ROW" | cut -d' ' -f2)
curl -s -b cookies-demo.txt "$TAG_URL/api/v1/articles/$ARTICLE_ID" -o article.json -w '%{http_code}\n'
curl -s -b cookies-demo.txt "$TAG_URL/api/v1/articles/$ARTICLE_ID/questions/mcq" -o mcq.json -w '%{http_code}\n'
```

Expected output: `200` on every call with non-empty bodies; the local IDs
come from the verified target, so they exist on v2 too. Stop on any
non-200 or an empty body.

```bash
curl -s -b cookies-demo.txt -o answer.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/$ARTICLE_ID/questions/mcq/$MCQ_ID" -H 'Content-Type: application/json' -d '{"selectedAnswer":"<one-option-from-mcq.json>","timeRecorded":5000}'
```

Expected output: `200` for a right or a wrong option. The PM copies one
option string from `mcq.json` into `<one-option-from-mcq.json>`. Stop on
any other status.

```bash
GAME_KEY=$(python3 -c "import uuid;print(uuid.uuid4())")
TS_MS=$(($(date +%s) * 1000))
curl -s -b cookies-demo.txt -o game.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/apk/complete" -H 'Content-Type: application/json' -d "{\"gameType\":\"dragon-flight\",\"difficulty\":\"medium\",\"score\":100,\"accuracy\":0.8,\"correctAnswers\":8,\"totalAttempts\":10,\"duration\":60000,\"victory\":true,\"idempotencyKey\":\"$GAME_KEY\",\"clientTimestamp\":$TS_MS}"
```

Expected output: `200` with a completion result. The demo account is a
student, so the student-only route accepts it; an admin account gets 403
here. Stop on any other status.

```bash
DEMO_ID=$(PGPASSWORD="$LOAD_PASSWORD" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=reading-advantage-production sslmode=disable" -tAc "SELECT id FROM users WHERE username='demo';")
curl -s -b cookies-demo.txt -o xplogs.json -w '%{http_code}\n' "$TAG_URL/api/v1/users/$DEMO_ID/xp-logs"
```

Expected output: `200` with the ledger rows from the game completion.
Stop on any other status.

```bash
curl -s -b cookies-demo.txt -o rating.json -w '%{http_code}\n' -X POST "$TAG_URL/api/v1/articles/$SAQ_ARTICLE_ID/questions/sa/$SAQ_ID/rate" -H 'Content-Type: application/json' -d '{"rating":5}'
```

Expected output: `200`. A rating outside 1 to 5 gives 400 with no write
(P5.6d clamp). Stop on any other status for a 1-to-5 rating.

## Step 10. Move traffic (PM, gate G5)

Repeat the F32 trigger lists from step 8 first; an armed legacy trigger
without a note stops the move.

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=<NEW_REVISION>=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
curl -s -o /dev/null -w '%{http_code}\n' https://app.reading-advantage.com/en/auth/signin
```

Expected output: 100 % on the new revision, then `200` on the public host.
`<NEW_REVISION>` is the step 8 revision. Stop on any other split and keep
the rollback command ready through the watch window.

## Step 11. Rollback (PM, gate G7)

Before the move, the tagged revision sits at 0 % (or the PM removes that
revision). After the move, return traffic to the untouched legacy revision:

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00794-sdj=100
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

Expected output: 100 % on `reading-advantage-web-00794-sdj` in two
consecutive reads. Stop and roll back on a failed smoke, an elevated 5xx
rate, an unexpected traffic split, or a severed database attachment. The
legacy database remains the archive and is never deleted.
