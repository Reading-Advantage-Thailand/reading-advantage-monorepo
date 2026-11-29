# Plan — GCR containers-only cleanup (light card)

QUEUED light card, created 2026-11-30. Trigger: after Reading P4.8 review deploy. Not In progress.

PM decision 2026-11-30 05:00 supersedes the earlier default. No whole-bucket deletion: the legacy GCR bucket also holds about 55.7 GB of publicly served live content. This card covers only `containers/images/` build leftovers in the legacy Container Registry bucket. The named scope sits inside Daniel's existing approval (Task aEE4V3pDNXpXYlJfdmhjWA, "Yes. Delete and fix settings"); no new approval is needed. www stays as-is (p95 1.57x, no retry). No spec, review, or phase gates. No cloud calls, deletions, or public claims while queued.

## Phase 1

- [ ] Inventory every kept image digest for every kept Cloud Run revision and job, plus Cloud Build config and deploy scripts. Write the inventory to evidence.
- [ ] List and verify exact unreferenced candidates only under `containers/images/`; skip ambiguous references and fail closed. Write the candidate list and reference checks to evidence.
- [ ] Record before bytes for the scoped prefix and confirm no concurrent infrastructure change.
- [ ] Delete only verified unreferenced `containers/images/` objects, only after the Reading P4.8 review deploy; never touch any other path.
- [ ] Record after bytes, write the evidence set, and close the card.
