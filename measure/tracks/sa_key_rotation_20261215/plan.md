# Plan — Service account key rotation (light card)

Light card, created 2026-12-15 (PM decision). The GCR cleanup card `gcr_containers_cleanup_20261130` deleted a config blob under `containers/images/` that held a `SERVICE_ACCOUNT_KEY` value. The soft-deleted objects stay recoverable until about 2026-12-20.

Rules: No secret value goes into the repository, a log, or a report. No key or secret version is deleted. Only disable the old key. The PM approved the deploy and traffic move (decision 2026-12-15 07:45).

Gates: Light card. No spec, no review, no phase gates.

## Phase 1

- [~] 1.1 Identify the leaked key (private_key_id, client_email, project_id) from the soft-deleted GCR config blob and check its state with `gcloud iam service-accounts keys list`.
- [ ] 1.2 Create a new key and add a new secret version if the leaked key is still enabled and referenced; otherwise record why no new key is needed.
- [ ] 1.3 Deploy a no-traffic revision that uses the new secret version and check it through its tag URL; otherwise record why no revision is needed.
- [ ] 1.4 Tag the serving revision as the rollback tag `sa-rollback` and move traffic to the new revision `sa-new`; check production and roll back if checks fail.
- [ ] 1.5 Disable the old key, verify its disabled state and service logs, and close the card.
