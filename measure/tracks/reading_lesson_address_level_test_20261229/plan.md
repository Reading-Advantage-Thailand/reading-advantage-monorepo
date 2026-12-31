# Keep the lesson address through the level test

## Phase 1

- [b] deferred:pm Task: Bring the content of `4467efab9` to `master`, after the Primary release of 31 December.
  - Reading passed the post-build type check and UTC Jest run (2,274 passed, 15 skipped). The two architecture checks below block the merge.
  - Run 3332: `68ea803fd` applied the release changes to `3f41154b4` without Git conflicts. The Jest configuration already matched.
  - Five tests failed because the master layout requires `params`. Commit `020e8722b` uses the fixture from `4467efab9^`. No assertion or production code changed in this correction.
  - The architecture suite passed 479 of 480 tests. `architecture-reconciliation-cli.test.ts:225` requires a checkout named `reading-advantage-monorepo`.
  - The Reading build and the architecture type check passed. `53bf4df44` refreshed the pins. Policy v2 reported one rename of the `@reading-advantage/db/legacy-ids` import and no additions or removals.
