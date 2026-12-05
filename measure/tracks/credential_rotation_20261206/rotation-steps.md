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

The 2026-12-05 11:40 listing shows only its update time, not its key id, so
it is still unbound. If the PM binds it to one of the old key ids: create a
replacement credential for the same service account, update the GitHub secret
in repository Settings, re-run one no-op workflow to prove auth works, then
disable the old key id. If it holds a newer key, leave it and record the key
id locally.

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

Blocked until the PM binds the consumers of `ta-database_url`,
`ta-database_url_primary_advantage`, and `ta-database_url_reading_advantage`
(all carry the `postgres` login): list which service reads each secret and
fold that service into the window below. `admin-reading-advantage` has no
secret carrier in the listing.

1. Confirm with 4.5 plus step 0 that no other app secret carries the login.
2. Set the password (prompted, never in argv or a file):
   `gcloud sql users set-password <LOGIN> --instance=cloud-sql --project=reading-advantage --prompt-for-password`
3. At once, add one new version to each secret carrying the login from stdin
   (values typed or piped, never stored), and deploy a new revision of each
   bound consumer service with the same no-traffic tag pattern.
4. Verify with a local Cloud SQL Auth Proxy connection as that login
   (password typed at the prompt) plus the consumer smoke, then close it.

### 2.2 `reading-advantage-production` — PM runs

Carried in three secrets: `ra-web-database-url`, `ra-web-database-url-v2`,
and `CODECAMP_DATABASE_URL` (codecamp service). All three need the new
version in the same window, or the service whose secret was missed loses its
database.

1. Set the password with the `--prompt-for-password` command of 2.1.
2. At once, add one new version to each of the three secrets from stdin
   (values typed or piped, never stored):
   `gcloud secrets versions add ra-web-database-url --project=reading-advantage --data-file=-`
   `gcloud secrets versions add ra-web-database-url-v2 --project=reading-advantage --data-file=-`
   `gcloud secrets versions add CODECAMP_DATABASE_URL --project=reading-advantage --data-file=-`
3. Deploy a new no-traffic revision of `reading-advantage-web` and of the
   codecamp service with the same tag pattern as the cutover, so each
   resolves the new versions.
4. Smoke on the tag URLs: Reading sign-in, one MCQ answer, one game
   completion, the xp-logs page (the cutover smoke); the codecamp smoke.
   Move traffic only when each smoke passes.
5. Record locally: after this rotation the pre-cutover rollback revision
   `reading-advantage-web-00794-sdj` pins the old password version and can
   no longer reach its database. A later rollback needs a fresh revision
   with current secrets. Daniel decides any rollback.

### 2.3 `primary-production` — PM runs

`PRIMARY_V2_DATABASE_URL` (and the legacy Primary `DATABASE_URL`) are not in
the `reading-advantage` listing: the PM confirms which project holds them
before rotating. Then the same shape as 2.2 against the Primary service:
set password, new versions of the Primary secrets (legacy only if a routed
revision still reads it), new no-traffic revision with the Primary tag
pattern, Primary smoke, then traffic only on a pass.

## 3. API-key and app secrets (widened scope) — PM runs

Consumers are the legacy revision `reading-advantage-web-00794-sdj` and the
new monorepo revision (deployed tonight by digest), listed separately where
they differ. Nothing changes before the cutover ends. Each secret follows
the same shape: create the new value at its source, add one Secret Manager
version entered by the PM (`--data-file=-`, never stored), deploy new
no-traffic revisions of the bound consumers, check, then revoke the old
value at its source.

### 3.1 `ra-web-openai-api-key` — PM runs

1. Create a new key in the OpenAI console.
2. Add it as a new version of `ra-web-openai-api-key`.
3. Deploy new no-traffic revisions of both Reading revisions' service (one
   deploy covers both consumers: legacy `00794-sdj` stays pinned, the new
   revision resolves the new version), smoke one AI path on the tag URL.
4. Revoke the old key in the OpenAI console.

### 3.2 `ra-web-google-text-to-speech-api-key` — PM runs

1. Create a new API key in the Google Cloud console.
2. New secret version, new no-traffic revision, smoke one TTS-backed path.
3. Restrict the old API key first; deletion of an API key is Daniel's
   deletion gate, so write down the restriction and Daniel decides deletion.

### 3.3 `ra-web-discord-webhook-url` — PM runs

1. Regenerate the webhook in the Discord channel settings.
2. New secret version, new no-traffic revision, send one test notification.
3. The old webhook URL dies on regeneration; nothing further to revoke.

### 3.4 `ra-web-classroom-client-secret` — PM runs

1. The PM reads the secret date in the console on Sunday before the
   rotation (same console path as section 4).
2. Reset the secret in the Google Cloud console for the Classroom OAuth
   client.
3. New secret version, new no-traffic revision, smoke the Classroom course
   list flow on the tag URL.
4. The reset kills the old secret at the source; nothing further to revoke.

### 3.5 `ra-web-access-key` — PM runs

Internal random value: the PM generates a fresh one locally (never stored),
adds the new version, deploys the new no-traffic revision, smokes the
scheduler path, and records locally that the old value is dead.

### 3.6 `ra-web-nextauth-secret` — PM runs

Same shape as 3.5, with one warning: rotating this secret signs every user
out (all sessions invalidate). The PM announces the sign-out before the
window. The new revision carries the name but no code reads it; only the
legacy revision `00794-sdj` consumes it.

### 3.7 `ra-web-auth-google-secret` — PM runs

Legacy revision `00794-sdj` is the only consumer; the new build no longer
reads `AUTH_GOOGLE_*` after P5.9. If Google sign-in stays removed, no
replacement is needed: after the legacy revision is retired, revoke the
client secret in the console. If sign-in returns, follow the 3.4 shape for
the sign-in OAuth client.

## 4. OAuth client `1090865515742-6cpc...` — PM runs

`gcloud` cannot list OAuth client secret age. In the console go to APIs &
Services -> Credentials -> OAuth 2.0 Client IDs -> the `6cpc` client and
read the client secret creation date on Sunday before the rotation. Plan a new client secret only if it
predates 2025-07. If yes: create it in the console, add it as a new version
of the matching secret (`ra-web-auth-google-secret` for sign-in,
`ra-web-classroom-client-secret` for Classroom), deploy a new no-traffic
revision, smoke the matching flow (sign-in callback or Classroom course
list), then delete the old client secret in the console. Note: Google
sign-in is removed from the app (P5.9), so a sign-in-client secret may need
no replacement at all — record the decision locally.

## 5. Added secrets, grouped by consumer — PM runs

Per-secret shape follows section 3: new value at its source, one new
Secret Manager version entered by the PM (`--data-file=-`, never stored),
new no-traffic revisions of the bound consumers (one revision update covers
many secrets), smoke, then revoke the old value at its source. Nothing
changes before the Reading cutover ends. Non-secret config names (bucket
names, endpoints, model ids, folder ids, public keys, manifest hashes)
need no rotation; they are marked in inventory section 6 and stay as is.

### 5.1 Accounting group — PM runs

The ten `ACCOUNTING_*` secrets (inventory section 6): the two database
secrets rotate with `set-password` on `accounting_runtime` and
`accounting_migration` (same window shape as 2.1); storage keys rotate at
the object-storage provider; the OIDC client secret rotates at the
company-auth relying party. One intake-job and one service revision update
covers all; smoke is the intake dry run plus the service health check.

### 5.2 Codecamp group — PM runs

The nine `CODECAMP_*` secrets except `CODECAMP_DATABASE_URL` (in window
2.2): GitHub App key and webhook secret rotate in the GitHub App settings;
`OPENROUTER_API_KEY` at the OpenRouter console; tokens and auth secret are
internal randoms the PM generates locally. One service revision update
covers all; smoke is the codecamp health check.

### 5.3 Accounts (company-auth) group — PM runs

The seven `COMPANY_AUTH_*` secrets: database secrets rotate with
`set-password` on `company_identity_runtime` and
`company_identity_migration` (same window shape as 2.1); the OIDC signing
key is an internal random (note: rotating it invalidates issued tokens, so
announce like 3.6); bootstrap owner credentials are PM-set. One service
revision update covers all; smoke is the accounts sign-in.

### 5.4 Marketing group — PM runs

The eight `MARKETING_*` secrets: database secrets rotate with
`set-password` on `marketing_runtime` and `marketing_migration`; API keys
rotate at the Google AI, OpenAI, and OpenRouter consoles; the encryption
key is an internal random (note: rotating it unreadies existing encrypted
data, so the PM confirms the blast radius first). One service revision
update covers all; smoke is the marketing health check.

### 5.5 Sales group — PM runs

The eighteen `SALES_*` secrets except the three database secrets (logins in
section 2; same window shape as 2.1 against `sales_runtime`,
`sales_migration`, `sales_legacy_runtime`): API keys rotate at their
consoles; storage keys at the object-storage provider; the OIDC client
secret at the company-auth relying party; the auth secret is an internal
random. One service revision update covers all; smoke is the sales health
check.

### 5.6 Unbound and orphan secrets — PM runs

`ta-*` (21), bare `GOOGLE_AI_API_KEY` and `OPENAI_API_KEY`, and the section
5 orphans: the PM binds each to its consumer with service describes first.
For a secret with no consumer: confirm no consumer, then disable the latest
version; deletion is Daniel's gate. For a bound secret: follow its group
shape above once the group is known.

### 5.7 `cloudsql-proxy` key `2a0eff2e014b` (2026-05-26) — PM runs

Same as the older key: unbound, IAM-based proxying everywhere. Disable
after the PM's auth-activity check:
`gcloud iam service-accounts keys disable 2a0eff2e014b --iam-account=cloudsql-proxy@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

## 6. Riskiest moves, in order — PM runs

These break live traffic when mistimed, so they run in this order, each
with its check before the next starts.

1. `postgres` and `admin-reading-advantage` (2.1), only after the
   `ta-database_url*` consumers are bound. Check: proxy connect plus each
   bound consumer smoke.
2. `reading-advantage-production` with `CODECAMP_DATABASE_URL` in the same
   window (2.2). Check: Reading tag-URL smoke and codecamp smoke.
3. `ra-web-nextauth-secret` (3.6), with the sign-out announced first.
   Check: fresh sign-in works on the tag URL.
4. `primary-production` (2.3), only after the PM confirms which project
   holds the Primary secrets. Check: Primary smoke.

## 7. Done check — PM runs

- `gcloud iam service-accounts keys list` (4.2) shows every pre-2025-07 key
  id as disabled, including `f6bf8ae0ee3d`, the five firebase keys,
  `c5eb30918249`, `0086052bf87c`, `612cb512e57a`, `845259644e93`, and
  `2a0eff2e014b`.
- `gcloud sql users list` (4.5) still lists the four logins; each accepts
  only the new password (proved by 2.1 to 2.3).
- `reading-advantage-web` serves 100 % from a revision with the new
  secrets; the tag-URL smoke passes; the Cloud Run console shows the
  service Ready.
- No secret value appears in any transcript: every `versions add` used
  `--data-file=-`, every `set-password` used `--prompt-for-password`.
