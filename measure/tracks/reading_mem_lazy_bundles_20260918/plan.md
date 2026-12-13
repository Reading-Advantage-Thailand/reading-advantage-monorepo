# Implementation Plan: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Spec: `spec.md`. Test strategy: `test-strategy.md`. Type: chore (classic).

All file paths are relative to `apps/reading-advantage/` unless noted. Every test and build command runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. Commit subjects end with `(track_id: reading_mem_lazy_bundles_20260918)` and stay under 100 characters. Stage exact paths only. Test file names, commands, and mutations are in `test-strategy.md`.

## Phase 1: Baseline and strategy

- [~] Task 1.1: Record the baseline before any code change
  - [x] Run the command of record from `spec.md` (build, then measure script) on the unchanged tree. Evidence: build exit 0, 2026-12-13, output folder `apps/reading-advantage/.next/bundle-baseline`.
  - [x] Write `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md`: the command, the commit sha, the duration, and raw and gzip initial JS bytes per route. Evidence: `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md`.
  - [x] If the build fails for a reason outside this track, record the exact error and the fallback used. Evidence: the build did not fail; no fallback.
  - [x] Build the unchanged tree a second time with label `bundle-baseline-2` and record the noise floor. Evidence: `baseline.md` section `## Noise floor` (1 gzip byte per route, 0 raw bytes).
  - [x] Run the script twice on one build output and record the marker-chunk bytes it reproduces. Evidence: `baseline.md` sections `## Marker chunks` and `## Per-unit markers`.
- [ ] Task 1.2: Record the test and type baselines
  - [ ] Run `pnpm --filter reading-advantage exec jest --json --outputFile=<scratch file>` through heavy-run. Read `numFailedTestSuites` and `numFailedTests`.
  - [ ] Run `pnpm --filter reading-advantage check-types 2>&1 | grep -c 'error TS'`. Run it while `.next/bundle-baseline-2` still exists.
  - [ ] Record both counts and the two commands in `baseline.md`.
- [ ] Task 1.3: Move the measure script into the app
  - [ ] Run `git mv measure/tracks/reading_mem_lazy_bundles_20260918/measure-route-js.mjs apps/reading-advantage/scripts/measure-route-js.mjs`. Update the command in `baseline.md`.
  - [ ] Add `__tests__/scripts/measure-route-js.test.ts`. It covers `entryChunks`, `routeChunks`, `lazyReport`, `markerChunks`, and `diffRows` on a fixture dist folder.
  - [ ] Run the moved script on `.next/bundle-baseline`. The nine rows must equal `baseline.md`. Run it with `--lazy`. All 18 markers must show initial 1 and whole 1.
- [ ] Task 1.4: Record the bundle analyzer baseline with no new dependency
  - [ ] Run `NEXT_DIST_DIR=.next/bundle-baseline pnpm exec next analyze --output --snapshot baseline` through heavy-run. Check `pnpm exec next analyze --help` first for the folder it writes.
  - [ ] Record the command and the output folder in `baseline.md`. If it fails, record the error and go on.
  - [ ] Confirm that `git status` shows no change in any `package.json`, in `pnpm-lock.yaml`, and in `next.config.ts`.
- [ ] Task 1.5: Set the numeric target
  - [ ] Read `baseline.md`. Review T-1 to T-4 and the growth rule in `spec.md`. They were set on 2026-12-13 from the baseline and the noise floor. Change them only with a written reason.
- [ ] Task 1.6: Write the shared Red helpers and prove the test method
  - [ ] Add `test-support/lazy-bundles/source-helpers.ts` (read a source file, strip comments, match static imports, list importers of a file). The folder is outside the Jest default `testMatch`, so Jest does not collect it.
  - [ ] Add `test-support/lazy-bundles/mock-next-dynamic.tsx`. It records each `options` object, renders `options.loading()` until the test calls `resolveAll()`, then renders the loaded default.
  - [ ] Spike: a throwaway test renders one real `next/dynamic` component under `jest.config.ts` and finds it with `findByTestId`. Record the result in the plan line. If it fails, record the reason, and use the fallback of R-4.
  - [ ] Run the full suite. It must show no new failing suite against Task 1.2.
- [ ] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md)

## Phase 2: Lazy lesson phases and games

- [ ] Task 2.1 (Red): Tests for LB-1
  - [ ] Add `lb1-static-imports.test.ts`: `lesson-progress-bar.tsx` has no import from `./phases` and no `phaseN-` import. It imports `./phases/lazy-phases`.
  - [ ] Add `lb1-loader-identity.test.ts`: with the 14 phase modules stubbed, each loader of `PHASE_LOADERS` resolves to the stub of its own phase.
  - [ ] Add `lb1-lazy-phases.test.tsx`: real `next/dynamic`, 14 phase stubs. Each `LazyPhaseN` shows `phase-skeleton` first, then `phase-N` (`findByTestId`).
  - [ ] Add `lb1-lesson-progress-bar.test.tsx`: `LessonProgressBar` with `fetch` mocked. It proves `prefetchPhase(1)` at mount, the prefetch of the resumed phase before render, and the render of the saved phase.
  - [ ] Add `lb1-phase-load-boundary.test.tsx`: a loader that rejects shows "Something went wrong" and the "Reload lesson" button.
  - [ ] Add `lb-closure-scan.test.ts` with the phase and game rules of AC-2 (b).
  - [ ] Add the 14 phases to `lb2-dynamic-options.test.tsx`: each `LazyPhaseN` has `ssr: false` and a `loading` function that renders content.
  - [ ] Confirm Red. Record the failing test names.
- [ ] Task 2.2 (Green): Lazy phases, skeleton, prefetch, and boundary
  - [ ] Extract `components/lesson/phases/phase-skeleton.tsx` from `lesson-progress-bar.tsx:619-628`. Use it in the same place.
  - [ ] Add `components/lesson/phases/lazy-phases.tsx` with `PHASE_LOADERS`, `LazyPhase1` to `LazyPhase14`, and `prefetchPhase`. Add JSDoc.
  - [ ] Change `lesson-progress-bar.tsx`: use `LazyPhaseN`, prefetch at mount, prefetch on resume, prefetch on each transition, and prefetch `currentPhase + 1` after a phase mounts.
  - [ ] Add `components/lesson/phases/phase-load-boundary.tsx` and wrap the phase content of the bar.
  - [ ] Run the LB-1 tests until Green. Run `__tests__/qa-lesson-page/` and the existing lesson tests.
- [ ] Task 2.3 (Red): Tests for LB-2
  - [ ] Add `lb2-phase10-games.test.tsx`: real `next/dynamic`, four game stubs. After a click on a game card, `game-loading` shows first, then the game stub. `handleGameComplete` fires through the stub `onComplete`.
  - [ ] Add `lb2-dynamic-options.test.tsx`: with the recording mock, the four games have `ssr: false` and a `loading` function that renders content.
  - [ ] Add the static test: `phase10-vocabulary-matching.tsx` has no static import of the four game files.
  - [ ] Confirm Red. Record the failing test names.
- [ ] Task 2.4 (Green): Make the four games lazy in `phase10-vocabulary-matching.tsx`
  - [ ] `next/dynamic` with `ssr: false` and `GameLoadingPanel`. The store and `handleGameComplete` stay as they are.
  - [ ] Run the LB-2 tests until Green. Run the existing game tests (`components/games/**/*.test.tsx`).
- [ ] Task 2.5: Check game assets
  - [ ] Confirm by grep that no game reads an asset or opens an `Audio` or `AudioContext` at module scope (R-3). Record the result in the plan line.
- [ ] Task 2.6: Phase 2 measurement against T-1
  - [ ] Run the command of record with label `bundle-phase2`. Run the script with `--assert-lazy`. It must exit 0.
  - [ ] Check T-1: `Konva` and lodash counts are 0 in the lesson initial set, and the lesson gzip bytes fall by at least 80,000. Append the numbers to `baseline.md` under `## Interim`.
  - [ ] Run the script with `--diff` against `.next/bundle-baseline`. No other route may grow beyond the noise floor.
- [ ] Task 2.7: Mutation check for Phase 2
  - [ ] Apply m1, m2, m3, m4, m8, m9, and m10 of `test-strategy.md` one at a time. Each must fail the named test. Revert each with an edit. Do not commit a mutation.
- [ ] Task: Measure - User Manual Verification 'Phase 2: Lazy lesson phases and games' (Protocol in workflow.md)

## Phase 3: Dashboard recharts, MUI Rating, lodash

- [ ] Task 3.1 (Red): Tests for LB-3
  - [ ] Add `lb3-xp-velocity-chart.test.tsx`: the real `XPVelocityWidget` in three states (empty, loading, data) with the chart module stubbed. In the data state, `xp-chart-fallback` shows first and the chart stub shows after load.
  - [ ] Add the static test: `student-xp-velocity.tsx` has no `from "recharts"`. `student-xp-velocity-chart.tsx` has it. The closure scan covers the importer rule.
  - [ ] Add the chart rows to `lb2-dynamic-options.test.tsx`: `ssr: false` and a `loading` function.
  - [ ] Confirm Red. Record the failing test names.
- [ ] Task 3.2 (Green): Split `student-xp-velocity-chart.tsx` out of `student-xp-velocity.tsx` and load it lazily
  - [ ] `next/dynamic`, `ssr: false`, 200 px fallback. Props `data` and `unitLabel`. The `Card` stays in the widget. Add JSDoc.
  - [ ] Run the LB-3 tests until Green. The empty and loading branches of the widget keep their output.
- [ ] Task 3.3 (Red): Tests for LB-4, LB-5, and LB-6
  - [ ] Edit `__test__/rating-popup-local-state.test.tsx`: mock `@mui/material/Rating` and `@mui/material/Stack` with `__esModule: true` and `default`. Keep every assertion. The edited test must fail before Task 3.4.
  - [ ] Add `lb4-lb6-static-imports.test.ts`: no bare `from "@mui/material"` in the four Rating files, `Stack` from the subpath, and no `from "lodash"` in the four lodash files.
  - [ ] Add `lb5-lodash-parity.test.ts`: the three source files use the native forms, and the native forms match lodash for `undefined`, `[]`, and a list.
  - [ ] Confirm Red. Record the failing test names.
- [ ] Task 3.4 (Green): Apply FR-4 and FR-5
  - [ ] Rating subpath imports in four files. `Stack` subpath in `rating-popup.tsx`.
  - [ ] Native `filter` and `includes` in three files. Delete the unused `lodash` import in `locales/en.ts`.
  - [ ] Run the new tests and the edited `rating-popup-local-state.test.tsx` until Green.
- [ ] Task 3.5: Full suite
  - [ ] Run the full app Jest suite and `check-types` with the Task 1.2 commands. Compare with the Task 1.2 counts. Record the result.
- [ ] Task 3.6: Phase 3 measurement against T-2
  - [ ] Run the command of record with label `bundle-phase3`. Check T-2: `recharts-wrapper` count 0 on dashboard and reports, and gzip bytes down by at least 60,000.
  - [ ] Run the script with `--diff` against `.next/bundle-baseline`. Check T-3 and T-4. Append the numbers to `baseline.md` under `## Interim`.
- [ ] Task 3.7: Mutation check for Phase 3
  - [ ] Apply m5, m6, m7, and m11 of `test-strategy.md` one at a time. Each must fail the named test. Revert each with an edit.
- [ ] Task: Measure - User Manual Verification 'Phase 3: Dashboard recharts, MUI Rating, lodash' (Protocol in workflow.md)

## Phase 4: After measurement and review

- [ ] Task 4.1: After measurement
  - [ ] Run the command of record on the final tree with label `bundle-after`. Run `--assert-lazy`, `--marker-chunks`, and `--diff` against `.next/bundle-baseline`.
  - [ ] Write `after.md` with the command, the commit, the bytes per route, the delta against `baseline.md`, and the informational chunk counts.
  - [ ] State pass or fail against T-1 to T-4 and the growth rule. If a target fails, record the cause and the decision in `after.md`.
- [ ] Task 4.2: Scope check
  - [ ] `git diff --stat <start>..HEAD` lists files only under `apps/reading-advantage/` and `measure/` (AC-6). No `package.json` and no lockfile appear.
  - [ ] `git diff <start>..HEAD` adds no line that matches `sha256|checksum|digest` (NFR-5).
- [ ] Task 4.3: Independent review
  - [ ] One fresh review subagent reads the diff, the tests, `baseline.md`, and `after.md`. Use a model other than the author model. Findings go to `plan-review.md`. Fix every Critical and High finding.
- [ ] Task 4.4: Runtime check (AC-7)
  - [ ] Start the local database (`pnpm db:start`). Run `pnpm exec tsx scripts/seed-host-proof-session.ts` from the app folder. The account is the host-proof student of `getHostProofTestCredentials()` (user `host-proof-reading-student`).
  - [ ] Start `NEXT_DIST_DIR=.next/bundle-after pnpm exec next start -p 3111`, with the env of the build. Open a lesson page in a browser with the network throttled to Slow 4G. Walk phases 1 to 14. Open each of the four games. Open the dashboard and the reports page.
  - [ ] Block one phase chunk request in the browser tools. Confirm that the boundary shows the reload button, and that a reload resumes at the saved phase. Record what the student sees during loading (R-2).
  - [ ] Stop the server. If the fixture holds no article that the lesson route opens, record that fact. Then run this check in the Phase 4 manual verification with an account that the owner names.
- [ ] Task 4.5: Closeout
  - [ ] Delete the folders `.next/bundle-*` (AGENTS.md clean-up rule). Run `check-types` before this step.
  - [ ] Mark tasks `[x]` with the commit sha. Move the board card to `[x]` with the result. Add a "facts changed" list for the PM (an empty list is valid).
- [ ] Task: Measure - User Manual Verification 'Phase 4: After measurement and review' (Protocol in workflow.md)
