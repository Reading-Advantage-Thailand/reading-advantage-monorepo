# Keep the lesson address through the level test

## Phase 1

- [b] deferred:pm Task: Bring the content of `4467efab9` to `master`, after the Primary release of 31 December.
  - Run 3332: ready for the orchestrator to push. `f37ba2b35` records the reviewed move of `@reading-advantage/db/legacy-ids` from `lesson-address.ts:1` to `older-lesson-address.ts:1`. No debt entry was added or removed.
  - Pin refresh and policy v2 passed with 923 findings and no changes. The cleanup tool kept the unused trial worktree because its branch has not merged.
  - The unused trial branch `duel/d-3332-b` was `bdea915eb`.
  - `e08955cd6` merged `e2b7cbf49`. Only the generated pins conflicted. We took the master pins and refreshed them for the combined source.
  - All lesson address production files match `4467efab9`. Only the layout test fixture differs. Reading passed 2,274 tests and the type check. The six affected website suites passed 25 tests.
  - The architecture CLI passed all six tests in `reading-advantage-monorepo` on both `e08955cd6` and `e2b7cbf49`.
  - Earlier checks: Reading passed the post-build type check and UTC Jest run (2,274 passed, 15 skipped). The two architecture checks below failed before reconciliation and the named checkout test.
  - Run 3332: `68ea803fd` applied the release changes to `3f41154b4` without Git conflicts. The Jest configuration already matched.
  - Five tests failed because the master layout requires `params`. Commit `020e8722b` uses the fixture from `4467efab9^`. No assertion or production code changed in this correction.
  - The architecture suite passed 479 of 480 tests. `architecture-reconciliation-cli.test.ts:225` requires a checkout named `reading-advantage-monorepo`.
  - The Reading build and the architecture type check passed. `53bf4df44` refreshed the pins. Policy v2 reported one rename of the `@reading-advantage/db/legacy-ids` import and no additions or removals.
