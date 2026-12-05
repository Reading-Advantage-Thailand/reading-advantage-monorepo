# Rotation steps for Sunday (after the cutover) — the PM runs every step

Rules: the PM types every password and pastes every key into `gcloud`
from the terminal only. No value goes into a file, a log, or a report.
Disable means `gcloud iam service-accounts keys disable`. Never delete:
deletion is Daniel's gate. Every step below is a human gate marked `PM runs`.

Precondition: the cutover has ended (traffic moved or rolled back and
stable). The legacy revision `reading-advantage-web-00794-sdj` is still the
rollback target until these steps run.

## 0. Read-only reconfirmation — PM runs

Re-run `inventory.md` section 4 (commands 4.1 to 4.6) and note, locally and
without pasting: the key id of each old key, which secret carries which
service-account `client_email`, and which login each `*_DATABASE_URL` secret
carries. Do not rotate a key whose carrier is still unknown: first bind it
with 4.2 plus the `client_email` check.

## 1. Service-account keys — PM runs

For each key below: replacement first, service update second, health check
third, disable last. Disable one key at a time and re-check after each.

### 1.1 `vertex-ai` key 2024-12-24 — PM runs

1. Code task 1.2 first: the revision runs Vertex on Application Default
   Credentials (the `packages/ai` client already allows empty email and key)
   with the Vertex role on the runtime service account
   `1090865515742-compute@developer.gserviceaccount.com`. The new revision
   sets no `VERTEX_PRIVATE_KEY`.
2. Deploy the new revision with the same no-traffic tag pattern as the
   cutover (`--no-traffic --tag=<tag>`), then smoke it on the tag URL
   (sign-in, one AI feature that uses Vertex).
3. Move traffic only when the smoke passes.
4. Disable the old key by its key id:
   `gcloud iam service-accounts keys disable <KEY_ID> --iam-account=vertex-ai@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`
5. Fallback: if ADC is not ready Sunday, mint a fresh key, add it as a new
   version of `ra-web-vertex-private-key` from stdin
   (`gcloud secrets versions add ra-web-vertex-private-key --project=reading-advantage --data-file=-`),
   deploy a new revision so it resolves the new version, smoke, then disable.

### 1.2 `firebase-adminsdk-anp0u` keys (five) — PM runs

Code task 1.2 first: the new revision carries no `FIREBASE_PRIVATE_KEY` and
no `FIREBASE_CLIENT_EMAIL` (unused: no `firebase-admin` import in the app).
Deploy with the tag pattern, smoke, move traffic, then disable all five key
ids one by one with the disable command of 1.1 step 4 against
`firebase-adminsdk-anp0u@reading-advantage.iam.gserviceaccount.com`,
re-checking the service after each.

### 1.3 `tts-api` key 2024-06-16 — PM runs

1. If the reconfirmation (step 0) shows the secret
   `ra-web-google-text-to-speech-api-key` holds an API key and not this key,
   and nothing else references `tts-api`, disable the key directly with the
   1.1 step 4 form against `tts-api@reading-advantage.iam.gserviceaccount.com`.
2. If a secret does hold the key body, follow the 1.1 step 5 pattern
   (fresh key or ADC, new secret version, new revision, smoke, disable).
3. Smoke: one TTS-backed path (audio generation) on the tag URL.

### 1.4 `database`, `admin-google-classroom`, `cloudsql-proxy` keys — PM runs

Each follows the same shape: replace with keyless auth, or prove unused.

1. `database` (2025-05-06): Cloud Run and Cloud Build already reach Cloud
   SQL through IAM (`--add-cloudsql-instances`, build service account). If
   step 0 binds the key to no live carrier, disable it against
   `database@reading-advantage.iam.gserviceaccount.com` with the 1.1 step 4
   form. Else mint-then-replace per 1.1 step 5.
2. `admin-google-classroom` (2025-02-14): the app uses the Classroom OAuth
   client, not this key. If step 0 shows no carrier, disable it against
   `admin-google-classroom@reading-advantage.iam.gserviceaccount.com`.
   If an admin flow needs it, the replacement is runtime-service-account
   impersonation (code task 1.2), not a new long-lived key.
3. `cloudsql-proxy` (2025-06-24): same IAM pattern as `database`; disable
   against `cloudsql-proxy@reading-advantage.iam.gserviceaccount.com`
   when step 0 shows no carrier.

### 1.5 GitHub CI carrier `secrets.GCP_SERVICE_ACCOUNT` — PM runs

If step 0 (command 4.6 plus the 4.2 key ids) shows this GitHub secret holds
one of the old keys: create a replacement credential for the same service
account, update the GitHub secret in repository Settings, re-run one
no-op workflow to prove auth works, then disable the old key id. If it
holds a newer key, leave it and record the key id locally.

## 2. Cloud SQL passwords — PM runs, in this order

A password change takes effect at once: every revision that pins the old
secret version loses its database until a new revision resolves the new
version. So each login rotates inside one tight window: set password,
new secret versions, new revisions, smoke. Work in a low-traffic window
on Sunday and keep each login's window separate.

### Order and why

1. `postgres` first: admin login, no app secret is expected to carry it
   (step 0 confirms). No service impact.
2. `admin-reading-advantage` second: same reason as `postgres`.
3. `reading-advantage-production` third: live Reading login, carried in
   both `ra-web-database-url` (legacy revision, archive database
   `reading_advantage`) and `ra-web-database-url-v2` (new revision,
   `reading_advantage_v2`). Both secrets need the new version in the same
   window, or the revision whose secret was missed loses its database.
4. `primary-production` last: Primary runtime login, carried in
   `PRIMARY_V2_DATABASE_URL` (and the legacy Primary `DATABASE_URL` if a
   routed revision still reads it). Independent of step 3, but last so the
   Reading service is verified healthy first.

### 2.1 `postgres` and `admin-reading-advantage` — PM runs

1. Confirm with 4.5 plus step 0 that no app secret carries the login.
2. Set the password (prompted, never in argv or a file):
   `gcloud sql users set-password <LOGIN> --instance=cloud-sql --project=reading-advantage --prompt-for-password`
3. Verify with a local Cloud SQL Auth Proxy connection as that login
   (password typed at the prompt), then close it. No service check applies.

### 2.2 `reading-advantage-production` — PM runs

1. Set the password with the `--prompt-for-password` command of 2.1.
2. At once, add one new version to each secret from stdin (values typed or
   piped, never stored):
   `gcloud secrets versions add ra-web-database-url --project=reading-advantage --data-file=-`
   `gcloud secrets versions add ra-web-database-url-v2 --project=reading-advantage --data-file=-`
3. Deploy a new no-traffic revision of `reading-advantage-web` with the
   same tag pattern as the cutover, so it resolves the new versions.
4. Smoke on the tag URL: sign-in, one MCQ answer, one game completion, the
   xp-logs page (the cutover smoke). Move traffic only when the smoke passes.
5. Record locally: after this rotation the pre-cutover rollback revision
   `reading-advantage-web-00794-sdj` pins the old password version and can
   no longer reach its database. A later rollback needs a fresh revision
   with current secrets. Daniel decides any rollback.

### 2.3 `primary-production` — PM runs

Same shape as 2.2 against the Primary service: set password, new versions
of `PRIMARY_V2_DATABASE_URL` (and legacy Primary `DATABASE_URL` only if a
routed revision still reads it), new no-traffic revision with the Primary
tag pattern, Primary smoke, then traffic only on a pass.

## 3. OAuth client `1090865515742-6cpc...` — PM runs

`gcloud` cannot list OAuth client secret age. In the console go to APIs &
Services -> Credentials -> OAuth 2.0 Client IDs -> the `6cpc` client and
read the client secret creation date. Plan a new client secret only if it
predates 2025-07. If yes: create it in the console, add it as a new version
of the matching secret (`ra-web-auth-google-secret` for sign-in,
`ra-web-classroom-client-secret` for Classroom), deploy a new no-traffic
revision, smoke the matching flow (sign-in callback or Classroom course
list), then delete the old client secret in the console. Note: Google
sign-in is removed from the app (P5.9), so a sign-in-client secret may need
no replacement at all — record the decision locally.

## 4. Done check — PM runs

- `gcloud iam service-accounts keys list` (4.2) shows every pre-2025-07 key
  id as disabled.
- `gcloud sql users list` (4.5) still lists the four logins; each accepts
  only the new password (proved by 2.1 to 2.3).
- `reading-advantage-web` serves 100 % from a revision with the new
  secrets; the tag-URL smoke passes; the Cloud Run console shows the
  service Ready.
- No secret value appears in any transcript: every `versions add` used
  `--data-file=-`, every `set-password` used `--prompt-for-password`.
