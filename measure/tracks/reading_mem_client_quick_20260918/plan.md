# Implementation Plan: Memory — Client Quick Wins

Status: shelved, not done (PM 2026-11-27)

Track ID: `reading_mem_client_quick_20260918`. Spec: `spec.md`. Type: chore (classic).

All file paths are relative to `apps/reading-advantage/` unless noted.

## Phase 1: Red

- [ ] Task: Write failing tests
  - [ ] Test audio cleanup releases `src` and drops the cache-buster (FR-1, FR-2).
  - [ ] Test the AudioContext closes on unmount (FR-3).
  - [ ] Test the game store resets on unmount (FR-5).
  - [ ] Confirm Red. Record the failures.

## Phase 2: Green

- [ ] Task: Apply FR-1 and FR-2 in `phase3-first-reading.tsx` and `phase5-deep-reading.tsx`.
- [ ] Task: Apply FR-3 and FR-4 in `hooks/useSound.ts`.
- [ ] Task: Apply FR-5 in `store/useGameStore.ts` and `phase10-vocabulary-matching.tsx`.
- [ ] Task: Run the new tests until green; run the app Jest suite and `check-types` (known baselines: 2 failing suites, 8 tsc errors). Record the results.

## Phase 3: Commit and closeout

- [b] deferred:pm Merge `perf/reading-client-memory-20261231` at `f2b8640e2` after the lesson address changes.
  - Run 3332: ready for the orchestrator to push. Pin refresh and policy v2 passed after the reviewed rename at `f37ba2b35`. The cleanup tool kept the unused trial worktree because its branch has not merged.
  - The unused trial branch `duel/d-3332-b` was `bdea915eb`.
  - After the master merge at `e08955cd6`, Reading passed 2,274 tests and the type check. The six affected website suites passed 25 tests.
  - The architecture CLI passed all six tests in `reading-advantage-monorepo` on both `e08955cd6` and `e2b7cbf49`.
  - Earlier checks: Reading passed the post-build type check and UTC Jest run (2,274 passed, 15 skipped). The two architecture checks below failed before reconciliation and the named checkout test.
  - Run 3332: `072cb8f56` merged the reviewed branch without conflicts. The merge and the reviewed branch have identical patches.
  - ESLint found no errors and 22 warnings in the combined changes. The architecture suite failed its checkout name assertion at `architecture-reconciliation-cli.test.ts:225`.
  - The Reading build and the architecture type check passed. Policy v2 requires a baseline update for one import rename after the pin refresh at `53bf4df44`.

- [ ] Task: Commit and record
  - [ ] Commit subject (under 100 chars): `perf(reading): release audio buffers and reset game memory (track_id: reading_mem_client_quick_20260918)`
  - [ ] Attach the task summary with `git notes add`.
  - [ ] Mark all tasks `[x]` with the 7-char commit SHA in this plan; commit the plan update as `chore(measure): mark client memory track tasks complete`.
