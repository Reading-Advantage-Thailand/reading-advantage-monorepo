# P4.8 Review deploy runbook: exact commands for the PM

Track: `reading_standard_base_20261126`. Task: P4.8 (plan.md line 505).
Status: **deploy not executed by an agent**. The PM runs every `gcloud`, `psql`, and deploy command in this file. No agent calls `gcloud`, pushes, deploys, or changes production traffic.

This runbook is a bounded documentation record for a non-production review deploy and a separate review database. It does not authorize a production deploy. The app source is the exact commit `f687dc627717dc8d60c739c00582d1d6c49330c2`. That commit is the review subject. The app source tree at HEAD equals the app source tree at the exact SHA.

**Execution status: cloud steps not executed.** An agent ran the local archive, extraction, tar-list, size, and Turbo prune checks recorded in section 3. No agent ran `gcloud`, `psql`, a Docker stage, a deploy, a seed, or a browser check. The PM must treat every cloud result as a fresh observation.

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
| Login cookie is `httpOnly`, `sameSite=lax`, and `secure` when `NODE_ENV=production`. A loopback HTTP proxy may drop the cookie; test the browser explicitly and fall back to HTTPS. | `packages/api/src/routes/auth/login.ts` lines 47-49 |
| The id `8b4778e3-679b-436f-914c-113e70966e25` in `lib/demo-media.ts` is a synthetic fixture marker, not a seeded row. The seed assigns `randomUUID()` and sets `topic: "demo-lesson"`. Resolve the article id from the seeded DB or the list response, and verify `topic=demo-lesson`. | `apps/reading-advantage/lib/demo-media.ts` lines 17-23; `apps/reading-advantage/scripts/seed/demo-seed.ts` lines 1096-1102 |
| Validated env keys: `ACCESS_KEY`, `NODE_ENV`, `NEXT_PHASE`, `HOST_PROOF_ENABLED`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_BASE_PATH`, `DISCORD_WEBHOOK_URL`, `RESEND_API_KEY`, `RESEND_FROM`, `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_TEXT_TO_SPEECH_API_KEY`. Other reads exist in app code (`NEXT_PUBLIC_APP_URL`, `OPENAI_API_KEY`, `CLASSROOM_*`, `FIREBASE_*`, `VERTEX_*`, `SERVICE_ACCOUNT_KEY`). **No app source reads `AUTH_SECRET`.** Do not create a fabricated `AUTH_SECRET`; keep unrelated integrations unset. | `apps/reading-advantage/lib/env.ts` lines 28-57; repo env-read scan |
| Review media: `demo-lesson.mp3` maps to `/demo-lesson/demo-lesson-1.mp3`; `-1`, `-2`, `-3` listed; cover maps to `/demo-lesson/cover.webp` for demo articles. Files exist under `apps/reading-advantage/public/demo-lesson/`. | `apps/reading-advantage/lib/demo-media.ts` lines 4-71; directory listing |
| **Build-context trap:** root `.gcloudignore` excludes `apps/*` with no `!apps/reading-advantage` re-include, and excludes `measure/`. Extracting an archive into a directory and submitting that directory still applies `.gcloudignore`. Use a `.tar.gz` as the Cloud Build source, or pass an explicit ignore file. | `.gcloudignore` lines 3-24; `gcloud builds submit --help` (`--ignore-file`) |
| P4.8 acceptance: paste deployed SHA, review URL, curl transcript, browser transcript for image/audio/translation/questions into `phase-p4-review.md`; add a signed-in legitimate game completion and a signed-in Start-then-answer flow; prove no production revision or traffic changed; then run `child-closeout.py`. Do not mark P4.8 done in plan.md. | `plan.md` lines 505-510 |

## PM read-only preflight, 04:05 (observed facts, not agent-executed)

The PM ran a read-only preflight. These are observations, not claims of a completed deploy:

- The Artifact Registry repository `primary-advantage-repo` exists **only** in project `primary-advantage`. It does **not** exist in `reading-advantage`.
- New PM decision: keep the exact source SHA `f687dc627717dc8d60c739c00582d1d6c49330c2`. Set `BUILD_PROJECT=primary-advantage` and `APP_PROJECT=reading-advantage`. The review YAML uses `$PROJECT_ID/primary-advantage-repo`, so submit it in `BUILD_PROJECT`. The built image is `asia-southeast1-docker.pkg.dev/primary-advantage/primary-advantage-repo/reading-advantage-review:$BUILD_ID`.
- Build and status commands (submit, log, describe, artifact describe) use `BUILD_PROJECT`. Deploy, service, job, secrets, and runtime IAM use `APP_PROJECT`.
- Cloud SQL instance confirmed: `reading-advantage:asia-southeast1:cloud-sql`, `POSTGRES_17`, `db-g1-small`. It holds 14 databases including production `reading_advantage`. The review DB `reading_advantage_demo_review` was absent at preflight.
- Production service revision at preflight: `reading-advantage-web-00794-sdj`, traffic `100%`. The PM will capture the before state again when ready, and the PM runs all mutating sections in daytime after GCP cost cleanup ends. No simultaneous infrastructure changes. The PM uses the approved admin credential supplied through a private card.
- Before-state evidence from preflight is recorded here as an observation. Section 2.2 recaptures it before any mutation; the recaptured file is the authoritative comparison.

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
# Prove the app source has not changed since the subject SHA. Only measure/ docs may differ.
APP_DIFF="$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml turbo.json .pnpmfile.cjs)"
test -z "$APP_DIFF" || { echo "STOP: app source differs from subject SHA: $APP_DIFF"; exit 1; }
echo "source check: subject SHA is ancestor and app source is unchanged"

BUILD_PROJECT=primary-advantage     # Artifact Registry repo lives here (PM preflight)
APP_PROJECT=reading-advantage       # service, job, secrets, Cloud SQL project
REGION=asia-southeast1              # from cloudbuild-review.yaml
AR_REPO=primary-advantage-repo      # from cloudbuild-review.yaml
SERVICE=reading-advantage-review    # NEW distinct review service
PROD_SERVICE=reading-advantage-web  # production service; READ ONLY
REVIEW_DB=reading_advantage_demo_review  # distinct DB; never production
MAINT_DB=postgres                   # maintenance DB for admin psql; read only

# Confirmed by PM preflight; keep explicit so no command guesses them.
SQL_PROJECT=reading-advantage
SQL_INSTANCE=cloud-sql
FULL_CONNECTION="${SQL_PROJECT}:${REGION}:${SQL_INSTANCE}"
REVIEW_DB_USER="${REVIEW_DB_USER:-}"  # NEW NOSUPERUSER review role
REVIEW_RUNTIME_SA="${SERVICE}-cloud-run@${APP_PROJECT}.iam.gserviceaccount.com"

echo "BUILD_PROJECT=$BUILD_PROJECT APP_PROJECT=$APP_PROJECT REGION=$REGION AR_REPO=$AR_REPO"
echo "SERVICE=$SERVICE PROD_SERVICE=$PROD_SERVICE REVIEW_DB=$REVIEW_DB"
echo "SQL_CONNECTION=$FULL_CONNECTION REVIEW_RUNTIME_SA=$REVIEW_RUNTIME_SA"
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
gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" --project="$BUILD_PROJECT"
```

Stop if any assertion fails. Note the `.gcloudignore` trap: use the `.tar.gz` source in section 3.

## 2. Confirm the Cloud SQL instance, then create the review DB and role

Do not skip confirmation. A wrong instance touches a shared production database. The PM preflight already identified `reading-advantage:asia-southeast1:cloud-sql` (`POSTGRES_17`, `db-g1-small`, 14 databases including production `reading_advantage`). Recheck the identity before mutation.

### 2.1 Reconfirm the instance from preflight

```bash
set -euo pipefail
: "${SQL_PROJECT:?STOP: set SQL_PROJECT from preflight}"
: "${SQL_INSTANCE:?STOP: set SQL_INSTANCE from preflight}"
gcloud sql instances describe "$SQL_INSTANCE" --project="$SQL_PROJECT" \
  --format='value(name,region,databaseVersion,settings.tier)'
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
APP_DIFF="$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .pnpmfile.cjs)"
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

- **New:** `reading-advantage-review` service, `reading_advantage_demo_review` DB, review role, `reading-review-database-url`, `reading-review-next-public-base-url`, review runtime service account, review migration/seed job (section 6), the repo-level `roles/artifactregistry.reader` binding on `BUILD_PROJECT` repo.
- **Existing, read only:** project `reading-advantage`, build project `primary-advantage`, region `asia-southeast1`, Artifact Registry `primary-advantage-repo` (in `primary-advantage` only), Cloud SQL `reading-advantage:asia-southeast1:cloud-sql`, production service `reading-advantage-web`, production secrets and production `DATABASE_URL`.

The PM runs all mutating sections in daytime, after GCP cost cleanup ends, with the approved admin credential supplied through a private card. Do not run simultaneous infrastructure changes. No agent executes these commands.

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

# The image lives in BUILD_PROJECT. Grant Artifact Registry reader ONLY at the
# repository level to the reading-advantage compute runtime service account.
# Derive the project number from reading-advantage, never hardcode it.
READING_PROJECT_NUMBER="$(gcloud projects describe "$APP_PROJECT" --format='value(projectNumber)')"
: "${READING_PROJECT_NUMBER:?STOP: could not derive reading-advantage project number}"
RUNTIME_ARTIFACT_SA="service-${READING_PROJECT_NUMBER}@serverless-robot-prod.iam.gserviceaccount.com"
echo "artifact reader member: $RUNTIME_ARTIFACT_SA"

# Inspect existing repo IAM BEFORE any grant. Do not use project-wide grants.
gcloud artifacts repositories get-iam-policy "$AR_REPO" \
  --location="$REGION" --project="$BUILD_PROJECT"
gcloud artifacts repositories add-iam-policy-binding "$AR_REPO" \
  --location="$REGION" --project="$BUILD_PROJECT" \
  --member="serviceAccount:${RUNTIME_ARTIFACT_SA}" \
  --role="roles/artifactregistry.reader"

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

The `deps` stage has manifests only. It cannot run migrations or seed. Use the **existing** `builder` stage of the exact `apps/reading-advantage/Dockerfile`, which contains the full pruned workspace with migration and seed source. Verify every source path in the archive before building.

### 6.1 Verify source paths in the exact archive

Recheck the exact SHA and regenerate the tar listing. Use the same restricted archive from section 3. Do not substitute a directory or a new archive.

```bash
set -euo pipefail
: "${ARCHIVE:?STOP: set ARCHIVE from section 3}"
: "${BUILD_TMP:?STOP: set BUILD_TMP from section 3}"
cd "$REPO"
git merge-base --is-ancestor "$EXACT_SHA" HEAD
APP_DIFF="$(git diff --name-only "$EXACT_SHA" HEAD -- apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .pnpmfile.cjs)"
test -z "$APP_DIFF" || { echo "STOP: app source differs from subject SHA: $APP_DIFF"; exit 1; }
test -f "$ARCHIVE"
TAR_LIST="${BUILD_TMP}/tar-list-migrate.txt"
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
  apps/reading-advantage/Dockerfile \
  packages/db/scripts/migrate.ts \
  packages/db/src/migration.ts \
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
echo "all build, migration, and seed sources present in the restricted exact archive"
```

### 6.2 Build a migration/seed image with the EXISTING Dockerfile builder stage

Do not generate a custom Dockerfile. The `builder` stage of the exact `apps/reading-advantage/Dockerfile` already contains the full pruned workspace, migration files, and seed source. Submit the same restricted `.tar.gz` from section 3 as the positional source. The Cloud Build config is a real file created in a local temp directory; `gcloud builds submit` uploads the config itself. Set `DOCKER_BUILDKIT=1` in the build step's `env`.

```bash
set -euo pipefail
: "${ARCHIVE:?STOP: set ARCHIVE from section 3}"
test -f "$ARCHIVE"
MIGRATE_CONFIG="${BUILD_TMP}/cloudbuild-review-migrate.yaml"
MIGRATE_IMAGE="asia-southeast1-docker.pkg.dev/${BUILD_PROJECT}/${AR_REPO}/reading-review-migrate:${BUILD_ID}"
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
  --config="$MIGRATE_CONFIG" "$ARCHIVE" | tee "${BUILD_TMP}/migrate-submit.log" | tail -1)"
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

The job uses the review socket URL from the review secret. It exports `DIRECT_DATABASE_URL` from `DATABASE_URL`, runs migrations, then the canonical seed, then the demo seed with `ALLOW_DEMO_SEED_REMOTE=1` only on this job.

The job guard parses `DATABASE_URL` with the `postgres` client already present in the builder image. It asserts the URL pathname is exactly `/reading_advantage_demo_review`, the user is exactly `REVIEW_DB_USER`, and the `host` query parameter is exactly `/cloudsql/$FULL_CONNECTION`. It fails closed before any write. Section 2.5 already proved the role and DB identity through `psql`; this guard protects the job at execute time.

```bash
set -euo pipefail
JOB="${SERVICE}-db-migrate"
GUARD="node -e \"const u=new URL(process.env.DATABASE_URL);if(u.pathname!=='/${REVIEW_DB}'||u.username!=='${REVIEW_DB_USER}'||u.searchParams.get('host')!=='/cloudsql/${FULL_CONNECTION}'){console.error('STOP: review URL identity mismatch');process.exit(3)}\""
ARGS="-lc,export DIRECT_DATABASE_URL=\"\$DATABASE_URL\" && ${GUARD} && pnpm --filter @reading-advantage/db migrate && pnpm --filter reading-advantage db:seed:small && pnpm --filter reading-advantage db:seed:demo"
echo "$ARGS"   # contains no credential; safe to display

# Idempotent create/update. Never silently execute a pre-existing stale job.
if gcloud run jobs describe "$JOB" --project="$APP_PROJECT" --region="$REGION" >/dev/null 2>&1; then
  echo "JOB EXISTS: inspect before update; stale config is a stop condition"
  gcloud run jobs describe "$JOB" --project="$APP_PROJECT" --region="$REGION" --format=json \
    | python3 -c 'import json,sys; d=json.load(sys.stdin); s=d.get("spec",{}); t=s.get("template",{}).get("spec",{}); tpl=t.get("template",{}).get("spec",t); c=tpl.get("containers",[{}])[0]; print("image:",c.get("image")); print("serviceAccount:",t.get("serviceAccountName")); print("args:"," ".join(c.get("args",[])))'
  read -r -p "Type UPDATE to replace this job with the verified config: " CONFIRM
  test "$CONFIRM" = UPDATE || { echo 'STOP: stale job not updated'; exit 1; }
  gcloud run jobs update "$JOB" \
    --project="$APP_PROJECT" --region="$REGION" \
    --image="$MIGRATE_IMAGE" \
    --service-account="$REVIEW_RUNTIME_SA" \
    --set-cloudsql-instances="$FULL_CONNECTION" \
    --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest" \
    --set-env-vars="NODE_ENV=production,ALLOW_DEMO_SEED_REMOTE=1" \
    --command=sh --args="$ARGS"
else
  gcloud run jobs create "$JOB" \
    --project="$APP_PROJECT" --region="$REGION" \
    --image="$MIGRATE_IMAGE" \
    --service-account="$REVIEW_RUNTIME_SA" \
    --set-cloudsql-instances="$FULL_CONNECTION" \
    --set-secrets="DATABASE_URL=${REVIEW_DB_URL_SECRET}:latest" \
    --set-env-vars="NODE_ENV=production,ALLOW_DEMO_SEED_REMOTE=1" \
    --command=sh --args="$ARGS"
fi

# Verify the ACTUAL job resource config before execute. Fail on any mismatch.
# Cloud Run Jobs v1 nests the container under
# spec.template.spec.template.spec.containers[0]; v2 task templates put it under
# spec.template.spec.containers[0]. Read FULL json and resolve both shapes.
# Print only selected non-secret fields; secret values are never printed.
gcloud run jobs describe "$JOB" --project="$APP_PROJECT" --region="$REGION" --format=json \
  | tee "${BUILD_TMP}/job-config.json"
python3 - "$MIGRATE_IMAGE" "$REVIEW_DB" "$REVIEW_DB_USER" "$FULL_CONNECTION" "$REVIEW_DB_URL_SECRET" "$REVIEW_RUNTIME_SA" "${BUILD_TMP}/job-config.json" <<'PY'
import json, sys
image, dbname, dbuser, conn, secret, sa, path = sys.argv[1:8]
d = json.load(open(path, encoding="utf-8"))
spec = d.get("spec", {})
tplspec = spec.get("template", {}).get("spec", {})
# v1: nested execution template; v2: task template directly under template.spec.
nested = tplspec.get("template", {}).get("spec")
task = nested if isinstance(nested, dict) and "containers" in nested else tplspec
c = task.get("containers", [{}])[0]
args = " ".join(c.get("args", []))
env = c.get("env", [])
names = {e.get("name") for e in env if isinstance(e, dict)}
print("resolved shape:", "v1-nested" if nested else "v2-task")
print("image:", c.get("image"))
print("serviceAccount:", tplspec.get("serviceAccountName"))
print("env names:", sorted(names))
assert c.get("image") == image, "STOP: job image mismatch"
assert tplspec.get("serviceAccountName") == sa, "STOP: job service account mismatch"
assert f"u.pathname!=='/{dbname}'" in args, "STOP: job DB guard mismatch"
assert f"u.username!=='{dbuser}'" in args, "STOP: job user guard mismatch"
assert f"/cloudsql/{conn}" in args, "STOP: job socket guard mismatch"
assert "ALLOW_DEMO_SEED_REMOTE" in names, "STOP: seed opt-in missing"
assert "DATABASE_URL" in names, "STOP: DATABASE_URL binding missing"
assert any(e.get("name") == "DATABASE_URL" and "valueFrom" in e and "secretKeyRef" in e.get("valueFrom", {}).get("secretRef", {}) and e["valueFrom"]["secretRef"].get("name") == secret for e in env if isinstance(e, dict)), "STOP: DATABASE_URL must reference the review secret"
assert not any(e.get("name") == "DATABASE_URL" and "value" in e for e in env if isinstance(e, dict)), "STOP: literal DATABASE_URL value present"
print("job image, service account, DB/socket/user guard, secret ref, and seed opt-in verified")
PY
echo 'execute only now'

gcloud run jobs execute "$JOB" --project="$APP_PROJECT" --region="$REGION" --wait
gcloud logging read \
  "resource.type=\"cloud_run_job\" AND resource.labels.job_name=\"${JOB}\"" \
  --project="$APP_PROJECT" --limit=120 \
  --format='value(timestamp,severity,textPayload,jsonPayload.message)'
```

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

### 7.2 Resolve a real seeded article id, then sign in and check the API

The demo username and password come from the seed source, not this file. The id `8b4778e3-...` in `lib/demo-media.ts` is a synthetic fixture marker, **not** a seeded row. Resolve the article id from the seeded review DB through the Auth Proxy, or from the actual `/api/v1/articles` list response, and fail closed if the article is not a `demo-lesson` row.

Resolve from the DB (authoritative; run in PM terminal 2 through the proxy):

```bash
set -euo pipefail
read -r -s -p "Review role password: " VERIFY_PASS; echo
ARTICLE_ID="$(PGPASSWORD="$VERIFY_PASS" psql -t -A \
  "host=127.0.0.1 port=15433 dbname=${REVIEW_DB} user=${REVIEW_DB_USER} sslmode=disable" \
  -v ON_ERROR_STOP=1 \
  -c "SELECT id::text FROM articles WHERE topic = 'demo-lesson' ORDER BY id LIMIT 1;")"
unset VERIFY_PASS
: "${ARTICLE_ID:?STOP: no seeded demo-lesson article; check the seed job}"
echo "seeded demo article id: $ARTICLE_ID"
```

Alternative: resolve from the actual list route `/api/v1/articles` (the route exists and the working local check uses it). If you use this path, still confirm the detail response topic is `demo-lesson`; never call the first unrelated article a demo article.

Now sign in and check the API. Build the JSON body with Python from environment variables and pipe it directly into curl on stdin. No fixed login file is written.

```bash
set -euo pipefail
ID_TOKEN="$(gcloud auth print-identity-token)"
read -r -s -p "Demo student username (from seed source): " DEMO_USER; echo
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
print("topic=", topic, "title=", d.get("title"))
assert topic == "demo-lesson", "STOP: article is not a seeded demo lesson"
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

- `BUILD_PROJECT=primary-advantage` and `APP_PROJECT=reading-advantage`: fixed by PM preflight decision. `SQL_PROJECT=reading-advantage`, `SQL_INSTANCE=cloud-sql` are confirmed; recheck identity before mutation.
- Approved Cloud SQL admin login through the Auth Proxy, supplied through a private card; no default superuser login is created here.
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
