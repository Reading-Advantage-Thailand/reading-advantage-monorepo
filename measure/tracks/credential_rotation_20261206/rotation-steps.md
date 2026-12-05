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

### 2.1 `postgres` block (TA/Tutor services, jobs, and Primary) — PM runs

Reading's app revisions are NOT in this block: `reading-advantage-web`
(legacy `00794-sdj` and the new revision) reads `ra-web-database-url*`
with the `reading-advantage-production` login (window 2.2). This block
covers the `postgres` consumers: services `admin-console`,
`finance-mlm-service`, `identity-service`, `learning-service` (three
secrets), jobs `tutor-advantage-db-inspect`, `tutor-advantage-db-migrate`,
`tutor-advantage-db-recover`, and `primary-advantage-app`
(`PRIMARY_V2_DATABASE_URL`).

Cloud SQL keeps one password per user, so an in-place password change
breaks every consumer at once. Default pattern (i): create a new login
role with the same grants, move one consumer at a time with its check,
then rotate or lock the old `postgres` password. Recommended because each
move has its own check and rollback (point the consumer back at the old
secret version), and no flag window breaks all services at once. Fallback
(ii): a short window — set the password, update all seven secrets,
redeploy all consumers, smoke each — only when (i) is blocked.

Grants step, PM runs, with the exact SQL (adapt the object list per
database from a read-only grant baseline taken first; `<NEW_LOGIN>` is the
new role name; the password itself is set only via `set-password`, never
in SQL):

```sql
CREATE ROLE <NEW_LOGIN> WITH LOGIN;
GRANT CONNECT ON DATABASE <db> TO <NEW_LOGIN>;
GRANT USAGE ON SCHEMA public TO <NEW_LOGIN>;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO <NEW_LOGIN>;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO <NEW_LOGIN>;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO <NEW_LOGIN>;
```

Mirror any extra role memberships the baseline shows
(`GRANT <role> TO <NEW_LOGIN>`). Then, one consumer at a time:

1. Jobs first: point `tutor-advantage-db-inspect`,
   `tutor-advantage-db-migrate`, and `tutor-advantage-db-recover` at new
   secret versions of `ta-database_url` carrying the new login (one job at
   a time). Check per job: execute it and require success —
   `gcloud run jobs execute tutor-advantage-db-inspect --project=reading-advantage --region=asia-southeast1 --wait`
   (same form for the other two) — and only then the next job.
2. `admin-console`: one revision update covering `DATABASE_URL`,
   `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, and `JWT_SECRET` (new versions
   of `ta-database_url`, `ta-auth_google_id`, `ta-auth_google_secret`,
   `ta-jwt_secret`). Check: describe shows the revision Ready, then one
   authenticated read in the console surface per its runbook.
3. `finance-mlm-service`: one revision update covering `DATABASE_URL`,
   `JWT_SECRET`, `OMISE_PRIVATE_KEY`, `OMISE_PUBLIC_KEY`,
   `OMISE_WEBHOOK_SECRET`, `INTERNAL_API_KEY`, and `DISCORD_WEBHOOK_URL`
   (`PII_ENCRYPTION_KEY` is held, keeps its current version). The Omise
   dashboard change and this revision happen back to back. Check: Ready,
   then one finance read per its runbook, then a payment-webhook test.
   Rotation of `JWT_SECRET` signs users out: announce it with the window.
4. `identity-service`: one revision update covering `DATABASE_URL`,
   `JWT_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`,
   `LINE_CHANNEL_ACCESS_TOKEN`,
   `GOOGLE_GENERATIVE_AI_API_KEY`, `INTERNAL_API_KEY`, and
   `DISCORD_WEBHOOK_URL` (`PII_ENCRYPTION_KEY` is held, keeps its current
   version). Check: Ready, then one identity lookup per its runbook.
   Rotation of `JWT_SECRET` signs users out: announce it with the window.
5. `learning-service`: one revision update covering `DATABASE_URL`,
   `DATABASE_URL_READING_ADVANTAGE`,
   `DATABASE_URL_PRIMARY_ADVANTAGE`, `JWT_SECRET`,
   `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`,
   `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY`, `INTERNAL_API_KEY`,
   `DISCORD_WEBHOOK_URL`, `DISCORD_TICKETS_WEBHOOK_URL`, and
   `STORYTIME_SERVICE_SECRET`. Check: Ready, then one read against each
   of the three databases.
6. `primary-advantage-app`: new no-traffic revision with the new
   `PRIMARY_V2_DATABASE_URL` version and the Primary tag pattern. Check:
   the Primary tag-URL smoke, then traffic only on a pass.
7. Close: rotate (or lock) the old `postgres` password with the
   `--prompt-for-password` command. Check: the old password is rejected on
   a proxy connect attempt while every moved consumer stays Ready.
   Record locally.

`admin-reading-advantage` has no secret carrier in either listing: proxy
connect check only, no consumer move.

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

### 2.3 `primary-production` — PM runs

`PRIMARY_V2_DATABASE_URL` carries `postgres`, not `primary-production`
(section 2, corrected 13:40); it rotates in block 2.1. The only candidate
carrier of `primary-production` is the legacy Primary `DATABASE_URL`
(2025-07-01, project `primary-advantage`); the PM confirms its login with a
local check. If confirmed: same shape as 2.2 against the legacy revision —
but the legacy revision `primary-advantage-app-00125-9wd` is the rollback
target, so Daniel decides before any move. If no carrier is found, the
login has no secret to rotate.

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
key is held (section 6: no Sunday rotation until the re-encryption path is
known). One service revision update covers all; smoke is the marketing
health check.

### 5.5 Sales group — PM runs

The eighteen `SALES_*` secrets except the three database secrets (logins in
section 2; same window shape as 2.1 against `sales_runtime`,
`sales_migration`, `sales_legacy_runtime`): API keys rotate at their
consoles; storage keys at the object-storage provider; the OIDC client
secret at the company-auth relying party; the auth secret is an internal
random. One service revision update covers all; smoke is the sales health
check.

### 5.6 Tutor (`ta-*`) group — bound 15:35, rotates inside block 2.1

15 `ta-*` secrets bound to consumers (inventory section 6); each rotates
with its consumer's revision step in block 2.1 (same new-version,
new-revision, check shape; one revision update covers many secrets).
Per-secret revoke notes: Omise key and webhook secret rotate in the Omise
dashboard (dashboard change and the `finance-mlm-service` revision happen
back to back, payment-webhook test after); LINE token and secret in the
LINE console; Google and OpenAI keys at their consoles; Discord webhooks
regenerate in channel settings; internal and storytime service secrets are
internal randoms (the PM generates fresh ones locally). `ta-pii_encryption_key`
is held (section 6): it does not rotate until the re-encryption path is
known. Rotation of `ta-jwt_secret` signs users out of every Tutor service:
announce it with the window (same as `ra-web-nextauth-secret`, 3.6).

The 3 unbound `ta-*` secrets, bare `GOOGLE_AI_API_KEY` and
`OPENAI_API_KEY`, and the section 5 orphans keep the orphan default (PM
confirms no consumer, disables the latest version; deletion is Daniel's
gate). Final orphan count: 17.

### 5.7 `cloudsql-proxy` key `2a0eff2e014b` (2026-05-26) — PM runs

Same as the older key: unbound, IAM-based proxying everywhere. Disable
after the PM's auth-activity check:
`gcloud iam service-accounts keys disable 2a0eff2e014b --iam-account=cloudsql-proxy@reading-advantage.iam.gserviceaccount.com --project=reading-advantage`

## 6. Riskiest moves, in order — PM runs

These break live traffic when mistimed, so they run in this order, each
with its check before the next starts.

### Held items — NOT Sunday

- `ta-pii_encryption_key` and `MARKETING_ENCRYPTION_KEY` are NOT rotated
  on Sunday. They rotate last, only after the re-encryption path of each
  consuming service is known.
- Marketing (this monorepo, `apps/marketing/app/lib/encryption.ts:7-53`):
  single-key aes-256-gcm; no key id or version in the ciphertext; both
  `encrypt` and `decrypt` call `getKey()` on the one `ENCRYPTION_KEY`. No
  two-key or version support: rotation needs a decrypt-with-old /
  encrypt-with-new migration first. Marketing owner confirms the
  migration.
- `ta-pii_encryption_key` consumers (`finance-mlm-service`,
  `identity-service`) are not in this monorepo: unknown whether they
  support two keys or a key version. Tutor owner confirms.

1. `postgres` consumers moved one at a time in block 2.1 (jobs →
   admin-console → finance-mlm-service → identity-service →
   learning-service → primary-advantage-app), then the old password rotated
   or locked. `admin-reading-advantage` has no carrier (proxy check only).
2. `reading-advantage-production` with `CODECAMP_DATABASE_URL` in the same
   window (2.2). Check: Reading tag-URL smoke and codecamp smoke.
3. `ra-web-nextauth-secret` (3.6), with the sign-out announced first.
   Check: fresh sign-in works on the tag URL.
4. `primary-production` (2.3): carriers still unconfirmed (legacy Primary
   `DATABASE_URL` login unknown). Only after the PM binds it, and Daniel
   decides because the legacy revision is the rollback target.

## 7. `primary-advantage` secrets, grouped by consumer — PM runs

Secrets are in inventory section 7. One revision update covers many
secrets. Nothing changes before the Reading cutover ends.

### 7.1 App group (`primary-advantage-app`) — PM runs

API keys (`OPENAI_API_KEY`, `GOOGLE_API_KEY`, `openrouter-api-key`,
`RESEND_API_KEY`, `AUDIO_API_KEY`), auth names (`AUTH_SECRET`,
`AUTH_GOOGLE_SECRET`, `BETTER_AUTH_SECRET`), storage keys
(`STORAGE_PRIVATE_KEY`, `STORAGE_CLIENT_EMAIL`), and the Vertex pair:
new value at each source, one new version per secret, one new no-traffic
revision with the Primary tag pattern, Primary tag-URL smoke, then traffic
only on a pass. `PRIMARY_V2_DATABASE_URL` moves only inside block 2.1.
The legacy `DATABASE_URL` belongs to the rollback revision
`primary-advantage-app-00125-9wd`: do not touch it while the revision is
the rollback target; Daniel decides.

### 7.2 ETL group — PM runs

`PRIMARY_ETL_ROLES`, `PRIMARY_ETL_TEACHERS`, `PRIMARY_ETL_USERNAMES`:
new versions, then the next ETL run proves them (a dry-run step first when
the ETL supports it). Non-secret roster values stay as is.

### 7.3 Storytime group — PM runs

`storytime-database-url` (login PM confirms; if `postgres`, it joins block
2.1 as one more consumer) and the two HMAC storage keys: same shape as
7.1 against the storytime service, with the storytime smoke.

## 8. Done check — PM runs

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
