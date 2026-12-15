# Plan — Service account key rotation (light card)

Light card, created 2026-12-15 (PM decision). The GCR cleanup card `gcr_containers_cleanup_20261130` deleted a config blob under `containers/images/` that held a `SERVICE_ACCOUNT_KEY` value. The soft-deleted objects stay recoverable until about 2026-12-20.

Rules: No secret value goes into the repository, a log, or a report. No key or secret version is deleted. Only disable the old key. The PM approved the deploy and traffic move (decision 2026-12-15 07:45).

Gates: Light card. No spec, no review, no phase gates.

Outcome: Case 2 and Case 3b. The leaked key was already disabled. No Cloud Run service or job references the key or its secret. No new key, secret version, revision, or traffic move was needed.

## Phase 1

- [x] 1.1 Identify the leaked key (private_key_id, client_email, project_id) from the soft-deleted GCR config blob and check its state with `gcloud iam service-accounts keys list`. Result: key `027dd975e3d283196884a850a6cc418823d26160` is already disabled (exit 0).
  - Evidence: read 775 soft-deleted objects of 500 B to 1 MiB under `gs://artifacts.reading-advantage.appspot.com/containers/images/` through `gcloud storage restore` and `gcloud storage cat` in memory. Re-deleted every restored object in the same batch loop (0 errors, 0 live objects left under the prefix).
  - 608 image config blobs held `SERVICE_ACCOUNT_KEY`. Each blob held `private_key_id` `027dd975e3d283196884a850a6cc418823d26160`, `client_email` `database@reading-advantage.iam.gserviceaccount.com`, `project_id` `reading-advantage`. No other key id appeared.
  - `gcloud iam service-accounts keys list --iam-account=database@reading-advantage.iam.gserviceaccount.com --project=reading-advantage` (exit 0): user-managed key `027dd975e3d283196884a850a6cc418823d26160` has `validAfterTime` `2023-07-24T01:28:34Z`, `validBeforeTime` `9999-12-31T23:59:59Z`, `disabled: true`. It was already disabled before 2026-12-05 (`measure/archive/credential_rotation_20261206/inventory.md:54`).
  - The other user-managed key on `database@`, `c5eb30918249a792300af429d9a4f3a9d5612675` (`validAfterTime` `2025-05-06T15:06:24Z`), also shows `disabled: true`. Secret `ra-web-service-account-key` version 1 (created `2026-06-24T14:33:56Z`) held that key, which the PM disabled on 2026-12-08 (`credential_rotation_20261206` task 1.6). Only two Google-managed keys (`0965a3d8...`, `096bd59d...`) remain enabled on `database@`.
- [x] 1.2 Create a new key and add a new secret version if the leaked key is still enabled and referenced; otherwise record why no new key is needed. Result: not needed: key already disabled `027dd975e3d283196884a850a6cc418823d26160`; no key or secret version created (exit 0).
  - Evidence: `apps/reading-advantage/utils/storage.ts` constructs `new Storage({ projectId: 'reading-advantage' })` with Application Default Credentials only (PR #14, merge `b04bb9ad7`).
  - Checked all 21 Cloud Run services and all 5 Cloud Run jobs in project `reading-advantage` (exit 0): 0 references to `SERVICE_ACCOUNT_KEY` or `ra-web-service-account-key`. Both Cloud Build triggers (`deploy-test`, `Main`) are disabled.
  - Audit log query `protoPayload.authenticationInfo.serviceAccountKeyName:"027dd975e3d283196884a850a6cc418823d26160" AND timestamp>="2026-11-15T00:00:00Z"` returned 0 entries (exit 0). The same query for `c5eb30918249a792300af429d9a4f3a9d5612675` returned 0 entries (exit 0).
- [x] 1.3 Deploy a no-traffic revision that uses the new secret version and check it through its tag URL; otherwise record why no revision is needed. Result: not needed: key already disabled `027dd975e3d283196884a850a6cc418823d26160`; no revision deployed.
  - Evidence: serving revision `reading-advantage-web-00824-jux` in `asia-southeast1` runs as `1090865515742-compute@developer.gserviceaccount.com` and carries no `SERVICE_ACCOUNT_KEY` variable. Secret list check: `ra-web-service-account-key` count 0 (`measure/tracks/reading_phase_1_20261127/release-6-commands.md:182-190`).
- [x] 1.4 Tag the serving revision as the rollback tag `sa-rollback` and move traffic to the new revision `sa-new`; check production and roll back if checks fail. Result: not needed: key already disabled `027dd975e3d283196884a850a6cc418823d26160`; traffic unchanged on `reading-advantage-web-00824-jux` (100%).
  - Evidence: production `https://app.reading-advantage.com/` returned HTTP 307 to the locale route and HTTP 200 with `-L`. Existing tags (`mono-494c8b6`, `mono-3a13f6c`, `mono-b04bb9a`, `mono-84532ad`, `mono-a9467e8`, `mono-600be49`) are unchanged.
  - Cloud Logging check for `reading-advantage-web` (`severity>=ERROR`, `timestamp>="2026-12-15T01:04:23Z"`, 10-minute window): 0 total errors, 0 credential errors (`credential`, `PERMISSION_DENIED`, `invalid_grant`).
- [x] 1.5 Disable the old key, verify its disabled state and service logs, and close the card. Result: not needed: key already disabled `027dd975e3d283196884a850a6cc418823d26160` (`DISABLED=True` verified 2026-12-15); key not deleted; card closed.
  - Evidence: `gcloud iam service-accounts keys list --iam-account=database@reading-advantage.iam.gserviceaccount.com --project=reading-advantage --managed-by=user --format='table(name.basename(),disabled,validAfterTime)'` (exit 0) printed `True` for `027dd975e3d283196884a850a6cc418823d26160` and `True` for `c5eb30918249a792300af429d9a4f3a9d5612675`. No key or secret version was deleted.

Facts changed (for the PM): none. Key `027dd975e3d283196884a850a6cc418823d26160` was already disabled before this card. Both user-managed keys of `database@reading-advantage.iam.gserviceaccount.com` remain disabled and unreferenced.
