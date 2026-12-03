# Production build and deploy plan for `reading-advantage-web` (P5.6)

Track: `reading_standard_base_20261126`. Task: P5.6. Written 2026-12-03.

This file is a plan only. No agent runs `gcloud`, a build, a deploy, or a traffic move. No production state changes
in this task. Every step that changes cloud state is a human gate (section 9). A value that needs a read-only look at
the live service reads `PM verify: <command>`. The agent did not guess any such value.

## 1. Known facts (from the track record)

| Fact | Source |
| --- | --- |
| Project `reading-advantage`, region `asia-southeast1`. | `review-deploy.md` section 0 |
| Cloud SQL instance `reading-advantage:asia-southeast1:cloud-sql`, PostgreSQL 17, tier `db-g1-small`, 14 databases. The legacy production database is `reading_advantage`. The new database is `reading_advantage_v2`. | `review-deploy.md` preflight; PM decision 2026-12-02 (plan, Phase P5) |
| Production service `reading-advantage-web`, revision `reading-advantage-web-00794-sdj` at 100 % of traffic (preflight and every P4 re-check). | `phase-p4-review.md` |
| The review service `reading-advantage-review` ran the monorepo image: revision `reading-advantage-review-00004-nkn`, app SHA `056df364568be4aaeba3bb9e8abb4f7de1e99685`, Next.js 16.4.6, private, `--min 0 --max 1`, 1 CPU, 1 GiB. | `phase-p4-review.md` |
| The image is one Dockerfile (`apps/reading-advantage/Dockerfile`): `node:22-alpine`, Next.js standalone output, port 8080, `CMD node apps/reading-advantage/server.js`. The Dockerfile has no `ARG` and no secret. | `Dockerfile` |
| Migration `0076_xp_ledger_activity_type_key` is the last one. The rehearsal restored a database with 77 ledger rows. | `rehearsal-p55.md` |
| Migration 0054 needs no new grant. PM, 2026-12-03 05:30: 'production needs no new grant for migration 0054 (checked 05:35: reading-advantage-production has SET on durable_job_audit_owner). The production login has no membership in durable_job_queue_runtime, and 0052 does not need it.' | `cutover-runbook.md` |
| Google sign-in callback path: `/api/auth/callback/google`. The redirect URI is `https://app.reading-advantage.com/api/auth/callback/google`, built from `NEXT_PUBLIC_BASE_URL`. | `signin-parity-spec.md`, `packages/api/src/routes/auth/google.ts` |

## 2. The existing Cloud Build file must not be used

`apps/reading-advantage/cloudbuild.yaml` is the legacy file. Do not run it for the monorepo build. It breaks four rules:

- It passes 29 values as `--build-arg`, among them `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `VERTEX_PRIVATE_KEY`,
  `OPENAI_API_KEY`, `FIREBASE_PRIVATE_KEY`, and `SERVICE_ACCOUNT_KEY`. A build argument is readable in the image history.
- Its deploy step sets every value as a plain `--set-env-vars` entry, including `DATABASE_URL`, the secrets, and the
  unused `NEXTAUTH_URL` and `NEXTAUTH_SECRET`.
- Its deploy step uses `--allow-unauthenticated` and moves 100 % of traffic at once.
- The Dockerfile has no `ARG` lines, so Docker ignores these build arguments.

A follow-up code task replaces it with the file in section 3. This plan only specifies it.

## 3. Image build

### 3.1 Rules

- One Docker build step and one push step. No deploy step. No `gcloud run` in the build file.
- The build argument list holds one non-secret value only: `NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com`.
  Next.js inlines `NEXT_PUBLIC_*` values into the client bundle at build time. The client code reads this value in
  `utils/fetch-data.ts`, `lib/fetchMoreArticles.ts`, `hooks/teacher/useClassroomActions.ts`, and
  `client/services/create-firestore-service.ts`. The review build had no such argument and used relative paths.
- The Dockerfile needs `ARG NEXT_PUBLIC_BASE_URL` and `ENV NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL` in the `builder`
  stage, before `pnpm turbo run build`. This is a code change (open item C2 in section 8).
- No other build argument. No secret in the image. Check after the build: `gcloud builds describe` shows no
  substitution that holds a secret (PV-9).
- Tag the image with the app SHA and the build id. Record the image digest in the evidence file.

### 3.2 The APP_SHA rule

`APP_SHA` is the commit whose code the image holds. The rule has five parts, taken from `review-deploy.md` section 10.1:

1. `APP_SHA` is a fixed value written into the evidence. A commit cannot contain its own SHA.
2. Every commit after `APP_SHA` touches `measure/` only. The check `git diff --name-only "$APP_SHA" HEAD | grep -v '^measure/'` is empty.
3. `APP_SHA` has the P5.6a fix merged (section 8, C1) and the master Next.js pin (`apps/reading-advantage/package.json` holds `"next": "16.4.6"` or later).
4. No migration file changes between the rehearsal reference (journal 0000 to 0076) and `APP_SHA`, or the rehearsal runs again.
5. The build source is a restricted `.tar.gz` of exactly that SHA (the pathspec of `review-deploy.md` section 3.2). A directory
   upload applies the root `.gcloudignore`, which drops `apps/*`.

### 3.3 The new build file (specification)

File: `apps/reading-advantage/cloudbuild-web.yaml` (to be added by the follow-up task).

```yaml
steps:
  - name: "gcr.io/cloud-builders/docker"
    env: ["DOCKER_BUILDKIT=1"]
    args:
      - build
      - --build-arg
      - NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com
      - -f
      - apps/reading-advantage/Dockerfile
      - -t
      - asia-southeast1-docker.pkg.dev/$PROJECT_ID/$_AR_REPO/reading-advantage-web:$_APP_SHA
      - .
  - name: "gcr.io/cloud-builders/docker"
    args:
      - push
      - asia-southeast1-docker.pkg.dev/$PROJECT_ID/$_AR_REPO/reading-advantage-web:$_APP_SHA
options:
  machineType: E2_HIGHCPU_8
  diskSizeGb: 100
  logging: CLOUD_LOGGING_ONLY
```

Note: the P5.6e Red check requires
`NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com`, and the committed
`apps/reading-advantage/cloudbuild-web.yaml` carries it (P5.6e Green).

`_AR_REPO` and `_APP_SHA` are non-secret substitutions. The build project and the repository are open values (PV-1).
The review build ran in project `primary-advantage` because the repository `primary-advantage-repo` lives only there.
The legacy file pushed to `web/reading-advantage-web` in `$PROJECT_ID`.

## 4. Runtime configuration

The runtime reads these names. The list comes from `lib/env.ts`, the `process.env` reads in the app and in
`packages/{api,auth,db,ai}`, and `cutover-auth-env.md`. Secret Manager holds every secret value. A plain environment
value holds only a non-secret. The deploy command replaces the whole set (section 6), so no legacy variable carries over.

### 4.1 Required

| Name | Kind | Value or Secret Manager name | Note |
| --- | --- | --- | --- |
| `NODE_ENV` | plain | `production` | The image also sets it. |
| `NEXT_PUBLIC_BASE_URL` | plain, and build argument | `https://app.reading-advantage.com` | Server code reads it at run time. The client bundle gets it at build time. |
| `DATABASE_URL` | secret | `ra-web-database-url-v2` (exists; the compute service account can read it) | Socket form: `postgresql://USER:PASSWORD@localhost/reading_advantage_v2?host=/cloudsql/reading-advantage:asia-southeast1:cloud-sql`. The `db` client throws in production when it is unset. |
| `AUTH_GOOGLE_SECRET` | secret | `ra-web-auth-google-secret` | The legacy OAuth client secret. Read only through `lib/env.ts`. Never logged. |
| `AUTH_GOOGLE_ID` | plain | live plain value (PV-7) | Same OAuth client as the legacy app. The id is not a secret. |
| `ACCESS_KEY` | secret | PV-7: every `ra-web-*` secret below exists | Scheduler key (`lib/env.ts`). |
| `DISCORD_WEBHOOK_URL` | secret | `ra-web-discord-webhook-url` | `lib/env.ts`. |
| `GOOGLE_TEXT_TO_SPEECH_API_KEY` | secret | `ra-web-google-text-to-speech-api-key` | `lib/env.ts`. |
| `CLASSROOM_CLIENT_ID` | plain | live plain value (PV-7) | Google Classroom link (`utils/classroom.ts`). |
| `CLASSROOM_CLIENT_SECRET` | secret | `ra-web-classroom-client-secret` | Google Classroom link (`utils/classroom.ts`). |
| `CLASSROOM_REDIRECT_URI` | plain | `https://app.reading-advantage.com/api/v1/classroom/oauth2/callback` | Served by `app/api/v1/classroom/oauth2/callback/route.ts` through `utils/classroom.ts`; the live value host matches the app host. It must equal an authorized redirect URI of the Classroom OAuth client. |
| `OPENAI_API_KEY` | secret | `ra-web-openai-api-key` | AI paths in the app. |
| `VERTEX_CLIENT_EMAIL` | plain | live plain value (PV-7) | AI paths in the app and `packages/ai`. |
| `VERTEX_PRIVATE_KEY` | secret | `ra-web-vertex-private-key` | AI paths in the app and `packages/ai`. |
| `FIREBASE_PROJECT_ID` | plain | `reading-advantage` | Read by the app. |
| `FIREBASE_CLIENT_EMAIL` | plain | live plain value (PV-7) | Carried, unused by the monorepo app (no direct read found). |
| `FIREBASE_PRIVATE_KEY` | secret | `ra-web-firebase-private-key` | Carried, unused by the monorepo app (no direct read found). |
| `SERVICE_ACCOUNT_KEY` | secret | `ra-web-service-account-key` | Read by the app (`process.env.SERVICE_ACCOUNT_KEY`). |
| `NEXTAUTH_URL` | plain, `https://app.reading-advantage.com` | Carried, unused by the monorepo app (no source reads it). |
| `NEXTAUTH_SECRET` | secret `ra-web-nextauth-secret` | Carried, unused by the monorepo app. Do not create `AUTH_SECRET`. |

`GOOGLE_GENERATIVE_AI_API_KEY` is not set on the live service and is not
carried: its only app reference (`apps/reading-advantage/utils/google.ts:5`)
is commented out, it is absent from the `lib/env.ts` schema, and no startup
validation requires it. The app starts and serves without it.

### 4.2 Optional, with a decision

| Name | Default in this plan | Note |
| --- | --- | --- |
| `DATABASE_POOL_MAX` | `3`, decided: new revision min 0, max 4 instances | At most 12 pooled connections, inside the tier default `max_connections` 50 (PV-3) shared with the other apps on the instance. Unset means 3 (`packages/db/src/connection-options.ts`). |
| `TRUST_PROXY_COUNT` | `1`, decided (PM 2026-12-03 decision 6) | Keep the existing proxy-count setting for Reading. `CLIENT_IP_FROM=xff-rightmost` selects the rightmost X-Forwarded-For entry for this deployment. |
| `CLIENT_IP_FROM` | `xff-rightmost`, selected for Reading | Explicit opt-in to use the rightmost XFF entry appended by Google's front end. Other apps omit this value and keep the existing `TRUST_PROXY_COUNT` positional behavior. The tag-URL forged-header smoke (runbook step 9) must prove the rate-limit key and audit IP use the front-end entry. |
| `NEXT_PUBLIC_APP_URL` | `https://app.reading-advantage.com`, decided (equals `NEXT_PUBLIC_BASE_URL`) | Two reads in the app (`actions/flashcard.ts:289`, `actions/pratice.ts:61`) fall back to `http://localhost:3000` when unset. |
| `RESEND_API_KEY`, `RESEND_FROM` | unset until a mail feature needs them | Validated by `lib/env.ts` as optional. |
| `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS` | unset | Validated as optional. A file credential does not fit Cloud Run. |

### 4.3 Must stay unset or absent

- `NEXTAUTH_PUBLIC_URL`, `NEXT_PUBLIC_URL`: not live names and no source reads them. Do not create `AUTH_SECRET` (kept out for the fabricated name, not for a live one).
- `NEXT_PUBLIC_FIREBASE_*`: not live names; no direct read found (`cutover-auth-env.md`).
- `HOST_PROOF_ENABLED`: the hidden host-proof surface stays off. `IMPERSONATION_ENABLED`: impersonation stays off.
- `RATE_LIMIT_INMEMORY_FASTPATH`: it is a development switch. The production limiter uses the database.
- `DIRECT_DATABASE_URL`: only migrate jobs use it. The service does not.

## 5. Database and roles on `reading_advantage_v2`

- The database is created empty on the same instance, owned by the load login. The rehearsal path then fills it:
  restore of the transformed dump, the ownership and privilege step, the repo `migrate` as a no-op (journal 77 rows).
  The service never migrates at start.
- `verification_tokens` is part of the restored schema (migration, `0000` to `0076`). The Google sign-in claims its one-use
  state there. The runtime login needs `INSERT` and `DELETE` on it.
- The runtime login needs data access on every public table the app touches, and no ownership of the audit tables.
  The Reading app has no code that reads or writes the durable-job audit tables (a search of `apps/reading-advantage`
  finds none). So the runtime login needs no membership in `durable_job_queue_runtime` or `durable_job_audit_owner`.
- After the restore, the audit tables and `durable_job_reject_audit_mutation()` are owned by `durable_job_audit_owner`,
  with `INSERT, SELECT` for `durable_job_queue_runtime` (the rehearsed step in `cutover-runbook.md`). The production
  login holds SET on `durable_job_audit_owner`, so the same `ALTER ... OWNER TO` works for it.
- Which login restores, which login runs the service, and which login owns the other tables are open values:
  PM verify PV-4. Rule: the restore login owns the objects (as the migrate login does in production); the runtime login
  holds `SELECT, INSERT, UPDATE, DELETE` and `USAGE` on sequences and schema `public`, and no `CREATE`.
- Grant check after the restore (read-only SQL, PM runs it as the runtime login): one `SELECT` on `users`, one `INSERT` and
  `DELETE` on a scratch row of `verification_tokens` inside a rolled-back transaction, and a refused `CREATE TABLE`.

## 6. The Cloud Run service

Decision: release a new revision of the existing service `reading-advantage-web`. This keeps the service URL, the domain
mapping, the service account, and the rollback revision. No new service is created.

| Setting | Value in this plan | Note |
| --- | --- | --- |
| Project, region | `reading-advantage`, `asia-southeast1` | |
| Image | `asia-southeast1-docker.pkg.dev/<build project>/<repo>/reading-advantage-web:<APP_SHA>` pinned to the digest | PV-1 |
| Cloud SQL | `--add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql` | same instance as the legacy service |
| Service account | the live service account | PV-2. It needs `roles/secretmanager.secretAccessor` on each secret in section 4, `roles/cloudsql.client` on project `reading-advantage`, and read access to the image repository. |
| Ingress, authentication | as the live service (public, `--allow-unauthenticated`) | PV-2. The app signs users in itself. |
| CPU, memory, concurrency, timeout | PV-2 gives the live values. The new revision starts with the same values. | The review service used 1 CPU, 1 GiB, `--timeout=60m`. |
| Instances | min and max: PV-2 gives the live values. | Connection budget: `max instances x DATABASE_POOL_MAX` plus the legacy revision and the other apps must stay below `max_connections` of the `db-g1-small` instance (PV-3). |
| Port | 8080 | the image sets it |
| Traffic | `--no-traffic --tag=<tag>` | section 7 |

Deploy command (a human gate; shown for review, not run):

```bash
gcloud run deploy reading-advantage-web \
  --project=reading-advantage --region=asia-southeast1 \
  --image="$WEB_IMAGE_DIGEST" \
  --no-traffic --tag="mono-${APP_SHA:0:7}" \
  --min-instances=0 --max-instances=4 \
  --add-cloudsql-instances=reading-advantage:asia-southeast1:cloud-sql \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_BASE_URL=https://app.reading-advantage.com,NEXT_PUBLIC_APP_URL=https://app.reading-advantage.com,TRUST_PROXY_COUNT=1,CLIENT_IP_FROM=xff-rightmost,DATABASE_POOL_MAX=3,..." \
  --set-secrets="DATABASE_URL=...:latest,AUTH_GOOGLE_SECRET=ra-web-auth-google-secret:latest,..."
```

`--set-env-vars` and `--set-secrets` replace the whole set on the new revision. The legacy plain variables
(`NEXTAUTH_SECRET`, `FIREBASE_PRIVATE_KEY`, and the others) therefore do not carry over. The lists hold exactly the names
of section 4, with `...` standing for the rest of that table. Do not use `--update-*` flags here.

## 7. The no-traffic tag release

1. Before the deploy, read the traffic rule (PV-2). If the service routes to the latest revision (`latestRevision: true`),
   a new revision would take traffic. Then the first gate is to pin 100 % to `reading-advantage-web-00794-sdj`.
2. Deploy with `--no-traffic --tag=mono-<sha7>`. The tag URL is `https://mono-<sha7>---reading-advantage-web-<hash>-as.a.run.app`
   (read it from `describe`, PV-10). The legacy revision keeps 100 % of traffic.
3. Read-only proof after the deploy (PV-9, PV-10): the new revision has 0 % traffic and a tag; min 0 and max 4 instances; its environment names equal
   the section 4 list exactly (a script compares the sets); no name from section 4.3 is present; the image digest equals the build digest.
4. Smoke on the tag URL against `reading_advantage_v2`: sign-in with email and password for the two synthetic users,
   an MCQ answer, a game completion, the xp-logs page. Writes go to v2 only. The legacy database is not touched.
5. Google sign-in cannot run on the tag URL: the redirect URI points at `https://app.reading-advantage.com`. It moves to the
   P5.7 smoke after the traffic move. Do not register the tag URL with the OAuth client.
6. The traffic move and the rollback belong to P5.7. Rollback returns 100 % to `reading-advantage-web-00794-sdj`, with the legacy database untouched.

## 8. Prerequisites and open code items

| Id | Item | State |
| --- | --- | --- |
| P1 | P5.6a (the `submitRating` fix) merged, with a new `APP_SHA`. | Open: a Red role is adding P5.6a. This plan does not edit it. |
| P2 | Migration 0054 grant. | None needed (PM 2026-12-03 05:30). |
| P3 | `reading_advantage_v2` restored, owners and ACLs set, journal 77, checks passed (rehearsal done on the rehearsal copy). | Open until the cutover. |
| P4 | The Google OAuth client lists `https://app.reading-advantage.com/api/auth/callback/google` as an authorized redirect URI. | PV-8 |
| P5 | All secrets of section 4 exist in Secret Manager and the service account can read them. | PV-7 |
| P6 | The Cloud Run domain mapping of `app.reading-advantage.com` points at the Cloud Run service (no load balancer). | PV-5 |
| C1 | Code: the P5.6a fix. | task P5.6a |
| C2 | Code: `ARG NEXT_PUBLIC_BASE_URL` and `ENV` in the Dockerfile `builder` stage. | to be tasked |
| C3 | Code: add `apps/reading-advantage/cloudbuild-web.yaml` (section 3.3) and retire `cloudbuild.yaml`. | to be tasked |

## 9. Human gates

Each item needs the PM or Daniel. House rules: a deploy, a traffic move, a deletion, a public date, and money are human gates.

| Gate | Who | Step |
| --- | --- | --- |
| G1 | PM | Create or confirm the Secret Manager entries and the IAM bindings of section 4 and 6. |
| G2 | PM | Run the Cloud Build submit of the restricted archive (section 3). |
| G3 | PM | Pin traffic to `reading-advantage-web-00794-sdj` if the service follows the latest revision (section 7, step 1). |
| G4 | PM, with Daniel's approval for the production service | Run the no-traffic tag deploy (section 6). |
| G5 | PM or Daniel | Move traffic to the new revision (P5.7). |
| G6 | Daniel | Public statements and dates about the cutover (house rule: a new public claim or date). |
| G7 | PM | Rollback decision and execution (P5.7). |

## 10. PM verify list

Each command is read-only. Replace nothing; the values are fixed in this file.

| Id | What | Command |
| --- | --- | --- |
| PV-1 | Artifact Registry repository holding the web image: `asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web` (project `reading-advantage`, repo `web`). Build project = reading-advantage. | `gcloud artifacts repositories list --project=reading-advantage --location=asia-southeast1` |
| PV-2 | Live service settings: service account, ingress, CPU, memory, concurrency, timeout, min and max instances, traffic rule, Cloud SQL attachment, VPC | `gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format=yaml` |
| PV-3 | Instance tier and `max_connections` flag, for the connection budget | `gcloud sql instances describe cloud-sql --project=reading-advantage --format='value(settings.tier,settings.databaseFlags)'` |
| PV-4 | Logins on the instance, and the owner of the new database | `gcloud sql users list --instance=cloud-sql --project=reading-advantage` and `gcloud sql databases list --instance=cloud-sql --project=reading-advantage` |
| PV-5 | How `app.reading-advantage.com` reaches the service (decides `TRUST_PROXY_COUNT`) | Cloud Run domain mapping only; `gcloud beta run domain-mappings list --project=reading-advantage` (no forwarding rules: no load balancer) |
| PV-6 | Whether a v2 database-URL secret exists | `gcloud secrets list --project=reading-advantage --filter='name~database'` |
| PV-7 | Names of the existing secrets for the section 4.1 values, and that the service account can read them | `gcloud secrets list --project=reading-advantage` and `gcloud secrets get-iam-policy <name> --project=reading-advantage` for each name |
| PV-8 | Live plain values of `CLASSROOM_REDIRECT_URI`, `NEXT_PUBLIC_APP_URL`, `FIREBASE_PROJECT_ID`; the Google OAuth redirect URIs (console: APIs and Services, Credentials, the client behind `AUTH_GOOGLE_ID`; no `gcloud` command reads them) | the PV-2 output (names and non-secret values only; do not paste secret values) |
| PV-9 | After the build: no secret in the build record | `gcloud builds describe <build id> --project=<build project> --region=asia-southeast1 --format='value(substitutions,results.images)'` |
| PV-10 | After the deploy: revision traffic, tag, environment names, image digest, min and max scale | `gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='yaml(status.traffic,status.latestCreatedRevisionName,spec.template.spec.containers[0].image)'` and `gcloud run revisions describe NEW_REVISION --project=reading-advantage --region=asia-southeast1 --format='value(metadata.annotations,spec.containers[0].env.name)'` (scale annotations and env names only; no secret value) |

## 11. What this task changed

Only this file, the plan evidence line, and no production state. No `gcloud` command ran. The PM verify items above
(PV-1 to PV-10) are the only open facts; no value was guessed.
