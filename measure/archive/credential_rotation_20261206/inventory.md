# Credential inventory — names only (2026-12-06)

Scope rule (orchestrator default 2026-12-05, PM may reverse): every secret
and every user-managed key that existed in `reading-advantage` on
2026-12-05 05:55. Reason: the former contractor stayed a project Owner
until then and could read every secret version and create keys.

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
| Key id (PM listing 2026-12-05 11:40) | `f6bf8ae0ee3d` (created 2024-06-16, enabled). No other `tts-api` key is listed. |
| Verdict | Unbound: no secret, no env, no CI secret holds it. The TTS paths use an API-key parameter, which cannot carry a service-account key. Proven unused by every bindable consumer; disable after the PM's auth-activity check. Disabled 2026-12-08 10:09-10:11Z (`f6bf8ae0`). |

### 1.2 `firebase-adminsdk-anp0u` — keys 2023-12-08, 2024-10-02, 2024-11-07, 2025-02-07, 2025-05-06

| Item | Record |
| --- | --- |
| Where referenced | Plain env `FIREBASE_CLIENT_EMAIL` = `firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com` on the live service (`measure/archive/gcp_cost_settings_20261129/evidence/describe-before-reading-advantage-reading-advantage-web.json:72-74`) and in both Cloud Build triggers (`measure/archive/gcp_cost_settings_20261129/evidence/gcr-triggers-reading-advantage.json:23,58`). Carrier secret `ra-web-firebase-private-key` (env `FIREBASE_PRIVATE_KEY`, describe-before `:156-162`). Build chain: `apps/reading-advantage/cloudbuild.yaml:36-38` build args, `apps/reading-advantage/Dockerfile:16-17,44-45` baked `ARG`/`ENV`. |
| Code use | None. `firebase-admin` has no import in `apps/reading-advantage` source (enforced by `apps/reading-advantage/__tests__/controllers/firebase-storage-removal-red.test.ts:24`). The deploy plan records both Firebase names as carried but unused (`production-deploy-plan.md` section 4.1 in the `reading_standard_base_20261126` track). |
| Keyless possible | Not applicable: unused. |
| Default replacement | Stop carrying `FIREBASE_PRIVATE_KEY` / `FIREBASE_CLIENT_EMAIL` on new revisions (task 1.2), then disable all five keys. |
| Key ids (PM listing 2026-12-05 11:40) | Enabled: `b5697727e9b3` (2023-12-08), `20849c5f6f03` (2024-10-02), `4ecab2b12fd2` (2024-11-07), `2c2815af536a` (2025-02-07), `8faf734bb18f` (2025-05-06). Already disabled: `1641d0b4fc12` (2023-09-27) — untouched. Carrier `ra-web-firebase-private-key` holds a bare private key (not JSON), bound by the `FIREBASE_CLIENT_EMAIL` env name. |
| Verdict | Used by `reading-advantage-web` only as a carried secret: the legacy revision `00794-sdj` and the new revision carry it, but no code reads it. Drop the env from new revisions, then disable the five enabled keys. Disabled 2026-12-08 10:09-10:11Z (`b5697727`, `20849c5f`, `4ecab2b1`, `2c2815af`, `8faf734b`). |

### 1.3 `database` — key 2025-05-06

| Item | Record |
| --- | --- |
| Where referenced | No reference in the monorepo: no code, `cloudbuild.yaml`, Dockerfile, CI workflow, or doc names this service account. |
| Candidate carriers | None identified. `DATABASE_URL` secrets (`ra-web-database-url`, `ra-web-database-url-v2`) carry Cloud SQL passwords, not service-account keys. Cloud Build migrate steps run `cloud-sql-proxy` with the build service account's IAM (`apps/primary-advantage/cloudbuild-traffic.yaml:35,44,53`; same pattern in sales, accounting, codecamp traffic files) — no key file. |
| Keyless possible | Yes: Cloud Run `--add-cloudsql-instances` with `roles/cloudsql.client` on the runtime service account (already the live setup, PV-2); Cloud Build steps with the build service account. |
| Default replacement | If the PM's key listing shows it is still referenced (section 4), replace with IAM-based proxy access; else prove unused and disable. |
| Key ids (PM listing 2026-12-05 11:40) | Already disabled: `027dd975e3d2` (2023-07-24) — untouched. Enabled: `c5eb30918249` (2025-05-06). Carrier `ra-web-service-account-key` holds this key (`client_email` = `database@reading-advantage.iam.gserviceaccount.com`). |
| Verdict | Used by `reading-advantage-web`: `apps/reading-advantage/utils/storage.ts:3-22` parses the secret JSON for Cloud Storage access. Both the legacy revision `00794-sdj` and the new revision carry it. Replacement: fresh JSON key in the same secret, or ADC on the runtime service account (task 1.2 note). Disabled 2026-12-08 10:09-10:11Z (`c5eb3091`). |

### 1.4 `admin-google-classroom` — key 2025-02-14

| Item | Record |
| --- | --- |
| Where referenced | No reference in the monorepo. The Classroom integration uses an OAuth client, not a service account: `CLASSROOM_CLIENT_ID` / `CLASSROOM_CLIENT_SECRET` / `CLASSROOM_REDIRECT_URI` in `apps/reading-advantage/utils/classroom.ts:5-9`, carrier secret `ra-web-classroom-client-secret` (describe-before `:164-171`), build args `apps/reading-advantage/cloudbuild.yaml:60-64`. |
| Caution | An OAuth client secret is not a service-account key. The `admin-google-classroom` key may belong to an admin script outside this repo. Unknown from the repo; the PM checks (section 4). |
| Keyless possible | For Classroom calls: domain-wide delegation still needs a service account, but the runtime service account can impersonate it instead of holding a key. Code change (task 1.2). |
| Default replacement | If unused, disable. If an admin flow needs it, mint a fresh key into the same carrier only the PM knows, then disable the old key. |
| Key id (PM listing 2026-12-05 11:40) | `0086052bf87c` (created 2025-02-14, enabled). No other `admin-google-classroom` key is listed. |
| Verdict | Unbound: no secret, no env, no CI secret holds it. The Classroom integration uses the OAuth client secret `ra-web-classroom-client-secret`, not this key. Proven unused by every bindable consumer; disable after the PM's auth-activity check. Disabled 2026-12-08 10:09-10:11Z (`0086052b`). |

### 1.5 `vertex-ai` — key 2024-12-24

| Item | Record |
| --- | --- |
| Where referenced | Plain env `VERTEX_CLIENT_EMAIL` = `vertex-ai@reading-advantage.iam.gserviceaccount.com` on the live service (describe-before `:68-70`) and in both Cloud Build triggers (gcr-triggers `:35,70`). Carrier secret `ra-web-vertex-private-key` (env `VERTEX_PRIVATE_KEY`, describe-before `:111-117`). Build chain: `apps/reading-advantage/cloudbuild.yaml:14-16`, `apps/reading-advantage/Dockerfile:29-30,57-58`. |
| Code use | `apps/reading-advantage/utils/google.ts:13-14`, `apps/reading-advantage/utils/storage.ts` pattern, `packages/reading-advantage-scripts/googleai.js:16-17`, `packages/ai/src/client.ts:71-72` with `packages/ai/src/types.ts:268-270`. Also `apps/primary-advantage/cloudbuild.yaml:49-50,74-75` (different project, same pattern). |
| Keyless possible | Yes. `packages/ai` already treats both fields as optional (`packages/ai/src/client.ts:68`, `packages/ai/src/providers/vertex.ts:7-18`); the accounting track runs Vertex on Application Default Credentials. Grant the runtime service account the Vertex role and drop the key (task 1.2). |
| Default replacement | ADC on the Cloud Run runtime service account; delete the `VERTEX_PRIVATE_KEY` env from new revisions. |
| Key id (PM listing 2026-12-05 11:40) | `612cb512e57a` (created 2024-12-24, enabled). No other `vertex-ai` key is listed. Carrier `ra-web-vertex-private-key` holds a bare private key (not JSON), bound by the `VERTEX_CLIENT_EMAIL` env name. |
| Verdict | Used by `reading-advantage-web`: both the legacy revision `00794-sdj` and the new revision carry it. Replacement stands: ADC on the runtime service account (task 1.2). Disabled 2026-12-08 10:09-10:11Z (`612cb512`). |

### 1.6 `cloudsql-proxy` — key 2025-06-24

| Item | Record |
| --- | --- |
| Where referenced | No reference in the monorepo. `apps/reading-advantage/cloud-sql-proxy` and `apps/reading-advantage/cloud-sql-proxy.exe` are git-tracked proxy executables, not credentials. Every Cloud Build migrate/doctor step downloads the proxy and authenticates with the build service account's IAM — no key file. |
| Keyless possible | Yes: unchanged current pattern (`--add-cloudsql-instances` on Cloud Run, build-SA IAM on Cloud Build). |
| Default replacement | Prove unused (section 4) and disable. Correction 2026-12-08: key `845259644e93` is NOT proven unused. Do not disable it yet. |
| Key ids (PM listing 2026-12-05 11:40) | `845259644e93` (created 2025-06-24, enabled) and `2a0eff2e014b` (created 2026-05-26, enabled; in scope under the 2026-12-05 widened rule). Disabled 2026-12-08 10:09-10:11Z: `2a0eff2e`. NOT disabled: `845259644e93`. |
| Verdict | Both keys unbound in the repo: no secret, no env, no CI secret holds either. Every proxy use in the repo authenticates with service-account IAM. Correction 2026-12-08: key `845259644e93` is NOT proven unused. Audit logs show `cloudsql.instances.connect` with it on 2026-11-02 (2 calls) and 2026-11-11 (3 calls) from `223.24.x.x`. A person's own Cloud SQL proxy uses it. Key `2a0eff2e` is disabled 2026-12-08 10:09-10:11Z. |

## 2. Cloud SQL `cloud-sql` users: `postgres`, `admin-reading-advantage`, `reading-advantage-production`, `primary-production`

| Login | Where referenced (names only) | Secrets carrying it (PM listing 2026-12-05 11:40) |
| --- | --- | --- |
| `reading-advantage-production` | Runtime and owner login of the live Reading app and database `reading_advantage` (PV-4 in `pv-answers.md`, both copies). Also named as the login of a `codecamp_advantage` socket URL in `docs/deployment/gcp-cloud-run-monorepo-deployment.md:177`. | `ra-web-database-url` (legacy database), `ra-web-database-url-v2` (new database `reading_advantage_v2`), `CODECAMP_DATABASE_URL` (codecamp service). Rotating this login touches Reading and Codecamp: same window (rotation-steps 2.2). |
| `primary-production` | No direct repo reference to the login name. Correction 13:40: the earlier line that put `primary-production` on `PRIMARY_V2_DATABASE_URL` was wrong — that secret carries the `postgres` login (project `primary-advantage`, consumer `primary-advantage-app`; section 7). | Carriers unconfirmed: the legacy Primary `DATABASE_URL` (2025-07-01, project `primary-advantage`, consumer legacy revision `primary-advantage-app-00125-9wd`) may carry it; the PM confirms the login with a local check before rotating. |
| `postgres` | Instance default admin login; also the runtime login of the Tutor/TA services and Primary (PM listing 13:40). Used from the PM's approved admin path too (interactive `\password` / proxy, `review-deploy.md` section 2). | `ta-database_url`, `ta-database_url_primary_advantage`, `ta-database_url_reading_advantage` (all `postgres` login; consumers bound 13:40, see section 6) and `PRIMARY_V2_DATABASE_URL` (project `primary-advantage`, consumer `primary-advantage-app`; see section 7). Rotates in the dedicated postgres block (rotation-steps), not in a password window. |
| `admin-reading-advantage` | No repo reference. Admin login; same handling as `postgres`. | No secret in the listing carries it. |

## 3. OAuth client `1090865515742-6cpc...`

The repo names two OAuth clients, neither with a `6cpc` prefix:

| Client | Env / carrier | State |
| --- | --- | --- |
| Sign-in `1090865515742-d2lr...` | Plain `AUTH_GOOGLE_ID` (Dockerfile `ENV AUTH_GOOGLE_ID=$GOOGLE_CLIENT_ID`, Dockerfile `:37-39`; triggers `_GOOGLE_CLIENT_ID`). Secret `ra-web-auth-google-secret` (env `AUTH_GOOGLE_SECRET`, describe-before `:101-108`). Live callback `https://app.reading-advantage.com/api/auth/callback/google` (PV-8). | Unused after Google sign-in removal (P5.9); the new revision does not set it. |
| Classroom `1090865515742-net4...` | Plain `CLASSROOM_CLIENT_ID`, secret `ra-web-classroom-client-secret`, redirect `https://app.reading-advantage.com/api/v1/classroom/oauth2/callback` (`utils/classroom.ts`, triggers, PV-8). | In active use. |

The `6cpc` client is not in the repo. The PM checks its secret age in the console (section 4); `gcloud` cannot list OAuth client secret age.

## 4. Unknown from the repo — the PM runs these read-only commands

Update 2026-12-05 13:40: the PM bound the `ta-database_url*` consumers and
confirmed `PRIMARY_V2_DATABASE_URL` (project `primary-advantage`, created
2026-10-08, `postgres` login, consumer `primary-advantage-app`) plus the
`primary-advantage` secret list (section 7). Former-Owner access to
`primary-advantage`: default assumed access (careful case); the PM may
narrow it. Still open: which key id backs
the GitHub secret `GCP_SERVICE_ACCOUNT` (the listing shows only its update
time); which login backs the legacy Primary `DATABASE_URL`;
the OAuth client secret date (console only).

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

```bash
# 4.7 Tutor listing (PM runs before Sunday): env names only, no values,
# for the four services and three jobs that read ta-database_url*
for svc in admin-console finance-mlm-service identity-service learning-service; do
  gcloud run services describe $svc --project=reading-advantage --region=asia-southeast1 --format='value(spec.template.spec.containers[0].env.name)';
done
for job in tutor-advantage-db-inspect tutor-advantage-db-migrate tutor-advantage-db-recover; do
  gcloud run jobs describe $job --project=reading-advantage --region=asia-southeast1 --format='value(spec.template.spec.containers[0].env.name)';
done
```

Two local-only checks (PM terminal, never pasted anywhere): read the `client_email` field of the JSON inside `ra-web-service-account-key` and `ra-web-vertex-private-key` to bind each secret to its service account; note which login each `*_DATABASE_URL` secret carries.

OAuth console path (no `gcloud` equivalent): Google Cloud console -> APIs & Services -> Credentials -> OAuth 2.0 Client IDs -> the `1090865515742-6cpc...` client -> client secret creation date. Plan a new secret only if it predates 2025-07.

## 5. App and API-key secrets (widened scope, PM 2026-12-05 11:40)

Dates are the listing's secret creation dates. Consumers list the legacy
revision `reading-advantage-web-00794-sdj` and the new monorepo revision
(deployed tonight by digest) separately: both currently carry these names,
except where noted. Nothing changes before the cutover ends.

| Secret (listing name) | Created | Consumer service(s) | Value owner |
| --- | --- | --- | --- |
| `ra-web-openai-api-key` | 2026-06-24 | `reading-advantage-web`, both revisions (`OPENAI_API_KEY`) | OpenAI console |
| `ra-web-nextauth-secret` | 2026-06-24 | `reading-advantage-web`, legacy revision (`NEXTAUTH_SECRET`); the new revision carries the name but no code reads it | internal random |
| `ra-web-auth-google-secret` | 2026-06-24 | `reading-advantage-web`, legacy revision only (`AUTH_GOOGLE_SECRET`); after P5.9 the new build no longer reads `AUTH_GOOGLE_*` | Google OAuth client (sign-in) |
| `ra-web-access-key` | 2026-06-24 | `reading-advantage-web`, both revisions (`ACCESS_KEY`, scheduler key) | internal random |
| `ra-web-discord-webhook-url` | 2026-06-24 | `reading-advantage-web`, both revisions (`DISCORD_WEBHOOK_URL`) | Discord channel webhook |
| `ra-web-google-text-to-speech-api-key` | 2026-06-24 | `reading-advantage-web`, both revisions (`GOOGLE_TEXT_TO_SPEECH_API_KEY`, TTS and Translate `?key=`) | Google Cloud console API key |
| `ra-web-classroom-client-secret` | 2026-06-24 | `reading-advantage-web`, both revisions (`CLASSROOM_CLIENT_SECRET`, Classroom OAuth) | Google OAuth client (classroom) |

Pre-2025-07 orphans: consumer unknown from the repo; the PM binds each to
its consumer with service describes before any rotation step. `FIREBASE_PRIVATE_KEY`,
`FIREBASE_CLIENT_EMAIL`, `FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_API_KEY`,
`NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`,
`NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`,
`NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
(all 2024-11-10); `Goole_Cloud_API_Key` and `OpenAI_API_Key` (both 2023-12-15).
None of these is read by the live `reading-advantage-web` revision (section 4.4
lists its full env set).

## 6. Remaining secrets in scope (widened rule)

Every Secret Manager secret in the 2026-12-05 11:40 listing not covered in
sections 2 and 5. One row per secret: date, consumer service or
`no consumer found`, value source. Orphans carry the default: PM confirms
no consumer, then disables the latest version; deletion is Daniel's gate.

### Accounting service (`ACCOUNTING_*`)

| Secret | Created | Consumers | Value source |
| --- | --- | --- | --- |
| `ACCOUNTING_COMPANY_AUTH_OIDC_CLIENT_SECRET` | 2026-09-01 | accounting service | company-auth relying party |
| `ACCOUNTING_DATABASE_URL` | 2026-09-01 | accounting service (runtime) | Cloud SQL login `accounting_runtime` (section 2) |
| `ACCOUNTING_DIRECT_DATABASE_URL` | 2026-09-01 | accounting Cloud Build migrate/doctor steps | Cloud SQL login `accounting_migration` (section 2) |
| `ACCOUNTING_DRIVE_FOLDER_ID` | 2026-11-13 | accounting intake job | Google Drive folder (shared id, non-secret config) |
| `ACCOUNTING_STORAGE_ACCESS_KEY` | 2026-09-01 | accounting service and intake job | object-storage provider |
| `ACCOUNTING_STORAGE_BUCKET` | 2026-09-01 | accounting service and intake job | object-storage bucket name (non-secret config) |
| `ACCOUNTING_STORAGE_ENDPOINT` | 2026-09-01 | accounting service and intake job | object-storage endpoint (non-secret config) |
| `ACCOUNTING_STORAGE_PUBLIC_BASE_URL` | 2026-09-01 | accounting service and intake job | public base URL (non-secret config) |
| `ACCOUNTING_STORAGE_REGION` | 2026-09-01 | accounting service and intake job | region name (non-secret config) |
| `ACCOUNTING_STORAGE_SECRET_KEY` | 2026-09-01 | accounting service and intake job | object-storage provider |

### Codecamp service (`CODECAMP_*`; `CODECAMP_DATABASE_URL` is in section 2)

| Secret | Created | Consumers | Value source |
| --- | --- | --- | --- |
| `CODECAMP_AUTH_SECRET` | 2026-05-16 | codecamp service | internal random |
| `CODECAMP_COMPANY_AUTH_OIDC_CLIENT_SECRET` | 2026-07-18 | codecamp service | company-auth relying party |
| `CODECAMP_GITHUB_APP_ID` | 2026-05-16 | codecamp service | GitHub App (id, non-secret config) |
| `CODECAMP_GITHUB_INSTALLATION_ID` | 2026-05-16 | codecamp service | GitHub App (id, non-secret config) |
| `CODECAMP_GITHUB_PRIVATE_KEY` | 2026-05-16 | codecamp service | GitHub App |
| `CODECAMP_GITHUB_WEBHOOK_SECRET` | 2026-05-16 | codecamp service | GitHub App webhook |
| `CODECAMP_OPENROUTER_API_KEY` | 2026-05-16 | codecamp service | OpenRouter console |
| `CODECAMP_REVIEW_WORKER_TICK_TOKEN` | 2026-08-07 | codecamp service | internal random |
| `CODECAMP_TUTORIAL_REPORT_SECRET` | 2026-07-19 | codecamp service | internal random |
| `CODECAMP_TUTORIAL_REPOSITORY_WORKER_TOKEN` | 2026-07-19 | codecamp service | internal random |

### Accounts service (`COMPANY_AUTH_*`)

| Secret | Created | Consumers | Value source |
| --- | --- | --- | --- |
| `COMPANY_AUTH_BOOTSTRAP_OWNER_DISPLAY_NAME` | 2026-07-18 | accounts service (bootstrap) | PM-set display name (non-secret config) |
| `COMPANY_AUTH_BOOTSTRAP_OWNER_PASSWORD` | 2026-07-18 | accounts service (bootstrap) | PM-set password |
| `COMPANY_AUTH_BOOTSTRAP_OWNER_USERNAME` | 2026-07-18 | accounts service (bootstrap) | PM-set username (non-secret config) |
| `COMPANY_AUTH_DATABASE_URL` | 2026-07-18 | accounts service (runtime) | Cloud SQL login `company_identity_runtime` (section 2) |
| `COMPANY_AUTH_DIRECT_DATABASE_URL` | 2026-07-18 | accounts Cloud Build migrate steps | Cloud SQL login `company_identity_migration` (section 2) |
| `COMPANY_AUTH_IDENTIFIER_HASH_KEY` | 2026-07-18 | accounts service | internal random |
| `COMPANY_AUTH_OIDC_SIGNING_PRIVATE_KEY` | 2026-07-18 | accounts service (OIDC issuer) | internal random; public key is published by the issuer |

### Marketing service (`MARKETING_*`)

| Secret | Created | Consumers | Value source |
| --- | --- | --- | --- |
| `MARKETING_AUTH_SECRET` | 2026-07-18 | marketing service | internal random |
| `MARKETING_COMPANY_AUTH_OIDC_CLIENT_SECRET` | 2026-07-18 | marketing service | company-auth relying party |
| `MARKETING_DATABASE_URL` | 2026-07-18 | marketing service (runtime) | Cloud SQL login `marketing_runtime` (section 2) |
| `MARKETING_DIRECT_DATABASE_URL` | 2026-07-18 | marketing Cloud Build migrate steps | Cloud SQL login `marketing_migration` (section 2) |
| `MARKETING_ENCRYPTION_KEY` | 2026-07-18 | marketing service | internal random |
| `MARKETING_GOOGLE_API_KEY` | 2026-07-18 | marketing service | Google AI console |
| `MARKETING_OPENAI_API_KEY` | 2026-07-18 | marketing service | OpenAI console |
| `MARKETING_OPENROUTER_API_KEY` | 2026-07-18 | marketing service | OpenRouter console |

### Sales service (`SALES_*`; `SALES_DATABASE_URL`, `SALES_DIRECT_DATABASE_URL`, and `SALES_LEGACY_DATABASE_URL` logins are in section 2)

| Secret | Created | Consumers | Value source |
| --- | --- | --- | --- |
| `SALES_AI_PROVIDER` | 2026-07-18 | sales service | provider name (non-secret config) |
| `SALES_AUDIO_EVAL_FALLBACK_EVAL_MODEL` | 2026-07-18 | sales service | model id (non-secret config) |
| `SALES_AUDIO_EVAL_FALLBACK_STT_MODEL` | 2026-07-18 | sales service | model id (non-secret config) |
| `SALES_AUDIO_EVAL_MODEL` | 2026-07-18 | sales service | model id (non-secret config) |
| `SALES_AUTH_SECRET` | 2026-07-18 | sales service | internal random |
| `SALES_CHAT_MODEL` | 2026-07-18 | sales service | model id (non-secret config) |
| `SALES_COMPANY_AUTH_OIDC_CLIENT_SECRET` | 2026-07-18 | sales service | company-auth relying party |
| `SALES_CURRICULUM_APPROVAL_SHA256` | 2026-07-18 | sales service | build manifest hash (non-secret config) |
| `SALES_GOOGLE_AI_API_KEY` | 2026-07-18 | sales service | Google AI console |
| `SALES_OPENAI_API_KEY` | 2026-07-18 | sales service | OpenAI console |
| `SALES_OPENROUTER_API_KEY` | 2026-07-18 | sales service | OpenRouter console |
| `SALES_STORAGE_ACCESS_KEY` | 2026-07-18 | sales service | object-storage provider |
| `SALES_STORAGE_BUCKET` | 2026-07-18 | sales service | object-storage bucket name (non-secret config) |
| `SALES_STORAGE_ENDPOINT` | 2026-07-18 | sales service | object-storage endpoint (non-secret config) |
| `SALES_STORAGE_PUBLIC_BASE_URL` | 2026-07-18 | sales service | public base URL (non-secret config) |
| `SALES_STORAGE_REGION` | 2026-07-18 | sales service | region name (non-secret config) |
| `SALES_STORAGE_SECRET_KEY` | 2026-07-18 | sales service | object-storage provider |
| `SALES_LEGACY_SOURCE_ROLE_REPAIR_MANIFEST` | 2026-07-18 | sales Cloud Build repair step | build manifest (non-secret config) |

### Bound `ta-*` secrets (PM 13:40) plus Tutor env binding (PM 15:35)

| Secret | Created | Consumers (env each reads) |
| --- | --- | --- |
| `ta-database_url` | 2026-05-22 | services `admin-console`, `finance-mlm-service`, `identity-service`, `learning-service` (all as `DATABASE_URL`); jobs `tutor-advantage-db-inspect`, `tutor-advantage-db-migrate`, `tutor-advantage-db-recover` (all as `DATABASE_URL`) |
| `ta-database_url_reading_advantage` | 2026-05-22 | service `learning-service` (as `DATABASE_URL_READING_ADVANTAGE`) |
| `ta-database_url_primary_advantage` | 2026-08-02 | service `learning-service` (as `DATABASE_URL_PRIMARY_ADVANTAGE`) |
| `ta-auth_google_id` | 2026-05-22 | services `admin-console`, `identity-service` (as `AUTH_GOOGLE_ID`) |
| `ta-auth_google_secret` | 2026-05-22 | services `admin-console`, `identity-service` (as `AUTH_GOOGLE_SECRET`) |
| `ta-jwt_secret` | 2026-05-22 | services `admin-console`, `finance-mlm-service`, `identity-service`, `learning-service` (as `JWT_SECRET`) |
| `ta-line_channel_access_token` | 2026-05-22 | services `identity-service`, `learning-service` (as `LINE_CHANNEL_ACCESS_TOKEN`) |
| `ta-google_generative_ai_api_key` | 2026-05-29 | services `identity-service`, `learning-service` (as `GOOGLE_GENERATIVE_AI_API_KEY`) |
| `ta-internal_api_key` | 2026-10-22 | services `finance-mlm-service`, `identity-service`, `learning-service` (as `INTERNAL_API_KEY`) |
| `ta-discord-webhook-url` | 2026-11-05 | services `finance-mlm-service`, `identity-service`, `learning-service` (as `DISCORD_WEBHOOK_URL`) |
| `ta-omise_private_key` | 2026-05-22 | service `finance-mlm-service` (as `OMISE_PRIVATE_KEY`) |
| `ta-omise_public_key` | 2026-05-22 | service `finance-mlm-service` (as `OMISE_PUBLIC_KEY`) |
| `ta-omise_webhook_secret` | 2026-08-27 | service `finance-mlm-service` (as `OMISE_WEBHOOK_SECRET`) |
| `ta-pii_encryption_key` | 2026-10-16 | services `finance-mlm-service`, `identity-service` (as `PII_ENCRYPTION_KEY`) |
| `ta-line_channel_secret` | 2026-07-12 | service `learning-service` (as `LINE_CHANNEL_SECRET`) |
| `ta-openai_api_key` | 2026-09-30 | service `learning-service` (as `OPENAI_API_KEY`) |
| `ta-discord-tickets-webhook-url` | 2026-11-05 | service `learning-service` (as `DISCORD_TICKETS_WEBHOOK_URL`) |
| `ta-storytime-service-secret` | 2026-12-04 | service `learning-service` (as `STORYTIME_SERVICE_SECRET`) |

Note: job `reading-advantage-review-db-migrate` does not read `ta-database_url`; it reads `reading-review-database-url` (login `reading_review_runtime`). No Tutor env reads a non-`ta` secret (4.7 shows only `ta-*` refs and plain envs).

### Unbound `ta-*` secrets: final orphans (3, PM 15:35)

Not found in the 4.7 Tutor env listing. Default: PM confirms no consumer,
then disables the latest version; deletion is Daniel's gate. Final orphan
count for the track: 17 (these 3, bare `GOOGLE_AI_API_KEY` and
`OPENAI_API_KEY`, and the 12 section 5 pre-2025-07 orphans).

| Secret | Created | Value source |
| --- | --- | --- |
| `ta-google_translate_api_key` | 2026-05-22 | Google Cloud console API key |
| `ta-storytime-storage-access-key` | 2026-12-04 | object-storage provider |
| `ta-storytime-storage-secret-key` | 2026-12-04 | object-storage provider |

### Other unbound secrets: no consumer found

| Secret | Created | Value source |
| --- | --- | --- |
| `GOOGLE_AI_API_KEY` | 2026-08-07 | Google AI console |
| `OPENAI_API_KEY` | 2026-08-07 | OpenAI console |

The pre-2025-07 orphans (`FIREBASE_*`, `NEXT_PUBLIC_FIREBASE_*`,
`Goole_Cloud_API_Key`, `OpenAI_API_Key`) are already listed in section 5
with the same default.

## 7. Project `primary-advantage` (PM 13:40)

Same scope rule as the top of this file, applied to project
`primary-advantage`: every secret that existed on 2026-12-05 05:55, with
date, consumer, and value source. Former-Owner access to
`primary-advantage`: default assumed access (careful case); the PM may
narrow it. Every `primary-advantage` secret in scope rotates.

| Secret | Created | Consumer | Value source |
| --- | --- | --- | --- |
| `ACCESS_KEY` | 2025-11-13 | `primary-advantage-app` (PM confirms via describe) | internal random |
| `APP_URL` | 2026-05-19 | `primary-advantage-app` (PM confirms via describe) | public URL (non-secret config) |
| `AUDIO_API_KEY` | 2025-07-03 | `primary-advantage-app` (PM confirms via describe) | Google Cloud console API key |
| `AUTH_GOOGLE_ID` | 2025-07-03 | `primary-advantage-app` (PM confirms via describe) | Google OAuth client (id, non-secret config) |
| `AUTH_GOOGLE_SECRET` | 2025-07-03 | `primary-advantage-app` (PM confirms via describe) | Google OAuth client |
| `AUTH_SECRET` | 2025-07-03 | `primary-advantage-app` (PM confirms via describe) | internal random |
| `AUTH_URL` | 2025-07-04 | `primary-advantage-app` (PM confirms via describe) | public URL (non-secret config) |
| `BETTER_AUTH_SECRET` | 2026-02-18 | `primary-advantage-app` (PM confirms via describe) | internal random |
| `BETTER_AUTH_URL` | 2026-02-18 | `primary-advantage-app` (PM confirms via describe) | public URL (non-secret config) |
| `DATABASE_URL` | 2025-07-01 | legacy revision `primary-advantage-app-00125-9wd` (rollback target; `docs/deployment/primary-cutover-migration-spec.md`) | Cloud SQL login PM confirms with a local check |
| `GOOGLE_API_KEY` | 2025-07-03 | `primary-advantage-app` (PM confirms via describe) | Google AI console |
| `NEXTAUTH_URL` | 2025-07-10 | `primary-advantage-app` (PM confirms via describe) | public URL (non-secret config) |
| `NEXT_PUBLIC_BETTER_AUTH_URL` | 2026-02-18 | `primary-advantage-app` (PM confirms via describe) | public URL (non-secret config) |
| `OPENAI_API_KEY` | 2025-07-03 | `primary-advantage-app` (`apps/primary-advantage/cloudbuild.yaml` pattern; PM confirms via describe) | OpenAI console |
| `PRIMARY_ETL_ROLES` | 2026-10-08 | ETL steps (`apps/primary-advantage/cloudbuild-etl.yaml`; PM confirms) | ETL roster config |
| `PRIMARY_ETL_TEACHERS` | 2026-10-08 | ETL steps (`apps/primary-advantage/cloudbuild-etl.yaml`; PM confirms) | ETL roster config |
| `PRIMARY_ETL_USERNAMES` | 2026-10-08 | ETL steps (`apps/primary-advantage/cloudbuild-etl.yaml`; PM confirms) | ETL roster config |
| `PRIMARY_V2_DATABASE_URL` | 2026-10-08 | `primary-advantage-app` (as `DATABASE_URL`) | Cloud SQL login `postgres` (section 2) |
| `PROJECT_ID` | 2025-07-10 | `primary-advantage-app` | project id (non-secret config) |
| `RESEND_API_KEY` | 2025-07-01 | `primary-advantage-app` (PM confirms via describe) | Resend console |
| `STORAGE_BUCKET_NAME` | 2025-07-15 | `primary-advantage-app` (PM confirms via describe) | object-storage bucket name (non-secret config) |
| `STORAGE_CLIENT_EMAIL` | 2025-07-15 | `primary-advantage-app` (PM confirms via describe) | service-account email (non-secret name) |
| `STORAGE_PRIVATE_KEY` | 2025-07-15 | `primary-advantage-app` (PM confirms via describe) | object-storage provider key |
| `VERTEX_CLIENT_EMAIL` | 2025-07-03 | `primary-advantage-app` (`apps/primary-advantage/cloudbuild.yaml:49,74`) | Vertex service-account email in `primary-advantage` (PM confirms address) |
| `VERTEX_PRIVATE_KEY` | 2025-07-03 | `primary-advantage-app` (`apps/primary-advantage/cloudbuild.yaml:50,75`) | Vertex service-account key in `primary-advantage` (PM confirms binding) |
| `openrouter-api-key` | 2026-05-28 | `primary-advantage-app` (PM confirms via describe) | OpenRouter console |
| `storytime-database-url` | 2026-11-07 | storytime service (PM confirms via describe) | Cloud SQL login PM confirms with a local check |
| `storytime-storage-hmac-access-key` | 2026-11-07 | storytime service (PM confirms via describe) | object-storage provider |
| `storytime-storage-hmac-secret` | 2026-11-07 | storytime service (PM confirms via describe) | object-storage provider |

## 8. Sources read

`apps/reading-advantage/cloudbuild.yaml` (all 29 substitution names; no `cloudbuild.legacy.yaml` exists — this file is the legacy one); `apps/reading-advantage/Dockerfile:9-64`; `apps/reading-advantage/lib/env.ts:28-57`; `apps/reading-advantage/utils/{storage,google,classroom}.ts`; `apps/reading-advantage/server/controllers/article-controller.ts:664-671`; `apps/reading-advantage/utils/storage.ts:3-22`; `apps/primary-advantage/cloudbuild.yaml:49-50,74-75`; `apps/{sales,accounting,codecamp,primary}-advantage/cloudbuild-traffic.yaml`; `.github/workflows/cd-apps.yml:102-106` (`secrets.GCP_PROJECT_ID`, `secrets.GCP_SERVICE_ACCOUNT`); `scripts/ci/__tests__/cloudbuild-files.test.mjs`; `docs/deployment/{gcp-cloud-run-monorepo-deployment,primary-cutover-migration-spec,sales-database-role-provisioning,tutor-switch-brief}.md`; `measure/archive/gcp_cost_settings_20261129/evidence/{gcr-triggers-reading-advantage.json,describe-before-reading-advantage-reading-advantage-web.json}` (env and secret names only); `reading_standard_base_20261126/{production-deploy-plan,cutover-auth-env,review-deploy,pv-answers}.md` (read-only copies under `/home/daniebo/Desktop/rama-worktrees/reading-standard-base/`); `/home/daniebo/review-p48/p57/pv-answers.md`.

## Task 1.2 analysis — keyless readiness per live carrier (read 2026-12-07, names only)

### (1) Does the code work on ADC with the variable unset or empty?

| Carrier | Verdict | Deciding branch (quoted) |
| --- | --- | --- |
| `SERVICE_ACCOUNT_KEY` (`ra-web-service-account-key`, `database@` key) | Yes, ADC today. `apps/reading-advantage/utils/storage.ts:6-22`: when the var is unset, empty, unparsable, or lacks `project_id`, every branch falls back to `new Storage({ projectId: 'reading-advantage' })`, which uses ADC. Deciding branch: `if (serviceAccountKeyRaw) { ... } else { storage = new Storage({ projectId: 'reading-advantage' }); }`, with the same ADC construction in both `catch` arms (`:15`, `:18`). | `storage.ts:6`, `storage.ts:20-21` |
| `VERTEX_CLIENT_EMAIL` / `VERTEX_PRIVATE_KEY` | No, not through the app's path. `apps/reading-advantage/utils/google.ts:8-17` calls the raw `createVertex` re-exported by `packages/ai/src/internal-sdk.ts:30` and always passes `googleAuthOptions.credentials`, with `private_key: ... \|\| ""`. An unset key arrives as an explicit empty-string credential, not as absent credentials, so GoogleAuth does not fall back to ADC. The ADC-aware path exists one layer down and is bypassed: `packages/ai/src/client.ts:71-76` reads the same envs but spreads credentials only `...(clientEmail && privateKey ? { clientEmail, privateKey } : {})`, and `packages/ai/src/providers/vertex.ts:35-48` passes no `credentials` object when the pair is absent (`vertex-adc.test.ts` covers it). | `google.ts:11-16` vs `client.ts:76`, `vertex.ts:35-48` |
| `FIREBASE_*` (carried, code-unused) | Nothing to decide: no source reads `FIREBASE_PRIVATE_KEY` or `FIREBASE_CLIENT_EMAIL` (ban enforced by `apps/reading-advantage/__tests__/controllers/firebase-storage-removal-red.test.ts:24`); the new revision sets neither. No code change. | — |

`packages/reading-advantage-scripts/googleai.js:11-20` also passes explicit credentials, but it is a local dev script (`dotenv.config({ path: "./config.env" })`), not deployed code: no change; if the PM still runs it, it reads the PM's local file.

### (2) Storage operations and IAM for ADC

Operations used through the shared client: `bucket().upload()` and `file().makePublic()` (`apps/reading-advantage/utils/uploadToBucket.ts:12-21`), `bucket.getFiles({ prefix })` (`apps/reading-advantage/utils/deleteStories.ts:26-74`), plus uploads from `assistant-controller.ts:12` and `stories-assistant-controller.ts:6`. No `getSignedUrl` call exists in the app, so no signing identity (`iam.serviceAccounts.signBlob`) is needed. ADC needs, on the runtime service account and scoped to the artifacts bucket: `roles/storage.objectAdmin` (covers create, read, list, delete, and the `setIamPolicy` that `makePublic` requires). Least-privilege split is possible later; the default is the single role. Versus keeping a rotated key: no code or IAM change at all (drop-in new JSON in `ra-web-service-account-key`), at the cost of another long-lived key.

### (3) Vertex role and empty-key handling

Role the runtime service account needs: `roles/aiplatform.user` (on project `reading-advantage`; the app calls `us-central1` models in `utils/google.ts:10-23`, and `packages/ai` defaults to `global` in `client.ts:75` — the role covers regions project-wide). Empty-key handling already exists in `packages/ai` (`client.ts:71-76`, `providers/vertex.ts:35-48`, `vertex-adc.test.ts`); the app just does not use that path yet.

### (4) Recommendation per carrier

- Vertex, default keyless. Code change (one file): `apps/reading-advantage/utils/google.ts`, in the `createVertex` call — route through the ADC-aware path: build `googleAuthOptions` only when both `VERTEX_CLIENT_EMAIL` and `VERTEX_PRIVATE_KEY` are set, otherwise omit it (or replace the block with `createAIClient({ provider: "vertex", ... })`, which already implements exactly this). Light gates: Red test in `apps/reading-advantage/__tests__/` asserting the factory receives no `googleAuthOptions` when the envs are unset (mirroring `vertex-adc.test.ts` expectations); Green edit of `google.ts`; one review pass. Cloud step (PM): grant `roles/aiplatform.user` to the runtime service account, deploy the tag revision without `VERTEX_PRIVATE_KEY`, smoke one Vertex AI path.
- Storage, default a new key for `database@` unless the PM prefers ADC now. ADC needs zero code change (`storage.ts` already falls back) plus one IAM grant (`roles/storage.objectAdmin` on the artifacts bucket, PM runs). If ADC smoke passes on the tag revision, no key at all; else mint a fresh key into the same secret (rotation-steps §1.4). Either way no Red/Green/review gates (no code change).
- Firebase, default nothing. Already dropped from the new revision; only key disables remain (disable-list.md). No code change, no gates.
