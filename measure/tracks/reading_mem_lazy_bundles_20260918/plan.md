# Implementation Plan: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Spec: `spec.md`. Test strategy: `test-strategy.md`. Type: chore (classic).

All file paths are relative to `apps/reading-advantage/` unless noted. Every test and build command runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. Commit subjects end with `(track_id: reading_mem_lazy_bundles_20260918)` and stay under 100 characters. Stage exact paths only. Test file names, commands, and mutations are in `test-strategy.md`. A label is a full folder name (`bundle-baseline`, `bundle-phase2`, `bundle-after`). The build folder is `.next/<label>`.

Spec review: five rounds, final verdict PASS. Round 1 (run 10977, `claude-agent/sonnet#xhigh`, commit 2457c90): FAIL, F1 to F17, 1 Blocker and 11 Majors. Round 2 (run 10983, `openai/gpt-6.3-astra#high`, commit 820459e): FAIL, SR2-1 to SR2-17, 2 Blockers and 13 Majors. Round 3 (run 10985, same route, commit 6e03b1f): FAIL, SR3-1 to SR3-11, 3 Blockers, 6 Majors, and 2 Nits. Round 4 (run 10990, same route, commit 82ff770): FAIL, SR4-1 to SR4-3, 1 Blocker, 1 Major, and 1 Nit. Round 5 (run 10993, same route, commit 1d5df03): PASS (the gate printed `PASS: spec-review gate passed`), one nonblocking finding SR5-1 (a line reference, fixed in `7c7e80e3f`). Independence: the spec author was `claude-agent/sonnet`, so independence was weak in round 1 only. Rounds 2 to 5 used a different model. Run files: `measure/runs/reading_mem_lazy_bundles_20260918/spec-review-*.json` and `.log` (commit `c9645c73e`).

## Phase 1: Baseline and strategy [checkpoint: 89d4cb4]

- [x] Task 1.1: Record the baseline before any code change (6e03b1fb8)
  - [x] Run the command of record from `spec.md` (build, then measure script) on the unchanged tree. Evidence: build exit 0, 2026-12-13, output folder `apps/reading-advantage/.next/bundle-baseline`.
  - [x] Write `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md`: the command, the commits, the duration, and raw and gzip initial JS bytes per route. Evidence: `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md`.
  - [x] If the build fails for a reason outside this track, record the exact error. Evidence: the build did not fail.
  - [x] Build the unchanged tree a second time with label `bundle-baseline-2` and record the noise floor. Evidence: `baseline.md` section `## Noise floor` (1 gzip byte per route, 0 raw bytes).
  - [x] Run the script twice on one build output and record the marker-chunk bytes it reproduces. Evidence: `baseline.md` sections `## Marker chunks` and `## Per-unit markers`.
- [x] Task 1.2: Record the test and type baselines (3495a50d6)
  - [x] Record `git rev-parse HEAD` as the implementation start in `baseline.md` (`<start>` of AC-6). Evidence: `baseline.md` section `## Implementation start`, `32e097174`.
  - [x] Run the full suite and the type check with the commands of `test-strategy.md` section 1. Keep each exit status. Run `check-types` while `.next/bundle-baseline-2` still exists. Evidence: `jest-exit=0` (237 suites: 223 passed, 0 failed, 14 skipped; 1638 tests: 1624 passed, 0 failed, 14 skipped); `tsc-exit=0` (0 `error TS` lines).
  - [x] Write `measure/tracks/reading_mem_lazy_bundles_20260918/baseline-failures.md`: the two exit statuses, the failing suite paths, the failing test names, and the diagnostic identities. Evidence: `baseline-failures.md` (no failing suite, no failing test, no diagnostic).
- [x] Task 1.3: Test the measure script, then move it into the app (dd1745fe2)
  - [x] Add `__tests__/scripts/measure-route-js.test.ts` while the script is still in the track folder (import it by path). Cover `entryChunks`, `routeChunks`, `lazyReport`, `markerChunks`, and `diffRows` on a fixture dist folder. Evidence: `apps/reading-advantage/__tests__/scripts/measure-route-js.test.ts`, 25 tests, all green at once (a characterization test of an existing script).
  - [x] Add the negative fixtures: a missing manifest, a manifest without `entryJSFiles`, an empty `rootMainFiles`, and a missing chunk file each fail. `--assert-lazy` exits 1 when a marker is in the initial set. Evidence: four negative fixtures exit 1 through the command line; `--assert-lazy` exits 1 on a marker in the initial set and on a marker in no chunk.
  - [x] Run `git mv measure/tracks/reading_mem_lazy_bundles_20260918/measure-route-js.mjs apps/reading-advantage/scripts/measure-route-js.mjs`. Change the import path in the test. Update the command in `baseline.md`. Evidence: script now at `apps/reading-advantage/scripts/measure-route-js.mjs`; the test imports `../../scripts/measure-route-js.mjs`; `baseline.md` commands updated.
  - [x] Run the moved script on `.next/bundle-baseline`. The nine rows must equal `baseline.md`. Run it with `--lazy`. All 18 markers must show initial 1 and whole 1. Evidence: the nine rows equal `baseline.md` (31/2,092,893/615,730 down to 24/1,051,534/321,271); `--lazy` shows 18 markers, each initial 1 and whole 1; `--assert-lazy` exits 1 on the baseline build. Lint exit 0 on the new test. `check-types` exit 0, 0 `error TS`.
- [x] Task 1.4: Record the bundle analyzer baseline with no new dependency (17767ce40)
  - [x] Run `NEXT_DIST_DIR=.next/bundle-baseline pnpm exec next analyze --output --snapshot baseline` through heavy-run. Check `pnpm exec next analyze --help` first for the folder it writes. Evidence: exit 0 in 20.4 s (`--help` checked first: `--output`, `--snapshot`).
  - [x] Record the command and the output folder in `baseline.md`. If it fails, record the error and go on. Evidence: `baseline.md` section `## Bundle analyzer snapshot (Task 1.4)`; output folder `apps/reading-advantage/.next/bundle-baseline/diagnostics/analyze`.
  - [x] Confirm that `git status` shows no change in any `package.json`, in `pnpm-lock.yaml`, and in `next.config.ts`. Evidence: `git status` and `git diff --stat` show no change in any `package.json`, `pnpm-lock.yaml`, or `next.config.ts`.
- [x] Task 1.5: Set the numeric target (bdd98c29f)
  - [x] Read `baseline.md`. Review T-1 to T-4 and the growth limit in `spec.md`. They were set on 2026-12-13 from the baseline and the noise floor. Change them only with a written reason. Evidence: reviewed on 2026-12-14 against `baseline.md` and the noise floor (0 raw, 1 gzip byte per route). No change to `spec.md`. T-1 (80,000 of 615,730 gzip bytes, 12.99%) and T-2 (60,000 of 446,409, 13.4%) stay under the size of the chunks that hold the markers (146,158 and 73,558 gzip bytes). The T-3 and growth limit of 1 gzip byte equals the measured noise floor. The Task 1.4 analyzer run changed no number.
- [x] Task 1.6: Write the shared test helpers and prove the test method (setup task, not a Red task) (015a1d3b8)
  - [x] Add `test-support/lazy-bundles/source-helpers.ts` (read a source file, strip comments, match static imports, resolve a specifier, list value edges). The folder is outside the Jest default `testMatch`, so Jest does not collect it. Evidence: `apps/reading-advantage/test-support/lazy-bundles/source-helpers.ts` (`readSource`, `stripComments`, `matchImports`, `resolveSpecifier`, `listEdges`, `listValueEdges`). Jest did not collect it (suite count 238 = 237 + the measure test).
  - [x] Add `test-support/lazy-bundles/mock-next-dynamic.tsx`. It records each `options` object and renders `options.loading()` until `resolveAll()`. `resolveAll()` calls each loader and accepts a component or a module with `default`. Evidence: `apps/reading-advantage/test-support/lazy-bundles/mock-next-dynamic.tsx` (`dynamic` default, `recordedOptions`, `resetDynamic`, `resolveAll`). The spike checked a module result and a component result.
  - [x] Spike, three results in a throwaway test: a real `next/dynamic` component renders under `jest.config.ts`; a rejected `next/dynamic` loader keeps the loading component; a rejected `React.lazy` reaches an error boundary. Record the three results in the plan line. If the first fails, record the reason and use the fallback of R-4. Evidence: 2026-12-14, throwaway test, deleted. (1) TRUE: a real `next/dynamic` component (`ssr: false`) renders under `jest.config.ts`: `loading` shows first, then the resolved component after the loader settles (`next/dist/shared/lib/dynamic`, the Pages version). (2) TRUE: a rejected `next/dynamic` loader keeps the loading component after 50 ms and no error reaches an error boundary. (3) TRUE: a rejected `React.lazy` reaches an error boundary. The fallback of R-4 does not apply: the render tests use the real `next/dynamic`.
  - [x] Run the full suite. It must show no failing suite and no failing test that the baseline lists did not hold. Evidence: `jest-exit=0`: 238 suites (224 passed, 0 failed, 14 skipped), 1663 tests (1649 passed, 0 failed, 14 skipped). The baseline had 237 suites and 1638 tests, so the new suite adds 25 tests. Failing suites and tests: none, equal to `baseline-failures.md`. `tsc-exit=0`, 0 `error TS`. eslint exit 0 on the helpers and the measure test.
- [x] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md). Evidence: Phase 1 changes no behavior: a characterization test of the measure script, test-support helpers, an analyzer snapshot and targets. There is nothing to verify by hand. Full Jest 238 suites and 1663 tests with 0 failing and check-types with 0 diagnostics at 89d4cb4d5.

## Phase 2: Lazy lesson phases and games [checkpoint: bb59cbc]

Each Red task writes one group of tests. Exactly one later Green task makes that group pass, and no earlier task does. The table in `test-strategy.md` section 13 lists each group, its failing assertion, and its Green task.

- [x] Task 2.1 (Red): Tests for the lazy phase module (LB-1, group 1) — `de6e546`
  - [x] Add `lb1-loader-identity.test.ts`: loaders resolve to their own phase stubs; out-of-range prefetch loads nothing; rejected raw and safe prefetch behavior. Evidence: `apps/reading-advantage/__tests__/lazy-bundles/lb1-loader-identity.test.ts`.
  - [x] Add `lb1-lazy-phases.test.tsx`: 14 real `next/dynamic` phase stubs show the skeleton, then their phase. Evidence: `apps/reading-advantage/__tests__/lazy-bundles/lb1-lazy-phases.test.tsx`.
  - [x] Add `lb2-dynamic-options.test.tsx` for the 14 phases and their dynamic options. Evidence: `apps/reading-advantage/__tests__/lazy-bundles/lb2-dynamic-options.test.tsx`.
  - [x] Add static-import group `lazy-phases` and closure rules S1/S3. Evidence: `lb1-static-imports.test.ts`, `lb-closure-scan.test.ts`.
  - [x] Red command `pnpm --filter reading-advantage exec jest __tests__/lazy-bundles`: exit 1, 64 failed and 5 passing controls. Failures name missing `lazy-phases` or `phase-skeleton` (`Could not locate module`). Record: `measure/tracks/reading_mem_lazy_bundles_20260918/red-tests-2-1.md`.
  - [x] Temporary correct implementation passed; 18 mutations each failed a named test, none survived. Mid-red gate: `PASS: mid-red gate passed`. Route: `claude-agent/sonnet#high`, run 10996. Log: `measure/runs/reading_mem_lazy_bundles_20260918/mid-red-de6e546.log`.
  - [x] Green requirements: `phase-skeleton.tsx` exports prop-free `PhaseSkeleton` with `data-testid="phase-skeleton"` and markup from `lesson-progress-bar.tsx:619-628`. `lazy-phases.tsx` exports a plain `PHASE_LOADERS` object for keys 1–14, exactly 14 `dynamic(PHASE_LOADERS[N], { loading: PhaseSkeleton, ssr: false })` calls using the default `dynamic` import, plus `prefetchPhase(n)` and never-rejecting `tryPrefetchPhase(n)`. Out-of-range loads nothing; safe prefetch returns true on success, false with one `console.error` on failure.
- [x] Task 2.2 (Red): Tests for the bar and the boundary (LB-1, group 2) — `4050f0c`
  - [x] Add `lb1-lesson-progress-bar.test.tsx` with the cases of `test-strategy.md` section 2. The mock of `lazy-phases` holds each prefetch promise open until the test settles it, and it exports the raw `prefetchPhase` and the safe `tryPrefetchPhase`. Evidence: `apps/reading-advantage/__tests__/lazy-bundles/lb1-lesson-progress-bar.test.tsx`.
  - [x] Add `lb1-phase-load-boundary.test.tsx`: the boundary with a throwing child, the `onReload` call, and the bar with a rejecting `React.lazy` phase. Evidence: `apps/reading-advantage/__tests__/lazy-bundles/lb1-phase-load-boundary.test.tsx`.
  - [x] Add the group `lesson-progress-bar` of `lb1-static-imports.test.ts` and the rule S2 of `lb-closure-scan.test.ts`. Evidence: both test files.
  - [x] Red command (app Jest on `__tests__/lazy-bundles`) exited 1 with 90 failed and 9 passed at `1d312a3a1` (64 tests for Task 2.1; 26 for Task 2.2: 20 bar cases, 3 boundary cases, 2 static checks, S2). A temporary correct implementation passed 7 suites and 99 tests; 8 mutations each failed a named test. Two tests were corrected: skip request order, activity-log PUT, lesson PUT; the rejected-phase test uses a file-scope relative-path virtual mock. Record: `measure/tracks/reading_mem_lazy_bundles_20260918/red-tests-2-2.md`. Route: `openai/gpt-6-luna#high`, run 10998. Log: `measure/runs/reading_mem_lazy_bundles_20260918/mid-red-4050f0c.log`. Mid-red gate: `PASS: mid-red gate passed`.
- [x] Task 2.3 (Green): Skeleton and lazy phase module — `7dc0848`
  - [x] Run Task 2.1 tests: loader identity 24/24, lazy phases 16/16, dynamic options 17/17, lazy-phases static group 7/7, closure S1 and S3. Evidence: `measure/runs/reading_mem_lazy_bundles_20260918/jr-green-1d312a3.log`; lint and check-types exited 0.
  - [x] Green files: `phase-skeleton.tsx` and `lazy-phases.tsx`. Loaders use default exports without a `.then` adapter.
- [x] Task 2.4 (Green): Bar and boundary — `c6bb0f3`
  - [x] All 7 suites and 99 tests of `__tests__/lazy-bundles` pass. QA lesson page and audio-highlight tests: 18 suites, 128 tests pass. Full suite: 245 suites, 0 failed (1,762 tests: 1,748 passed, 14 skipped). Lint exited 0 (3 old warnings); check-types had 0 diagnostics. Evidence: `measure/runs/reading_mem_lazy_bundles_20260918/jr-green-ba31020.log`.
  - [x] Green files: `lesson-progress-bar.tsx` and `phase-load-boundary.tsx`. `data-testid="lesson-phase-area"` is at line 655; `PhaseLoadBoundary key={currentPhase}` is at line 668. Request ordering and observed concerns are recorded in the Green log. Independent Green route: `claude-agent/sonnet#high`, run 11004; Red used OpenAI.
- [x] Task 2.5 (Red): Tests for the games (LB-2, group 3) — `350c178`
  - [x] Add `lb2-phase10-games.test.tsx`: real `next/dynamic`, four game stubs with distinct test ids, and `fetch` fixtures for five article words, an empty history, and a successful completion. After a click, `game-loading` shows first, then only the stub of that game. `handleGameComplete` fires through the stub `onComplete`. Evidence: four game cases fail at the old source (`game-loading` does not appear before the statically imported game); the completion case passes under the temporary correct implementation. Record: `measure/tracks/reading_mem_lazy_bundles_20260918/red-tests-2-5.md`.
  - [x] Extend `lb2-dynamic-options.test.tsx` (created in Task 2.1) with the four games: `ssr: false` and a `loading` function that renders content. Evidence: at the old source the loaders record zero game `dynamic()` calls, so the `ssr: false` and `loading` cases fail.
  - [x] Add the group `phase10` of `lb1-static-imports.test.ts`, and extend `lb-closure-scan.test.ts` with the rule S4 and the known edges. Evidence: static check fails with four static game imports; S4 fails with four value edges and four dynamic edges missing; the known-edges control passes.
  - [x] Confirm Red. Record the failing test names. Evidence: Red command (app Jest on `__tests__/lazy-bundles`) exit 1, 9 failed and 101 passed (8 suites, 110 tests); the prior 99 tests and two new controls pass; a temporary correct implementation passed 8 suites and 110 tests; six mutations each failed a named test. Mid-red gate: `PASS: mid-red gate passed`. Route: `openai/gpt-6-luna#high`, run 11007. Log: `measure/runs/reading_mem_lazy_bundles_20260918/mid-red-350c178.log`.
- [x] Task 2.6 (Green): Make the four games lazy in `phase10-vocabulary-matching.tsx` — `23c6a20`
  - [x] `next/dynamic` with `ssr: false` and `GameLoadingPanel`. The store and `handleGameComplete` stay as they are. Evidence: only `phase10-vocabulary-matching.tsx` changed. Four `dynamic()` loaders with `ssr: false` and a loading panel `GameLoadingPanel` (`data-testid="game-loading"`, `bg-slate-950` panel, `animate-spin` child; the classes are the choice of Green, the Red record did not give them) at line 28. Named export adapters: `m.WizardZombieGame`, `m.RuneMatchGame`, `m.DragonFlightGame`, and `m.GameContainer` (Magic Defense, aliased `MagicDefenseGame`). No default-export adapter was needed. The only behavior change: each game shows the loading panel until its bundle arrives. `ssr: false` is harmless, because the file is `"use client"` and the games render in a portal.
  - [x] Run the tests of Task 2.5 until Green. Run the existing game tests (`components/games/**/*.test.tsx`) and `__tests__/host-proof-game-client.test.tsx`. Evidence: `lazy-bundles` 8 suites, 110 tests, 0 failed. Full suite 246 suites (232 passed, 14 skipped), 1773 tests (1759 passed, 14 skipped), 0 failed. Lint exit 0 (5 old warnings: 4 `no-explicit-any`, 1 `exhaustive-deps`; none added). `check-types` exit 0. Route: `claude-agent/sonnet#high`, run 11011. Log: `measure/runs/reading_mem_lazy_bundles_20260918/jr-green-182fb3a.log`.
- [x] Task 2.7: Check game assets — `2b34371`
  - [x] Confirm by grep that no game reads an asset or opens an `Audio` or `AudioContext` at module scope (R-3). Record the result in the plan line. Evidence: `measure/tracks/reading_mem_lazy_bundles_20260918/game-assets.md`. No module-scope asset read, `Audio`, or `AudioContext` in the four games or their imports. All loads run in `useEffect` or an event callback. Each game starts its image loads one chunk fetch later (a chunk then image waterfall; Low, finding F-2.7-2 for the review task). No code change.
- [x] Task 2.8: Phase 2 measurement against T-1 — `d81df66`
  - [x] Run the command of record with label `bundle-phase2`. Run `node scripts/measure-route-js.mjs .next/bundle-phase2 --assert-lazy`. It must exit 0. Evidence: build exit 0 (about 33 s); `--assert-lazy` exit 0, all 18 markers initial 0 and whole 1. `after.md` section `## Phase 2`.
  - [x] Check T-1: `Konva` and lodash counts are 0 in the lesson initial set, and the lesson gzip bytes fall by at least 80,000. Evidence: `Konva` 0, lodash 0; lesson gzip 615,730 to 320,277, down 295,453. T-1 PASS.
  - [x] Run `node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/bundle-phase2`. Check the growth limit of the spec (1 gzip byte) on the six T-3 routes, on `dashboard`, and on `reports`. Append the numbers to `baseline.md` under `## Interim`. Evidence: all eight routes shrank (-991 to -1,987 gzip bytes); no growth. `baseline.md` section `## Interim`.
- [x] Task 2.9: Mutation check for Phase 2 — `5dcebea`
  - [x] Apply m1, m2, m3, m4, m8, m9, m10, and m12 of `test-strategy.md` one at a time. Each must fail the named test. Revert each with an edit. Do not commit a mutation. Evidence: `measure/tracks/reading_mem_lazy_bundles_20260918/mutations-phase2.md`. 8 of 8 mutations caught (9 runs: m8 in two variants), 0 survived. Each file restored with `git checkout --`; no product file changed.
- [x] Task: Measure - User Manual Verification 'Phase 2: Lazy lesson phases and games' (Protocol in workflow.md). Evidence: Phase 2 measured at d81df667e: lesson route gzip 615,730 to 320,277 (-295,453, -48%), T-1 pass, no route grew, 18 markers initial 0, 8 of 8 mutations caught. A real look at the lazy phases and games needs the runtime script of Task 3.8 and the manual verification of Phase 4 (Task 4.4): covered there, not here.

## Phase 3: Dashboard recharts, MUI Rating, lodash

- [~] Task 3.1 (Red): Tests for LB-3
  - [ ] Add `lb3-xp-velocity-chart.test.tsx`: the real `XPVelocityWidget` in three states (empty, loading, data) with the chart module stubbed. In the data state, `xp-chart-fallback` shows first with a height of 200 px and an `animate-pulse` element, and the chart stub shows after load. The empty and loading states may pass before Green.
  - [ ] Extend `lb-closure-scan.test.ts` with rule S5. Extend `lb2-dynamic-options.test.tsx` with the chart: `ssr: false` and a `loading` function that renders content.
  - [ ] Confirm Red. Record the failing test names.
- [ ] Task 3.2 (Green): Split `student-xp-velocity-chart.tsx` out of `student-xp-velocity.tsx` and load it lazily
  - [ ] `next/dynamic`, `ssr: false`, fallback with a `Skeleton` of 200 px. Props `data` and `unitLabel`. The `Card` stays in the widget. Add JSDoc.
  - [ ] Run the tests of Task 3.1 until Green. The empty and loading branches of the widget keep their output.
- [ ] Task 3.3 (Red): Tests for LB-4, LB-5, and LB-6
  - [ ] Edit `__test__/rating-popup-local-state.test.tsx`: mock `@mui/material/Rating` and `@mui/material/Stack` with `__esModule: true` and `default`. Keep every assertion. The edited test is green before and after Task 3.4. It is not the Red test.
  - [ ] Add `lb4-lb6-static-imports.test.ts`: no bare `from "@mui/material"` in the four Rating files, `Stack` from the subpath, and no `from "lodash"` in the four lodash files. This test is the Red test for LB-4 and LB-6.
  - [ ] Add `lb5-lodash-parity.test.ts`: the three files use `(x ?? []).filter(`, phase 4 uses `(x ?? []).includes(`, and the native forms match lodash for `undefined`, `[]`, and a list.
  - [ ] Confirm Red. Record the failing test names.
- [ ] Task 3.4 (Green): Apply FR-4 and FR-5
  - [ ] Rating subpath imports in four files. `Stack` subpath in `rating-popup.tsx`.
  - [ ] Native `filter` in three files and native `includes` in phase 4. Type the callbacks as `Sentence & { update_score?: boolean }` and `Vocabulary & { update_score?: boolean }` (FR-5, type probe). Delete the unused `lodash` import in `locales/en.ts`.
  - [ ] Run the new tests and the edited `rating-popup-local-state.test.tsx` until Green.
- [ ] Task 3.5: Full suite
  - [ ] Run the full app Jest suite and `check-types` with the commands of `test-strategy.md` section 1. Compare the failing suite paths, the failing test names, and the diagnostic identities with `baseline-failures.md`. Record the result.
- [ ] Task 3.6: Phase 3 measurement against T-2
  - [ ] Run the command of record with label `bundle-phase3`. Check T-2: `recharts-wrapper` count 0 on dashboard and reports, and gzip bytes down by at least 60,000 on both.
  - [ ] Run `node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/bundle-phase3`. Check T-1 again, and check the six T-3 routes against the growth limit. Append the numbers to `baseline.md` under `## Interim`.
- [ ] Task 3.7: Mutation check for Phase 3
  - [ ] Apply m5, m6, m7, and m11 of `test-strategy.md` one at a time. Each must fail the named test. Revert each with an edit.
- [ ] Task 3.8 (Green): Write the runtime check script and run it once
  - [ ] Write `scripts/lazy-bundles-runtime-check.mjs` with the cases R1 to R5, the isolation check, the route rule, and the `POST` rule of `test-strategy.md` section 11. Follow the request sequence of each case. R4 sends no setup `POST`. It imports `chromium` from `@playwright/test`, and the markers and `wholeBuildChunks` from `scripts/measure-route-js.mjs`.
  - [ ] Run fixture steps 1 to 10 of section 11 on the build `bundle-phase3`. The script must exit 0. Fix the script until it does.
  - [ ] Stop the server by its shell id. Run `docker rm -f ra-lazy-demo-db`. Do not delete a build folder.
- [ ] Task: Measure - User Manual Verification 'Phase 3: Dashboard recharts, MUI Rating, lodash' (Protocol in workflow.md)

## Phase 4: After measurement and review

The order is fixed: review first, then the final measurement, scope check, and runtime check. If Task 4.1 or a later task changes code, repeat Tasks 3.5, 4.2, 4.3, and 4.4 on the final tree. An old build or an old scope check is not evidence.

- [ ] Task 4.1: Independent review
  - [ ] One fresh review subagent reads the diff, the tests, the runtime script of Task 3.8, `baseline.md`, and the interim numbers. Use a model other than the author model. Findings go to `plan-review.md`. Fix every Critical and High finding.
- [ ] Task 4.2: After measurement
  - [ ] Run the command of record on the final tree with label `bundle-after`. Run `--assert-lazy`, `--marker-chunks`, and `node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/bundle-after`.
  - [ ] Build the same tree again with label `bundle-after-2`. Run `node scripts/measure-route-js.mjs .next/bundle-after --diff .next/bundle-after-2`. Record the result as T-4 (report only).
  - [ ] Write `after.md` with the command, the commits, the bytes per route, the delta against `baseline.md`, the second diff, and the informational chunk counts.
  - [ ] State pass or fail against T-1 to T-3 and the growth limit. If a target fails, record the chunk-level cause in `after.md`. A failed build keeps this task open.
- [ ] Task 4.3: Scope check
  - [ ] `git diff --stat <start>..HEAD` lists files only under `apps/reading-advantage/` and `measure/` (AC-6). No `package.json` and no lockfile appear.
  - [ ] `git diff <start>..HEAD` adds no line that matches `sha256|checksum|digest` (NFR-5).
- [ ] Task 4.4: Runtime check (AC-7), execution only
  - [ ] Write no code in this task. Run fixture steps 1 to 10 of `test-strategy.md` section 11 on the build `bundle-after`. The script must exit 0. Record the one-line result of each case in `after.md`.
  - [ ] If the script fails, the cause is a code or script defect. Fix it in a separate commit, and repeat Tasks 3.5, 4.2, 4.3, and 4.4.
  - [ ] Verify `after.md` after all measurements. It must hold the command, the commits, the nine route rows, the delta, and the second diff. It must also hold the informational counts, a pass or fail line for T-1 to T-3, and the five runtime lines.
  - [ ] Leave the database container and the server running for the manual verification. Do not delete any build folder in this task.
- [ ] Task: Measure - User Manual Verification 'Phase 4: After measurement and review' (Protocol in workflow.md). The manual verifier opens `http://localhost:3111` with the login `demo-student-a1` and the password `demo123`. The verifier throttles the network to Slow 4G, walks the lesson, opens each game, and writes what the student sees while a chunk loads (R-2). The look is not a gate.
- [ ] Task 4.5: Cleanup after the manual verification
  - [ ] Run this task only after the manual verification line above is `[x]`.
  - [ ] Stop the `next start` shell by its shell id. Run `docker rm -f ra-lazy-demo-db`.
  - [ ] Delete the folders `.next/bundle-*` (AGENTS.md clean-up rule). Run `pnpm exec next typegen` without `NEXT_DIST_DIR`. Confirm that `next-env.d.ts` no longer names a `bundle-*` folder.
- [ ] Task 4.6: Closeout
  - [ ] Run this task only after Task 4.5 is done.
  - [ ] Mark tasks `[x]` with the commit sha. Move the board card to `[x]` with the result. Add a "facts changed" list for the PM (an empty list is valid).
