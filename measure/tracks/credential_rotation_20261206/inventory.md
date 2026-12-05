# Credential inventory — names only (2026-12-06)

Scope: GCP project `reading-advantage`, Cloud SQL instance `cloud-sql`
(`reading-advantage:asia-southeast1:cloud-sql`), Cloud Run service
`reading-advantage-web`. No secret value is in this file: secret names,
env var names, file paths, service-account emails, and key creation dates only.

Context: the cutover (tonight, 2026-12-05 23:00 ICT) moves traffic from the
legacy revision `reading-advantage-web-00794-sdj` to a monorepo revision.
The legacy revision is the rollback target and reads the old secrets.
Nothing below is disabled before the cutover ends.

## 1. Service-account keys made before 2025-07

Expected email form `<name>@reading-advantage.iam.gserviceaccount.com`.
The PM confirms each address with the list command in section 4.

### 1.1 `tts-api` — key 2024-06-16

| Item | Record |
| --- | --- |
| Where referenced | No reference in the monorepo: no code, `cloudbuild.yaml`, Dockerfile, CI workflow, or doc names this service account. |
| Candidate carrier | Secret `ra-web-google-text-to-speech-api-key` (env `GOOGLE_TEXT_TO_SPEECH_API_KEY`). Read by `apps/reading-advantage/lib/env.ts:56`, used as a `?key=` API-key parameter in `apps/reading-advantage/server/controllers/translation-controller.ts:267`, `apps/reading-advantage/server/utils/generators/audio-words-generator.ts:104,212`, `apps/reading-advantage/server/utils/generators/audio-generator.ts:148`. |
| Caution | A `?key=` parameter carries a Google API key, not a service-account private key. Whether this secret holds the `tts-api` key body, an API key, or something else is unknown from the repo; the PM checks the secret's key type without pasting it (section 4). |
| Keyless possible | Yes for TTS: call the Text-to-Speech API with Application Default Credentials from the Cloud Run runtime service account instead of a `?key=` parameter. Code change (task 1.2). |
| Default replacement | If the secret holds an API key, leave it (API keys are not service-account keys). If it holds the `tts-api` key, replace with ADC or a fresh key in the same secret, then disable the old key. |

### 1.2 `firebase-adminsdk-anp0u` — keys 2023-12-08, 2024-10-02, 2024-11-07, 2025-02-07, 2025-05-06

| Item | Record |
| --- | --- |
| Where referenced | Plain env `FIREBASE_CLIENT_EMAIL` = `firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com` on the live service (`measure/archive/gcp_cost_settings_20261129/evidence/describe-before-reading-advantage-reading-advantage-web.json:72-74`) and in both Cloud Build triggers (`measure/archive/gcp_cost_settings_20261129/evidence/gcr-triggers-reading-advantage.json:23,58`). Carrier secret `ra-web-firebase-private-key` (env `FIREBASE_PRIVATE_KEY`, describe-before `:156-162`). Build chain: `apps/reading-advantage/cloudbuild.yaml:36-38` build args, `apps/reading-advantage/Dockerfile:16-17,44-45` baked `ARG`/`ENV`. |
| Code use | None. `firebase-admin` has no import in `apps/reading-advantage` source (enforced by `apps/reading-advantage/__tests__/controllers/firebase-storage-removal-red.test.ts:24`). The deploy plan records both Firebase names as carried but unused (`production-deploy-plan.md` section 4.1 in the `reading_standard_base_20261126` track). |
| Keyless possible | Not applicable: unused. |
| Default replacement | Stop carrying `FIREBASE_PRIVATE_KEY` / `FIREBASE_CLIENT_EMAIL` on new revisions (task 1.2), then disable all five keys. |

### 1.3 `database` — key 2025-05-06

| Item | Record |
| --- | --- |
| Where referenced | No reference in the monorepo: no code, `cloudbuild.yaml`, Dockerfile, CI workflow, or doc names this service account. |
| Candidate carriers | None identified. `DATABASE_URL` secrets (`ra-web-database-url`, `ra-web-database-url-v2`) carry Cloud SQL passwords, not service-account keys. Cloud Build migrate steps run `cloud-sql-proxy` with the build service account's IAM (`apps/primary-advantage/cloudbuild-traffic.yaml:35,44,53`; same pattern in sales, accounting, codecamp traffic files) — no key file. |
| Keyless possible | Yes: Cloud Run `--add-cloudsql-instances` with `roles/cloudsql.client` on the runtime service account (already the live setup, PV-2); Cloud Build steps with the build service account. |
| Default replacement | If the PM's key listing shows it is still referenced (section 4), replace with IAM-based proxy access; else prove unused and disable. |

### 1.4 `admin-google-classroom` — key 2025-02-14

| Item | Record |
| --- | --- |
| Where referenced | No reference in the monorepo. The Classroom integration uses an OAuth client, not a service account: `CLASSROOM_CLIENT_ID` / `CLASSROOM_CLIENT_SECRET` / `CLASSROOM_REDIRECT_URI` in `apps/reading-advantage/utils/classroom.ts:5-9`, carrier secret `ra-web-classroom-client-secret` (describe-before `:164-171`), build args `apps/reading-advantage/cloudbuild.yaml:60-64`. |
| Caution | An OAuth client secret is not a service-account key. The `admin-google-classroom` key may belong to an admin script outside this repo. Unknown from the repo; the PM checks (section 4). |
| Keyless possible | For Classroom calls: domain-wide delegation still needs a service account, but the runtime service account can impersonate it instead of holding a key. Code change (task 1.2). |
| Default replacement | If unused, disable. If an admin flow needs it, mint a fresh key into the same carrier only the PM knows, then disable the old key. |

### 1.5 `vertex-ai` — key 2024-12-24

| Item | Record |
| --- | --- |
| Where referenced | Plain env `VERTEX_CLIENT_EMAIL` = `vertex-ai@reading-advantage.iam.gserviceaccount.com` on the live service (describe-before `:68-70`) and in both Cloud Build triggers (gcr-triggers `:35,70`). Carrier secret `ra-web-vertex-private-key` (env `VERTEX_PRIVATE_KEY`, describe-before `:111-117`). Build chain: `apps/reading-advantage/cloudbuild.yaml:14-16`, `apps/reading-advantage/Dockerfile:29-30,57-58`. |
| Code use | `apps/reading-advantage/utils/google.ts:13-14`, `apps/reading-advantage/utils/storage.ts` pattern, `packages/reading-advantage-scripts/googleai.js:16-17`, `packages/ai/src/client.ts:71-72` with `packages/ai/src/types.ts:268-270`. Also `apps/primary-advantage/cloudbuild.yaml:49-50,74-75` (different project, same pattern). |
| Keyless possible | Yes. `packages/ai` already treats both fields as optional (`packages/ai/src/client.ts:68`, `packages/ai/src/providers/vertex.ts:7-18`); the accounting track runs Vertex on Application Default Credentials. Grant the runtime service account the Vertex role and drop the key (task 1.2). |
| Default replacement | ADC on the Cloud Run runtime service account; delete the `VERTEX_PRIVATE_KEY` env from new revisions. |

### 1.6 `cloudsql-proxy` — key 2025-06-24

| Item | Record |
| --- | --- |
| Where referenced | No reference in the monorepo. `apps/reading-advantage/cloud-sql-proxy` and `apps/reading-advantage/cloud-sql-proxy.exe` are git-tracked proxy executables, not credentials. Every Cloud Build migrate/doctor step downloads the proxy and authenticates with the build service account's IAM — no key file. |
| Keyless possible | Yes: unchanged current pattern (`--add-cloudsql-instances` on Cloud Run, build-SA IAM on Cloud Build). |
| Default replacement | Prove unused (section 4) and disable. |

## 2. Cloud SQL `cloud-sql` users: `postgres`, `admin-reading-advantage`, `reading-advantage-production`, `primary-production`

| Login | Where referenced (names only) |
| --- | --- |
| `reading-advantage-production` | Runtime and owner login of the live Reading app and database `reading_advantage` (PV-4 in `pv-answers.md`, both copies). Carried in secrets `ra-web-database-url` (legacy database) and `ra-web-database-url-v2` (new database `reading_advantage_v2`, same login and socket). Also named as the login of a `codecamp_advantage` socket URL in `docs/deployment/gcp-cloud-run-monorepo-deployment.md:177`. |
| `primary-production` | No direct repo reference to the login name. Primary runtime secrets are `PRIMARY_V2_DATABASE_URL` (new) and the legacy Primary `DATABASE_URL` (`apps/primary-advantage/cloudbuild-traffic.yaml:72-78`; `docs/deployment/primary-cutover-migration-spec.md`). Which login each carries is known only from the secret values; the PM notes it locally without pasting (rotation-steps, step order). |
| `postgres` | No repo reference. Instance default superuser-style admin login; used only from the PM's approved admin path (interactive `\password` / proxy, `review-deploy.md` section 2). No app secret is expected to carry it; the PM confirms with the users list. |
| `admin-reading-advantage` | No repo reference. Admin login; same handling as `postgres`. |

## 3. OAuth client `1090865515742-6cpc...`

The repo names two OAuth clients, neither with a `6cpc` prefix:

| Client | Env / carrier | State |
| --- | --- | --- |
| Sign-in `1090865515742-d2lr...` | Plain `AUTH_GOOGLE_ID` (Dockerfile `ENV AUTH_GOOGLE_ID=$GOOGLE_CLIENT_ID`, Dockerfile `:37-39`; triggers `_GOOGLE_CLIENT_ID`). Secret `ra-web-auth-google-secret` (env `AUTH_GOOGLE_SECRET`, describe-before `:101-108`). Live callback `https://app.reading-advantage.com/api/auth/callback/google` (PV-8). | Unused after Google sign-in removal (P5.9); the new revision does not set it. |
| Classroom `1090865515742-net4...` | Plain `CLASSROOM_CLIENT_ID`, secret `ra-web-classroom-client-secret`, redirect `https://app.reading-advantage.com/api/v1/classroom/oauth2/callback` (`utils/classroom.ts`, triggers, PV-8). | In active use. |

The `6cpc` client is not in the repo. The PM checks its secret age in the console (section 4); `gcloud` cannot list OAuth client secret age.

## 4. Unknown from the repo — the PM runs these read-only commands

Nothing here changes state. Every command prints names, dates, or non-secret settings only.

```bash
# 4.1 Every service account in the project (confirm the six addresses)
gcloud iam service-accounts list --project=reading-advantage --format='value(email)'

# 4.2 Keys of each account: key id, creation date, and whether enabled
for sa in tts-api firebase-adminsdk-anp0u database admin-google-classroom vertex-ai cloudsql-proxy docker-service-account; do
  gcloud iam service-accounts keys list --iam-account=$sa@reading-advantage.iam.gserviceaccount.com --project=reading-advantage --managed-by=user --format='table(name,validAfterTime,disabled)';
done

# 4.3 Every secret name with creation date (no values)
gcloud secrets list --project=reading-advantage --format='value(name,createTime)'

# 4.4 Which secret each live env entry reads (names only, no values)
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='yaml(spec.template.spec.containers[0].env)'

# 4.5 Cloud SQL logins on the instance (names only)
gcloud sql users list --instance=cloud-sql --project=reading-advantage

# 4.6 GitHub CI key carrier: which service account and key date back secrets.GCP_SERVICE_ACCOUNT
#     GitHub web: repository Settings -> Secrets and variables -> Actions -> GCP_SERVICE_ACCOUNT.
#     Names only: the PM matches its key id against the 4.2 output. gh cannot print the value:
gh secret list --repo Reading-Advantage-Thailand/reading-advantage
```

Two local-only checks (PM terminal, never pasted anywhere): read the `client_email` field of the JSON inside `ra-web-service-account-key` and `ra-web-vertex-private-key` to bind each secret to its service account; note which login each `*_DATABASE_URL` secret carries.

OAuth console path (no `gcloud` equivalent): Google Cloud console -> APIs & Services -> Credentials -> OAuth 2.0 Client IDs -> the `1090865515742-6cpc...` client -> client secret creation date. Plan a new secret only if it predates 2025-07.

## 5. Sources read

`apps/reading-advantage/cloudbuild.yaml` (all 29 substitution names; no `cloudbuild.legacy.yaml` exists — this file is the legacy one); `apps/reading-advantage/Dockerfile:9-64`; `apps/reading-advantage/lib/env.ts:28-57`; `apps/reading-advantage/utils/{storage,google,classroom}.ts`; `apps/reading-advantage/server/controllers/article-controller.ts:664-671`; `apps/reading-advantage/utils/storage.ts:3-22`; `apps/primary-advantage/cloudbuild.yaml:49-50,74-75`; `apps/{sales,accounting,codecamp,primary}-advantage/cloudbuild-traffic.yaml`; `.github/workflows/cd-apps.yml:102-106` (`secrets.GCP_PROJECT_ID`, `secrets.GCP_SERVICE_ACCOUNT`); `scripts/ci/__tests__/cloudbuild-files.test.mjs`; `docs/deployment/{gcp-cloud-run-monorepo-deployment,primary-cutover-migration-spec,sales-database-role-provisioning,tutor-switch-brief}.md`; `measure/archive/gcp_cost_settings_20261129/evidence/{gcr-triggers-reading-advantage.json,describe-before-reading-advantage-reading-advantage-web.json}` (env and secret names only); `reading_standard_base_20261126/{production-deploy-plan,cutover-auth-env,review-deploy,pv-answers}.md` (read-only copies under `/home/daniebo/Desktop/rama-worktrees/reading-standard-base/`); `/home/daniebo/review-p48/p57/pv-answers.md`.
