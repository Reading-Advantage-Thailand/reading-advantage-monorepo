# P4.8 Review deploy runbook: exact commands for the PM

Track: `reading_standard_base_20261126`. Task: P4.8 (plan.md line 505).
Status: **deploy not executed by an agent**. The PM runs every `gcloud`, `psql`, and deploy command in this file. No agent calls `gcloud`, pushes, deploys, or changes production traffic.

This runbook is a bounded documentation record for a non-production review deploy and a separate review database. It does not authorize a production deploy. The review subject is the exact commit `f687dc627717dc8d60c739c00582d1d6c49330c2`. Task P4.8b changed the app source after that commit. Section 10 rebuilds the review image from the new app SHA and updates the review service only.

**Execution status: the PM ran the cloud steps on 2026-12-02.** The PM built the review image, deployed the review service, migrated and seeded the review database, and ran the browser check. No agent ran `gcloud`, a remote `psql`, a Docker stage, a deploy, a seed, or a browser check. The PM must treat every cloud result as a fresh observation.

All commands are pasteable, ordered, and carry safe stops and assertions. Variables with unknown values are collected in section 0. The PM must fill every variable and confirm each discovery step before any mutating command. No secret value appears in this file or in any transcript the PM pastes. Never enable `set -x` where a credential exists. Never print a credential.

**Revision 2026-12-02 (task P4.8a).** The first migrate job run `reading-advantage-review-db-migrate-d6l8p` failed with `PostgresError 42501`, `must be able to SET ROLE "durable_job_audit_owner"`. Migration `0054` runs `SET ROLE` on a production role that the review login must never join. The design is in `review-db-owner-design.md` (Option R). The repository SQL stays byte-identical. The job now runs `pnpm --filter @reading-advantage/db review-migrate`. That script copies `packages/db/drizzle` to a temporary folder, renames `durable_job_audit_owner` to `review_audit_owner` and `durable_job_queue_runtime` to `review_queue_runtime` in the copy only, and migrates from the copy. No step in this file creates or grants a production role. The PM-built names are: service account `reading-review-run`, database `reading_advantage_demo_review`, login `reading_review_runtime`, job `reading-advantage-review-db-migrate`, secrets `reading-review-database-url` and `reading-review-next-public-base-url`, region `asia-southeast1`. The review service, the job, the two secrets, and the service account `reading-review-run@reading-advantage.iam.gserviceaccount.com` live in project `reading-advantage`. Only the Artifact Registry repository `primary-advantage-repo` and the builds are in project `primary-advantage`.

## Source citations (read-only facts)

Facts read from the repository. Recheck with the preflight in section 1.

| Fact | Source |
| --- | --- |
| Subject SHA `f687dc627717dc8d60c739c00582d1d6c49330c2` is an ancestor of HEAD. The app source (`apps/reading-advantage`, `packages/db`, `package.json`, lockfile) has no diff between that SHA and HEAD outside the approved paths of the two rounds. The P4.8a round adds `packages/db/package.json` (one script line), `packages/db/src/review-role-rewrite.ts`, `packages/db/scripts/review-migrate.ts`, and the three tests `packages/db/src/__tests__/review-role-rewrite.test.ts`, `review-deploy-runbook.test.ts`, and `review-migrate-entry.test.ts`. The P4.8b round adds the nine paths of section 10.1. Any other path under `apps` or `packages` stops the source checks. The first app image is built from the exact SHA; the migrate image is built from the commit that adds `review-migrate.ts` (section 6.1); the P4.8b image is built from the new app SHA (section 10.2). | `git merge-base --is-ancestor`, `git diff --stat f687dc62..HEAD -- apps/reading-advantage packages/db package.json pnpm-lock.yaml` (only the approved paths) |
| Review build: two Docker steps (build then push). Build-time flag `DOCKER_BUILDKIT=1` on the build step only. Tag `reading-advantage-review:$BUILD_ID` in `primary-advantage-repo`, region `asia-southeast1`. No deploy step, no service env, no `gcloud`, no `--set-env-vars`. | `apps/reading-advantage/cloudbuild-review.yaml` lines 1-23 |
| Production build tags `web/reading-advantage-web` and deploys service `reading-advantage-web` with `--allow-unauthenticated` and `--add-cloudsql-instances`. Read only. | `apps/reading-advantage/cloudbuild.yaml` lines 68-95, 110-111 |
| Dockerfile stages: `base` (node:22-alpine, pnpm 11.8.0 via corepack), `pruner` (copies root manifests plus `apps` and `packages`, runs `pnpm dlx turbo prune reading-advantage --docker`), `deps` (copies only `/app/out/json/` plus `.pnpmfile.cjs`, runs `pnpm install --frozen-lockfile`), `builder` (FROM deps, copies `/app/out/full/`, runs `pnpm turbo run build --filter=reading-advantage`), `runner` (standalone server, copies `public` and `docker-entrypoint.sh`, `PORT=8080`, `USER nextjs`). **The `deps` stage has manifests only; it has no migration files and no seed source.** | `apps/reading-advantage/Dockerfile` lines 18-48 |
| Runtime entrypoint rewrites only a loopback `DATABASE_URL` (`@localhost:5432/` or `@127.0.0.1:5432/`) to `host.containers.internal`. A cloud socket URL passes through untouched. | `apps/reading-advantage/docker-entrypoint.sh` lines 7-17 |
| DB client reads `DATABASE_URL`; in production it throws when unset. Socket URL support: `getDatabaseSocketPath` reads the `host` query param; `buildPostgresOptions` passes `{ path: "<socket>/.s.PGSQL.<port>" }` to postgres.js; `normalizePostgresConnectionString` strips the `host` param before handing the URL to postgres.js. Pool default `max: 3`, override `DATABASE_POOL_MAX`. | `packages/db/src/client.ts` lines 6-24; `packages/db/src/connection-options.ts` lines 8-99 |
| Migration `migrateProductDatabase` uses `normalizePostgresConnectionString` plus `buildPostgresOptions` on the direct URL. The socket form works for migrations. | `packages/db/scripts/migrate.ts` lines 4-21; `packages/db/src/migration.ts` lines 184-190 |
| Socket URL shape: `postgresql://USER:PASSWORD@localhost/DB_NAME?host=/cloudsql/PROJECT:REGION:INSTANCE`. The `host` value is the full connection name with the `/cloudsql/` prefix. Without it: `ECONNREFUSED 127.0.0.1:5432` or `unrecognized configuration parameter "host"`. | `docs/deployment/gcp-cloud-run-monorepo-deployment.md` lines 168-198; `connection-options.ts` |
| Migrations: `pnpm --filter @reading-advantage/db migrate` runs `tsx scripts/migrate.ts`. It uses `DIRECT_DATABASE_URL` or falls back to `DATABASE_URL`. Latest migration is `0076_xp_ledger_activity_type_key.sql` (index-only). The REVIEW DB uses `review-migrate` (`tsx scripts/review-migrate.ts`) and never the plain `migrate`. | `packages/db/package.json`; `packages/db/scripts/migrate.ts`; `packages/db/scripts/review-migrate.ts`; `packages/db/drizzle/` listing |
| `review-migrate` copies `packages/db/drizzle` to a new `mkdtemp` folder under the system temporary directory, rewrites both production role names in the copy only (exact token, fail closed on a surviving name, a wrong expected count, or an unsafe target), calls `migrateProductDatabase` with `migrationsFolder`, and deletes the folder in `finally`. Targets default to `review_audit_owner` and `review_queue_runtime`. `REVIEW_AUDIT_OWNER_ROLE` and `REVIEW_QUEUE_RUNTIME_ROLE` override them. | `packages/db/src/review-role-rewrite.ts`; `packages/db/scripts/review-migrate.ts`; `packages/db/src/migration.ts` lines 174-179 |
| `migrateProductDatabase` applies the whole journal inside ONE transaction (`client.begin`). A failed migration rolls back every earlier migration of that run and the ledger rows with it. The job runs the seeds only after `review-migrate` exits 0 (`&&`). | `packages/db/src/migration.ts` lines 192-230 |
| Seed entrypoints: `db:seed:small` = `SEED_SIZE=small tsx scripts/seed/seed.ts`; `db:seed:demo` = `tsx scripts/seed/demo-seed.ts`. `tsx` and `typescript` are workspace dependencies. Run `seed.ts` before `demo-seed.ts`: the demo seed updates articles that the base seed inserts. Both run from the full workspace with source present. | `apps/reading-advantage/package.json` scripts; root `package.json`; `apps/reading-advantage/scripts/seed/demo-seed.ts` |
| Demo seed refuses a remote target unless `ALLOW_DEMO_SEED_REMOTE=1`. A Cloud SQL socket URL has a `localhost` hostname plus a `host` query param and is refused by default. Never run the demo seed against production. | `apps/reading-advantage/scripts/seed/demo-seed-guard.ts`; `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 1557-1564 |
| Login endpoint is `POST /api/auth/login` with JSON `{"username":...,"password":...}`. Article routes are `/api/v1/articles` and `/api/v1/articles/<id>` plus `/questions/mcq`, `/questions/sa`, `/questions/laq`. The working local check uses exactly these. The demo login and password are defined in the seed source; the PM reads them there and supplies them securely, never from this file or a shell argument. | `apps/reading-advantage/app/api/auth/login/route.ts`; `apps/reading-advantage/app/api/v1/articles/route.ts`; `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 76-110, 332-337; `checks/seed-acceptance.sh` lines 1158-1233 |
| Login cookie is `httpOnly`, `sameSite=lax`, and `secure` when `NODE_ENV=production`. A loopback HTTP proxy may drop the cookie; test the browser explicitly and fall back to HTTPS. | `packages/api/src/routes/auth/login.ts` lines 47-49 |
| The id `8b4778e3-679b-436f-914c-113e70966e25` in `lib/demo-media.ts` is a synthetic fixture marker, not a seeded row. The seed assigns `randomUUID()` and sets `topic: "demo-lesson"`. Resolve the article id from the seeded DB or the list response, and verify `topic=demo-lesson`. | `apps/reading-advantage/lib/demo-media.ts` lines 17-23; `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 1096-1102 |
| Validated env keys: `ACCESS_KEY`, `NODE_ENV`, `NEXT_PHASE`, `HOST_PROOF_ENABLED`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_BASE_PATH`, `DISCORD_WEBHOOK_URL`, `RESEND_API_KEY`, `RESEND_FROM`, `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_TEXT_TO_SPEECH_API_KEY`. Other reads exist in app code (`NEXT_PUBLIC_APP_URL`, `OPENAI_API_KEY`, `CLASSROOM_*`, `FIREBASE_*`, `VERTEX_*`, `SERVICE_ACCOUNT_KEY`). **No app source reads `AUTH_SECRET`.** Do not create a fabricated `AUTH_SECRET`; keep unrelated integrations unset. | `apps/reading-advantage/lib/env.ts` lines 28-57; repo env-read scan |
| Review media: `demo-lesson.mp3` maps to `/demo-lesson/demo-lesson-1.mp3`; `-1`, `-2`, `-3` listed; cover maps to `/demo-lesson/cover.webp` for demo articles. Files exist under `apps/reading-advantage/public/demo-lesson/`. | `apps/reading-advantage/lib/demo-media.ts` lines 4-71; directory listing |
| **Build-context trap:** root `.gcloudignore` excludes `apps/*` with no `!apps/reading-advantage` re-include, and excludes `measure/`. Extracting an archive into a directory and submitting that directory still applies `.gcloudignore`. Use a `.tar.gz` as the Cloud Build source, or pass an explicit ignore file. | `.gcloudignore` lines 3-24; `gcloud builds submit --help` (`--ignore-file`) |
| P4.8 acceptance: paste deployed SHA, review URL, curl transcript, browser transcript for image/audio/translation/questions into `phase-p4-review.md`; add a signed-in legitimate game completion and a signed-in Start-then-answer flow; prove no production revision or traffic changed; then run `child-closeout.py`. Do not mark P4.8 done in plan.md. | `plan.md` lines 505-510 |

## PM read-only preflight, 04:05 (observed facts, not agent-executed)

The PM ran a read-only preflight. These are observations, not claims of a completed deploy:

- The Artifact Registry repository `primary-advantage-repo` exists **only** in project `primary-advantage`. It does **not** exist in `reading-advantage`.
- New PM decision: keep the exact source SHA `f687dc627717dc8d60c739c00582d1d6c49330c2` for the app image. Set `BUILD_PROJECT=primary-advantage`. The review YAML uses `$PROJECT_ID/primary-advantage-repo`, so submit it in `BUILD_PROJECT`. The built image is `asia-southeast1-docker.pkg.dev/primary-advantage/primary-advantage-repo/reading-advantage-review:$BUILD_ID`.
- PM record 2026-11-30 18:40 and PM names of 2026-12-02: the review service, the migrate job, the two review secrets, and the runtime service account `reading-review-run` live in project `reading-advantage`, so `APP_PROJECT=reading-advantage`. The same project holds the production service `reading-advantage-web` and the Cloud SQL instance (`SQL_PROJECT`). Only the Artifact Registry repository and the builds are in `primary-advantage`. The PM already granted `roles/artifactregistry.reader` on `primary-advantage-repo` to the `reading-advantage` serverless robot, and `roles/cloudsql.client` to `reading-review-run` on `reading-advantage` (that grant needed `--condition=None`, because the project policy has conditions).
- Build and status commands (submit, log, describe, artifact describe) use `BUILD_PROJECT`. Deploy, service, job, secrets, and runtime IAM use `APP_PROJECT`. Commands on the production service `$PROD_SERVICE` are READ ONLY.
- Cloud SQL instance confirmed: `reading-advantage:asia-southeast1:cloud-sql`, `POSTGRES_17`, `db-g1-small`. It holds 14 databases including production `reading_advantage`. The review DB `reading_advantage_demo_review` was absent at preflight.
- Production service revision at preflight: `reading-advantage-web-00794-sdj`, traffic `100%` on that revision, URL `https://reading-advantage-web-hxamzdhgwa-as.a.run.app`. The PM will capture the before state again when ready, and the PM runs all mutating sections in daytime after GCP cost cleanup ends. No simultaneous infrastructure changes. The PM uses the approved admin credential supplied through a private card.
- Before-state evidence from preflight is recorded here as an observation. No before-state file is kept on disk. Section 2.2 reads the live production state, and section 8 compares it with this preflight record.

## 0. Variables the PM must set or confirm

Run this block first. It only reads state and sets local shell variables. It makes no cloud change. If a discovery command returns empty or conflicting values, stop and confirm with the owner. Do not invent a Cloud SQL instance.

```bash
set -euo pipefail
# Worktree is allowed to be ahead of the subject SHA by documentation commits.
REPO=/home/daniebo/Desktop/rama-worktrees/reading-standard-base
EXACT_SHA=f687dc627717dc8d60c739c00582d1d6c49330c2
cd "$REPO"
git merge-base --is-ancestor "$EXACT_SHA" HEAD || { echo "STOP: subject SHA is not an ancestor"; exit 1; }
test "$(git branch --show-current)" = "reading/standard-base" || { echo "STOP: wrong branch"; exit 1; }
# Prove the app source has not changed since the subject SHA outside the approved paths.
# The approved paths of the P4.8a and P4.8b rounds are excluded. Any other path stops the check.
APPROVED_EXCLUDES=(
  ':(exclude)packages/db/package.json'
  ':(exclude)packages/db/scripts/review-migrate.ts'
  ':(exclude)packages/db/src/review-role-rewrite.ts'
  ':(exclude)packages/db/src/__tests__/review-role-rewrite.test.ts'
  ':(exclude)packages/db/src/__tests__/review-deploy-runbook.test.ts'
  ':(exclude)packages/db/src/__tests__/review-migrate-entry.test.ts'
  ':(exclude)packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts'
  ':(exclude)apps/reading-advantage/__tests__/controllers/user-xp-logs-ledger-keys-red.test.ts'
  ':(exclude)apps/reading-advantage/app/api/v1/apk/complete/route.ts'
  ':(exclude)apps/reading-advantage/app/api/v1/apk/routes.test.ts'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.refresh.test.tsx'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.test.tsx'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.tsx'
  ':(exclude)apps/reading-advantage/jest.config.ts'
  ':(exclude)apps/reading-advantage/jest.setup.ts'
  ':(exclude)apps/reading-advantage/server/controllers/user-controller.ts'
  ':(exclude)packages/domain/package.json'
)
APP_DIFF="$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml turbo.json .pnpmfile.cjs "${APPROVED_EXCLUDES[@]}")"
test -z "$APP_DIFF" || { echo "STOP: app source differs from subject SHA: $APP_DIFF"; exit 1; }
echo "source check: subject SHA is ancestor and app source is unchanged"

BUILD_PROJECT=primary-advantage     # Artifact Registry repo lives here (PM preflight)
APP_PROJECT=reading-advantage       # review service, job, secrets, runtime SA, AND the production service (read only)
REGION=asia-southeast1              # from cloudbuild-review.yaml
AR_REPO=primary-advantage-repo      # from cloudbuild-review.yaml
SERVICE=reading-advantage-review    # NEW distinct review service
JOB=reading-advantage-review-db-migrate  # PM-built migrate and seed job
PROD_SERVICE=reading-advantage-web  # production service; READ ONLY
REVIEW_DB=reading_advantage_demo_review  # distinct DB; never production
MAINT_DB=postgres                   # maintenance DB for admin psql; read only

# Confirmed by PM preflight; keep explicit so no command guesses them.
SQL_PROJECT=reading-advantage
SQL_INSTANCE=cloud-sql
FULL_CONNECTION="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
REVIEW_DB_USER="${REVIEW_DB_USER:-reading_review_runtime}"  # PM-built NOSUPERUSER review login
REVIEW_SA_NAME=reading-review-run   # PM-built review runtime service account
REVIEW_RUNTIME_SA="${REVIEW_SA_NAME}@${APP_PROJECT}.iam.gserviceaccount.com"
REVIEW_DB_URL_SECRET=reading-review-database-url
REVIEW_BASE_URL_SECRET=reading-review-next-public-base-url

echo "BUILD_PROJECT=$BUILD_PROJECT APP_PROJECT=$APP_PROJECT REGION=$REGION AR_REPO=$AR_REPO"
echo "SERVICE=$SERVICE JOB=$JOB PROD_SERVICE=$PROD_SERVICE REVIEW_DB=$REVIEW_DB"
echo "SQL_CONNECTION=$FULL_CONNECTION REVIEW_RUNTIME_SA=$REVIEW_RUNTIME_SA"
```

Every later block that runs in a new shell must set the variables it uses again or stop with `: "${VAR:?STOP}"`. Section 6 does this.

Cost note: the service uses `--min 0 --max 1` and `--cpu-throttling`, so idle compute is not billed. Cloud SQL and Artifact Registry storage still incur cost while the review DB and image exist. Keep min 0 after acceptance. Do not claim the review is free.

## 1. Preflight: source, tool, and config checks (read-only)

```bash
set -euo pipefail
cd "$REPO"
git merge-base --is-ancestor "$EXACT_SHA" HEAD
APPROVED_EXCLUDES=(
  ':(exclude)packages/db/package.json'
  ':(exclude)packages/db/scripts/review-migrate.ts'
  ':(exclude)packages/db/src/review-role-rewrite.ts'
  ':(exclude)packages/db/src/__tests__/review-role-rewrite.test.ts'
  ':(exclude)packages/db/src/__tests__/review-deploy-runbook.test.ts'
  ':(exclude)packages/db/src/__tests__/review-migrate-entry.test.ts'
  ':(exclude)packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts'
  ':(exclude)apps/reading-advantage/__tests__/controllers/user-xp-logs-ledger-keys-red.test.ts'
  ':(exclude)apps/reading-advantage/app/api/v1/apk/complete/route.ts'
  ':(exclude)apps/reading-advantage/app/api/v1/apk/routes.test.ts'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.refresh.test.tsx'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.test.tsx'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.tsx'
  ':(exclude)apps/reading-advantage/jest.config.ts'
  ':(exclude)apps/reading-advantage/jest.setup.ts'
  ':(exclude)apps/reading-advantage/server/controllers/user-controller.ts'
  ':(exclude)packages/domain/package.json'
)
[ -z "$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml turbo.json .pnpmfile.cjs "${APPROVED_EXCLUDES[@]}")" ]
git status --short   # untracked gate files are expected; preserve them
python3 - <<'PY'
from pathlib import Path
text = Path("apps/reading-advantage/cloudbuild-review.yaml").read_text()
assert "reading-advantage-review:$BUILD_ID" in text
assert "primary-advantage-repo" in text
assert "DOCKER_BUILDKIT=1" in text
assert "asia-southeast1-docker.pkg.dev/$PROJECT_ID/primary-advantage-repo" in text
for forbidden in ("run deploy", "gcloud", "--set-env-vars", "--set-secrets"):
    assert forbidden not in text, f"forbidden in review config: {forbidden}"
print("review config: build/push only, no deploy, no service env")
PY
gcloud auth list
gcloud config get-value project
gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" --project="$BUILD_PROJECT"
```

Stop if any assertion fails. Note the `.gcloudignore` trap: use the `.tar.gz` source in section 3.

## 2. Confirm the Cloud SQL instance, then create the review DB and role

Do not skip confirmation. A wrong instance touches a shared production database. The PM preflight already identified `reading-advantage:asia-southeast1:cloud-sql` (`POSTGRES_17`, `db-g1-small`, 14 databases including production `reading_advantage`). Recheck the identity before mutation.

PM status 2026-12-02: the PM already created the login `reading_review_runtime` and the database `reading_advantage_demo_review`. Section 2.3 is then a record of how they were created: skip its `CREATE ROLE` and `CREATE DATABASE` and run the section 2.5 proofs. The review roles `review_audit_owner` and `review_queue_runtime` come from section 6.0, not from section 2.3.

### 2.1 Reconfirm the instance from preflight

```bash
set -euo pipefail
: "${SQL_PROJECT:?STOP: set SQL_PROJECT from preflight}"
: "${SQL_INSTANCE:?STOP: set SQL_INSTANCE from preflight}"
gcloud sql instances describe "$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='value(name,region,databaseVersion,settings.tier)'
echo "STOP CHECK: confirm this exact instance with the owner before continuing: ${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
```

### 2.2 Confirm the production state against the preflight record

The PM preflight recorded the production state in this file. The record holds the production revision `reading-advantage-web-00794-sdj` with 100 percent traffic on that revision. It also holds the service URL `https://reading-advantage-web-hxamzdhgwa-as.a.run.app` and 14 Cloud SQL databases, including production `reading_advantage`.

No before-state file is kept on disk. Section 8 compares the live state with that preflight record. Read the live production state now and confirm it still matches the record. A different revision name, traffic target, traffic percent, URL, or database count is a stop condition.

```bash
set -euo pipefail
PREFLIGHT_REVISION=reading-advantage-web-00794-sdj
PREFLIGHT_TRAFFIC_REVISION=reading-advantage-web-00794-sdj
PREFLIGHT_TRAFFIC_PERCENT=100
PREFLIGHT_URL=https://reading-advantage-web-hxamzdhgwa-as.a.run.app
LIVE_REVISION="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.latestReadyRevisionName)')"
LIVE_TRAFFIC_REVISION="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.traffic[0].revisionName)')"
LIVE_TRAFFIC_PERCENT="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.traffic[0].percent)')"
LIVE_URL="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.url)')"
echo "live production revision:         $LIVE_REVISION"
echo "live production traffic revision: $LIVE_TRAFFIC_REVISION"
echo "live production traffic percent:  $LIVE_TRAFFIC_PERCENT"
echo "live production URL:              $LIVE_URL"
if [ "$LIVE_REVISION" != "$PREFLIGHT_REVISION" ]; then
  echo "STOP: the production revision differs from the preflight record $PREFLIGHT_REVISION"
  exit 1
fi
if [ "$LIVE_TRAFFIC_REVISION" != "$PREFLIGHT_TRAFFIC_REVISION" ]; then
  echo "STOP: the traffic target revision differs from the preflight record $PREFLIGHT_TRAFFIC_REVISION"
  exit 1
fi
if [ "$LIVE_TRAFFIC_PERCENT" != "$PREFLIGHT_TRAFFIC_PERCENT" ]; then
  echo "STOP: the traffic percent differs from the preflight record $PREFLIGHT_TRAFFIC_PERCENT"
  exit 1
fi
if [ "$LIVE_URL" != "$PREFLIGHT_URL" ]; then
  echo "STOP: the service URL differs from the preflight record $PREFLIGHT_URL"
  exit 1
fi
echo 'production revision, traffic target, traffic percent, and URL match the preflight record'
```

### 2.3 Create the dedicated review role and DB with approved admin access

Do **not** create a default Cloud SQL superuser login and do **not** assert IAM grants without proof. Use an approved admin path through the Cloud SQL Auth Proxy and the maintenance database. The PM supplies the admin credentials interactively. No password is echoed, stored in a file, or placed in argv.

The PM must have an approved admin login for the shared instance. If no approved admin path exists, stop and get one. Do not use production application credentials for administration.

Set the full connection name and a safe role-name regex before any SQL. The regex allows only lowercase letters, digits, and underscores, starting with a letter. Stop if the confirmed role name does not match.

```bash
set -euo pipefail
: "${SQL_INSTANCE:?STOP: confirm the instance first}"
: "${SQL_PROJECT:?STOP: confirm the project first}"
: "${REVIEW_DB_USER:?STOP: set the review role name}"
FULL_CONNECTION="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
printf '%s' "$REVIEW_DB_USER" | grep -Eq '^[a-z][a-z0-9_]*$' || { echo 'STOP: role name must match ^[a-z][a-z0-9_]*$'; exit 1; }
echo "safe review role name: $REVIEW_DB_USER"
```

**PM terminal 1 — run this in the foreground, in its own terminal.** It stays running. Use v2 `cloud-sql-proxy`; the v1 `cloud_sql_proxy -instances=...` form is obsolete and is not used here. Authenticate with an approved admin identity first.

```bash
cloud-sql-proxy --address 127.0.0.1 --port 15433 "$FULL_CONNECTION"
```

**PM terminal 2 — connect with psql.** psql prompts for the admin password. `-v` supplies the role name to psql variables. No password is in argv or a file.

```bash
set -euo pipefail
read -r -s -p "Approved Cloud SQL admin user: " SQL_ADMIN_USER; echo
psql "host=127.0.0.1 port=15433 dbname=${MAINT_DB} user=${SQL_ADMIN_USER} sslmode=disable" \
  -v REVIEW_DB_USER="$REVIEW_DB_USER"
```

In that `psql` session, run these statements. The role name comes from the `-v` variable. For `\password`, type the **literal confirmed role name** (for example `\password reading_review_user`); psql does not expand variables in that meta-command. No password appears in any statement.

```sql
-- Run in the maintenance DB as the approved admin. Read-only checks first.
SELECT current_database(), current_user, session_user;
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole
  FROM pg_roles WHERE rolname = :'REVIEW_DB_USER';
-- Stop if the role already exists with any elevated flag. Do not alter production grants.

CREATE ROLE :"REVIEW_DB_USER" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
-- Now type:  \password <literal-review-role-name>
-- The \password prompt reads twice from the terminal. The value is never echoed.
```

`NOSUPERUSER`, `NOCREATEDB`, and `NOCREATEROLE` describe role-level attributes. They do not prevent the role from being a member of an elevated group. Verify membership explicitly in section 2.5. Do not grant or revoke any right on any other database.

Exit psql, then create the database owned by that role from the same admin session:

```bash
set -euo pipefail
psql "host=127.0.0.1 port=15433 dbname=${MAINT_DB} user=${SQL_ADMIN_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 \
  -c "SELECT current_database(), current_user;"
# Verify ownership after creation with a separate -c; no password in argv.
psql "host=127.0.0.1 port=15433 dbname=${MAINT_DB} user=${SQL_ADMIN_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 \
  -c "CREATE DATABASE \"${REVIEW_DB}\" OWNER \"${REVIEW_DB_USER}\";"
psql "host=127.0.0.1 port=15433 dbname=${MAINT_DB} user=${SQL_ADMIN_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 \
  -c "SELECT datname, pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = '${REVIEW_DB}';"
```

If `CREATE ROLE` or `CREATE DATABASE` fails, stop. Do not grant rights on any existing database. Do not change production grants.

### 2.4 Build the review DATABASE_URL without printing the password

The role password was set with `\password` and is not in any file. Read it back into the shell from the terminal, percent-encode username and password, and keep the URL only in a local variable. The `host` query value is the **full** connection name with the `/cloudsql/` prefix.

```bash
set -euo pipefail
: "${SQL_INSTANCE:?STOP: confirm instance}"
: "${SQL_PROJECT:?STOP: confirm project}"
: "${REVIEW_DB_USER:?STOP: set review role}"
read -r -s -p "Review role password (set with \\password above): " REVIEW_DB_PASSWORD; echo
# Percent-encode user and password with Python on stdin. Nothing is echoed.
REVIEW_DB_USER_ENC="$(printf '%s' "$REVIEW_DB_USER" | python3 -c 'import sys,urllib.parse; print(urllib.parse.quote(sys.stdin.read(), safe=""))')"
REVIEW_DB_PASS_ENC="$(printf '%s' "$REVIEW_DB_PASSWORD" | python3 -c 'import sys,urllib.parse; print(urllib.parse.quote(sys.stdin.read(), safe=""))')"
unset REVIEW_DB_PASSWORD
FULL_CONNECTION="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
export REVIEW_DATABASE_URL="postgresql://${REVIEW_DB_USER_ENC}:${REVIEW_DB_PASS_ENC}@localhost/${REVIEW_DB}?host=/cloudsql/${FULL_CONNECTION}"
unset REVIEW_DB_USER_ENC REVIEW_DB_PASS_ENC
# Do NOT echo $REVIEW_DATABASE_URL. Assert only non-secret structure.
python3 - <<'PY'
import os
u = os.environ["REVIEW_DATABASE_URL"]
assert "host=/cloudsql/" in u, "missing /cloudsql/ socket prefix"
assert "localhost/" in u, "wrong host form"
print("review URL structure OK: socket prefix and localhost host present")
PY
```

### 2.5 Fail-closed proof against the review DB before migrations

Run these checks through the Auth Proxy before migrations. The review DB **owner must have CREATE on the database** so migrations can create schemas and tables. The role itself stays unprivileged at the cluster level. Stop on any mismatch.

First, admin checks in the maintenance DB. These prove the role has no elevated attributes and no membership in an elevated group, and that the review DB owner is exactly the review role.

```bash
set -euo pipefail
# Terminal 2, maintenance DB, approved admin. No password in argv.
PGPASSWORD="$ADMIN_PASS" psql "host=127.0.0.1 port=15433 dbname=${MAINT_DB} user=${SQL_ADMIN_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 -v REVIEW_DB_USER="$REVIEW_DB_USER" -v REVIEW_DB="$REVIEW_DB" <<'SQL'
SELECT current_database(), current_user, session_user;
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole
  FROM pg_roles WHERE rolname = :'REVIEW_DB_USER';
-- Elevated group membership: must return zero rows.
SELECT r.rolname AS member_of
  FROM pg_auth_members m
  JOIN pg_roles r ON r.oid = m.roleid
 WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = :'REVIEW_DB_USER')
   AND (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole);
-- Database owner must be the review role.
SELECT datname, pg_get_userbyid(datdba) AS owner
  FROM pg_database WHERE datname = :'REVIEW_DB';
SQL
unset ADMIN_PASS
```

Required: the `pg_roles` row has `rolsuper=f`, `rolcreatedb=f`, `rolcreaterole=f`; the elevated-membership query returns zero rows; the owner equals `REVIEW_DB_USER`. Any other result is a stop condition. Do not change production ACLs.

Second, review-role checks inside the review DB. The password comes from `read -s`, never from argv.

```bash
set -euo pipefail
read -r -s -p "Review role password for verification: " VERIFY_PASS; echo
PGPASSWORD="$VERIFY_PASS" psql "host=127.0.0.1 port=15433 dbname=${REVIEW_DB} user=${REVIEW_DB_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 <<'SQL'
SELECT current_database(), current_user, session_user;
SELECT rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname = current_user;
SELECT has_database_privilege(current_user, current_database(), 'CREATE') AS can_create;
SQL
unset VERIFY_PASS
```

Required: `current_database()` equals `reading_advantage_demo_review`, `current_user` equals `REVIEW_DB_USER`, all three role flags are `false`, and **`can_create` is `true`**. `can_create=false` is a stop condition: the owner cannot create the schema and tables the migrations need. Never run migrations or seed against the production URL.

## 3. Build and push the exact SHA with the review Cloud Build config

Use a restricted `.tar.gz` of the exact SHA as the Cloud Build source. A directory upload still applies `.gcloudignore`; a `.tar.gz` does not. Never archive `HEAD` or the working tree. Do not use `rm -rf`. Use `mktemp` on the main disk (`/home/daniebo/...`).

### 3.1 Measured source budget at the exact SHA

These sizes come from `git ls-tree -r -l f687dc627717dc8d60c739c00582d1d6c49330c2`. They are blob bytes, not disk allocation.

| Path set | Files | Bytes |
| --- | ---: | ---: |
| Whole tracked tree | 93,651 | 2,268,837,492 |
| `apps/` | 8,684 | 1,322,213,718 |
| `apps/reading-advantage/` | 1,402 | 193,044,995 |
| `packages/` | 76,500 | 427,671,126 |
| Excluded `packages/advantage-play-kit/assets/` | 72,806 | 335,689,539 |
| Excluded `packages/game-cartridges-3d/assets/` | 543 | 43,114,965 |
| Retained `packages/` bytes | — | 48,866,622 |
| Five root build manifests | 5 | 954,337 |
| Other apps' top-level `package.json` files | 12 | 25,419 |
| Final archive blob bytes | — | 242,891,373 |

The final archive measured **159,346,476 bytes (159.346 MB)**. A fresh extraction measured **242,891,373 apparent bytes**. The tar listing held 5,604 entries. It held all 13 app manifests, including Reading, and no file under another app except its top-level `package.json` and directory entry.

The archive excludes both package asset trees. `@reading-advantage/advantage-play-kit` builds with `tsc` over `src/**/*`; its production source has no filesystem read. `@reading-advantage/game-cartridges` builds with `tsup` and `tsc` over `src`; its production source has no filesystem read. Turbo prune did not add `@reading-advantage/game-cartridges-3d`, so its assets are outside the Reading graph. The TypeScript base is `packages/config/tsconfig/base.json` (720 bytes), retained through `packages/`; the exact SHA has no root `tsconfig` file.

Local proof ran on 2026-11-30 without network access:

- `git archive` used only `$EXACT_SHA` and the pathspec below.
- Extraction used a fresh empty directory under `/home/daniebo/reading-archive-proof-6767`.
- Turbo 2.9.18 ran `prune reading-advantage --docker --no-update-notifier` from that directory. It exited 0, wrote 28 files under `out/json`, and wrote 3,327 files under `out/full`.
- A negative fixture removed all 12 other app manifests. The same prune exited 0 with the same 28 and 3,327 file counts. Other apps' manifests are not required for this prune. The archive keeps them because `apps/*` is a workspace pattern and the requested source set includes them.
- The workspace also declares `services/*`. No service manifest or source is needed for this prune.
- The `deps` install and `builder` stage were not run. Their behavior is reasoned from the Dockerfile and package build scripts, not claimed as a local build proof.

### 3.2 Create, verify, and submit the restricted archive

```bash
set -euo pipefail
cd "$REPO"
git merge-base --is-ancestor "$EXACT_SHA" HEAD
test "$(git branch --show-current)" = "reading/standard-base"
APPROVED_EXCLUDES=(
  ':(exclude)packages/db/package.json'
  ':(exclude)packages/db/scripts/review-migrate.ts'
  ':(exclude)packages/db/src/review-role-rewrite.ts'
  ':(exclude)packages/db/src/__tests__/review-role-rewrite.test.ts'
  ':(exclude)packages/db/src/__tests__/review-deploy-runbook.test.ts'
  ':(exclude)packages/db/src/__tests__/review-migrate-entry.test.ts'
  ':(exclude)packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts'
  ':(exclude)apps/reading-advantage/__tests__/controllers/user-xp-logs-ledger-keys-red.test.ts'
  ':(exclude)apps/reading-advantage/app/api/v1/apk/complete/route.ts'
  ':(exclude)apps/reading-advantage/app/api/v1/apk/routes.test.ts'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.refresh.test.tsx'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.test.tsx'
  ':(exclude)apps/reading-advantage/components/apk/StudentCartridgeHost.tsx'
  ':(exclude)apps/reading-advantage/jest.config.ts'
  ':(exclude)apps/reading-advantage/jest.setup.ts'
  ':(exclude)apps/reading-advantage/server/controllers/user-controller.ts'
  ':(exclude)packages/domain/package.json'
)
APP_DIFF="$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .pnpmfile.cjs "${APPROVED_EXCLUDES[@]}")"
test -z "$APP_DIFF" || { echo "STOP: app source differs from subject SHA: $APP_DIFF"; exit 1; }

BUILD_TMP="$(mktemp -d -p /home/daniebo review-build.XXXXXX)"
ARCHIVE="${BUILD_TMP}/source-${EXACT_SHA}.tar.gz"
ARCHIVE_PATHS=(
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  turbo.json
  .pnpmfile.cjs
  packages
  apps/reading-advantage
  ':(glob)apps/*/package.json'
  ':(exclude)packages/advantage-play-kit/assets'
  ':(exclude)packages/game-cartridges-3d/assets'
)
git archive --format=tar.gz --output="$ARCHIVE" "$EXACT_SHA" "${ARCHIVE_PATHS[@]}"

# One tar listing, then grep the saved file. grep -q on a live tar stream can
# SIGPIPE under pipefail and falsely fail the check.
TAR_LIST="${BUILD_TMP}/tar-list.txt"
tar -tzf "$ARCHIVE" > "$TAR_LIST"
ARCHIVE_BYTES="$(stat -c %s "$ARCHIVE")"
test "$ARCHIVE_BYTES" -lt 200000000 || { echo "STOP: archive is not under 200 MB: $ARCHIVE_BYTES"; exit 1; }
for path in \
  package.json \
  pnpm-lock.yaml \
  pnpm-workspace.yaml \
  turbo.json \
  .pnpmfile.cjs \
  packages/config/tsconfig/base.json \
  apps/reading-advantage/cloudbuild-review.yaml \
  apps/reading-advantage/Dockerfile \
  packages/db/scripts/migrate.ts \
  packages/db/src/migration.ts \
  apps/reading-advantage/scripts/seed/seed.ts \
  apps/reading-advantage/scripts/seed/demo-seed.ts; do
  grep -Fxq "$path" "$TAR_LIST" || { echo "STOP: missing $path in archive"; exit 1; }
done

OTHER_APP_RE='^apps/(accounting|accounts|activity-vinext-fixture|advantage-games|codecamp-advantage|marketing|primary-advantage|sales-advantage|science-advantage|storytime|workbooks|www-reading-advantage)/'
UNEXPECTED="${BUILD_TMP}/unexpected-other-app-files.txt"
grep -E "$OTHER_APP_RE" "$TAR_LIST" | grep -Ev '^apps/[^/]+/$|^apps/[^/]+/package.json$' > "$UNEXPECTED" || true
test ! -s "$UNEXPECTED" || { echo 'STOP: another app has more than package.json'; cat "$UNEXPECTED"; exit 1; }
if grep -Eq '^packages/(advantage-play-kit|game-cartridges-3d)/assets/' "$TAR_LIST"; then
  echo 'STOP: excluded package assets are present'; exit 1
fi
printf 'archive_bytes=%s archive_path=%s\n' "$ARCHIVE_BYTES" "$ARCHIVE"
du -h "$ARCHIVE"

# Submit the .tar.gz as the positional source. A directory would invoke .gcloudignore.
BUILD_ID="$(gcloud builds submit \
  --project="$BUILD_PROJECT" \
  --region="$REGION" \
  --async \
  --format='value(id)' \
  --config=apps/reading-advantage/cloudbuild-review.yaml \
  "$ARCHIVE" | tee "${BUILD_TMP}/submit.log" | tail -1)"
: "${BUILD_ID:?STOP: set BUILD_ID from the submit output before continuing}"
export BUILD_ID

# Wait for THIS build to reach a terminal state. An immediate describe sees
# QUEUED or WORKING and proves nothing. Stream logs for the exact ID first.
gcloud builds log --stream "$BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
  | tee "${BUILD_TMP}/submit-stream.log"
# Bounded polling of the SAME ID. Never resubmit on a non-terminal status.
for i in $(seq 1 90); do
  STATUS="$(gcloud builds describe "$BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
    --format='value(status)')"
  case "$STATUS" in
    SUCCESS) break ;;
    FAILURE|TIMEOUT|CANCELLED|EXPIRED|ERROR) echo "STOP: build $BUILD_ID terminal status $STATUS"; exit 1 ;;
  esac
  sleep 20
done
test "$STATUS" = SUCCESS || { echo 'STOP: build did not reach SUCCESS within the bound'; exit 1; }
gcloud builds describe "$BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
  --format='value(id,status,results.images[0].name,results.images[0].digest)' \
  | tee "${BUILD_TMP}/build-status.txt"
grep -q 'SUCCESS' "${BUILD_TMP}/build-status.txt" || { echo 'STOP: build did not succeed'; exit 1; }

export REVIEW_IMAGE="asia-southeast1-docker.pkg.dev/${BUILD_PROJECT}/${AR_REPO}/reading-advantage-review:${BUILD_ID}"
gcloud artifacts docker images describe "$REVIEW_IMAGE" --project="$BUILD_PROJECT" \
  | tee "${BUILD_TMP}/image-describe.txt"
grep -qE 'digest|Digest' "${BUILD_TMP}/image-describe.txt" || { echo 'STOP: artifact digest not shown'; exit 1; }
echo "pushed review image: $REVIEW_IMAGE"
echo "archive retained at: $ARCHIVE (for the migration build in section 6)"
```

The image address is `asia-southeast1-docker.pkg.dev/primary-advantage/primary-advantage-repo/reading-advantage-review:$BUILD_ID`, not `web/reading-advantage-web`. The build runs in `BUILD_PROJECT=primary-advantage` because the repo exists only there. The tag is immutable evidence of the build.

## 4. Create review Secret Manager entries (names only; no values in this file)

Create review-specific secrets. Values are added from local variables through stdin so they are never printed or stored in a transcript. If a secret already exists, add a new version; do not overwrite a production secret.

```bash
set -euo pipefail
REVIEW_DB_URL_SECRET=reading-review-database-url
REVIEW_BASE_URL_SECRET=reading-review-next-public-base-url

for secret in "$REVIEW_DB_URL_SECRET" "$REVIEW_BASE_URL_SECRET"; do
  gcloud secrets describe "$secret" --project="$APP_PROJECT" >/dev/null 2>&1 ||
    gcloud secrets create "$secret" --project="$APP_PROJECT" --replication-policy=automatic
done
# The review URL secret version is added after the service URL exists (section 5).

# Add the review DATABASE_URL from section 2.4. It is already in the environment.
printf '%s' "$REVIEW_DATABASE_URL" |
  gcloud secrets versions add "$REVIEW_DB_URL_SECRET" --project="$APP_PROJECT" --data-file=-
echo "review DB URL secret version added; value not printed"
```

**Do not create `AUTH_SECRET`.** No app source reads it. The app uses PostgreSQL-backed sessions via the auth adapter; the cookie is configured in `packages/api/src/routes/auth/login.ts`. Keep unrelated integrations (`OPENAI_API_KEY`, `CLASSROOM_*`, `FIREBASE_*`, `VERTEX_*`, `SERVICE_ACCOUNT_KEY`, `DISCORD_WEBHOOK_URL`, etc.) unset for the review. If a browser check needs one, create a review-specific value in a separately approved step.

Existing vs newly created:

- **New:** `reading-advantage-review` service, the roles `review_audit_owner` and `review_queue_runtime` (section 6.0), and the migrate image `reading-review-migrate:$MIGRATE_SHA` (section 6.2). The service account, DB, login, secrets, and job already exist from the PM build.
- **Existing, PM-built (2026-12-02):** review login `reading_review_runtime`, review DB `reading_advantage_demo_review`, service account `reading-review-run`, job `reading-advantage-review-db-migrate`, and both review secrets, all in project `reading-advantage`. Each block here is idempotent and skips a create that already exists.
- **Existing, read only:** production project `reading-advantage`, build project `primary-advantage`, region `asia-southeast1`, Artifact Registry `primary-advantage-repo` (in `primary-advantage` only), Cloud SQL `reading-advantage:asia-southeast1:cloud-sql`, production service `reading-advantage-web`, production secrets and production `DATABASE_URL`.

The PM runs all mutating sections in daytime, after GCP cost cleanup ends, with the approved admin credential supplied through a private card. Do not run simultaneous infrastructure changes. No agent executes these commands.

## 5. Deploy the NEW review service (never the production service)

Private IAM by default: no `--allow-unauthenticated`. Access uses an authenticated identity or the proxy. A compelling need for public access requires owner approval and is not assumed. The app still requires sign-in.

```bash
set -euo pipefail
gcloud iam service-accounts describe "$REVIEW_RUNTIME_SA" --project="$APP_PROJECT" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "${REVIEW_SA_NAME:-reading-review-run}" \
    --display-name="Reading review Cloud Run runtime" --project="$APP_PROJECT"

# Grant ONLY the secrets this service uses. Verify current IAM before asserting.
gcloud secrets get-iam-policy "$REVIEW_DB_URL_SECRET" --project="$APP_PROJECT"
gcloud secrets add-iam-policy-binding "$REVIEW_DB_URL_SECRET" \
  --project="$APP_PROJECT" --member="serviceAccount:${REVIEW_RUNTIME_SA}" \
  --role="roles/secretmanager.secretAccessor"

# The image lives in BUILD_PROJECT (primary-advantage). The PM already granted Artifact
# Registry reader on the repository to the reading-advantage serverless robot. This is a
# READ-ONLY check of that grant. Never add a project-wide grant.
READING_PROJECT_NUMBER="$(gcloud projects describe "$APP_PROJECT" --format='value(projectNumber)')"
: "${READING_PROJECT_NUMBER:?STOP: could not derive the reading-advantage project number}"
RUNTIME_ARTIFACT_SA="service-${READING_PROJECT_NUMBER}@serverless-robot-prod.iam.gserviceaccount.com"
echo "artifact reader member: $RUNTIME_ARTIFACT_SA"
gcloud artifacts repositories get-iam-policy "$AR_REPO" \
  --location="$REGION" --project="$BUILD_PROJECT" --format=json > "${BUILD_TMP:-/tmp}/ar-iam.json"
python3 - "$RUNTIME_ARTIFACT_SA" "${BUILD_TMP:-/tmp}/ar-iam.json" <<'PY'
import json, sys
member, path = sys.argv[1:3]
policy = json.load(open(path, encoding="utf-8"))
ok = any(b.get("role") == "roles/artifactregistry.reader" and f"serviceAccount:{member}" in b.get("members", []) for b in policy.get("bindings", []))
assert ok, "STOP: the reading-advantage serverless robot lacks roles/artifactregistry.reader on the repository; the PM adds it at repository level only"
print("artifact registry reader grant present for the reading-advantage serverless robot")
PY

# Cloud SQL Client on the project that owns the instance. The PM already granted it.
# The project policy has conditions, so the add command needs --condition=None.
# Check before granting.
gcloud projects get-iam-policy "$SQL_PROJECT" \
  --flatten='bindings[].members' --filter="bindings.members:serviceAccount:${REVIEW_RUNTIME_SA}" \
  --format='table(bindings.role)' || true
gcloud projects add-iam-policy-binding "$SQL_PROJECT" \
  --member="serviceAccount:${REVIEW_RUNTIME_SA}" --role="roles/cloudsql.client" --condition=None

gcloud run deploy "$SERVICE" \
  --project="$APP_PROJECT" --region="$REGION" \
  --image="$REVIEW_IMAGE" \
  --service-account="$REVIEW_RUNTIME_SA" \
  --no-allow-unauthenticated \
  --add-cloudsql-instances="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}" \
  --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest" \
  --set-env-vars="NODE_ENV=production,DATABASE_POOL_MAX=3" \
  --min=0 --max=1 --cpu-throttling --cpu=1 --memory=1Gi \
  --timeout=60m --platform=managed
# 1GiB is the default. Drop to 512Mi only on explicit owner decision after evidence.

REVIEW_URL="$(gcloud run services describe "$SERVICE" --project="$APP_PROJECT" \
  --region="$REGION" --format='value(status.url)')"
printf '%s' "$REVIEW_URL" |
  gcloud secrets versions add "$REVIEW_BASE_URL_SECRET" --project="$APP_PROJECT" --data-file=-
gcloud secrets add-iam-policy-binding "$REVIEW_BASE_URL_SECRET" \
  --project="$APP_PROJECT" --member="serviceAccount:${REVIEW_RUNTIME_SA}" \
  --role="roles/secretmanager.secretAccessor"

# IMPORTANT: --set-secrets REPLACES all bindings. Use --update-secrets to add
# NEXT_PUBLIC_BASE_URL while keeping DATABASE_URL.
gcloud run services update "$SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --update-secrets="NEXT_PUBLIC_BASE_URL=${REVIEW_BASE_URL_SECRET}:latest"
# If the tool rejects --update-secrets, pass the COMPLETE list with --set-secrets:
# --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest,NEXT_PUBLIC_BASE_URL=${REVIEW_BASE_URL_SECRET}:latest"
echo "review URL: $REVIEW_URL"
```

`NEXT_PUBLIC_*` values are normally inlined at build time. The review config has no `NEXT_PUBLIC_BASE_URL` build arg, so a runtime secret may not rewrite inlined client bundles. The browser check in section 8 uses the run.app URL and relative paths. If a client fetch points at localhost, record it as a finding. Do not modify `cloudbuild-review.yaml` in this task.

## 6. Migrate and seed the REVIEW DB with a separate Cloud Run Job

The `deps` stage has manifests only. It cannot run migrations or seed. Use the **existing** `builder` stage of the exact `apps/reading-advantage/Dockerfile`, which contains the full pruned workspace with migration and seed source. The `COPY packages ./packages` line of the `pruner` stage copies all of `packages/db`, so the `review-migrate` script and the rewrite module reach the image. Verify every source path in the archive before building.

**Source of the migrate image.** The app image stays on the review subject `$EXACT_SHA`. The migrate image is built from the commit that added `packages/db/scripts/review-migrate.ts` (`MIGRATE_SHA`). `MIGRATE_SHA` is the LAST commit that changed any of the six approved P4.8a files: `packages/db/package.json` (one script line), `src/review-role-rewrite.ts`, `scripts/review-migrate.ts`, and the three tests `src/__tests__/review-role-rewrite.test.ts`, `review-deploy-runbook.test.ts`, and `review-migrate-entry.test.ts`. Section 6.1 proves the difference from `$EXACT_SHA` is exactly those six paths (an exact list, not a pattern) and that every later commit touches only `measure/`. The PM-built job `reading-advantage-review-db-migrate` still holds the old image (`11e31dab`) and the old command. Section 6.3 replaces both before any execute.

**The review DB ledger holds rewritten hashes (design O3).** `review-migrate` migrates from a rewritten copy. The ledger of `reading_advantage_demo_review` therefore stores the rewritten hashes for `0052` and `0054`. Run only `review-migrate` against this database. The plain `migrate` command and the `doctor` command fail closed there with `Migration ledger hash mismatch`. Never run either one against the review DB.

**Partial state from the failed run `reading-advantage-review-db-migrate-d6l8p`.** `migrateProductDatabase` runs the whole journal inside one transaction (`client.begin`, `packages/db/src/migration.ts` lines 192-230). The `0054` failure rolled back every earlier migration and the ledger rows of that run. The job command joins the steps with `&&`, so the seeds never ran. The review DB must be empty. Section 6.3.0 proves that with a read-only check. If it shows tables or ledger rows, stop: dropping a database is a deletion, and it needs the owner's approval (section 11).

### 6.0 Review-DB role setup (PM, approved admin, BEFORE the job)

The review login `reading_review_runtime` has no `CREATEROLE`. It cannot create the two review roles. The approved admin creates them once. No step here creates a production role, and no step links a production role to any login. The roles are `NOLOGIN NOINHERIT` and carry no elevated attribute, so the check inside migration `0052` accepts them. `INHERIT FALSE` keeps the login from holding the owner privileges by default. `SET TRUE` lets migration `0054` run `SET ROLE review_audit_owner` and `RESET ROLE`.

The setup runs as ONE transaction in this order: (a) create both review roles if absent; (b) verify the EXACT approved membership set; (c) only then the membership grant; (d) verify the exact set again. `ON_ERROR_STOP` ends the session on the first error, and the open transaction rolls back, so a failed check never leaves a role or the grant in place. A second run is safe: the checks accept the rows of the first run.

**The creator row.** On PostgreSQL 16 and later, a role that a non-superuser `CREATEROLE` admin creates is granted to that admin automatically with `ADMIN TRUE, INHERIT FALSE, SET FALSE`. The Cloud SQL admin is not a superuser, so each review role holds this one row after creation. The checks accept exactly this row, for the setup session's `current_user`, and reject a creator row that carries `SET` or `INHERIT`. A superuser admin has no creator row, and the checks accept that too. Run a rerun as the same admin that created the roles.

**The exact approved set.**
- Each review role holds the six attributes `NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS` and is a member of no role.
- `review_queue_runtime` is held by nobody except the creator row.
- `review_audit_owner` is held by nobody except the creator row and, after the grant, the one runtime row (`reading_review_runtime`, `ADMIN FALSE, INHERIT FALSE, SET TRUE`).
- The login `reading_review_runtime` is a member of no role at all, except that one runtime row. The check counts ALL memberships of the login. After the grant it requires exactly one row.
- The login reaches no production or elevated role through any chain of memberships.

Before you run it, edit the `prod_roles` array in the check function: add every role that owns production objects and that you can name (for example the owner role of the production tables). The two durable-job production roles are already listed.

Run this in terminal 2 with the Auth Proxy from section 2.3 running. The admin password comes from `read -s`, never from argv.

```bash
set -euo pipefail
: "${SQL_ADMIN_USER:?STOP: set the approved admin user from section 2.3}"
: "${MAINT_DB:?STOP: set MAINT_DB from section 0}"
read -r -s -p "Approved Cloud SQL admin password: " ADMIN_PASS; echo
PGPASSWORD="$ADMIN_PASS" psql "host=127.0.0.1 port=15433 dbname=${MAINT_DB} user=${SQL_ADMIN_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;
-- (a) Create both review roles if absent.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'review_audit_owner') THEN
    CREATE ROLE review_audit_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'review_queue_runtime') THEN
    CREATE ROLE review_queue_runtime NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;
-- The check function lives in the session's temporary schema and is dropped at the end.
CREATE FUNCTION pg_temp.review_setup_check(after_membership boolean) RETURNS void
LANGUAGE plpgsql AS $fn$
DECLARE
  r text;
  prod_roles text[] := ARRAY['durable_job_audit_owner', 'durable_job_queue_runtime'];
  login_oid oid;
  audit_oid oid;
BEGIN
  SELECT oid INTO login_oid FROM pg_roles
   WHERE rolname = 'reading_review_runtime'
     AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole;
  IF login_oid IS NULL THEN
    RAISE EXCEPTION 'the review login is missing or holds an elevated attribute';
  END IF;
  SELECT oid INTO audit_oid FROM pg_roles WHERE rolname = 'review_audit_owner';
  FOREACH r IN ARRAY ARRAY['review_audit_owner', 'review_queue_runtime'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_roles
       WHERE rolname = r
         AND NOT rolcanlogin AND NOT rolinherit AND NOT rolsuper AND NOT rolcreatedb
         AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls
    ) THEN
      RAISE EXCEPTION 'review role % is missing or holds an elevated attribute', r;
    END IF;
    IF EXISTS (
      SELECT 1 FROM pg_auth_members m
       WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = r)
    ) THEN
      RAISE EXCEPTION 'review role % is a member of another role', r;
    END IF;
    -- Holder set: the creator row (this session, ADMIN only) and, for the audit owner,
    -- the exact runtime row. Nothing else.
    IF EXISTS (
      SELECT 1 FROM pg_auth_members m
        JOIN pg_roles h ON h.oid = m.member
       WHERE m.roleid = (SELECT oid FROM pg_roles WHERE rolname = r)
         AND NOT (
           (h.rolname = current_user
            AND m.admin_option AND NOT m.inherit_option AND NOT m.set_option)
           OR (r = 'review_audit_owner' AND h.oid = login_oid
               AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option)
         )
    ) THEN
      RAISE EXCEPTION 'review role % has a holder outside the approved set', r;
    END IF;
  END LOOP;
  -- The login: no membership except the one exact runtime row.
  IF EXISTS (
    SELECT 1 FROM pg_auth_members m
     WHERE m.member = login_oid
       AND NOT (m.roleid = audit_oid
                AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option)
  ) THEN
    RAISE EXCEPTION 'the review login holds a membership outside the approved set';
  END IF;
  IF (SELECT count(*) FROM pg_auth_members m WHERE m.member = login_oid) > 1
     OR (after_membership
         AND (SELECT count(*) FROM pg_auth_members m WHERE m.member = login_oid) <> 1) THEN
    RAISE EXCEPTION 'the review login must hold exactly the approved membership rows';
  END IF;
  IF EXISTS (
    WITH RECURSIVE closure(roleid) AS (
      SELECT m.roleid FROM pg_auth_members m WHERE m.member = login_oid
      UNION
      SELECT m.roleid FROM pg_auth_members m JOIN closure c ON m.member = c.roleid
    )
    SELECT 1 FROM closure c JOIN pg_roles x ON x.oid = c.roleid
     WHERE x.rolname = ANY (prod_roles) OR x.rolsuper OR x.rolcreatedb OR x.rolcreaterole
  ) THEN
    RAISE EXCEPTION 'the review login reaches a production or elevated role through its memberships';
  END IF;
END
$fn$;
-- (b) Verify BEFORE any membership change. A rerun may already hold the exact runtime row.
SELECT pg_temp.review_setup_check(false);
-- (c) Only now the membership.
GRANT review_audit_owner TO reading_review_runtime WITH INHERIT FALSE, SET TRUE;
-- (d) Verify the exact set again: the login holds exactly one row.
SELECT pg_temp.review_setup_check(true);
COMMIT;
-- Read-only proof after the commit. Expected: both roles f/f/f/f/f/f/f; the login holds
-- review_audit_owner with inherit_option f and set_option t.
SELECT rolname, rolcanlogin, rolinherit, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls
  FROM pg_roles WHERE rolname IN ('review_audit_owner', 'review_queue_runtime') ORDER BY rolname;
SELECT r.rolname AS member_of, m.admin_option, m.inherit_option, m.set_option
  FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid
 WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = 'reading_review_runtime')
 ORDER BY r.rolname;
SQL
unset ADMIN_PASS
```

Stop if any check raises an error: nothing is committed. The membership form with `INHERIT FALSE, SET TRUE` needs PostgreSQL 16 or later. The instance is `POSTGRES_17`.

**Optional PM check, read-only: `PUBLIC` holds `CONNECT` on the instance databases by default.** This check is not a step. It does not change anything. The design does not depend on a revoke. Run it as the approved admin to record the state.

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

A `NULL` `datacl` means the default ACL applies, and the default grants `CONNECT` to `PUBLIC`. A revoke is a production change and belongs to the PM and Daniel (design note section 5).

### 6.1 Verify source paths in a fresh archive of the migrate commit

Create a NEW restricted archive from `MIGRATE_SHA`. Do not reuse the section 3 archive: it is built from `$EXACT_SHA` and lacks the new files. Use the same pathspec as section 3.

```bash
set -euo pipefail
: "${BUILD_TMP:?STOP: set BUILD_TMP from section 3}"
cd "$REPO"
test "$(git branch --show-current)" = "reading/standard-base"
git merge-base --is-ancestor "$EXACT_SHA" HEAD
# The exact approved P4.8a file list. Any other path fails the checks below.
APPROVED_FILES=(
  packages/db/package.json
  packages/db/scripts/review-migrate.ts
  packages/db/src/review-role-rewrite.ts
  packages/db/src/__tests__/review-role-rewrite.test.ts
  packages/db/src/__tests__/review-deploy-runbook.test.ts
  packages/db/src/__tests__/review-migrate-entry.test.ts
)
# MIGRATE_SHA is the last commit that changed any approved file.
MIGRATE_SHA="$(git log -1 --format=%H -- "${APPROVED_FILES[@]}")"
: "${MIGRATE_SHA:?STOP: no commit holds the approved P4.8a files}"
git merge-base --is-ancestor "$MIGRATE_SHA" HEAD
# The migrate commit differs from the subject SHA by exactly the approved files.
DIFF_FILES="$(git diff --name-only "$EXACT_SHA" "$MIGRATE_SHA" -- apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .pnpmfile.cjs | sort)"
EXPECTED_FILES="$(printf '%s\n' "${APPROVED_FILES[@]}" | sort)"
test "$DIFF_FILES" = "$EXPECTED_FILES" || { echo "STOP: unexpected difference between the subject SHA and the migrate SHA:"; echo "$DIFF_FILES"; exit 1; }
# Every later commit touches only measure/.
LATER_DIFF="$(git diff --name-only "$MIGRATE_SHA" HEAD | grep -v '^measure/' || true)"
test -z "$LATER_DIFF" || { echo "STOP: a commit after the migrate commit touches code: $LATER_DIFF"; exit 1; }

MIGRATE_ARCHIVE="${BUILD_TMP}/migrate-source-${MIGRATE_SHA}.tar.gz"
ARCHIVE_PATHS=(
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  turbo.json
  .pnpmfile.cjs
  packages
  apps/reading-advantage
  ':(glob)apps/*/package.json'
  ':(exclude)packages/advantage-play-kit/assets'
  ':(exclude)packages/game-cartridges-3d/assets'
)
git archive --format=tar.gz --output="$MIGRATE_ARCHIVE" "$MIGRATE_SHA" "${ARCHIVE_PATHS[@]}"
TAR_LIST="${BUILD_TMP}/tar-list-migrate.txt"
tar -tzf "$MIGRATE_ARCHIVE" > "$TAR_LIST"
ARCHIVE_BYTES="$(stat -c %s "$MIGRATE_ARCHIVE")"
test "$ARCHIVE_BYTES" -lt 200000000 || { echo "STOP: archive is not under 200 MB: $ARCHIVE_BYTES"; exit 1; }
for path in \
  package.json \
  pnpm-lock.yaml \
  pnpm-workspace.yaml \
  turbo.json \
  .pnpmfile.cjs \
  packages/config/tsconfig/base.json \
  apps/reading-advantage/Dockerfile \
  packages/db/scripts/migrate.ts \
  packages/db/scripts/review-migrate.ts \
  packages/db/src/migration.ts \
  packages/db/src/review-role-rewrite.ts \
  packages/db/drizzle/0052_durable_jobs.sql \
  packages/db/drizzle/0054_chunky_dazzler.sql \
  packages/db/drizzle/meta/_journal.json \
  apps/reading-advantage/scripts/seed/seed.ts \
  apps/reading-advantage/scripts/seed/demo-seed.ts; do
  grep -Fxq "$path" "$TAR_LIST" || { echo "STOP: missing $path"; exit 1; }
done
OTHER_APP_RE='^apps/(accounting|accounts|activity-vinext-fixture|advantage-games|codecamp-advantage|marketing|primary-advantage|sales-advantage|science-advantage|storytime|workbooks|www-reading-advantage)/'
UNEXPECTED="${BUILD_TMP}/unexpected-migrate-app-files.txt"
grep -E "$OTHER_APP_RE" "$TAR_LIST" | grep -Ev '^apps/[^/]+/$|^apps/[^/]+/package.json$' > "$UNEXPECTED" || true
test ! -s "$UNEXPECTED" || { echo 'STOP: another app has more than package.json'; cat "$UNEXPECTED"; exit 1; }
if grep -Eq '^packages/(advantage-play-kit|game-cartridges-3d)/assets/' "$TAR_LIST"; then
  echo 'STOP: excluded package assets are present'; exit 1
fi
echo "MIGRATE_SHA=$MIGRATE_SHA"
echo "MIGRATE_ARCHIVE=$MIGRATE_ARCHIVE"
echo "all build, migration, rewrite, and seed sources present in the restricted migrate archive"
```

Set `MIGRATE_SHA` and `MIGRATE_ARCHIVE` in the shell that runs 6.2 with the two values printed above.

### 6.2 Build a migration/seed image with the EXISTING Dockerfile builder stage

Do not generate a custom Dockerfile. The `builder` stage of the exact `apps/reading-advantage/Dockerfile` already contains the full pruned workspace, migration files, the rewrite module, and seed source. Submit `MIGRATE_ARCHIVE` from section 6.1 as the positional source. The Cloud Build config is a real file created in a local temp directory; `gcloud builds submit` uploads the config itself. Set `DOCKER_BUILDKIT=1` in the build step's `env`. The image tag carries `MIGRATE_SHA`, so it differs from the old image `11e31dab`.

```bash
set -euo pipefail
: "${BUILD_TMP:?STOP: set BUILD_TMP from section 3}"
: "${MIGRATE_SHA:?STOP: set MIGRATE_SHA from section 6.1}"
: "${MIGRATE_ARCHIVE:?STOP: set MIGRATE_ARCHIVE from section 6.1}"
: "${BUILD_PROJECT:?STOP: set BUILD_PROJECT from section 0}"
: "${AR_REPO:?STOP: set AR_REPO from section 0}"
: "${REGION:?STOP: set REGION from section 0}"
test -f "$MIGRATE_ARCHIVE"
MIGRATE_CONFIG="${BUILD_TMP}/cloudbuild-review-migrate.yaml"
MIGRATE_IMAGE="asia-southeast1-docker.pkg.dev/${BUILD_PROJECT}/${AR_REPO}/reading-review-migrate:${MIGRATE_SHA}"
cat > "$MIGRATE_CONFIG" <<EOF
steps:
  - name: gcr.io/cloud-builders/docker
    env: ["DOCKER_BUILDKIT=1"]
    args:
      - build
      - --file
      - apps/reading-advantage/Dockerfile
      - --target
      - builder
      - --tag
      - ${MIGRATE_IMAGE}
      - .
images:
  - ${MIGRATE_IMAGE}
options:
  machineType: E2_HIGHCPU_8
  diskSizeGb: 100
  logging: CLOUD_LOGGING_ONLY
EOF
cat "$MIGRATE_CONFIG"

MIGRATE_BUILD_ID="$(gcloud builds submit \
  --project="$BUILD_PROJECT" --region="$REGION" \
  --async --format='value(id)' \
  --config="$MIGRATE_CONFIG" "$MIGRATE_ARCHIVE" | tee "${BUILD_TMP}/migrate-submit.log" | tail -1)"
: "${MIGRATE_BUILD_ID:?STOP: set MIGRATE_BUILD_ID from submit output}"
# Stream logs for THIS build, then poll the SAME ID to a terminal state.
gcloud builds log --stream "$MIGRATE_BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
  | tee "${BUILD_TMP}/migrate-stream.log"
for i in $(seq 1 90); do
  MSTATUS="$(gcloud builds describe "$MIGRATE_BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
    --format='value(status)')"
  case "$MSTATUS" in
    SUCCESS) break ;;
    FAILURE|TIMEOUT|CANCELLED|EXPIRED|ERROR) echo "STOP: migration build $MIGRATE_BUILD_ID terminal status $MSTATUS"; exit 1 ;;
  esac
  sleep 20
done
test "$MSTATUS" = SUCCESS || { echo 'STOP: migration build did not reach SUCCESS within the bound'; exit 1; }
gcloud builds describe "$MIGRATE_BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
  --format='value(id,status,results.images[0].name,results.images[0].digest)' \
  | tee "${BUILD_TMP}/migrate-status.txt"
grep -q 'SUCCESS' "${BUILD_TMP}/migrate-status.txt" || { echo 'STOP: migration image build did not succeed'; exit 1; }
echo "migration image: $MIGRATE_IMAGE (build $MIGRATE_BUILD_ID SUCCESS)"
```

If the migration image build or any path verification fails, stop. Do not substitute the standalone `runner` stage; it has no seed scripts. Do not weaken the seed guard.

### 6.3 Create and run the review job

Section 6.0 must have run first. The job uses the review socket URL from the review secret. It exports `DIRECT_DATABASE_URL` from `DATABASE_URL`, runs `review-migrate`, then the canonical seed, then the demo seed with `ALLOW_DEMO_SEED_REMOTE=1` only on this job. The job sets `REVIEW_AUDIT_OWNER_ROLE=review_audit_owner` and `REVIEW_QUEUE_RUNTIME_ROLE=review_queue_runtime`, the names that section 6.0 created.

The job guard parses `DATABASE_URL` with the `node` runtime already present in the builder image. It asserts the URL pathname is exactly `/reading_advantage_demo_review`, the user is exactly `REVIEW_DB_USER`, and the `host` query parameter is exactly `/cloudsql/$FULL_CONNECTION`. It fails closed before any write. Section 2.5 already proved the role and DB identity through `psql`; this guard protects the job at execute time.

#### 6.3.0 Prove the review DB is empty (read-only, PM, through the Auth Proxy)

```bash
set -euo pipefail
: "${REVIEW_DB:?STOP: set REVIEW_DB}"
: "${REVIEW_DB_USER:?STOP: set REVIEW_DB_USER}"
read -r -s -p "Review role password for verification: " VERIFY_PASS; echo
PGPASSWORD="$VERIFY_PASS" psql "host=127.0.0.1 port=15433 dbname=${REVIEW_DB} user=${REVIEW_DB_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 <<'SQL'
SELECT current_database(), current_user;
SELECT count(*) AS public_tables FROM pg_tables WHERE schemaname = 'public';
SELECT to_regclass('drizzle.__drizzle_migrations') AS ledger_table;
SQL
unset VERIFY_PASS
```

Required: `current_database` is `reading_advantage_demo_review`, `public_tables` is `0`, and `ledger_table` is empty. A first run of this job on a clean DB then starts at migration `0000`. If the output differs, stop. A non-empty review DB needs the owner's deletion approval before a drop and recreate (section 11).

#### 6.3.1 Update or create the job, verify the resource, execute

```bash
set -euo pipefail
: "${SQL_PROJECT:?STOP: set SQL_PROJECT from section 0}"
: "${SQL_INSTANCE:?STOP: set SQL_INSTANCE from section 0}"
: "${REGION:?STOP: set REGION from section 0}"
: "${APP_PROJECT:?STOP: set APP_PROJECT from section 0}"
: "${BUILD_PROJECT:?STOP: set BUILD_PROJECT from section 0}"
: "${AR_REPO:?STOP: set AR_REPO from section 0}"
: "${REVIEW_DB:?STOP: set REVIEW_DB from section 0}"
: "${REVIEW_DB_USER:?STOP: set REVIEW_DB_USER from section 0}"
: "${REVIEW_RUNTIME_SA:?STOP: set REVIEW_RUNTIME_SA from section 0}"
: "${REVIEW_DB_URL_SECRET:?STOP: set REVIEW_DB_URL_SECRET from section 0}"
: "${MIGRATE_SHA:?STOP: set MIGRATE_SHA from section 6.1}"
: "${BUILD_TMP:?STOP: set BUILD_TMP from section 3}"
# Set and export FULL_CONNECTION in THIS shell. A new shell has it unset, and set -u would abort.
export FULL_CONNECTION="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
MIGRATE_IMAGE="asia-southeast1-docker.pkg.dev/${BUILD_PROJECT}/${AR_REPO}/reading-review-migrate:${MIGRATE_SHA}"
JOB=reading-advantage-review-db-migrate
GUARD="node -e \"const u=new URL(process.env.DATABASE_URL);if(u.pathname!=='/${REVIEW_DB}'||u.username!=='${REVIEW_DB_USER}'||u.searchParams.get('host')!=='/cloudsql/${FULL_CONNECTION}'){console.error('STOP: review URL identity mismatch');process.exit(3)}\""
ARGS="-lc,export DIRECT_DATABASE_URL=\"\$DATABASE_URL\" && ${GUARD} && pnpm --filter @reading-advantage/db review-migrate && pnpm --filter reading-advantage db:seed:small && pnpm --filter reading-advantage db:seed:demo"
JOB_ENV="NODE_ENV=production,ALLOW_DEMO_SEED_REMOTE=1,REVIEW_AUDIT_OWNER_ROLE=review_audit_owner,REVIEW_QUEUE_RUNTIME_ROLE=review_queue_runtime"
echo "$ARGS"   # contains no credential; safe to display

# The PM already created $JOB with the OLD image and the OLD command. Inspect it, then replace both.
# Never silently execute a pre-existing stale job.
if gcloud run jobs describe "$JOB" --project="$APP_PROJECT" --region="$REGION" >/dev/null 2>&1; then
  echo "JOB EXISTS: inspect before update; stale config is a stop condition"
  gcloud run jobs describe "$JOB" --project="$APP_PROJECT" --region="$REGION" --format=json \
    | python3 -c 'import json,sys; d=json.load(sys.stdin); ts=d.get("spec",{}).get("template",{}).get("spec",{}); task=ts.get("template",{}).get("spec",ts); c=task.get("containers",[{}])[0]; print("image:",c.get("image")); print("serviceAccount:",task.get("serviceAccountName")); print("args:"," ".join(c.get("args",[])))'
  read -r -p "Type UPDATE to replace this job with the verified config: " CONFIRM
  test "$CONFIRM" = UPDATE || { echo 'STOP: stale job not updated'; exit 1; }
  gcloud run jobs update "$JOB" \
    --project="$APP_PROJECT" --region="$REGION" \
    --image="$MIGRATE_IMAGE" \
    --service-account="$REVIEW_RUNTIME_SA" \
    --set-cloudsql-instances="$FULL_CONNECTION" \
    --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest" \
    --set-env-vars="$JOB_ENV" \
    --command=sh --args="$ARGS"
else
  gcloud run jobs create "$JOB" \
    --project="$APP_PROJECT" --region="$REGION" \
    --image="$MIGRATE_IMAGE" \
    --service-account="$REVIEW_RUNTIME_SA" \
    --set-cloudsql-instances="$FULL_CONNECTION" \
    --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest" \
    --set-env-vars="$JOB_ENV" \
    --command=sh --args="$ARGS"
fi

# Verify the ACTUAL job resource config before execute. Fail on any mismatch.
# Cloud Run Jobs JSON nests the container and the service account under
# spec.template.spec.template.spec (the task spec). Read both from that one spec.
# Print only selected non-secret fields; secret values are never printed.
gcloud run jobs describe "$JOB" --project="$APP_PROJECT" --region="$REGION" --format=json \
  | tee "${BUILD_TMP}/job-config.json" >/dev/null
python3 - "$MIGRATE_IMAGE" "$REVIEW_DB" "$REVIEW_DB_USER" "$FULL_CONNECTION" "$REVIEW_DB_URL_SECRET" "$REVIEW_RUNTIME_SA" "${BUILD_TMP}/job-config.json" <<'PY'
import json, sys
image, dbname, dbuser, conn, secret, sa, path = sys.argv[1:8]
d = json.load(open(path, encoding="utf-8"))
jobspec = d.get("spec", {}).get("template", {}).get("spec", {})
# The task spec holds the containers and the service account. A flat shape is the fallback.
nested = jobspec.get("template", {}).get("spec")
task = nested if isinstance(nested, dict) and "containers" in nested else jobspec
c = task.get("containers", [{}])[0]
args = " ".join(c.get("args", []))
env = [e for e in c.get("env", []) if isinstance(e, dict)]
names = {e.get("name") for e in env}
print("image:", c.get("image"))
print("serviceAccount:", task.get("serviceAccountName"))
print("env names:", sorted(names))
assert c.get("image") == image, "STOP: job image mismatch"
assert task.get("serviceAccountName") == sa, "STOP: job service account mismatch"
assert "review-migrate" in args, "STOP: job command does not run review-migrate"
assert "db migrate" not in args, "STOP: job command still runs the plain migrate"
assert f"u.pathname!=='/{dbname}'" in args, "STOP: job DB guard mismatch"
assert f"u.username!=='{dbuser}'" in args, "STOP: job user guard mismatch"
assert f"/cloudsql/{conn}" in args, "STOP: job socket guard mismatch"
assert "ALLOW_DEMO_SEED_REMOTE" in names, "STOP: seed opt-in missing"
assert "DATABASE_URL" in names, "STOP: DATABASE_URL binding missing"
assert any(e.get("name") == "REVIEW_AUDIT_OWNER_ROLE" and e.get("value") == "review_audit_owner" for e in env), "STOP: audit owner role env mismatch"
assert any(e.get("name") == "REVIEW_QUEUE_RUNTIME_ROLE" and e.get("value") == "review_queue_runtime" for e in env), "STOP: queue runtime role env mismatch"
assert any(e.get("name") == "DATABASE_URL" and e.get("valueFrom", {}).get("secretKeyRef", {}).get("name") == secret for e in env), "STOP: DATABASE_URL must reference the review secret"
assert not any(e.get("name") == "DATABASE_URL" and "value" in e for e in env), "STOP: literal DATABASE_URL value present"
print("job image, service account, review-migrate command, DB/socket/user guard, secret ref, role env, and seed opt-in verified")
PY
echo 'execute only now'

gcloud run jobs execute "$JOB" --project="$APP_PROJECT" --region="$REGION" --wait
gcloud logging read \
  "resource.type=\"cloud_run_job\" AND resource.labels.job_name=\"${JOB}\"" \
  --project="$APP_PROJECT" --limit=120 \
  --format='value(timestamp,severity,textPayload,jsonPayload.message)'
```

The first log line of the run is a JSON object with `"operation":"review_migrate"`. It lists `changedFiles` (`0052_durable_jobs.sql`, `0054_chunky_dazzler.sql`) and `counts`. The counts come from the copy: audit owner 13 and queue runtime 6 at the review subject. A different count fails closed before any database connection. The entry point also refuses a role name outside the review allowlist (`review_audit_owner`, `review_queue_runtime`) before any connection, and it stops before the first migration statement unless `current_database()` is `reading_advantage_demo_review` and `current_user` is `reading_review_runtime`.

Migration 0076 is index-only and must run before the new app code serves awards. If the seed fails on the socket URL, stop. Do not point at production. Do not remove the seed guard.

## 7. Authenticated access and proof of DB/service isolation

With private IAM, every direct `run.app` request needs an identity token. Cookies are `Secure` when `NODE_ENV=production`. For curl against `run.app`, use HTTPS and a bearer token on every request. For the browser, use `gcloud run services proxy` over loopback HTTP and explicitly test whether Chromium stores and sends the `Secure` cookie; if it blocks, stop and switch to the HTTPS browser path described in section 7.3.

### 7.1 Authenticated curl (HTTPS, token on every request)

```bash
set -euo pipefail
ID_TOKEN="$(gcloud auth print-identity-token)"
# Reuse $ID_TOKEN on EVERY run.app request. Do not reuse the first curl only.
curl -sS -o /tmp/opencode/review-signin.html -w 'review_http=%{http_code}\n' \
  -H "Authorization: Bearer $ID_TOKEN" "$REVIEW_URL/en/auth/signin"
grep -qi 'Sign in' /tmp/opencode/review-signin.html && echo 'sign-in marker present'
unset ID_TOKEN
```

### 7.2 Resolve the seeded Fiction article, then sign in and check the API

The sign-in name is `users.username`, not the e-mail address. The seeded demo student is `demo-student-b1`. The e-mail address of that student answers 401 with `Invalid username or password`. The password comes from the seed source, not from this file. The id `8b4778e3-...` in `lib/demo-media.ts` is a synthetic fixture marker, **not** a seeded row.

Use the seeded Fiction article `Article 1: Fiction Sample` for the article and the audio checks. The seed sets `audioUrl` only for the Fiction, Non-Fiction, and Fantasy topics. The Mystery article `395cb390-ad91-4bf4-9ade-bce1223f0dee` has no seeded narration, so its listen button is disabled. Resolve the Fiction article id from the seeded review DB through the Auth Proxy, or from the actual `/api/v1/articles` list response. Fail closed if the row is not a `demo-lesson` article.

Resolve from the DB (authoritative; run in PM terminal 2 through the proxy):

```bash
set -euo pipefail
read -r -s -p "Review role password: " VERIFY_PASS; echo
ARTICLE_ID="$(PGPASSWORD="$VERIFY_PASS" psql -t -A \
  "host=127.0.0.1 port=15433 dbname=${REVIEW_DB} user=${REVIEW_DB_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 \
  -c "SELECT id::text FROM articles WHERE title = 'Article 1: Fiction Sample' AND topic = 'demo-lesson' LIMIT 1;")"
unset VERIFY_PASS
: "${ARTICLE_ID:?STOP: no seeded Article 1: Fiction Sample; check the seed job}"
echo "seeded Fiction article id: $ARTICLE_ID"
```

Alternative: resolve from the actual list route `/api/v1/articles` (the route exists and the working local check uses it). If you use this path, still confirm the detail response topic is `demo-lesson` and the title is `Article 1: Fiction Sample`; never call the first unrelated article a demo article.

Now sign in and check the API. Build the JSON body with Python from environment variables and pipe it directly into curl on stdin. No fixed login file is written.

```bash
set -euo pipefail
ID_TOKEN="$(gcloud auth print-identity-token)"
read -r -s -p "Demo student users.username, for example demo-student-b1: " DEMO_USER; echo
read -r -s -p "Demo password (from seed source): " DEMO_PASS; echo
export DEMO_USER DEMO_PASS
JAR="$(mktemp)"
python3 -c 'import json,os,sys; sys.stdout.write(json.dumps({"username":os.environ["DEMO_USER"],"password":os.environ["DEMO_PASS"]}))' \
  | curl -sS -o /dev/null -w 'login=%{http_code}\n' \
      -H "Authorization: Bearer $ID_TOKEN" \
      -c "$JAR" -b "$JAR" \
      -X POST "$REVIEW_URL/api/auth/login" \
      -H 'Content-Type: application/json' \
      --data-binary @-
unset DEMO_USER DEMO_PASS
grep -qi '#HttpOnly_' "$JAR" && echo 'cookie jar holds HttpOnly cookie' || echo 'CHECK COOKIE: jar has no HttpOnly marker'
curl -sS -o /dev/null -w 'session=%{http_code}\n' \
  -H "Authorization: Bearer $ID_TOKEN" -b "$JAR" "$REVIEW_URL/api/auth/session"

DETAIL="$(mktemp)"
curl -sS -H "Authorization: Bearer $ID_TOKEN" -b "$JAR" \
  "$REVIEW_URL/api/v1/articles/$ARTICLE_ID" -o "$DETAIL"
python3 - "$DETAIL" <<'PY'
import json, sys
d = json.load(open(sys.argv[1], encoding="utf-8"))
topic = d.get("topic")
title = d.get("title")
print("topic=", topic, "title=", title)
assert topic == "demo-lesson", "STOP: article is not a seeded demo lesson"
assert title == "Article 1: Fiction Sample", "STOP: the article is not the seeded Fiction article"
PY
rm -f "$JAR" "$DETAIL"
unset ID_TOKEN
```

### 7.3 Browser access: concrete private-service route

Use `gcloud run services proxy` in a dedicated terminal. It listens on loopback HTTP. Login cookies are `Secure` when `NODE_ENV=production`, so Chromium may refuse to store or send them over `http://127.0.0.1`. Test it explicitly.

```bash
# PM terminal 3: keep this running during the browser check.
gcloud run services proxy "$SERVICE" --project="$APP_PROJECT" --region="$REGION" --port=31881
```

Open `http://127.0.0.1:31881/en/auth/signin` in Chromium. Sign in with the demo credentials from source. Then confirm the browser sends the session cookie on `/en/student/read` and the article detail route. If Chromium blocks the `Secure` cookie over loopback HTTP, stop and use the HTTPS browser path: browse `$REVIEW_URL` directly with an identity-aware browser that carries an IAM token, or terminate TLS locally in front of the proxy and confirm the cookie is stored and sent. Do not claim a signed-in browser pass while the cookie is blocked.

## 8. Production revision and traffic: after-state proof

The comparison base is the preflight record in this file, not a file on disk. The record holds the production revision `reading-advantage-web-00794-sdj` with 100 percent traffic on that revision. It also holds the service URL `https://reading-advantage-web-hxamzdhgwa-as.a.run.app` and 14 Cloud SQL databases, including production `reading_advantage`. This review added the database `reading_advantage_demo_review` and the login `reading_review_runtime`. The PM also used the throwaway admin login `pm_review_admin` for the section 6.0 grants.

Read the live production state now and compare it with that preflight record. A different revision name, traffic target, traffic percent, or URL is a stop condition. A change to any existing database row is a stop condition.

```bash
set -euo pipefail
PREFLIGHT_REVISION=reading-advantage-web-00794-sdj
PREFLIGHT_TRAFFIC_REVISION=reading-advantage-web-00794-sdj
PREFLIGHT_TRAFFIC_PERCENT=100
PREFLIGHT_URL=https://reading-advantage-web-hxamzdhgwa-as.a.run.app
LIVE_REVISION="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.latestReadyRevisionName)')"
LIVE_TRAFFIC_REVISION="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.traffic[0].revisionName)')"
LIVE_TRAFFIC_PERCENT="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.traffic[0].percent)')"
LIVE_URL="$(gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.url)')"
echo "production revision:         $LIVE_REVISION"
echo "production traffic revision: $LIVE_TRAFFIC_REVISION"
echo "production traffic percent:  $LIVE_TRAFFIC_PERCENT"
echo "production URL:              $LIVE_URL"
if [ "$LIVE_REVISION" != "$PREFLIGHT_REVISION" ]; then
  echo "STOP: the production revision differs from the preflight record $PREFLIGHT_REVISION"
  exit 1
fi
if [ "$LIVE_TRAFFIC_REVISION" != "$PREFLIGHT_TRAFFIC_REVISION" ]; then
  echo "STOP: the traffic target revision differs from the preflight record $PREFLIGHT_TRAFFIC_REVISION"
  exit 1
fi
if [ "$LIVE_TRAFFIC_PERCENT" != "$PREFLIGHT_TRAFFIC_PERCENT" ]; then
  echo "STOP: the traffic percent differs from the preflight record $PREFLIGHT_TRAFFIC_PERCENT"
  exit 1
fi
if [ "$LIVE_URL" != "$PREFLIGHT_URL" ]; then
  echo "STOP: the service URL differs from the preflight record $PREFLIGHT_URL"
  exit 1
fi
echo 'PASS: the production revision, traffic target, traffic percent, and URL match the preflight record'

# The review database and the review login are the only additions. No other row changed.
gcloud sql databases list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)'
gcloud sql users list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)'

# Confirm the deployed app SHA carries the final code. Section 10 sets APP_SHA for the
# P4.8b rebuild. Before that rebuild the deployed image carries the subject SHA.
APP_SHA="${APP_SHA:-$EXACT_SHA}"
cd "$REPO"
git merge-base --is-ancestor "$APP_SHA" HEAD
for f in apps/reading-advantage/proxy.ts apps/reading-advantage/lib/demo-media.ts; do
  git cat-file -e "$APP_SHA:$f"
done
echo "app SHA $APP_SHA contains proxy.ts and demo-media.ts"
```

## 9. Browser evidence to paste into phase-p4-review.md

The PM records a signed-in browser run against the review service. Paste the transcript, not secrets. Required evidence:

1. Review URL, service name, revision name, pushed image tag, and the app SHA the image was built from. That SHA is `f687dc627717dc8d60c739c00582d1d6c49330c2` before the section 10 rebuild, and the new app SHA after it.
2. Node runtime confirmation from the Cloud Build log (`node:22-alpine`) and the standalone runner.
3. Sign-in as the seeded demo student with `users.username` `demo-student-b1`; a screenshot or DOM excerpt of the signed-in page. Do not show the password.
4. Lesson page on `Article 1: Fiction Sample`: the cover image at `/demo-lesson/cover.webp` loads; the audio plays `/demo-lesson/demo-lesson-1.mp3` and the play call resolves; the Thai translation is rendered with no raw `selectType.types.*` keys; the question cards show real seeded questions.
5. Narration scope: the seed sets `audioUrl` only for the Fiction, Non-Fiction, and Fantasy topics. The Mystery article `395cb390-ad91-4bf4-9ade-bce1223f0dee` has no seeded narration, so its listen button is disabled and its audio falls back to a storage URL that answers 403. Do not use that article for the audio proof.
6. Signed-in legitimate game completion: start, answer correctly, finish; record the award and HTTP status. The page must not show `The game-progress response is invalid.`, and the header XP total must rise by the awarded amount.
7. Signed-in Start-then-answer flow: a `completed:false` Start followed by a paid answer, and a retry returning `duplicate:true` with no second award. This is the P3 waiver requirement (plan.md line 216).
8. The production revision, traffic target, traffic percent, and URL comparison with the preflight record from section 8.
9. The authenticated curl outputs from section 7 and confirmation that every direct request carried an identity token.
10. The XP ledger route `GET /api/v1/users/<id>/xp-logs` for the signed-in student: the status is 200 and every ledger row appears with its own XP amount.

Then run the track check. Do not mark P4.8 complete.

```bash
set -euo pipefail
cd "$REPO"
grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-review.md
python3 measure/tracks/reading_standard_base_20261126/checks/child-closeout.py
echo 'child-closeout passes; the orchestrator fills the record later'
```

## 10. Rebuild and redeploy after P4.8b

Task P4.8b changed the app source. The review service still runs the image built from the subject SHA, so the P4.8b fix is not live until this section runs. This section rebuilds the review image from the new app SHA and updates the review service only. The production service never appears in a mutating command here.

### 10.1 Prove the new app SHA and the migration state

The new app SHA is a merge commit. It merges `origin/master` (Next.js 16.4.6, commit `9613f5f8ffb223aa0a4c04d9d713b5f73c7147b9`) into the reviewed head of `reading/standard-base`. The review image must build from that merge, because Next.js 16.4.1 refuses to build. The block below proves seven facts. Any failed check stops the PM.

1. The reviewed head changed exactly the approved app paths since the round base.
2. `APP_SHA` has exactly two parents.
3. Parent 1 is the reviewed head `984d093bf7c14035561f075910a13cc5639d307c`.
4. Parent 2 is the `origin/master` commit `367b628ee4a6c3c2d5e45a966b094f0c194f6720`. It holds `9613f5f8f`.
5. The only conflict resolutions are `measure/tech-debt.md` and `measure/tracks.md`. No code file was resolved by hand.
6. Every later commit touches only `measure/`.
7. The merge brings no migration. The review DB keeps the journal it already applied.

The commit that records this SHA comes after the merge. A commit cannot hold its own SHA, so `APP_SHA` is a fixed value here.

```bash
set -euo pipefail
cd "$REPO"
test "$(git branch --show-current)" = "reading/standard-base"
git --version
APP_SHA=056df364568be4aaeba3bb9e8abb4f7de1e99685
REVIEWED_HEAD=984d093bf7c14035561f075910a13cc5639d307c
MASTER_PARENT=367b628ee4a6c3c2d5e45a966b094f0c194f6720
NEXT_FIX=9613f5f8ffb223aa0a4c04d9d713b5f73c7147b9
ROUND_BASE=b648e88ebc1dbf62aadc93580764af4599b5c06d
CODE_PATHS=(apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .pnpmfile.cjs)
APP_PATHS=(
  apps/reading-advantage/__tests__/controllers/user-xp-logs-cross-user-red.test.ts
  apps/reading-advantage/__tests__/controllers/user-xp-logs-ledger-keys-red.test.ts
  apps/reading-advantage/__tests__/questions/mc-question-card-answered-stays-red.test.tsx
  apps/reading-advantage/app/api/v1/apk/complete/route.ts
  apps/reading-advantage/app/api/v1/apk/routes.test.ts
  apps/reading-advantage/components/apk/StudentCartridgeHost.refresh.test.tsx
  apps/reading-advantage/components/apk/StudentCartridgeHost.test.tsx
  apps/reading-advantage/components/apk/StudentCartridgeHost.tsx
  apps/reading-advantage/components/questions/mc-question-card.tsx
  apps/reading-advantage/jest.config.ts
  apps/reading-advantage/jest.setup.ts
  apps/reading-advantage/server/controllers/user-controller.ts
  packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts
  packages/domain/package.json
)
git cat-file -e "$APP_SHA^{commit}"
git merge-base --is-ancestor "$APP_SHA" HEAD

# 1. The reviewed head changed exactly the approved paths since the round base.
ROUND_DIFF="$(git diff --name-only "$ROUND_BASE" "$REVIEWED_HEAD" -- "${CODE_PATHS[@]}" | sort)"
EXPECTED_DIFF="$(printf '%s\n' "${APP_PATHS[@]}" | sort)"
test "$ROUND_DIFF" = "$EXPECTED_DIFF" || { echo "STOP: the round changed other paths:"; echo "$ROUND_DIFF"; exit 1; }

# 2. Exactly two parents: the output holds the commit and two parent ids.
test "$(git rev-list --parents -n 1 "$APP_SHA" | wc -w)" = 3 || { echo "STOP: APP_SHA is not a two-parent merge"; exit 1; }
# 3. Parent 1 is the reviewed head.
test "$(git rev-parse "$APP_SHA^1")" = "$REVIEWED_HEAD" || { echo "STOP: parent 1 is not the reviewed head"; exit 1; }
# 4. Parent 2 is the named origin/master commit, and it holds the Next.js fix.
test "$(git rev-parse "$APP_SHA^2")" = "$MASTER_PARENT" || { echo "STOP: parent 2 is not the named master commit"; exit 1; }
git merge-base --is-ancestor "$NEXT_FIX" "$APP_SHA^2" || { echo "STOP: parent 2 lacks the Next.js 16.4.6 fix"; exit 1; }
git show "$APP_SHA:apps/reading-advantage/package.json" | grep -q '"next": "16.4.6"' || { echo "STOP: the app does not pin next 16.4.6"; exit 1; }

# 5. The conflict resolutions. --remerge-diff (git 2.36 or later) redoes the merge and shows only the
# hand-resolved changes. A failure of this command is a STOP, not a skipped check.
RESOLVED="$(git show --remerge-diff --name-only --format= "$APP_SHA" | sort)"
EXPECTED_RESOLVED="$(printf '%s\n' measure/tech-debt.md measure/tracks.md | sort)"
test "$RESOLVED" = "$EXPECTED_RESOLVED" || { echo "STOP: the resolved paths differ from the approved list:"; echo "$RESOLVED"; exit 1; }
# The merge changed no code path except what master brought. Every code path that differs from
# parent 1 is a path that master changed since the merge base.
MERGE_BASE="$(git merge-base "$APP_SHA^1" "$APP_SHA^2")"
BROUGHT="$(git diff --name-only "$MERGE_BASE" "$APP_SHA^2" -- "${CODE_PATHS[@]}" | sort)"
TAKEN="$(git diff --name-only "$APP_SHA^1" "$APP_SHA" -- "${CODE_PATHS[@]}" | sort)"
EXTRA="$(printf '%s\n' "$TAKEN" | grep -vxFf <(printf '%s\n' "$BROUGHT") || true)"
test -z "$EXTRA" || { echo "STOP: the merge changed code paths that master did not bring:"; echo "$EXTRA"; exit 1; }

# 6. Every later commit touches only measure/.
LATER_DIFF="$(git diff --name-only "$APP_SHA" HEAD | grep -v '^measure/' || true)"
test -z "$LATER_DIFF" || { echo "STOP: a commit after the app SHA touches code: $LATER_DIFF"; exit 1; }
echo "APP_SHA=$APP_SHA"

# 7. Migration state. A test file under packages/db/src/__tests__ is not migration source.
MASTER_DB_DIFF="$(git diff --name-only "$MERGE_BASE" "$APP_SHA^2" -- packages/db/drizzle packages/db/scripts packages/db/src)"
test -z "$MASTER_DB_DIFF" || { echo "STOP: master brings a database change:"; echo "$MASTER_DB_DIFF"; exit 1; }
MIGRATION_DIFF="$(git diff --name-only "$ROUND_BASE" "$APP_SHA" -- packages/db/drizzle packages/db/scripts packages/db/src)"
printf '%s\n' "$MIGRATION_DIFF"
MIGRATION_SOURCE_DIFF="$(printf '%s\n' "$MIGRATION_DIFF" | grep -Ev '^packages/db/src/__tests__/' || true)"
test -z "$MIGRATION_SOURCE_DIFF" || { echo "STOP: the migration source changed:"; echo "$MIGRATION_SOURCE_DIFF"; exit 1; }
test -z "$(git diff --name-only "$ROUND_BASE" "$APP_SHA" -- packages/db/drizzle)" || { echo "STOP: the migration journal changed"; exit 1; }
echo 'no migration change: master brings none, and the review DB keeps the journal it already applied'
```

The review DB already holds the journal that section 6.3 applied. Master brings no migration, so no migration job runs for this rebuild. The migrate image of section 6.2 stays as it is. The sections 0, 1, 3.2, and 6.1 checks compare against the old subject SHA. They stop at this merge, because master added files. Do not rerun them for this rebuild.

### 10.2 Build the review image from the new app SHA

Use the section 3 pathspec. The archive holds the new app SHA, so the image tag differs from the old build. The build runs in `BUILD_PROJECT=primary-advantage`, because the repository lives there.

```bash
set -euo pipefail
cd "$REPO"
: "${APP_SHA:?STOP: set APP_SHA from section 10.1}"
: "${BUILD_PROJECT:?STOP: set BUILD_PROJECT from section 0}"
: "${AR_REPO:?STOP: set AR_REPO from section 0}"
: "${REGION:?STOP: set REGION from section 0}"

BUILD_TMP="$(mktemp -d -p /home/daniebo review-build-p48b.XXXXXX)"
ARCHIVE="${BUILD_TMP}/source-${APP_SHA}.tar.gz"
ARCHIVE_PATHS=(
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  turbo.json
  .pnpmfile.cjs
  packages
  apps/reading-advantage
  ':(glob)apps/*/package.json'
  ':(exclude)packages/advantage-play-kit/assets'
  ':(exclude)packages/game-cartridges-3d/assets'
)
git archive --format=tar.gz --output="$ARCHIVE" "$APP_SHA" "${ARCHIVE_PATHS[@]}"
TAR_LIST="${BUILD_TMP}/tar-list.txt"
tar -tzf "$ARCHIVE" > "$TAR_LIST"
ARCHIVE_BYTES="$(stat -c %s "$ARCHIVE")"
test "$ARCHIVE_BYTES" -lt 200000000 || { echo "STOP: archive is not under 200 MB: $ARCHIVE_BYTES"; exit 1; }
for path in \
  package.json \
  pnpm-lock.yaml \
  pnpm-workspace.yaml \
  turbo.json \
  .pnpmfile.cjs \
  packages/config/tsconfig/base.json \
  apps/reading-advantage/cloudbuild-review.yaml \
  apps/reading-advantage/Dockerfile \
  apps/reading-advantage/components/apk/StudentCartridgeHost.tsx \
  apps/reading-advantage/components/apk/StudentCartridgeHost.refresh.test.tsx \
  apps/reading-advantage/jest.setup.ts \
  apps/reading-advantage/app/api/v1/apk/complete/route.ts \
  apps/reading-advantage/server/controllers/user-controller.ts \
  packages/domain/package.json \
  packages/domain/src/games/schema.ts \
  packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts \
  apps/reading-advantage/scripts/seed/seed.ts \
  apps/reading-advantage/scripts/seed/demo-seed.ts; do
  grep -Fxq "$path" "$TAR_LIST" || { echo "STOP: missing $path in archive"; exit 1; }
done
printf 'archive_bytes=%s archive_path=%s\n' "$ARCHIVE_BYTES" "$ARCHIVE"

# Submit the .tar.gz as the positional source. A directory would invoke .gcloudignore.
BUILD_ID="$(gcloud builds submit \
  --project="$BUILD_PROJECT" \
  --region="$REGION" \
  --async \
  --format='value(id)' \
  --config=apps/reading-advantage/cloudbuild-review.yaml \
  "$ARCHIVE" | tee "${BUILD_TMP}/submit.log" | tail -1)"
: "${BUILD_ID:?STOP: set BUILD_ID from the submit output before continuing}"
export BUILD_ID

# Wait for THIS build to reach a terminal state. Stream logs for the exact ID first.
gcloud builds log --stream "$BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
  | tee "${BUILD_TMP}/submit-stream.log"
for i in $(seq 1 90); do
  STATUS="$(gcloud builds describe "$BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
    --format='value(status)')"
  case "$STATUS" in
    SUCCESS) break ;;
    FAILURE|TIMEOUT|CANCELLED|EXPIRED|ERROR) echo "STOP: build $BUILD_ID terminal status $STATUS"; exit 1 ;;
  esac
  sleep 20
done
test "$STATUS" = SUCCESS || { echo 'STOP: build did not reach SUCCESS within the bound'; exit 1; }
gcloud builds describe "$BUILD_ID" --project="$BUILD_PROJECT" --region="$REGION" \
  --format='value(id,status,results.images[0].name,results.images[0].digest)' \
  | tee "${BUILD_TMP}/build-status.txt"
grep -q 'SUCCESS' "${BUILD_TMP}/build-status.txt" || { echo 'STOP: build did not succeed'; exit 1; }

export REVIEW_IMAGE="asia-southeast1-docker.pkg.dev/${BUILD_PROJECT}/${AR_REPO}/reading-advantage-review:${BUILD_ID}"
gcloud artifacts docker images describe "$REVIEW_IMAGE" --project="$BUILD_PROJECT" \
  | tee "${BUILD_TMP}/image-describe.txt"
grep -qE 'digest|Digest' "${BUILD_TMP}/image-describe.txt" || { echo 'STOP: artifact digest not shown'; exit 1; }
echo "pushed review image: $REVIEW_IMAGE"
```

### 10.3 Update the review service only

The update touches the review service in `APP_PROJECT=reading-advantage` only. The service stays private, keeps `--min 0 --max 1`, and keeps the section 5 flags. The update creates a new Cloud Run revision of an existing service, so the platform stays managed.

`gcloud run services update` does not accept `--allow-unauthenticated` or `--no-allow-unauthenticated`. The installed SDK registers that flag for `gcloud run deploy` only, and the update command changes no IAM binding. The service therefore stays private because the block below never grants a public invoker. The read-only IAM check after the update proves that.

```bash
set -euo pipefail
: "${APP_PROJECT:?STOP: set APP_PROJECT from section 0}"
: "${REGION:?STOP: set REGION from section 0}"
: "${SERVICE:?STOP: set SERVICE from section 0}"
: "${REVIEW_IMAGE:?STOP: set REVIEW_IMAGE from section 10.2}"
: "${REVIEW_RUNTIME_SA:?STOP: set REVIEW_RUNTIME_SA from section 0}"
: "${SQL_PROJECT:?STOP: set SQL_PROJECT from section 0}"
: "${SQL_INSTANCE:?STOP: set SQL_INSTANCE from section 0}"
: "${REVIEW_DB_URL_SECRET:?STOP: set REVIEW_DB_URL_SECRET from section 0}"
: "${REVIEW_BASE_URL_SECRET:?STOP: set REVIEW_BASE_URL_SECRET from section 0}"
test "$SERVICE" = "reading-advantage-review" || { echo "STOP: this block may only update the review service"; exit 1; }
test "$APP_PROJECT" = "reading-advantage" || { echo "STOP: the review service lives in reading-advantage"; exit 1; }

gcloud run services update "$SERVICE" \
  --project="$APP_PROJECT" --region="$REGION" \
  --image="$REVIEW_IMAGE" \
  --service-account="$REVIEW_RUNTIME_SA" \
  --add-cloudsql-instances="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}" \
  --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest,NEXT_PUBLIC_BASE_URL=${REVIEW_BASE_URL_SECRET}:latest" \
  --set-env-vars="NODE_ENV=production,DATABASE_POOL_MAX=3" \
  --min=0 --max=1 --cpu-throttling --cpu=1 --memory=1Gi \
  --timeout=60m

# Read-only proof of the new revision.
gcloud run services describe "$SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='value(status.url,status.latestReadyRevisionName,spec.template.spec.containers[0].image)' \
  | tee "${BUILD_TMP:-/tmp}/review-service-after.txt"

# Read-only proof that the service is still private. The check fails closed.
gcloud run services get-iam-policy "$SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format=json > "${BUILD_TMP:-/tmp}/review-service-iam.json"
python3 - "${BUILD_TMP:-/tmp}/review-service-iam.json" <<'PY'
import json, sys
policy = json.load(open(sys.argv[1], encoding="utf-8"))
public = {"allUsers", "allAuthenticatedUsers"}
invokers = [
    member
    for binding in policy.get("bindings", [])
    if binding.get("role") == "roles/run.invoker"
    for member in binding.get("members", [])
]
print("roles/run.invoker members:", invokers)
offenders = sorted(public.intersection(invokers))
assert not offenders, f"STOP: the review service is public; remove {offenders} from roles/run.invoker"
print("review service is private: no allUsers and no allAuthenticatedUsers invoker binding")
PY
echo "review service updated with $REVIEW_IMAGE"
```

Then repeat the browser check of section 9 against the new revision. The XP ledger route of section 9 item 10 must answer 200 for the signed-in student.

## 11. Teardown: OPTIONAL, owner-approved only, NOT executed here

Keep `--min 0 --max 1` after acceptance. Cloud SQL and Artifact Registry storage still cost money while the review DB and image exist. Delete only on explicit owner approval, after evidence is captured. Deletion is irreversible and is not part of this task.

```bash
# OPTIONAL / OWNER APPROVAL REQUIRED. Do not run without a written owner decision.
# gcloud run services delete "$SERVICE" --project="$APP_PROJECT" --region="$REGION"
# gcloud run jobs delete "$JOB" --project="$APP_PROJECT" --region="$REGION"
# gcloud sql databases delete "$REVIEW_DB" --instance="$SQL_INSTANCE" --project="$SQL_PROJECT"
# Drop the review role from the maintenance DB via approved admin psql, then:
# gcloud secrets delete "$REVIEW_DB_URL_SECRET" --project="$APP_PROJECT"
# gcloud secrets delete "$REVIEW_BASE_URL_SECRET" --project="$APP_PROJECT"
```

## Required inputs the PM must supply

- `BUILD_PROJECT=primary-advantage` and `APP_PROJECT=reading-advantage`: fixed by the PM record. `SQL_PROJECT=reading-advantage`, `SQL_INSTANCE=cloud-sql` are confirmed; recheck identity before mutation.
- Approved Cloud SQL admin login through the Auth Proxy, supplied through a private card; no default superuser login is created here.
- `REVIEW_DB_USER`: the PM-built `reading_review_runtime` (`NOSUPERUSER NOCREATEDB NOCREATEROLE`).
- Review role password set with `\password`, read securely, and used only to build the review URL and verify the DB.
- Demo student `users.username` (`demo-student-b1`) and its password from the seed source, supplied to `read -s`, never in argv or a transcript.
- `BUILD_ID`: read from this submit's output (section 3). The P4.8b rebuild uses its own `BUILD_ID` (section 10.2).
- `ARTICLE_ID`: derived from the seeded review DB by the title `Article 1: Fiction Sample` (section 7.2).
- Written owner approval for public IAM access or teardown.

## Safe stops

- Subject SHA is not an ancestor or app source differs from it: stop.
- Review config contains a deploy step or service env: stop.
- Cloud SQL instance not explicitly confirmed: stop before any DB create.
- No approved admin path exists, or role already has elevated flags: stop. Do not alter production grants.
- Review URL lacks `/cloudsql/` socket prefix, or `current_database`/`current_user`/role privileges differ: stop.
- Migration source or the two review-migrate files absent from the migrate archive, or the migration image build fails: stop. Do not use the standalone runner.
- A step would grant `durable_job_audit_owner` or `durable_job_queue_runtime` to any login, or create a production role: stop. The review job uses only `review_audit_owner` and `review_queue_runtime`.
- The plain `migrate` or `doctor` command would run against the review DB: stop. The ledger holds rewritten hashes for `0052` and `0054` (section 6).
- The review DB is not empty before the first `review-migrate` run: stop and ask for the owner's deletion approval before a drop.
- `--set-secrets` would replace `DATABASE_URL`: use `--update-secrets` or the complete list.
- Demo seed would point at production: stop.
- Any direct `run.app` request lacks an identity token, or cookie is dropped over HTTP: stop and fix transport.
- The production revision, traffic target, traffic percent, or URL differs from the preflight record: stop and report.
- The review service shows an `allUsers` or `allAuthenticatedUsers` binding for `roles/run.invoker`: stop. The service must stay private.
- The new app SHA, the round path list, or the migration source check of section 10.1 fails: stop. Do not build or deploy an image from an unproven SHA.
- Browser evidence cannot prove image, audio, translation, questions, game completion, or Start-then-answer: record as a finding; do not claim P4.8 passed.
- A credential would be printed or written to a transcript: stop.
