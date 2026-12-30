# Sales release of 31 December (light card)

## Phase 1

- [x] F1: the release archive matches the uploaded tree.
  - Evidence: commit e84310bbc; `scripts/sales-release-source.test.ts` passes; local `gcloud meta list-files-for-upload` on the archive gave the same 76941 files, and the manifest check passed on them.
- [x] F2: the traffic source holds the approval record.
  - Evidence: commit e84310bbc; case S-31 passes; local upload list and traffic source check on a subset of the commit passed; one Measure file is in the upload.
- [x] F3: the traffic build checks both tagged revisions before writes.
  - Evidence: commit e84310bbc; `scripts/capture-sales-cloud-run-tag.test.ts` passes (10 cases, local `gcloud` substitute).
- [x] F4: the release logs hold no private input.
  - Evidence: commit e84310bbc; `scripts/sales-release-safety.real-db.test.ts`, local PostgreSQL 18.
- [x] F5: each runtime grant change is atomic.
  - Evidence: commit e84310bbc; the same database test, one failure case for each grant file.
- [x] F6: the runtime probe leaves shared curriculum unchanged.
  - Evidence: commit e84310bbc; the same database test and `scripts/sales-runtime-contract.real-db.test.ts`.
- [x] Checks of the branch in the local heavy queue (Sales build, lint, types, tests, PostgreSQL 16, architecture boundary).
  - Evidence: all steps passed at 754ea061d on 30 December, the architecture boundary after a pin refresh.
  - The release moved to 2 January. Card `sales_release_2_january_20261230` holds the open steps.
