# Plan — GCR containers-only cleanup (light card)

Light card, created 2026-11-30, started 2026-12-13 (PM board check). Phase 1 starts with the read-only inventory. Deletions stay behind the later tasks.

Note 2026-12-13: The Reading P4.8 review deploy happened. The review deploy ran on 2026-12-02 (`reading-advantage-review-00003-425`). Task P4.8 passed and the track `reading_standard_base_20261126` is archived (`measure/archive/reading_standard_base_20261126/phase-p4-verification.md`). The deletion task is not blocked by P4.8.

PM decision 2026-11-30 05:00 supersedes the earlier default. No whole-bucket deletion: the legacy GCR bucket also holds about 55.7 GB of publicly served live content. This card covers only `containers/images/` build leftovers in the legacy Container Registry bucket. The named scope sits inside Daniel's existing approval (Task aEE4V3pDNXpXYlJfdmhjWA, "Yes. Delete and fix settings"); no new approval is needed. www stays as-is (p95 1.57x, no retry). No spec, review, or phase gates. No cloud calls, deletions, or public claims while queued.

## Phase 1

- [x] Inventory every kept image digest for every kept Cloud Run revision and job, plus Cloud Build config and deploy scripts. Write the inventory to evidence.
  - Evidence: commit `3260ec727`, `measure/tracks/gcr_containers_cleanup_20261130/evidence/inventory.md`: 25 services, 7 jobs, 123 kept revisions, 114 distinct digests, Artifact Registry only, no `gcr.io/<project>` reference. Gap for task 2: the two `reading-advantage` triggers name `web/cloudbuild.yaml`, which is not in the repository.
- [x] List and verify exact unreferenced candidates only under `containers/images/`; skip ambiguous references and fail closed. Write the candidate list and reference checks to evidence.
  - Evidence: commit `bfa904ed2`, `evidence/candidates.md` and `evidence/candidates-objects.tsv`: 3338 objects, 344,903,621,039 bytes, all SAFE TO DELETE (no registry serves them, no consumer, no write since 2025-04-10, both disabled triggers read).
- [x] Record before bytes for the scoped prefix and confirm no concurrent infrastructure change.
  - Evidence: commit `bfa904ed2`, `evidence/before-bytes.md`: scoped prefix 344,903,621,039 bytes and 3,338 objects; whole bucket 400,783,437,162 bytes and 63,847 objects (2026-12-13 15:04Z); 6 deploys at 14:03Z to 14:15Z after push `41dc088cc`; no build running.
- [x] Delete only verified unreferenced `containers/images/` objects, only after the Reading P4.8 review deploy; never touch any other path.
  - Evidence: commit `4e1546a75`, `evidence/after-bytes.md`: 3338 objects, 344903621039 bytes deleted (2026-12-13T15:26Z to 16:03Z, exit 0, no error line), 7-day soft delete. The prefix holds 0 live objects and 3338 soft-deleted objects. The bucket holds 60509 live objects and 55,879,816,123 bytes (the other prefixes, unchanged). A public `images/` sample returns HTTP 200.
- [x] Record after bytes, write the evidence set, and close the card.
  - Evidence: commit `4e1546a75`, `evidence/after-bytes.md` (preconditions, dry-run note, delete, after counts, recovery command, billing note).

Note 2026-12-13: The saving of the 344.9 GB is computed after 2026-12-20, when the 7-day soft delete ends. Billed bytes of the bucket fall only after that date.

Security note 2026-12-13: a config blob under `containers/images/` held a SERVICE_ACCOUNT_KEY value for project reading-advantage; the PM must decide the key rotation (not part of this card); objects stay recoverable until the soft delete ends.
