# Plan — GCR containers-only cleanup (light card)

Light card, created 2026-11-30, started 2026-12-13 (PM board check). Phase 1 starts with the read-only inventory. Deletions stay behind the later tasks.

Note 2026-12-13: The Reading P4.8 review deploy happened. The review deploy ran on 2026-12-02 (`reading-advantage-review-00003-425`). Task P4.8 passed and the track `reading_standard_base_20261126` is archived (`measure/archive/reading_standard_base_20261126/phase-p4-verification.md`). The deletion task is not blocked by P4.8.

PM decision 2026-11-30 05:00 supersedes the earlier default. No whole-bucket deletion: the legacy GCR bucket also holds about 55.7 GB of publicly served live content. This card covers only `containers/images/` build leftovers in the legacy Container Registry bucket. The named scope sits inside Daniel's existing approval (Task aEE4V3pDNXpXYlJfdmhjWA, "Yes. Delete and fix settings"); no new approval is needed. www stays as-is (p95 1.57x, no retry). No spec, review, or phase gates. No cloud calls, deletions, or public claims while queued.

## Phase 1

- [x] Inventory every kept image digest for every kept Cloud Run revision and job, plus Cloud Build config and deploy scripts. Write the inventory to evidence.
  - Evidence: commit `3260ec727`, `measure/tracks/gcr_containers_cleanup_20261130/evidence/inventory.md`: 25 services, 7 jobs, 123 kept revisions, 114 distinct digests, Artifact Registry only, no `gcr.io/<project>` reference. Gap for task 2: the two `reading-advantage` triggers name `web/cloudbuild.yaml`, which is not in the repository.
- [~] List and verify exact unreferenced candidates only under `containers/images/`; skip ambiguous references and fail closed. Write the candidate list and reference checks to evidence.
- [ ] Record before bytes for the scoped prefix and confirm no concurrent infrastructure change.
- [ ] Delete only verified unreferenced `containers/images/` objects, only after the Reading P4.8 review deploy; never touch any other path.
- [ ] Record after bytes, write the evidence set, and close the card.
