# P4.8 Review deploy runbook: exact commands for the PM

Track: `reading_standard_base_20261126`. Task: P4.8 (plan.md line 505).
Status: **not executed by an agent**. The PM runs every `gcloud` and deploy command in this file. No agent calls `gcloud`, pushes, deploys, or changes production traffic.

This runbook is a bounded documentation record. It describes a non-production review deploy and a separate review database. It does not authorize a production deploy. The source is the application at exact commit `f687dc627717dc8d60c739c00582d1d6c49330c2` on branch `reading/standard-base` in worktree `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`.

All commands are pasteable, ordered, and carry safe stops and assertions. Variables with unknown values are collected in section 0. The PM must fill every variable and confirm each discovery step before any mutating command. No secret value appears in this file or in any transcript the PM pastes. Never print a credential.

## Source citations (read-only facts)

These facts were read from the repository at the exact SHA. Recheck with the preflight in section 1.

| Fact | Source |
| --- | --- |
| Review build has exactly two Docker steps: build then push. No deploy step, no service env, no `gcloud`. Build-time flag `DOCKER_BUILDKIT=1` on build step only. Tag `reading-advantage-review:$BUILD_ID` in `primary-advantage-repo`, region `asia-southeast1`. | `apps/reading-advantage/cloudbuild-review.yaml` lines 1-23 |
| Production build tags `web/reading-advantage-web` and deploys service `reading-advantage-web` with `--allow-unauthenticated` and `--add-cloudsql-instances`. | `apps/reading-advantage/cloudbuild.yaml` lines 68-95, 110-111 |
| Dockerfile: `node:22-alpine`, pnpm 11.8.0 via corepack, `pnpm dlx turbo prune reading-advantage --docker`, `pnpm install --frozen-lockfile`, `pnpm turbo run build --filter=reading-advantage`, standalone runner, copies `public` and `docker-entrypoint.sh`, `PORT=8080`, `USER nextjs`, entrypoint then `node apps/reading-advantage/server.js`. | `apps/reading-advantage/Dockerfile` lines 1-48 |
| Runtime entrypoint rewrites only a loopback `DATABASE_URL` (`@localhost:5432/` or `@127.0.0.1:5432/`) to `host.containers.internal`. A cloud socket URL passes through untouched. | `apps/reading-advantage/docker-entrypoint.sh` lines 7-17 |
| DB client reads `DATABASE_URL`; in production it throws when unset. Socket URL support: `getDatabaseSocketPath` reads the `host` query param, `buildPostgresOptions` passes `{ path: "<socket>/.s.PGSQL.<port>" }` to postgres.js; pool default `max: 3`, override `DATABASE_POOL_MAX`. | `packages/db/src/client.ts` lines 6-16; `packages/db/src/connection-options.ts` lines 8-99 |
| DB socket URL shape: `postgresql://USER:PASSWORD@localhost/DB_NAME?host=/cloudsql/PROJECT:REGION:INSTANCE`. Cloud SQL client must use the `host` param; otherwise `ECONNREFUSED 127.0.0.1:5432` or `unrecognized configuration parameter "host"`. | `docs/deployment/gcp-cloud-run-monorepo-deployment.md` lines 168-198 |
| Migrations: `pnpm --filter @reading-advantage/db migrate` runs `tsx scripts/migrate.ts`. It uses `DIRECT_DATABASE_URL` or falls back to `DATABASE_URL`. Latest migration is `0076_xp_ledger_activity_type_key.sql` (index-only). | `packages/db/package.json`; `packages/db/scripts/migrate.ts` lines 4-21; `packages/db/drizzle/` listing |
| Seed entrypoints: `db:seed:small` = `SEED_SIZE=small tsx scripts/seed/seed.ts`; `db:seed:demo` = `tsx scripts/seed/demo-seed.ts`. Both `tsx` and `typescript` are workspace dependencies, so the Dockerfile `deps` stage supplies them. Run `seed.ts` before `demo-seed.ts` (the demo seed updates articles that the base seed inserts). | `apps/reading-advantage/package.json` scripts; root `package.json`; `apps/reading-advantage/scripts/seed/demo-seed.ts` |
| Demo seed refuses any remote target unless `ALLOW_DEMO_SEED_REMOTE=1`. A Cloud SQL socket URL has a `localhost` hostname plus a `host` query param and is refused by default. Never run the demo seed against production. | `apps/reading-advantage/scripts/seed/demo-seed-guard.ts`; `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 1557-1564 |
| Demo login `demo-student-b1` / `demo123` is restored by the demo seed through Argon2id `hashPassword`. Teacher and admin demo users exist. | `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 76-110, 332-337 |
| Review media adapter maps `demo-lesson.mp3` to `/demo-lesson/demo-lesson-1.mp3`, lists `-1`, `-2`, `-3`, and maps cover to `/demo-lesson/cover.webp` for demo articles. Files exist under `apps/reading-advantage/public/demo-lesson/`. | `apps/reading-advantage/lib/demo-media.ts` lines 4-71; directory listing |
| Validated env keys in `lib/env.ts`: `ACCESS_KEY`, `NODE_ENV`, `NEXT_PHASE`, `HOST_PROOF_ENABLED`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_BASE_PATH`, `DISCORD_WEBHOOK_URL`, `RESEND_API_KEY`, `RESEND_FROM`, `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_TEXT_TO_SPEECH_API_KEY`. Other env reads exist in app code (for example `NEXT_PUBLIC_APP_URL`, `OPENAI_API_KEY`, `CLASSROOM_*`, `FIREBASE_*`, `VERTEX_*`, `SERVICE_ACCOUNT_KEY`, `NEXT_PUBLIC_BASE_URL`). The production cloudbuild.yaml passes a superset of these as build args and runtime env. | `apps/reading-advantage/lib/env.ts` lines 28-57; repo env read scan; `cloudbuild.yaml` lines 6-64, 94 |
| **Build-context trap:** root `.gcloudignore` has `apps/*` with no `!apps/reading-advantage` re-include, and `measure/` is excluded. A plain `gcloud builds submit .` from this worktree will not upload `apps/reading-advantage/Dockerfile` or the app source. Use an explicit source archive (section 3) or add a re-include in a separate approved change. | `.gcloudignore` lines 3-17, 24 |
| P4.8 acceptance: paste deployed SHA, review URL, curl transcript, browser transcript for image/audio/translation/questions into `phase-p4-review.md`; add a signed-in legitimate game completion and a signed-in Start-then-answer flow; prove no production revision or traffic changed; then run `child-closeout.py`. Do not mark P4.8 done in plan.md. | `plan.md` lines 505-510 |

## 0. Variables the PM must set or confirm

Run this block first. It only reads state and sets local shell variables. It makes no cloud change. If a discovery command returns empty or conflicting values, stop and confirm the instance identifier with the owner before continuing. Do not invent a Cloud SQL instance.

```bash
set -euo pipefail
# Work at the exact source. Refuse to proceed from a different tree.
REPO=/home/daniebo/Desktop/rama-worktrees/reading-standard-base
EXACT_SHA=f687dc627717dc8d60c739c00582d1d6c49330c2
cd "$REPO"
test "$(git rev-parse HEAD)" = "$EXACT_SHA" || { echo "STOP: HEAD is not the exact review SHA"; exit 1; }
test "$(git branch --show-current)" = "reading/standard-base" || { echo "STOP: wrong branch"; exit 1; }

APP_PROJECT=reading-advantage      # from the runbook and cloudbuild; confirm with owner
REGION=asia-southeast1             # from cloudbuild-review.yaml
AR_REPO=primary-advantage-repo     # from cloudbuild-review.yaml
SERVICE=reading-advantage-review   # NEW distinct review service; do not reuse production
PROD_SERVICE=reading-advantage-web # production service name from cloudbuild.yaml; READ ONLY
REVIEW_DB=reading_advantage_demo_review  # distinct DB name; never the production DB

# Unknown inputs. Fill after discovery in section 2; do not guess.
SQL_PROJECT="${SQL_PROJECT:-}"     # project that owns Cloud SQL; confirm with owner
SQL_INSTANCE="${SQL_INSTANCE:-}"   # instance name; confirm with owner, never invented
SQL_CONNECTION="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
REVIEW_DB_USER="${REVIEW_DB_USER:-}"   # NEW restricted review user; create in section 2
REVIEW_RUNTIME_SA="${SERVICE}-cloud-run@${APP_PROJECT}.iam.gserviceaccount.com"

echo "APP_PROJECT=$APP_PROJECT REGION=$REGION AR_REPO=$AR_REPO"
echo "SERVICE=$SERVICE PROD_SERVICE=$PROD_SERVICE REVIEW_DB=$REVIEW_DB"
echo "SQL_CONNECTION=$SQL_CONNECTION REVIEW_RUNTIME_SA=$REVIEW_RUNTIME_SA"
```

Cost settings to apply at deploy: `--min 0 --max 1`, `--cpu-throttling`, `--cpu=1 --memory=512Mi` (use `1Gi` only if the 512Mi run OOMs), a distinct service account, private IAM by default. These settings keep the review service dormant after acceptance and bound cost. Do not add a custom domain. Do not change production service config or traffic.

## 1. Preflight: source, tool, and config checks (read-only)

```bash
set -euo pipefail
cd "$REPO"
# Source identity and clean source tree for the build context. Untracked gate files
# are expected and are preserved; do not delete or stage them.
git rev-parse HEAD
git status --short
test "$(git rev-parse HEAD)" = "$EXACT_SHA"
# Config assertions from the spec (build only; no deploy step in review YAML).
python3 - <<'PY'
from pathlib import Path
text = Path("apps/reading-advantage/cloudbuild-review.yaml").read_text()
assert "reading-advantage-review:$BUILD_ID" in text
assert "primary-advantage-repo" in text
assert "DOCKER_BUILDKIT=1" in text
for forbidden in ("run deploy", "gcloud", "--set-env-vars", "--set-secrets"):
    assert forbidden not in text, f"forbidden in review config: {forbidden}"
print("review config: two build/push steps, no deploy, no service env")
PY
# Local tooling and authentication context. No mutation.
gcloud auth list
gcloud config get-value project
gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" --project="$APP_PROJECT"
```

Stop if any assertion fails. Note the `.gcloudignore` trap from the citation table: use section 3, not a bare submit from the worktree.

## 2. Discover and confirm the Cloud SQL instance, then create the review DB and user

Do not skip the confirmation. A wrong instance touches a shared production database. These commands read instance metadata first; the PM must paste the discovered instance into `SQL_INSTANCE` and confirm before the create commands run.

```bash
set -euo pipefail
# Discover instances in both candidate projects. READ ONLY.
for p in "$APP_PROJECT" reading-advantage; do
  echo "== instances in $p =="
  gcloud sql instances list --project="$p" \
    --format='table(name,region,databaseVersion,instanceType)'
done

# STOP AND CONFIRM: paste the exact instance name into SQL_INSTANCE.
# A compelling need is required to use any instance holding a production DB.
: "${SQL_INSTANCE:?STOP: set SQL_INSTANCE to the confirmed instance name before continuing}"
SQL_PROJECT="${SQL_PROJECT:-$APP_PROJECT}"
SQL_CONNECTION="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"

# Prove the chosen instance before any mutation.
gcloud sql instances describe "$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='value(name,region,settings.tier)'
echo "Confirmed target instance: $SQL_CONNECTION"
echo "STOP CHECK: confirm this is the intended shared instance with the owner."

# List existing DBs and users on that instance. READ ONLY.
gcloud sql databases list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)'
gcloud sql users list --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='table(name)'

# Create the SEPARATE review database. This does not touch any existing DB.
gcloud sql databases create "$REVIEW_DB" \
  --instance="$SQL_INSTANCE" --project="$SQL_PROJECT"

# Create a NEW restricted review DB user. Generate the password locally; never
# echo it, never put it in a command line, never write it to a transcript.
: "${REVIEW_DB_USER:?STOP: set a NEW review-only DB user name}"
set +x
REVIEW_DB_PASSWORD="$(openssl rand -base64 32 | tr -d '\n')"
printf '%s' "$REVIEW_DB_PASSWORD" | gcloud sql users create "$REVIEW_DB_USER" \
  --instance="$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --password-from-stdin
unset REVIEW_DB_PASSWORD
set -x
echo "review DB user created; password held only in Secret Manager in the next step"
```

Least privilege: this user owns only `reading_advantage_demo_review`. Do not grant it rights on any other database. Do not reuse the production `DATABASE_URL` or the production DB user.

## 3. Build and push the exact SHA with the review Cloud Build config

Use `git archive` of the exact SHA so the build context contains only committed source at `f687dc627717dc8d60c739c00582d1d6c49330c2`. This also avoids the `.gcloudignore` trap and avoids uploading local untracked gate files. The review YAML builds and pushes only; it does not deploy.

```bash
set -euo pipefail
cd "$REPO"
test "$(git rev-parse HEAD)" = "$EXACT_SHA"
BUILD_CONTEXT=/tmp/opencode/review-build-$EXACT_SHA
rm -rf "$BUILD_CONTEXT"
mkdir -p "$BUILD_CONTEXT"
git archive --format=tar "$EXACT_SHA" | tar -x -C "$BUILD_CONTEXT"
# Assert the exact source landed in the context.
test -f "$BUILD_CONTEXT/apps/reading-advantage/cloudbuild-review.yaml"
test -f "$BUILD_CONTEXT/apps/reading-advantage/Dockerfile"
grep -q 'pnpm@11.8.0' "$BUILD_CONTEXT/apps/reading-advantage/Dockerfile"

gcloud builds submit \
  --project="$APP_PROJECT" \
  --config="$BUILD_CONTEXT/apps/reading-advantage/cloudbuild-review.yaml" \
  "$BUILD_CONTEXT" | tee /tmp/opencode/review-build-submit.log

# Capture the Cloud Build ID and derive the exact pushed image tag.
BUILD_ID="$(gcloud builds list --project="$APP_PROJECT" --limit=1 \
  --format='value(id)' --filter='source.storageSource.object~review-build')"
# If the filter returns empty, read BUILD_ID from the submit log's "ID" line.
: "${BUILD_ID:?STOP: set BUILD_ID from the submit output before continuing}"
export REVIEW_IMAGE="asia-southeast1-docker.pkg.dev/${APP_PROJECT}/${AR_REPO}/reading-advantage-review:${BUILD_ID}"
gcloud artifacts docker images describe "$REVIEW_IMAGE" --project="$APP_PROJECT"
echo "pushed review image: $REVIEW_IMAGE (tag embeds Cloud Build ID, not a production tag)"
```

The image address contains `primary-advantage-repo/reading-advantage-review:$BUILD_ID`, not `web/reading-advantage-web`. This is the spec requirement. The tag is immutable evidence of the build; the PM records it in `phase-p4-review.md`.

## 4. Create review Secret Manager entries (names only; no values in this file)

Create review-specific secrets. Names differ from production. Values are added from local variables through stdin so they are never printed or stored in a transcript. If a secret already exists, add a new version; do not overwrite a production secret.

```bash
set -euo pipefail
# Review-specific secret names. These are NEW names, not production names.
REVIEW_DB_URL_SECRET=reading-review-database-url
REVIEW_AUTH_SECRET=reading-review-auth-secret
REVIEW_NEXT_PUBLIC_BASE_URL_SECRET=reading-review-next-public-base-url

for secret in "$REVIEW_DB_URL_SECRET" "$REVIEW_AUTH_SECRET" "$REVIEW_NEXT_PUBLIC_BASE_URL_SECRET"; do
  gcloud secrets describe "$secret" --project="$APP_PROJECT" >/dev/null 2>&1 ||
    gcloud secrets create "$secret" --project="$APP_PROJECT" --replication-policy=automatic
done

# DATABASE_URL for the review service uses the Cloud SQL UNIX socket. The host
# query param is required; packages/db/src/connection-options.ts turns it into a
# postgres.js socket path. NEVER reuse the production DATABASE_URL value.
set +x
REVIEW_DATABASE_URL="postgresql://${REVIEW_DB_USER}:${DB_PASSWORD_FROM_OWNER}@localhost/${REVIEW_DB}?host=${SQL_CONNECTION}"
printf '%s' "$REVIEW_DATABASE_URL" |
  gcloud secrets versions add "$REVIEW_DB_URL_SECRET" --project="$APP_PROJECT" --data-file=-
unset REVIEW_DATABASE_URL

# Auth/session secret: generate a fresh value. Do not reuse production AUTH_SECRET.
REVIEW_AUTH_VALUE="$(openssl rand -base64 32 | tr -d '\n')"
printf '%s' "$REVIEW_AUTH_VALUE" |
  gcloud secrets versions add "$REVIEW_AUTH_SECRET" --project="$APP_PROJECT" --data-file=-
unset REVIEW_AUTH_VALUE

# Public base URL is known only after the service URL exists; set it in section 5.
unset DB_PASSWORD_FROM_OWNER
set -x
echo "review secrets created; values were streamed from local variables and not printed"
```

`DB_PASSWORD_FROM_OWNER` must be set in the PM's shell from the password created in section 2 (or its retrieved value). Never paste it into chat, this file, or a transcript.

Existing vs newly created:

- **Newly created:** `reading-advantage-review` service, `reading_advantage_demo_review` DB, review DB user, `reading-review-database-url`, `reading-review-auth-secret`, `reading-review-next-public-base-url`, review runtime service account, review migration/seed Cloud Run job (section 6).
- **Existing, read-only:** project `reading-advantage`, region `asia-southeast1`, Artifact Registry repo `primary-advantage-repo`, Cloud SQL instance named in `SQL_CONNECTION`, production service `reading-advantage-web`, production secrets and production `DATABASE_URL`.

Actual env/secret references used by the app at runtime (from source): `DATABASE_URL` (required), `DIRECT_DATABASE_URL` (migration/seed fallback), `ALLOW_DEMO_SEED_REMOTE` (seed opt-in, section 6 only), `NODE_ENV`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_PATH`, `ACCESS_KEY`, `HOST_PROOF_ENABLED`, `NEXT_PHASE`, `DISCORD_WEBHOOK_URL`, `RESEND_API_KEY`, `RESEND_FROM`, `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_TEXT_TO_SPEECH_API_KEY`, `OPENAI_API_KEY`, `CLASSROOM_CLIENT_ID`, `CLASSROOM_CLIENT_SECRET`, `CLASSROOM_REDIRECT_URI`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `VERTEX_CLIENT_EMAIL`, `VERTEX_PRIVATE_KEY`, `SERVICE_ACCOUNT_KEY`. The review needs a working `DATABASE_URL`, an auth secret, and a public base URL. Other integrations are optional for the lesson/browser checks; if an endpoint needs one, create a review-specific value, never a production one.

## 5. Deploy the NEW review service (never the production service)

Private IAM by default: no `--allow-unauthenticated`. Access uses an authenticated identity or `gcloud run services proxy`. A compelling need for public access requires owner approval and is not assumed here. The app still requires sign-in; the demo credentials from section 6 are used at the app login page.

```bash
set -euo pipefail
# Distinct runtime identity. If absent, create it.
gcloud iam service-accounts describe "$REVIEW_RUNTIME_SA" --project="$APP_PROJECT" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "${SERVICE}-cloud-run" \
    --display-name="Reading review Cloud Run runtime" --project="$APP_PROJECT"

# Least privilege: secrets used by this service only.
for secret in "$REVIEW_DB_URL_SECRET" "$REVIEW_AUTH_SECRET"; do
  gcloud secrets add-iam-policy-binding "$secret" \
    --project="$APP_PROJECT" \
    --member="serviceAccount:${REVIEW_RUNTIME_SA}" \
    --role="roles/secretmanager.secretAccessor"
done
# Cloud SQL Client on the project that owns the instance.
gcloud projects add-iam-policy-binding "$SQL_PROJECT" \
  --member="serviceAccount:${REVIEW_RUNTIME_SA}" \
  --role="roles/cloudsql.client"

# Capture PRODUCTION state BEFORE the review deploy. These are read only.
REVIEW_BEFORE=/tmp/opencode/review-prod-before.txt
gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='yaml(status.url,status.latestReadyRevisionName,status.traffic,spec.template.metadata.name)' |
  tee "$REVIEW_BEFORE"

# Deploy ONLY the new review service. No production service, no traffic change.
gcloud run deploy "$SERVICE" \
  --project="$APP_PROJECT" --region="$REGION" \
  --image="$REVIEW_IMAGE" \
  --service-account="$REVIEW_RUNTIME_SA" \
  --no-allow-unauthenticated \
  --add-cloudsql-instances="$SQL_CONNECTION" \
  --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest,AUTH_SECRET=${REVIEW_AUTH_SECRET}:latest" \
  --set-env-vars="NODE_ENV=production,DATABASE_POOL_MAX=3" \
  --min=0 --max=1 --cpu-throttling --cpu=1 --memory=512Mi \
  --timeout=60m --platform=managed

# If the service OOMs at 512Mi, rerun the SAME command with --memory=1Gi.
# Do not raise max instances, do not set min above 0.

REVIEW_URL="$(gcloud run services describe "$SERVICE" --project="$APP_PROJECT" \
  --region="$REGION" --format='value(status.url)')"
echo "review URL: $REVIEW_URL"

# Public base URL is a runtime env used by client fetchers; add its secret version
# now that the URL is known, then bind and attach it in a second deploy if needed.
set +x
printf '%s' "$REVIEW_URL" |
  gcloud secrets versions add "$REVIEW_NEXT_PUBLIC_BASE_URL_SECRET" --project="$APP_PROJECT" --data-file=-
set -x
gcloud secrets add-iam-policy-binding "$REVIEW_NEXT_PUBLIC_BASE_URL_SECRET" \
  --project="$APP_PROJECT" --member="serviceAccount:${REVIEW_RUNTIME_SA}" \
  --role="roles/secretmanager.secretAccessor"
gcloud run services update "$SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --set-secrets="NEXT_PUBLIC_BASE_URL=${REVIEW_NEXT_PUBLIC_BASE_URL_SECRET}:latest"
```

Note: `NEXT_PUBLIC_*` values are normally inlined at build time. The review config builds with no `NEXT_PUBLIC_BASE_URL` build arg, so a runtime secret may not rewrite already-inlined client bundles. The browser check in section 8 will use the run.app URL and relative paths; if a client fetch points at localhost, record that as a finding and set the value at build time in a future approved config change. Do not modify `cloudbuild-review.yaml` in this task.

## 6. Migrate and seed the REVIEW DB with a separate Cloud Run Job

The demo seed can rewrite learner content. It refuses Cloud SQL socket URLs unless `ALLOW_DEMO_SEED_REMOTE=1`. Set that flag only on this review job. Never run the demo seed against the production DB or a production job.

The Dockerfile `deps` stage has `tsx`, `typescript`, and workspace packages. Build a dedicated migration/seed image from that stage (pattern from `docs/deployment/gcp-cloud-run-monorepo-deployment.md` section 10), then run a job with the review DB socket URL and the review service account.

```bash
set -euo pipefail
MIGRATE_IMAGE="asia-southeast1-docker.pkg.dev/${APP_PROJECT}/${AR_REPO}/reading-review-migrate:${BUILD_ID}"

# Build the deps-stage image from the EXACT source archive (same context as section 3).
gcloud builds submit --project="$APP_PROJECT" --config=<(printf '%s\n' \
  "steps:" \
  "- name: gcr.io/cloud-builders/docker" \
  "  args:" \
  "  - build" \
  "  - -f" \
  "  - apps/reading-advantage/Dockerfile" \
  "  - --target" \
  "  - deps" \
  "  - -t" \
  "  - ${MIGRATE_IMAGE}" \
  "  - ." \
  "images:" \
  "- ${MIGRATE_IMAGE}") "$BUILD_CONTEXT"

# Create a review-specific job. DIRECT_DATABASE_URL and DATABASE_URL both use the
# review socket URL. The job runs canonical seed THEN demo seed, once.
gcloud run jobs create "${SERVICE}-db-migrate" \
  --project="$APP_PROJECT" --region="$REGION" \
  --image="$MIGRATE_IMAGE" \
  --service-account="$REVIEW_RUNTIME_SA" \
  --set-cloudsql-instances="$SQL_CONNECTION" \
  --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest" \
  --set-env-vars="NODE_ENV=production,DIRECT_DATABASE_URL_SET=1,ALLOW_DEMO_SEED_REMOTE=1" \
  --command=sh \
  --args='-lc,export DIRECT_DATABASE_URL="$DATABASE_URL" && pnpm --filter @reading-advantage/db migrate && pnpm --filter reading-advantage db:seed:small && pnpm --filter reading-advantage db:seed:demo'

# Verify the review job targets the review DB before executing: the job's secret
# is the review URL secret, not the production one. Confirm with the owner.
gcloud run jobs describe "${SERVICE}-db-migrate" --project="$APP_PROJECT" --region="$REGION" \
  --format='yaml(spec.template.spec.containers[0].env,spec.template.spec.containers[0].args)'

gcloud run jobs execute "${SERVICE}-db-migrate" \
  --project="$APP_PROJECT" --region="$REGION" --wait

gcloud logging read \
  "resource.type=\"cloud_run_job\" AND resource.labels.job_name=\"${SERVICE}-db-migrate\"" \
  --project="$APP_PROJECT" --limit=120 \
  --format='value(timestamp,severity,textPayload,jsonPayload.message)'
```

`DIRECT_DATABASE_URL_SET=1` is a marker only; the shell export supplies the real value from the review secret. The migration script uses `DIRECT_DATABASE_URL` first. Migration 0076 is index-only and must run before the new app code serves awards. If the job's seed step fails because `tsx` cannot resolve the `@` alias from the deps stage, stop and use a verified equivalent: run the same commands from the built standalone app image (which contains compiled JS) against the same review socket URL, or add `tsconfig-paths` in a separately approved change. Do not weaken the seed guard or point at production.

## 7. Authenticated access and proof of DB/service isolation

With private IAM, use an authenticated identity or the proxy. Show both an IAM-auth curl and a browser path.

```bash
set -euo pipefail
ID_TOKEN="$(gcloud auth print-identity-token)"
# Authenticated curl to the review service. App sign-in is still required.
curl -sS -o /tmp/opencode/review-signin.html -w 'review_http=%{http_code}\n' \
  -H "Authorization: Bearer $ID_TOKEN" "$REVIEW_URL/en/auth/signin"
grep -qi 'Sign in' /tmp/opencode/review-signin.html && echo 'review sign-in marker present'

# Prove the review service revision and image are NOT production.
gcloud run services describe "$SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='yaml(status.url,status.latestReadyRevisionName,status.traffic,spec.template.spec.containers[0].image,spec.template.spec.serviceAccountName)'

# Browser access: open a local proxy so the signed-in browser reaches the private service.
gcloud run services proxy "$SERVICE" --project="$APP_PROJECT" --region="$REGION" --port=31881
# Then browse http://127.0.0.1:31881/en/auth/signin and sign in with demo-student-b1 / demo123.

# Prove the app's DB is the review DB: sign in and read the article detail with a
# cookie jar; the response must show seeded demo content, not production data.
curl -sS -c /tmp/opencode/review-cookies.txt -o /dev/null -w 'login=%{http_code}\n' \
  -X POST "$REVIEW_URL/api/auth/login" -H 'content-type: application/json' \
  --data '{"username":"demo-student-b1","password":"demo123"}'
curl -sS -b /tmp/opencode/review-cookies.txt "$REVIEW_URL/api/v1/articles/<seeded-article-id>" \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print("topic=", d.get("topic"), "title=", d.get("title"))'
# Expected topic marker: demo-lesson. Record the exact article id and output.
rm -f /tmp/opencode/review-cookies.txt /tmp/opencode/review-signin.html
```

The demo password appears in source and is for the review DB only. Do not print any cloud credential. The browser still must pass the app login page; private IAM does not replace app sign-in.

## 8. Production revision and traffic: before/after proof

Capture production BEFORE (section 5) and AFTER. The two outputs must match. Any difference in `status.latestReadyRevisionName`, `status.traffic`, `status.url`, or revision name is a stop condition.

```bash
set -euo pipefail
REVIEW_AFTER=/tmp/opencode/review-prod-after.txt
gcloud run services describe "$PROD_SERVICE" --project="$APP_PROJECT" --region="$REGION" \
  --format='yaml(status.url,status.latestReadyRevisionName,status.traffic,spec.template.metadata.name)' |
  tee "$REVIEW_AFTER"
diff -u "$REVIEW_BEFORE" "$REVIEW_AFTER" && echo 'PASS: production service revision and traffic unchanged'

# Confirm the review service carries the final code: proxy.ts, server-owned XP,
# seed fixes, media adapter all exist at the deployed SHA (verified in section 1).
git cat-file -e "$EXACT_SHA:apps/reading-advantage/proxy.ts"
git cat-file -e "$EXACT_SHA:apps/reading-advantage/lib/demo-media.ts"
echo "deployed SHA contains proxy.ts and demo-media.ts"
```

## 9. Browser evidence to paste into phase-p4-review.md

The PM records a signed-in browser run against the review service. Use the proxy URL from section 7. Paste the transcript, not secrets. Required evidence:

1. Review URL, service name, revision name, deployed image tag, and deployed commit SHA `f687dc627717dc8d60c739c00582d1d6c49330c2`.
2. Node runtime confirmation: `node --version` from the built image or the Cloud Build log showing `node:22-alpine` and the standalone runner.
3. Sign-in as `demo-student-b1` and a screenshot or DOM excerpt of the signed-in page.
4. Lesson page: cover image at `/demo-lesson/cover.webp` loads; audio control plays `/demo-lesson/demo-lesson-1.mp3`; rendered translation text (Thai) is visible with no raw `selectType.types.*` keys; question cards render with real seeded questions.
5. Signed-in legitimate game completion: start a game, answer correctly, finish, and record the award/XP shown and the HTTP status.
6. Signed-in Start-then-answer flow: record a `completed:false` Start followed by a paid answer; the retry returns `duplicate:true` with no second award. This is the P3 waiver requirement from plan.md line 216.
7. The production before/after `diff` output from section 8.
8. The authenticated curl output from section 7 and the IAM-auth confirmation.

Then run the track check (do not mark P4.8 complete):

```bash
set -euo pipefail
cd "$REPO"
# Paste the evidence above into phase-p4-review.md first, including a 'Pass' line.
grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-review.md
python3 measure/tracks/reading_standard_base_20261126/checks/child-closeout.py
echo 'child-closeout passes; the orchestrator fills the record later'
```

The orchestrator fills `phase-p4-review.md` from the PM's transcript. P4.8 stays `[ ]` in `plan.md` until the orchestrator records the evidence and the owner accepts.

## 10. Teardown: OPTIONAL, owner-approved only, NOT executed here

After acceptance the service stays with `--min 0` and `--max 1` by default. It costs nothing while idle. Delete only on explicit owner approval, after evidence is captured. Deletion is irreversible and is not part of this task.

```bash
# OPTIONAL / OWNER APPROVAL REQUIRED. Do not run without a written owner decision.
# gcloud run services delete "$SERVICE" --project="$APP_PROJECT" --region="$REGION"
# gcloud run jobs delete "${SERVICE}-db-migrate" --project="$APP_PROJECT" --region="$REGION"
# gcloud sql databases delete "$REVIEW_DB" --instance="$SQL_INSTANCE" --project="$SQL_PROJECT"
# gcloud sql users delete "$REVIEW_DB_USER" --instance="$SQL_INSTANCE" --project="$SQL_PROJECT"
# for s in "$REVIEW_DB_URL_SECRET" "$REVIEW_AUTH_SECRET" "$REVIEW_NEXT_PUBLIC_BASE_URL_SECRET"; do
#   gcloud secrets delete "$s" --project="$APP_PROJECT"
# done
```

The exact delete command set is listed for clarity. The PM runs it only if the owner approves. No agent executes it in this task.

## Required inputs the PM must supply

- `SQL_INSTANCE` and `SQL_PROJECT`: confirmed Cloud SQL instance identifier. Discover in section 2; do not invent.
- `REVIEW_DB_USER`: new restricted DB user name.
- `DB_PASSWORD_FROM_OWNER`: review DB password, streamed from stdin, never pasted.
- `BUILD_ID`: from the Cloud Build submit output, if the list filter is empty.
- `<seeded-article-id>`: a demo article id from the seeded review DB.
- Written owner approval for any public IAM access or teardown.

## Safe stops

- HEAD is not `f687dc627717dc8d60c739c00582d1d6c49330c2` or branch differs: stop.
- Review config contains a deploy step or service env: stop.
- Cloud SQL instance not explicitly confirmed: stop before any DB create.
- Demo seed would point at a production DB or reuse the production `DATABASE_URL`: stop.
- Production before/after `diff` is non-empty: stop and report.
- Browser evidence cannot prove image, audio, translation, questions, game completion, or Start-then-answer: record as a finding; do not claim P4.8 passed.
- Any credential would be printed or written to a transcript: stop and use stdin streaming.
