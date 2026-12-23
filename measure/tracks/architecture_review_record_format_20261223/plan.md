# Plan: Architecture list: review record format

Track id: `architecture_review_record_format_20261223`. Spec: [spec.md](./spec.md). Lane: standard.

Status: starts 2026-12-23, before the Auth merge. Target: on master by 2026-12-31. Owner: Monorepo orchestrator. Requested by the PM, 2026-12-23.

Reason for the start: in the dry run of 2026-12-23, the join of Auth with My words needs 34 additions and 2 renames. Without My words, only the pin changes.

Rule: until this card is done, no script skips the gate again. A track that needs a new entry before that stops, and the Monorepo orchestrator asks the PM.

- Paths: packages/architecture-enforcement/src/v2-manifest-validation.ts, packages/architecture-enforcement/src/architecture-reconciliation.ts, packages/architecture-enforcement/src/architecture-reconciliation-cli.ts, packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json, packages/architecture-enforcement/src/__tests__/architecture-baseline-change-review.test.ts, packages/architecture-enforcement/src/__tests__/architecture-baseline-change-write.test.ts, packages/architecture-enforcement/src/__tests__/architecture-v2-route-14d.test.ts, packages/architecture-enforcement/src/__tests__/reconciliation-manifest-v2.red.test.ts, docs/architecture-enforcement.md

## Gates

- Lane standard: spec review before Red, Review A, one final acceptance.
- Review B also runs, because this gate is a control. Pass `--require review-b` to the prerequisite check.
- No Review C and no UX review: the card has no route and no screen.

## Start point and merge

- Branch: `track/architecture-review-record-20261223`. It starts at `346bb8eec` (origin/master). Work can start on 2026-12-24, before My words is merged.
- Reason: the package code is equal at `346bb8eec` and `a950b6bdf`. Only the manifest and `database.v2.json` differ.
- Worktree folder: `/var/tmp/arch-review/reading-advantage-monorepo`. One existing test needs a folder name that ends with `reading-advantage-monorepo`.
- This card does not write the list. In each merge, only the manifest can conflict.
- **My words is on master first:** merge master into this branch. Take the manifest of master complete. Refresh the pins and commit.
- **This card is on master first:** the My words branch merges master. It keeps its own manifest and list complete, refreshes the pins and commits.
- No case needs a second write of the list.
- The merge starts no app deploy, because no app depends on this package.

Pin refresh of this card: once, after the last commit that changes code or tests, and again after each merge of master. Before that refresh, `pnpm architecture:check` exits 2 on the branch. This is expected.

Pin refresh command: `pnpm architecture:pin:refresh --acknowledge`. When it exits 3, run it again.

Each test, check, install and build command runs through `~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`.

`VT` below is `CI=true pnpm --filter @reading-advantage/architecture-enforcement exec vitest run`. Test paths are relative to the package.

## Phase 1: the review record

Decisions:

- With an empty change, the tool does not read a file at the evidence path. `reviews` stays the committed value.
- The three numbers on standard error are the numbers of the change.

- [x] Task 1: Red. The tests of the record and of the write.
  - Files:
    - new `src/__tests__/architecture-baseline-change-review.test.ts`: AC-1 and AC-2. The fixture copies the committed v1 and v2 files to a temporary folder, sets `reviews` to `[]`, and adds one synthetic entry with its evidence. A guard row shows that the fixture with `reviews: []` is valid. A row changes the pins and `reviewSubjectSha256`, and the record stays valid.
    - new `src/__tests__/architecture-baseline-change-write.test.ts`: AC-4 to AC-8 and the `CLI` rows of spec 5.3. The fixture is a small git repository, made as in `createBaseFixture` of `architecture-ci-input-pin.test.ts`, with `reviews` set to `[]`. The first write brings the list of the fixture to its own sources. The second change adds one file that imports the database package. The small `packages/db` of `createV2RatchetFixture` in `architecture-v2-route-adversarial.test.ts` gives the target.
    - `src/__tests__/architecture-v2-route-14d.test.ts` and `src/__tests__/reconciliation-manifest-v2.red.test.ts`: the changes of spec 5.5.
  - Red command: `VT src/__tests__/architecture-baseline-change-review.test.ts src/__tests__/architecture-baseline-change-write.test.ts`. It exits 1. Each row of a new behavior fails on its own assertion, and no row fails on an import error. Refusal rows check the exact text of spec 5.1 and 7. The rows for two records and for the accepted status are guard rows.
  - Guard command: `VT src/__tests__/architecture-v2-route-14d.test.ts src/__tests__/reconciliation-manifest-v2.red.test.ts -t "delta_|route_fixture|binds committed lifecycle"`. It exits 0.
  - Result: Red `f8b2db89a` and `fc82c0218` (run 15768). 54 rows fail as intended, and 5 guard rows pass. The guard command and check-types exit 0.
  - Duel d-15768 was a tie with run 15769. Run 15768 is kept. The last sha of the other side is `3c083a26b`.
  - Evidence: `measure/runs/architecture_review_record_format_20261223/red-15768.log`.
- [x] Task 2: Green. The validator accepts and checks the record (spec 3 and 5.1). 154cf6576
  - Green run 15853 does Tasks 2 to 5.
  - Files: `src/v2-manifest-validation.ts`.
  - Red command: `VT src/__tests__/architecture-baseline-change-review.test.ts` exits 1 before the change.
  - Green command: the same command exits 0.
  - Result: commit 154cf6576. Red command: exit 1, 22 failed and 3 passed. Green command: exit 0, 25 of 25 (`green-15853.log`).
- [x] Task 3: Green. The preview, the write and the command use the evidence (spec 4, 5.2, 5.3 and 7). 52796f4be
  - Files: `src/architecture-reconciliation.ts`, `src/architecture-reconciliation-cli.ts`.
  - Red command: `VT src/__tests__/architecture-baseline-change-write.test.ts` exits 1 before the change.
  - Green command: `VT src/__tests__/architecture-baseline-change-write.test.ts src/__tests__/architecture-baseline-change-review.test.ts src/__tests__/architecture-review-gate.test.ts src/__tests__/architecture-v2-route-adversarial.test.ts` exits 0. `pnpm --filter @reading-advantage/architecture-enforcement check-types` and `lint` exit 0.
  - Result: commit 52796f4be; targeted tests 138 of 138. AC-9: at 59a2de53e, the diff from 346bb8eec names none of the three test files of AC-9.
- [x] Task 4: the documentation. f172be611
  - Files: `docs/architecture-enforcement.md`, section "Reconcile the v2 baselines": the seven steps of spec 4, the merge rule, the evidence place and the refusals.
  - Red command: `grep -c -- "--review-evidence" docs/architecture-enforcement.md` prints 0 before the change.
  - Green command: the same command prints 1 or more. `VT src/__tests__/architecture-ci-input-pin.test.ts -t fr6_documentation` exits 0.
  - Result: commit f172be611. The `grep` prints 3. `fr6_documentation` exits 0, with 1 passed and 19 skipped (`green-15853.log`).
- [x] Task 5: the pins and the gate of the branch. 59a2de53e
  - The pins are committed at 59a2de53e. Full suite 474 of 474 at `59a2de53e`; types, lint and both architecture checks exit 0 (run 15853, `green-15853.log`).
  - Repeat after the fix: the pins are committed at 217f0fdd8. Full suite 480 of 480; types, lint and both architecture checks exit 0 (run 15977, `green-15977.log`).
  - Repeat after the test repair and the guide (run 16073): guide `c8220de65`, pins `4f7c27edc`. The check exits 0, and the full suite passes 480 of 480.
  - Files: `src/config/analyzer-reconciliation.v2.json`, by the pin refresh command only.
  - Before the first check: `pnpm turbo run build --filter=@reading-advantage/backend --filter=@reading-advantage/knowledge-space-core`.
  - Red command: `pnpm architecture:check --skip-input-snapshot-pin --policy v2` fails before the refresh. The CLI exits 2, and the root `pnpm` script returns 1.
  - Green commands, after the refresh is committed:
    - `pnpm architecture:check --skip-input-snapshot-pin --policy v2` and `pnpm architecture:check --policy v2` exit 0.
    - `VT` with no path exits 0.
    - AC-10: `git diff --quiet 346bb8eec HEAD -- packages/architecture-enforcement/src/reconciliation-manifest.ts` exits 0.
    - AC-11: `git diff --quiet 346bb8eec HEAD -- packages/architecture-enforcement/src/config/baselines` exits 0. After a merge of master, compare with the merged master commit.
    - AC-3: for each of the three commits, copy the eight v1 and v2 files with `git show` to a new temporary folder. Call `validateAnalyzerReconciliationManifestV2Sync` with `validateCurrentState: false`. Each result is `{ valid: true }`.
  - Result: the commit sha, the exit codes, and the AC-3 output in `measure/runs/architecture_review_record_format_20261223/`.
- [x] Task 6: the real case (spec 9; AC-12 to AC-14). 0a152177f
  - Files: none in the repository. Scratch worktree `/var/tmp/arch-review-join/reading-advantage-monorepo`, detached at `42ee2f761`.
  - When `42ee2f761` is gone: join `29029c609` with `a950b6bdf` again. Take the manifest and the list files of the Auth side. Correct the conflict in `packages/db/src/__tests__/storytime-schema.test.ts`.
  - Steps: merge the head of this card, and keep the manifest of the Auth side. Install, build as in Task 5, refresh the pins and commit. Then do the steps of spec 4.
  - Owner: `primary-advantage-platform`. Rationale: "Reviewed direct import of the schema, the query builder or the test database driver. The tests and the test helper of the Primary flashcards build, fill or read an in-memory database with it. The entry of actions/flashcard.ts is a moved import line."
  - Evidence path: `packages/architecture-enforcement/src/config/reviews/architecture_review_record_format_20261223.json`. The reviewer is another model than the maker.
  - Red command, after the pin commit: `pnpm architecture:check --skip-input-snapshot-pin --policy v2` exits 1 with `additions=34, removals=0, renames=2`.
  - Green commands: the acknowledged command exits 0. After the commit, `pnpm architecture:check --policy v2` exits 0, and `VT` with no path exits 0. A read-only comparison shows AC-13.
  - Result: the request file, the evidence file, the exit codes and the AC-13 count (36 of 36) in the run folder. Nothing is pushed. Remove the worktree after the final acceptance.
  - Scratch tree of this case: `/var/tmp/duel-16019-a/reading-advantage-monorepo`.
  - Run 16019: the join and the first request. Run 16037: the request with the new rationale.
  - Run 16040: an independent reviewer accepted 36 of 36 entries.
  - Run 16045: the write, commit `b565aa7c8` in the scratch tree. The request held 34 additions, 0 removals and 2 renames.
  - AC-13 holds: 34 additions differ in the rationale only, and 2 renames are equal. The check after the commit exited 0.
  - Fixture defect of run 16045: the base fixture copied the real evidence file, so 2 rows of the write test failed. Repair: `2c37426f0` (run 16058).
  - AC-14 holds (run 16073). The scratch tree took the test repair and the guide, then refreshed the pins at `0a152177f`. The check exited 0. The full suite passed with the real evidence file in the tree: 506 of 506 tests in 42 files.
  - Evidence: `measure/runs/architecture_review_record_format_20261223/task6-16045/` and `green-16073.log`.
- [x] Task 7: reviews and final acceptance. 3b519ca66
  - Review A (run 15937) read `59a2de53e`: fail. Two blocking findings, F4 and F7. The reviewer withdrew F1. Nits: F2, F3, F5 and F6.
  - Review B (run 15938) read `59a2de53e`: pass. One nit, a repeated field in the evidence file.
  - Triage of 2026-12-23:
    - F4 is a limit with no code (spec 11, AC-16).
    - F7 and F6 get a code fix (spec 5.1 and 5.3).
    - F2 (count labels) and F5 (accepted-status fixture with its `ownerBinding` key) get a test repair.
    - F3 is corrected in Tasks 2, 4 and 5.
    - The Review B nit is accepted (spec 11).
  - Fix round:
    - Spec commit: `05995d759`.
    1. Red, run 15952.
    2. Green.
    3. Pin refresh.
    4. Task 5 again.
    5. Review A reads only the fix.
  - Fix round result:
    - Red `fa9d29ea3` (run 15952). Green `0df8c50cd` (run 15977). Pins `217f0fdd8`. Task 5 is repeated.
    - Review A round 2 (run 16014) read `217f0fdd8`: pass, 0 blocking findings.
    - Two nits. F8: the forbidden totals matched bare digits. F9: the AC-16 row checked only the outer transaction error.
    - F8 and F9 are done in `2c37426f0` (run 16058), with the fixture repair of Task 6.
  - Review A and Review B read the head of Task 5. Review B also reads the refusals of spec 7 and the limit of row 4.
  - After a fix in code or tests: refresh the pins, and repeat Task 5. Repeat Task 6 when the fix changes the preview, the write or the validator.
  - Before the final acceptance, the card itself goes onto the branch. The gate looks for it there.
  - Result: the result files in the run folder, with zero blocking findings.
  - Later rounds, after the guide text of run 16073:
    - Review A run 16014 passed at `217f0fdd8` (above).
    - Review A run 16100 failed at `c0625734a`, with F10 and F11 in the guide. Run 16105 corrected the text.
    - Review A run 16112 passed at `3b519ca66`.
    - Review B run 16101 passed at `c0625734a`.
    - The machine checks (lint, types, all tests) pass at `3b519ca66`.
    - Final acceptance run 16120 passed at `3b519ca66`: 16 of 16 criteria.
  - Evidence: `measure/runs/architecture_review_record_format_20261223/final-acceptance-3b519ca66.json`.
- [b] Task 8: merge and closeout. (deferred:primary_my_words_review_20261222)
  - The merge follows "My words" on master. Target: 2026-12-31.
  - Merge as in "Start point and merge". CI on the pull request passes.
  - Replace line 25 of `measure/tech-debt.md` with the limits of spec 11: one owner for each write, pairs by file, and the return to a v1 place. The file stays at 50 lines.
  - Give the seven steps of spec 4 and the values of Task 6 to the Auth card.
  - Result: the merge sha on master, and the line in the Auth plan.
