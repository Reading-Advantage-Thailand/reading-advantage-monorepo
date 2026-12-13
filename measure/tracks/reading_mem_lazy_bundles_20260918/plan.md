# Implementation Plan: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Spec: `spec.md`. Test strategy: `test-strategy.md`. Type: chore (classic).

All file paths are relative to `apps/reading-advantage/` unless noted. Every test and build command runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. Commit subjects end with `(track_id: reading_mem_lazy_bundles_20260918)` and stay under 100 characters. Stage exact paths only.

## Phase 1: Baseline and strategy

- [~] Task 1.1: Record the baseline before any code change
  - [x] Run the command of record from `spec.md` (build, then measure script) on the unchanged tree. Evidence: build exit 0, 2026-12-13, output folder `apps/reading-advantage/.next/bundle-baseline`.
  - [x] Write `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md`: the command, the commit sha, the duration, and raw and gzip initial JS bytes per route. Evidence: `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md`.
  - [x] If the build fails for a reason outside this track, record the exact error and the fallback used. Evidence: the build did not fail; no fallback.
- [ ] Task 1.2: Record the test and type baselines
  - [ ] Run the full app Jest suite and `check-types`. Record the failing suite count and the tsc error count in `baseline.md`.
- [ ] Task 1.3: Move the measure script into the app
  - [ ] Copy `measure/tracks/reading_mem_lazy_bundles_20260918/measure-route-js.mjs` to `scripts/measure-route-js.mjs` and add a Jest test for its parsing of a fixture manifest.
  - [ ] Run the copy on `.next/bundle-baseline`. The numbers must equal `baseline.md`.
- [ ] Task 1.4: Add the bundle analyzer behind an env flag
  - [ ] Add `@next/bundle-analyzer` as a `devDependency` of this app. Wrap `next.config.ts` only when `ANALYZE=true`. The lockfile changes.
  - [ ] Run `ANALYZE=true next build --webpack` once. Record the result in `baseline.md`. If it fails, record the error and go on.
- [ ] Task 1.5: Set the numeric target
  - [ ] Read `baseline.md`. Review the numeric `## Target` (T-1 to T-4) in `spec.md`, which was set on 2026-12-13 from the baseline. Change it only with a written reason.
- [ ] Task 1.6: Write the shared Red helpers
  - [ ] Add `__tests__/lazy-bundles/source-helpers.ts` (read a source file, strip comments, match static imports) and the `next/dynamic` mock helper.
- [ ] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md)

## Phase 2: Lazy lesson phases and games

- [ ] Task 2.1 (Red): Tests for LB-1
  - [ ] Static test: `lesson-progress-bar.tsx` has no import from `./phases` and no `phaseN-` file import.
  - [ ] Render test: with `next/dynamic` mocked, each of the 14 phases shows its fallback, then the component.
  - [ ] Confirm Red. Record the failures.
- [ ] Task 2.2 (Green): Add `components/lesson/phases/lazy-phases.ts` and use it in `lesson-progress-bar.tsx`
  - [ ] Phase 1 to 14: `next/dynamic` with a skeleton `loading` fallback. `ssr` stays true.
  - [ ] Run the LB-1 tests until Green. Run the existing lesson tests (`__tests__/qa-lesson-page/`).
- [ ] Task 2.3 (Red): Tests for LB-2
  - [ ] Static test: `phase10-vocabulary-matching.tsx` has no static import of the four game files.
  - [ ] Render test: each game shows the loading panel, then the game, after a click on its card.
  - [ ] Confirm Red. Record the failures.
- [ ] Task 2.4 (Green): Make the four games lazy in `phase10-vocabulary-matching.tsx`
  - [ ] `next/dynamic` with `ssr: false` and a loading panel. The store and `handleGameComplete` stay as they are.
  - [ ] Run the LB-2 tests until Green. Run the existing game tests (`components/games/**/*.test.tsx`).
- [ ] Task 2.5: Check game assets
  - [ ] Confirm by grep that no game reads an asset or opens an `Audio` or `AudioContext` at module scope (R-3). Record the result in the plan line.
- [ ] Task 2.6: Phase 2 measurement
  - [ ] Run the command of record. Append the lesson route bytes to `baseline.md` under `## Interim`. The lesson route must not rise.
- [ ] Task: Measure - User Manual Verification 'Phase 2: Lazy lesson phases and games' (Protocol in workflow.md)

## Phase 3: Dashboard recharts, MUI Rating, lodash

- [ ] Task 3.1 (Red): Tests for LB-3
  - [ ] Static test: neither `student-dashboard-content.tsx` nor `student-xp-velocity.tsx` imports `recharts`.
  - [ ] Render test: the widget shows the 200 px fallback, then the chart, with `next/dynamic` mocked. The empty-data and loading branches stay as they are (`__test__/broken-ux-behavior.test.tsx` stays green).
  - [ ] Confirm Red. Record the failures.
- [ ] Task 3.2 (Green): Split `student-xp-velocity-chart.tsx` out of `student-xp-velocity.tsx` and load it lazily
  - [ ] `next/dynamic`, `ssr: false`, fixed-height fallback.
  - [ ] Run the LB-3 tests until Green.
- [ ] Task 3.3 (Red): Tests for LB-4 and LB-5 and LB-6
  - [ ] Static test per file: no bare `from "@mui/material"` in the four Rating files; no `from "lodash"` in `phase4-vocabulary-collection.tsx`, `manage-tab.tsx`, `tab-manage.tsx`, `locales/en.ts`.
  - [ ] Behavior test: the `filter` and `includes` replacements keep the lodash result for `undefined`, empty, and normal lists.
  - [ ] Confirm Red. Record the failures.
- [ ] Task 3.4 (Green): Apply FR-4 and FR-5
  - [ ] Rating subpath imports in four files; `Stack` subpath in `rating-popup.tsx`.
  - [ ] Native `filter` and `includes` in three files; delete the unused `lodash` import in `locales/en.ts`.
  - [ ] Run the new tests and the existing `rating-popup-local-state.test.tsx` until Green.
- [ ] Task 3.5: Full suite
  - [ ] Run the full app Jest suite and `check-types`. Compare with the Task 1.2 counts. Record the result.
- [ ] Task: Measure - User Manual Verification 'Phase 3: Dashboard recharts, MUI Rating, lodash' (Protocol in workflow.md)

## Phase 4: After measurement and review

- [ ] Task 4.1: After measurement
  - [ ] Run the command of record on the final tree. Write `after.md` with the command, the commit sha, and the bytes per route. Add the delta against `baseline.md`.
  - [ ] State pass or fail against the target in `spec.md`. If the target fails, record the cause and the decision in `after.md`.
- [ ] Task 4.2: Scope and hash check
  - [ ] `git diff --stat <start>..HEAD` lists only `apps/reading-advantage/`, `measure/`, and `pnpm-lock.yaml` (AC-6). No new hash field exists in any artifact.
- [ ] Task 4.3: Independent review
  - [ ] One fresh review subagent reads the diff, the tests, `baseline.md`, and `after.md`. Findings go to `plan-review.md`. Fix every Critical and High finding.
- [ ] Task 4.4: Manual check
  - [ ] Open the lesson on a throttled network. Walk phases 1 to 14. Open each of the four games. Open the dashboard and the reports page. Record what the student sees during loading (R-2).
- [ ] Task 4.5: Closeout
  - [ ] Mark tasks `[x]` with the commit sha. Move the board card to `[x]` with the result. Add a "facts changed" list for the PM (an empty list is valid).
- [ ] Task: Measure - User Manual Verification 'Phase 4: After measurement and review' (Protocol in workflow.md)
