# P4.8 Review deploy runbook: exact commands for the PM

Track: `reading_standard_base_20261126`. Task: P4.8 (plan.md line 505).
Status: **not executed by an agent**. The PM runs every `gcloud`, `psql`, and deploy command in this file. No agent calls `gcloud`, pushes, deploys, or changes production traffic.

This runbook is a bounded documentation record for a non-production review deploy and a separate review database. It does not authorize a production deploy. The app source is the exact commit `f687dc627717dc8d60c739c00582d1d6c49330c2`. That commit is the review subject. The current HEAD (`960d0e8b8`) adds only this document; the app source tree at HEAD equals the app source tree at the exact SHA.

All commands are pasteable, ordered, and carry safe stops and assertions. Variables with unknown values are collected in section 0. The PM must fill every variable and confirm each discovery step before any mutating command. No secret value appears in this file or in any transcript the PM pastes. Never enable `set -x` where a credential exists. Never print a credential.

## Source citations (read-only facts)

Facts read from the repository. Recheck with the preflight in section 1.

| Fact | Source |
| --- | --- |
| Subject SHA `f687dc627717dc8d60c739c00582d1d6c49330c2` is an ancestor of HEAD. The app source (`apps/reading-advantage`, `packages/db`, `package.json`, lockfile) has no diff between that SHA and HEAD. HEAD adds only this document. | `git merge-base --is-ancestor`, `git diff --stat f687dc62..HEAD -- apps/reading-advantage packages/db package.json pnpm-lock.yaml` (empty) |
| Review build: two Docker steps (build then push). Build-time flag `DOCKER_BUILDKIT=1` on the build step only. Tag `reading-advantage-review:$BUILD_ID` in `primary-advantage-repo`, region `asia-southeast1`. No deploy step, no service env, no `gcloud`, no `--set-env-vars`. | `apps/reading-advantage/cloudbuild-review.yaml` lines 1-23 |
| Production build tags `web/reading-advantage-web` and deploys service `reading-advantage-web` with `--allow-unauthenticated` and `--add-cloudsql-instances`. Read only. | `apps/reading-advantage/cloudbuild.yaml` lines 68-95, 110-111 |
| Dockerfile stages: `base` (node:22-alpine, pnpm 11.8.0 via corepack), `pruner` (copies root manifests plus `apps` and `packages`, runs `pnpm dlx turbo prune reading-advantage --docker`), `deps` (copies only `/app/out/json/` plus `.pnpmfile.cjs`, runs `pnpm install --frozen-lockfile`), `builder` (FROM deps, copies `/app/out/full/`, runs `pnpm turbo run build --filter=reading-advantage`), `runner` (standalone server, copies `public` and `docker-entrypoint.sh`, `PORT=8080`, `USER nextjs`). **The `deps` stage has manifests only; it has no migration files and no seed source.** | `apps/reading-advantage/Dockerfile` lines 18-48 |
| Runtime entrypoint rewrites only a loopback `DATABASE_URL` (`@localhost:5432/` or `@127.0.0.1:5432/`) to `host.containers.internal`. A cloud socket URL passes through untouched. | `apps/reading-advantage/docker-entrypoint.sh` lines 7-17 |
| DB client reads `DATABASE_URL`; in production it throws when unset. Socket URL support: `getDatabaseSocketPath` reads the `host` query param; `buildPostgresOptions` passes `{ path: "<socket>/.s.PGSQL.<port>" }` to postgres.js; `normalizePostgresConnectionString` strips the `host` param before handing the URL to postgres.js. Pool default `max: 3`, override `DATABASE_POOL_MAX`. | `packages/db/src/client.ts` lines 6-24; `packages/db/src/connection-options.ts` lines 8-99 |
| Migration `migrateProductDatabase` uses `normalizePostgresConnectionString` plus `buildPostgresOptions` on the direct URL. The socket form works for migrations. | `packages/db/scripts/migrate.ts` lines 4-21; `packages/db/src/migration.ts` lines 184-190 |
| Socket URL shape: `postgresql://USER:PASSWORD@localhost/DB_NAME?host=/cloudsql/PROJECT:REGION:INSTANCE`. The `host` value is the full connection name with the `/cloudsql/` prefix. Without it: `ECONNREFUSED 127.0.0.1:5432` or `unrecognized configuration parameter "host"`. | `docs/deployment/gcp-cloud-run-monorepo-deployment.md` lines 168-198; `connection-options.ts` |
| Migrations: `pnpm --filter @reading-advantage/db migrate` runs `tsx scripts/migrate.ts`. It uses `DIRECT_DATABASE_URL` or falls back to `DATABASE_URL`. Latest migration is `0076_xp_ledger_activity_type_key.sql` (index-only). | `packages/db/package.json`; `packages/db/scripts/migrate.ts`; `packages/db/drizzle/` listing |
| Seed entrypoints: `db:seed:small` = `SEED_SIZE=small tsx scripts/seed/seed.ts`; `db:seed:demo` = `tsx scripts/seed/demo-seed.ts`. `tsx` and `typescript` are workspace dependencies. Run `seed.ts` before `demo-seed.ts`: the demo seed updates articles that the base seed inserts. Both run from the full workspace with source present. | `apps/reading-advantage/package.json` scripts; root `package.json`; `apps/reading-advantage/scripts/seed/demo-seed.ts` |
| Demo seed refuses a remote target unless `ALLOW_DEMO_SEED_REMOTE=1`. A Cloud SQL socket URL has a `localhost` hostname plus a `host` query param and is refused by default. Never run the demo seed against production. | `apps/reading-advantage/scripts/seed/demo-seed-guard.ts`; `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 1557-1564 |
| Login endpoint is `POST /api/auth/login` with JSON `{"username":...,"password":...}`. Article routes are `/api/v1/articles` and `/api/v1/articles/<id>` plus `/questions/mcq`, `/questions/sa`, `/questions/laq`. The working local check uses exactly these. The demo login and password are defined in the seed source; the PM reads them there and supplies them securely, never from this file or a shell argument. | `apps/reading-advantage/app/api/auth/login/route.ts`; `apps/reading-advantage/app/api/v1/articles/route.ts`; `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 76-110, 332-337; `checks/seed-acceptance.sh` lines 1158-1233 |
| Login cookie is `httpOnly`, `sameSite=lax`, and `secure` when `NODE_ENV=production`. A loopback HTTP proxy drops the cookie. Use HTTPS for the signed-in browser and curl flows. | `packages/api/src/routes/auth/login.ts` lines 47-49 |
| Validated env keys: `ACCESS_KEY`, `NODE_ENV`, `NEXT_PHASE`, `HOST_PROOF_ENABLED`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_BASE_PATH`, `DISCORD_WEBHOOK_URL`, `RESEND_API_KEY`, `RESEND_FROM`, `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_TEXT_TO_SPEECH_API_KEY`. Other reads exist in app code (`NEXT_PUBLIC_APP_URL`, `OPENAI_API_KEY`, `CLASSROOM_*`, `FIREBASE_*`, `VERTEX_*`, `SERVICE_ACCOUNT_KEY`). **No app source reads `AUTH_SECRET`.** Do not create a fabricated `AUTH_SECRET`; keep unrelated integrations unset. | `apps/reading-advantage/lib/env.ts` lines 28-57; repo env-read scan |
| Review media: `demo-lesson.mp3` maps to `/demo-lesson/demo-lesson-1.mp3`; `-1`, `-2`, `-3` listed; cover maps to `/demo-lesson/cover.webp` for demo articles. Files exist under `apps/reading-advantage/public/demo-lesson/`. | `apps/reading-advantage/lib/demo-media.ts` lines 4-71; directory listing |
| **Build-context trap:** root `.gcloudignore` excludes `apps/*` with no `!apps/reading-advantage` re-include, and excludes `measure/`. Extracting an archive into a directory and submitting that directory still applies `.gcloudignore`. Use a `.tar.gz` as the Cloud Build source, or pass an explicit ignore file. | `.gcloudignore` lines 3-24; `gcloud builds submit --help` (`--ignore-file`) |
| P4.8 acceptance: paste deployed SHA, review URL, curl transcript, browser transcript for image/audio/translation/questions into `phase-p4-review.md`; add a signed-in legitimate game completion and a signed-in Start-then-answer flow; prove no production revision or traffic changed; then run `child-closeout.py`. Do not mark P4.8 done in plan.md. | `plan.md` lines 505-510 |

## 0. Variables the PM must set or confirm

Run this block first. It only reads state and sets local shell variables. It makes no cloud change. If a discovery command returns empty or conflicting values, stop and confirm the instance identifier with the owner. Do not invent a Cloud SQL instance.

```bash
set -euo pipefail
# Worktree is allowed to be ahead of the subject SHA by documentation commits.
REPO=/home/daniebo/Desktop/rama-worktrees/reading-standard-base
EXACT_SHA=f687dc627717dc8d60c739c00582d1d6c49330c2
cd "$REPO"
git merge-base --is-ancestor "$EXACT_SHA" HEAD || { echo "STOP: subject SHA is not an ancestor"; exit 1; }
test "$(git branch --show-current)" = "reading/standard-base" || { echo "STOP: wrong branch"; exit 1; }
# Prove the app source has not changed since the subject SHA. Only measure/ docs may differ.
APP_DIFF="$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml turbo.json .pnpmfile.cjs)"
test -z "$APP_DIFF" || { echo "STOP: app source differs from subject SHA: $APP_DIFF"; exit 1; }
echo "source check: subject SHA is ancestor and app source is unchanged"

APP_PROJECT=reading-advantage      # confirm with owner
REGION=asia-southeast1             # from cloudbuild-review.yaml
AR_REPO=primary-advantage-repo     # from cloudbuild-review.yaml
SERVICE=reading-advantage-review   # NEW distinct review service
PROD_SERVICE=reading-advantage-web # production service; READ ONLY
REVIEW_DB=reading_advantage_demo_review  # distinct DB; never production
MAINT_DB=postgres                  # maintenance DB for admin psql; read only

# Unknown inputs. Fill after discovery in section 2. Do not guess.
SQL_PROJECT="${SQL_PROJECT:-}"      # project that owns Cloud SQL; confirm with owner
SQL_INSTANCE="${SQL_INSTANCE:-}"    # instance name; confirm with owner
REVIEW_DB_USER="${REVIEW_DB_USER:-}"  # NEW NOSUPERUSER review role
REVIEW_RUNTIME_SA="${SERVICE}-cloud-run@${APP_PROJECT}.iam.gserviceaccount.com"

echo "APP_PROJECT=$APP_PROJECT REGION=$REGION AR_REPO=$AR_REPO"
echo "SERVICE=$SERVICE PROD_SERVICE=$PROD_SERVICE REVIEW_DB=$REVIEW_DB"
echo "SQL_PROJECT=$SQL_PROJECT SQL_INSTANCE=$SQL_INSTANCE REVIEW_RUNTIME_SA=$REVIEW_RUNTIME_SA"
```

Cost note: the service uses `--min 0 --max 1` and `--cpu-throttling`, so idle compute is not billed. Cloud SQL and Artifact Registry storage still incur cost while the review DB and image exist. Keep min 0 after acceptance. Do not claim the review is free.

## 1. Preflight: source, tool, and config checks (read-only)

```bash
set -euo pipefail
cd "$REPO"
git merge-base --is-ancestor "$EXACT_SHA" HEAD
[ -z "$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml turbo.json .pnpmfile.cjs)" ]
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
gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" --project="$APP_PROJECT"
```

Stop if any assertion fails. Note the `.gcloudignore` trap: use the `.tar.gz` source in section 3.

## 2. Confirm the Cloud SQL instance, then create the review DB and role

Do not skip confirmation. A wrong instance touches a shared production database. These commands read metadata first. The PM must paste the discovered instance into `SQL_INSTANCE` and confirm before any mutation.

### 2.1 Discover and confirm

```bash
set -euo pipefail
for p in "$APP_PROJECT" reading-advantage; do
  echo "== instances in $p =="
  gcloud sql instances list --project="$p" \
    --format='table(name,region,databaseVersion,instanceType)'
done
: "${SQL_INSTANCE:?STOP: set SQL_INSTANCE to the confirmed instance name}"
SQL_PROJECT="${SQL_PROJECT:-$APP_PROJECT}"
gcloud sql instances describe "$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='value(name,region,settings.tier)'
echo "STOP CHECK: confirm this exact instance with the owner before continuing: ${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
```

### 2.2 Capture production state BEFORE any mutation

```bash
set -euo pipefail
BEFORE_DIR=/tmp/opencode/review-before-$(date +%Y%m%d%H%M%S)
mkdir -p "$BEFORE_DIR"
gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='yaml(status.url,status.latestReadyRevisionName,status.traffic,spec.template.metadata.name)' \
  | tee "$BEFORE_DIR/prod-service.yaml"
gcloud sql databases list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)' | tee "$BEFORE_DIR/sql-databases.txt"
gcloud sql users list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)' | tee "$BEFORE_DIR/sql-users.txt"
echo "before state saved to $BEFORE_DIR"
```

### 2.3 Create the dedicated review role and DB with approved admin access

Do **not** create a default Cloud SQL superuser login and do **not** assert IAM grants without proof. Use an approved admin path through the Cloud SQL Auth Proxy and the maintenance database. The PM supplies the admin credentials interactively. No password is echoed, stored in a file, or placed in argv.

The PM must have an approved admin login for the shared instance. If no approved admin path exists, stop and get one. Do not use production application credentials for administration.

```bash
set -euo pipefail
# Start the Auth Proxy in the foreground of its own terminal. It opens a local
# TCP socket; no credential is printed. Use an approved admin identity.
# gcloud auth application-default login   # if ADC is the approved admin path
# cloud_sql_proxy -instances=${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}=tcp:127.0.0.1:15433 &
# PROXY_PID=$!
# trap 'kill "$PROXY_PID" 2>/dev/null || true' EXIT
: "${SQL_INSTANCE:?STOP: confirm the instance first}"

read -r -s -p "Approved Cloud SQL admin user: " SQL_ADMIN_USER; echo
# Connect to the maintenance DB. psql prompts for the admin password.
# -v supplies the role name to psql variables. No password is in argv or a file.
psql "host=127.0.0.1 port=15433 dbname=${MAINT_DB} user=${SQL_ADMIN_USER} sslmode=disable" \
  -v REVIEW_DB_USER="$REVIEW_DB_USER"
```

In that `psql` session, run these statements. The role name comes from the `-v` variable. For `\password`, type the **literal confirmed role name** (for example `\password reading_review_user`); psql does not expand variables in that meta-command. No password appears in any statement.

```sql
-- Run in the maintenance DB as the approved admin. Read-only checks first.
SELECT current_database(), current_user, session_user;
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname = :'REVIEW_DB_USER';
-- Stop here if the role already exists with elevated flags. Do not alter production grants.

CREATE ROLE :"REVIEW_DB_USER" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
-- Now type:  \password <literal-review-role-name>
-- The \password prompt reads twice from the terminal. The value is never echoed.
```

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

Run this from a client that can reach the socket. The same `psql` Auth Proxy path works: substitute the review URL host for the proxy. Use the review role password read above. This proves the target database, user, and role privileges. Stop on any mismatch.

```bash
set -euo pipefail
# Use the Auth Proxy on 127.0.0.1:15433 and the review role. Password comes from
# the terminal via PGPASSWORD read into the environment, never from argv.
read -r -s -p "Review role password for verification: " VERIFY_PASS; echo
PGPASSWORD="$VERIFY_PASS" psql "host=127.0.0.1 port=15433 dbname=${REVIEW_DB} user=${REVIEW_DB_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 \
  -c "SELECT current_database(), current_user, session_user;" \
  -c "SELECT rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname = current_user;" \
  -c "SELECT has_database_privilege(current_user, current_database(), 'CREATE') AS can_create;"
unset VERIFY_PASS
```

Required result: `current_database()` equals `reading_advantage_demo_review`, `current_user` equals the review role, all three role flags are `false`, and `can_create` is `false`. Any other result is a stop condition. Never run migrations or seed against the production URL.

## 3. Build and push the exact SHA with the review Cloud Build config

Use a `.tar.gz` of the exact SHA as the Cloud Build source. A directory upload still applies `.gcloudignore`; a `.tar.gz` does not. Do not use `rm -rf`. Use `mktemp` on the main disk (`/home/daniebo/...`), not `/tmp/opencode` for large archives if disk pressure is a concern.

```bash
set -euo pipefail
cd "$REPO"
git merge-base --is-ancestor "$EXACT_SHA" HEAD
BUILD_TMP="$(mktemp -d -p /home/daniebo review-build.XXXXXX)"
ARCHIVE="${BUILD_TMP}/source-${EXACT_SHA}.tar.gz"
git archive --format=tar.gz --output="$ARCHIVE" "$EXACT_SHA"
# Prove the archive holds the exact config and Dockerfile before submitting.
tar -tzf "$ARCHIVE" | grep -q 'apps/reading-advantage/cloudbuild-review.yaml'
tar -tzf "$ARCHIVE" | grep -q 'apps/reading-advantage/Dockerfile'

# --format=value(id) makes THIS submit emit only its own build ID. Tee the log
# separately; do not derive the ID from "builds list --limit=1".
BUILD_ID="$(gcloud builds submit \
  --project="$APP_PROJECT" \
  --region="$REGION" \
  --format='value(id)' \
  --config=apps/reading-advantage/cloudbuild-review.yaml \
  "$ARCHIVE" | tee "${BUILD_TMP}/submit.log" | tail -1)"
: "${BUILD_ID:?STOP: set BUILD_ID from the submit output before continuing}"
export BUILD_ID
export REVIEW_IMAGE="asia-southeast1-docker.pkg.dev/${APP_PROJECT}/${AR_REPO}/reading-advantage-review:${BUILD_ID}"
gcloud artifacts docker images describe "$REVIEW_IMAGE" --project="$APP_PROJECT" --region="$REGION"
echo "pushed review image: $REVIEW_IMAGE"
echo "archive retained at: $ARCHIVE (for the migration build in section 6)"
```

The image address contains `primary-advantage-repo/reading-advantage-review:$BUILD_ID`, not `web/reading-advantage-web`. The tag is immutable evidence of the build.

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

- **New:** `reading-advantage-review` service, `reading_advantage_demo_review` DB, review role, `reading-review-database-url`, `reading-review-next-public-base-url`, review runtime service account, review migration/seed job (section 6).
- **Existing, read only:** project `reading-advantage`, region `asia-southeast1`, Artifact Registry `primary-advantage-repo`, the confirmed Cloud SQL instance, production service `reading-advantage-web`, production secrets and production `DATABASE_URL`.

## 5. Deploy the NEW review service (never the production service)

Private IAM by default: no `--allow-unauthenticated`. Access uses an authenticated identity or the proxy. A compelling need for public access requires owner approval and is not assumed. The app still requires sign-in.

```bash
set -euo pipefail
gcloud iam service-accounts describe "$REVIEW_RUNTIME_SA" --project="$APP_PROJECT" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "${SERVICE}-cloud-run" \
    --display-name="Reading review Cloud Run runtime" --project="$APP_PROJECT"

# Grant ONLY the secrets this service uses. Verify current IAM before asserting.
gcloud secrets get-iam-policy "$REVIEW_DB_URL_SECRET" --project="$APP_PROJECT"
gcloud secrets add-iam-policy-binding "$REVIEW_DB_URL_SECRET" \
  --project="$APP_PROJECT" --member="serviceAccount:${REVIEW_RUNTIME_SA}" \
  --role="roles/secretmanager.secretAccessor"
# Cloud SQL Client on the project that owns the instance. Check before granting.
gcloud projects get-iam-policy "$SQL_PROJECT" \
  --flatten='bindings[].members' --filter="bindings.members:serviceAccount:${REVIEW_RUNTIME_SA}" \
  --format='table(bindings.role)' || true
gcloud projects add-iam-policy-binding "$SQL_PROJECT" \
  --member="serviceAccount:${REVIEW_RUNTIME_SA}" --role="roles/cloudsql.client"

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

The `deps` stage has manifests only. It cannot run migrations or seed. Use a temporary migration Dockerfile based on the `builder` stage, which contains the full pruned workspace with migration and seed source. Verify every source path in the archive before building.

### 6.1 Verify source paths in the exact archive

```bash
set -euo pipefail
: "${ARCHIVE:?STOP: set ARCHIVE from section 3}"
for path in \
  apps/reading-advantage/Dockerfile \
  packages/db/scripts/migrate.ts \
  packages/db/src/migration.ts \
  apps/reading-advantage/scripts/seed/seed.ts \
  apps/reading-advantage/scripts/seed/demo-seed.ts; do
  tar -tzf "$ARCHIVE" | grep -q "$path" || { echo "STOP: missing $path"; exit 1; }
done
echo "all migration and seed sources present in exact archive"
```

### 6.2 Build a migration/seed image from the builder stage

```bash
set -euo pipefail
MIGRATE_DOCKERFILE="${BUILD_TMP}/Dockerfile.review-migrate"
cat > "$MIGRATE_DOCKERFILE" <<'EOF'
FROM node:22-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1 PNPM_HOME=/pnpm PATH=/pnpm/store/bin:$PATH
ENV pnpm_config_store_dir=/pnpm/store pnpm_config_cache_dir=/pnpm/cache
ENV PUPPETEER_SKIP_DOWNLOAD=true
RUN corepack enable && corepack prepare pnpm@11.8.0 --activate
WORKDIR /app

FROM base AS pruner
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .pnpmfile.cjs ./
COPY apps ./apps
COPY packages ./packages
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store --mount=type=cache,id=pnpm-cache,target=/pnpm/cache \
    pnpm dlx turbo prune reading-advantage --docker

FROM base AS deps
COPY --from=pruner /app/out/json/ ./
COPY --from=pruner /app/.pnpmfile.cjs ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store --mount=type=cache,id=pnpm-cache,target=/pnpm/cache \
    pnpm install --frozen-lockfile

FROM deps AS builder
ENV NODE_ENV=production
COPY --from=pruner /app/out/full/ ./
RUN pnpm turbo run build --filter=reading-advantage

FROM builder AS review-migrate
ENV NODE_ENV=production
WORKDIR /app
EOF

MIGRATE_IMAGE="asia-southeast1-docker.pkg.dev/${APP_PROJECT}/${AR_REPO}/reading-review-migrate:${BUILD_ID}"
DOCKER_BUILDKIT=1 gcloud builds submit \
  --project="$APP_PROJECT" --region="$REGION" \
  --config=<(printf '%s\n' \
    "steps:" \
    "- name: gcr.io/cloud-builders/docker" \
    "  env: [\"DOCKER_BUILDKIT=1\"]" \
    "  args:" \
    "  - build" \
    "  - -f" \
    "  - ${MIGRATE_DOCKERFILE}" \
    "  - --target" \
    "  - review-migrate" \
    "  - -t" \
    "  - ${MIGRATE_IMAGE}" \
    "  - ." \
    "images:" \
    "- ${MIGRATE_IMAGE}") "$ARCHIVE" | tee "${BUILD_TMP}/migrate-build.log"
```

If the migration image build or any path verification fails, stop. Do not substitute the standalone `runner` stage; it has no seed scripts. Do not weaken the seed guard.

### 6.3 Create and run the review job

The job uses the review socket URL from the review secret. It exports `DIRECT_DATABASE_URL` from `DATABASE_URL`, runs migrations, then the canonical seed, then the demo seed with `ALLOW_DEMO_SEED_REMOTE=1` only on this job.

```bash
set -euo pipefail
gcloud run jobs describe "${SERVICE}-db-migrate" --project="$APP_PROJECT" --region="$REGION" >/dev/null 2>&1 ||
gcloud run jobs create "${SERVICE}-db-migrate" \
  --project="$APP_PROJECT" --region="$REGION" \
  --image="$MIGRATE_IMAGE" \
  --service-account="$REVIEW_RUNTIME_SA" \
  --set-cloudsql-instances="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}" \
  --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest" \
  --set-env-vars="NODE_ENV=production,ALLOW_DEMO_SEED_REMOTE=1" \
  --command=sh \
  --args="-lc,export DIRECT_DATABASE_URL=\"\$DATABASE_URL\" && case \"\$DATABASE_URL\" in *'/cloudsql/${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}'*) echo 'review socket OK' ;; *) echo 'STOP: wrong socket/DB'; exit 3 ;; esac && pnpm --filter @reading-advantage/db migrate && pnpm --filter reading-advantage db:seed:small && pnpm --filter reading-advantage db:seed:demo"
# The case guard fails closed if the socket connection name is wrong. It uses the
# review secret only; no credential is printed. Confirm the rendered args below.

# Show the job's non-secret config before executing; verify image and args.
gcloud run jobs describe "${SERVICE}-db-migrate" --project="$APP_PROJECT" --region="$REGION" \
  --format='yaml(spec.template.spec.containers[0].image,spec.template.spec.containers[0].args,spec.template.spec.containers[0].env)'

gcloud run jobs execute "${SERVICE}-db-migrate" \
  --project="$APP_PROJECT" --region="$REGION" --wait

gcloud logging read \
  "resource.type=\"cloud_run_job\" AND resource.labels.job_name=\"${SERVICE}-db-migrate\"" \
  --project="$APP_PROJECT" --limit=120 \
  --format='value(timestamp,severity,textPayload,jsonPayload.message)'
```

Migration 0076 is index-only and must run before the new app code serves awards. If the seed fails on the socket URL, stop. Do not point at production. Do not remove the seed guard.

## 7. Authenticated access and proof of DB/service isolation

With private IAM, every direct `run.app` request needs an identity token. Cookies are `Secure`, so use HTTPS throughout. The browser goes to the HTTPS run.app URL with an identity-aware browser extension, or to an HTTPS tunnel that forwards to the service; a plain HTTP loopback proxy drops the cookie.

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

### 7.2 Signed-in API checks over HTTPS with secure cookies

The demo username and password are read from source, not from this file. The PM reads them once and supplies them to `read -s`. No password is placed in curl argv or logs. Use a cookie jar and `--cacert` if the HTTPS tunnel uses a local CA.

```bash
set -euo pipefail
ID_TOKEN="$(gcloud auth print-identity-token)"
read -r -s -p "Demo student username (from seed source): " DEMO_USER; echo
read -r -s -p "Demo password (from seed source): " DEMO_PASS; echo
# Build the JSON body on stdin so the password never appears in argv or logs.
printf '{"username":"%s","password":"%s"}' "$DEMO_USER" "$DEMO_PASS" \
  | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)))' > /tmp/opencode/review-login.json
unset DEMO_PASS

JAR="$(mktemp)"
curl -sS -o /dev/null -w 'login=%{http_code}\n' \
  -H "Authorization: Bearer $ID_TOKEN" \
  -c "$JAR" -b "$JAR" \
  -X POST "$REVIEW_URL/api/auth/login" \
  -H 'Content-Type: application/json' \
  --data-binary @/tmp/opencode/review-login.json
# Verify the Secure cookie was stored and is being sent.
grep -qi '#HttpOnly_' "$JAR" && echo 'cookie jar holds HttpOnly cookie' || echo 'CHECK COOKIE: jar has no HttpOnly marker'
curl -sS -o /dev/null -w 'session=%{http_code}\n' \
  -H "Authorization: Bearer $ID_TOKEN" -b "$JAR" "$REVIEW_URL/api/auth/session"

# List articles, then read a seeded demo article. The article id comes from the
# list response; do not hardcode it. Filter for topic demo-lesson if present.
curl -sS -H "Authorization: Bearer $ID_TOKEN" -b "$JAR" \
  "$REVIEW_URL/api/v1/articles" -o /tmp/opencode/review-articles.json
ARTICLE_ID="$(python3 -c 'import json; d=json.load(open("/tmp/opencode/review-articles.json")); items=d if isinstance(d,list) else d.get("articles",d.get("data",[])); print(items[0]["id"] if items else "")')"
: "${ARTICLE_ID:?STOP: no seeded article id returned; check DB seed}"
curl -sS -H "Authorization: Bearer $ID_TOKEN" -b "$JAR" \
  "$REVIEW_URL/api/v1/articles/$ARTICLE_ID" -o /tmp/opencode/review-detail.json
python3 -c 'import json; d=json.load(open("/tmp/opencode/review-detail.json")); print("topic=",d.get("topic"),"title=",d.get("title"))'
# Expected topic marker: demo-lesson. Record the id and output in the evidence.
rm -f "$JAR" /tmp/opencode/review-login.json
unset ID_TOKEN
```

### 7.3 Browser access

Open an HTTPS session to `$REVIEW_URL` with an identity-aware browser. If the browser cannot carry the IAM token, use an authenticated HTTPS tunnel and confirm the browser sends cookies (`Secure` requires HTTPS). Sign in with the demo credentials from source. Do not paste credentials into the transcript.

## 8. Production revision and traffic: after-state proof

The before state was captured in section 2.2, before any mutation. Compare it now. Any difference in revision name, traffic, URL, or revision metadata is a stop condition.

```bash
set -euo pipefail
: "${BEFORE_DIR:?STOP: set BEFORE_DIR from section 2.2}"
AFTER_DIR=/tmp/opencode/review-after-$(date +%Y%m%d%H%M%S)
mkdir -p "$AFTER_DIR"
gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='yaml(status.url,status.latestReadyRevisionName,status.traffic,spec.template.metadata.name)' \
  | tee "$AFTER_DIR/prod-service.yaml"
diff -u "$BEFORE_DIR/prod-service.yaml" "$AFTER_DIR/prod-service.yaml" \
  && echo 'PASS: production service revision and traffic unchanged'
# Confirm the new DB and role exist and no new production DB was created.
gcloud sql databases list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)' > "$AFTER_DIR/sql-databases.txt"
diff -u "$BEFORE_DIR/sql-databases.txt" "$AFTER_DIR/sql-databases.txt" || true
# Only the new review DB should be added. A change to any existing DB row is a stop.
gcloud sql users list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)' > "$AFTER_DIR/sql-users.txt"
diff -u "$BEFORE_DIR/sql-users.txt" "$AFTER_DIR/sql-users.txt" || true
# Only the new review role should be added.

# Confirm the deployed SHA carries the final code.
cd "$REPO"
for f in apps/reading-advantage/proxy.ts apps/reading-advantage/lib/demo-media.ts; do
  git cat-file -e "$EXACT_SHA:$f"
done
echo "subject SHA contains proxy.ts and demo-media.ts"
```

## 9. Browser evidence to paste into phase-p4-review.md

The PM records a signed-in browser run against the review service. Paste the transcript, not secrets. Required evidence:

1. Review URL, service name, revision name, pushed image tag, and subject SHA `f687dc627717dc8d60c739c00582d1d6c49330c2`.
2. Node runtime confirmation from the Cloud Build log (`node:22-alpine`) and the standalone runner.
3. Sign-in as the demo student from the seed source; a screenshot or DOM excerpt of the signed-in page. Do not show the password.
4. Lesson page: cover image at `/demo-lesson/cover.webp` loads; audio plays `/demo-lesson/demo-lesson-1.mp3`; Thai translation is rendered with no raw `selectType.types.*` keys; question cards show real seeded questions.
5. Signed-in legitimate game completion: start, answer correctly, finish; record the award and HTTP status.
6. Signed-in Start-then-answer flow: a `completed:false` Start followed by a paid answer, and a retry returning `duplicate:true` with no second award. This is the P3 waiver requirement (plan.md line 216).
7. The production before/after `diff` output from section 8.
8. The authenticated curl outputs from section 7 and confirmation that every direct request carried an identity token.

Then run the track check. Do not mark P4.8 complete.

```bash
set -euo pipefail
cd "$REPO"
grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-review.md
python3 measure/tracks/reading_standard_base_20261126/checks/child-closeout.py
echo 'child-closeout passes; the orchestrator fills the record later'
```

## 10. Teardown: OPTIONAL, owner-approved only, NOT executed here

Keep `--min 0 --max 1` after acceptance. Cloud SQL and Artifact Registry storage still cost money while the review DB and image exist. Delete only on explicit owner approval, after evidence is captured. Deletion is irreversible and is not part of this task.

```bash
# OPTIONAL / OWNER APPROVAL REQUIRED. Do not run without a written owner decision.
# gcloud run services delete "$SERVICE" --project="$APP_PROJECT" --region="$REGION"
# gcloud run jobs delete "${SERVICE}-db-migrate" --project="$APP_PROJECT" --region="$REGION"
# gcloud sql databases delete "$REVIEW_DB" --instance="$SQL_INSTANCE" --project="$SQL_PROJECT"
# Drop the review role from the maintenance DB via approved admin psql, then:
# gcloud secrets delete "$REVIEW_DB_URL_SECRET" --project="$APP_PROJECT"
# gcloud secrets delete "$REVIEW_BASE_URL_SECRET" --project="$APP_PROJECT"
```

## Required inputs the PM must supply

- `SQL_INSTANCE` and `SQL_PROJECT`: confirmed Cloud SQL instance identifier (discover in section 2; not invented).
- Approved Cloud SQL admin login through the Auth Proxy; no default superuser login is created here.
- `REVIEW_DB_USER`: new `NOSUPERUSER NOCREATEDB NOCREATEROLE` role name.
- Review role password set with `\password`, read securely, and used only to build the review URL and verify the DB.
- Demo student username and password from the seed source, supplied to `read -s`, never in argv or a transcript.
- `BUILD_ID`: read from this submit's output (section 3).
- `ARTICLE_ID`: derived from the seeded review DB list response (section 7.2).
- Written owner approval for public IAM access or teardown.

## Safe stops

- Subject SHA is not an ancestor or app source differs from it: stop.
- Review config contains a deploy step or service env: stop.
- Cloud SQL instance not explicitly confirmed: stop before any DB create.
- No approved admin path exists, or role already has elevated flags: stop. Do not alter production grants.
- Review URL lacks `/cloudsql/` socket prefix, or `current_database`/`current_user`/role privileges differ: stop.
- Migration source absent from the exact archive, or migration image build fails: stop. Do not use the standalone runner.
- `--set-secrets` would replace `DATABASE_URL`: use `--update-secrets` or the complete list.
- Demo seed would point at production: stop.
- Any direct `run.app` request lacks an identity token, or cookie is dropped over HTTP: stop and fix transport.
- Production before/after `diff` is non-empty: stop and report.
- Browser evidence cannot prove image, audio, translation, questions, game completion, or Start-then-answer: record as a finding; do not claim P4.8 passed.
- A credential would be printed or written to a transcript: stop.
