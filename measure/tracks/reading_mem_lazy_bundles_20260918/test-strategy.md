# Test strategy: Memory — Lazy Lesson Bundles

> **Track:** `reading_mem_lazy_bundles_20260918` · **Spec:** [spec.md](./spec.md) · **Plan:** [plan.md](./plan.md)
> **Written:** 2026-12-13, revised after the spec review. Chore track, classic spec. App: `apps/reading-advantage`.
> **No hash, no checksum, no manifest.** The track adds none (AGENTS.md, Hashing and Provenance Policy). Git commit identity is the only provenance. The measure script reads byte sizes and marker strings only.

## 1. Rules

- Every test and build command runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. A wrapper stop is not a test result.
- The app test runner is Jest (`apps/reading-advantage/jest.config.ts`, `testEnvironment: "jsdom"`, `next/jest`). The board text names Vitest, but this app uses Jest.
- `jest.config.ts` sets no `testMatch`. The Jest default collects every file under `__tests__/` and every `*.test.*` file. So helpers live in `test-support/lazy-bundles/`, and Jest does not collect them.
- Inner loops run only the new files, for example `pnpm --filter reading-advantage exec jest __tests__/lazy-bundles`. Gates run the full app suite.
- Full suite command: `pnpm --filter reading-advantage exec jest --json --outputFile=<scratch file>`. Read `numFailedTestSuites` and `numFailedTests` from the file.
- Type check command: `pnpm --filter reading-advantage check-types 2>&1 | grep -c 'error TS'`. Run it before any `.next/bundle-*` folder is deleted, because `next-env.d.ts` points to the last build folder.
- No dev server in a Red or Green loop. Task 4.4 starts one `next start` of the after build, and it stops it at the end. No push. No deploy. No container change.

## 2. Test files

All paths are under `apps/reading-advantage/`. The first seven rows are in `__tests__/lazy-bundles/`.

| File | Item | What it proves |
|------|------|----------------|
| `lb1-static-imports.test.ts` | LB-1 | `lesson-progress-bar.tsx` has no `from "./phases"` and no `phaseN-` import. It imports `./phases/lazy-phases`. `lazy-phases.tsx` has 14 `dynamic(` calls and no static `phaseN-` import. |
| `lb1-loader-identity.test.ts` | LB-1 | With the 14 phase modules stubbed, each loader of `PHASE_LOADERS` resolves to the stub of its own phase file. A swap of two loaders fails. |
| `lb1-lazy-phases.test.tsx` | LB-1 | Real `next/dynamic`. Only the 14 phase modules are stubs, and each renders `data-testid="phase-N"`. Each `LazyPhaseN` shows `phase-skeleton` first and `phase-N` after `findByTestId`. |
| `lb1-lesson-progress-bar.test.tsx` | LB-1 | `LessonProgressBar` renders with `fetch` and the timer context mocked. It calls `prefetchPhase(1)` at mount. It awaits the prefetch of the saved phase before it renders. It renders the saved phase. |
| `lb1-phase-load-boundary.test.tsx` | LB-1, R-7 | A phase loader that rejects shows "Something went wrong" and the "Reload lesson" button. The button calls `window.location.reload`. |
| `lb-closure-scan.test.ts` | LB-1, LB-2, LB-3 | The importer rules of AC-2 (b) hold over every non-test `.ts` and `.tsx` file under `app` and `components`. |
| `lb2-phase10-games.test.tsx` | LB-2 | Real `next/dynamic`, four game stubs. After a click on a game card, `game-loading` shows, then the game stub. `onComplete` of the stub reaches `handleGameComplete`. |
| `lb2-dynamic-options.test.tsx` | LB-1 to LB-3 | The recording mock of `next/dynamic` shows `ssr: false` and a `loading` function with visible content for the 14 phases, the four games, and the chart. |
| `lb3-xp-velocity-chart.test.tsx` | LB-3 | The real `XPVelocityWidget` in three states: empty, loading, data. The chart module is a stub. In the data state, `xp-chart-fallback` shows first. |
| `lb4-lb6-static-imports.test.ts` | LB-4 to LB-6 | No bare `from "@mui/material"` in the four Rating files. `rating-popup.tsx` imports `@mui/material/Stack`. No `from "lodash"` in the four lodash files. |
| `lb5-lodash-parity.test.ts` | LB-5 | The three source files use `(list ?? []).filter(` and `list?.includes(`. The native forms match lodash for `undefined`, `[]`, and a list. |
| `__tests__/scripts/measure-route-js.test.ts` | measurement | `entryChunks`, `routeChunks`, `lazyReport`, `markerChunks`, and `diffRows` on a fixture dist folder. It proves the sums on the fixture. It proves nothing about a real build. |
| `__test__/rating-popup-local-state.test.tsx` (edited) | LB-4 | Mocks `@mui/material/Rating` and `@mui/material/Stack`. Every assertion stays. |

## 3. Mocks and helpers

- `test-support/lazy-bundles/source-helpers.ts`: read a source file, strip comments, match static imports, and list the importers of a file under `app` and `components`. A fixture with a commented-out import proves the comment strip.
- `test-support/lazy-bundles/mock-next-dynamic.tsx`: a mock of `next/dynamic` for `lb2-dynamic-options.test.tsx` only. It records each `options` object. It renders `options.loading()` until the test calls `resolveAll()`, then it renders the loaded default. The existing mock in `components/apk/StudentCartridgeHost.test.tsx:48` returns a fixed stub and ignores `loading` and `ssr`, so it is not the model.
- The render tests in `lb1-lazy-phases.test.tsx`, `lb2-phase10-games.test.tsx`, and `lb3-xp-velocity-chart.test.tsx` do not mock `next/dynamic`. A swapped loader, a wrong path, or a wrong export fails them.
- Task 1.6 holds a spike that proves a real `next/dynamic` component renders under this Jest config. If the spike fails, `lb1-loader-identity.test.ts` and the recording mock replace the render tests. Task 1.6 records the reason.

## 4. Evidence classes

| Class | What it proves | Item |
|-------|----------------|------|
| Static source test | A named file does not import a named module statically. A regex over the source text. | LB-1 to LB-6 |
| Closure scan | No other file imports a lazy module statically. | LB-1 to LB-3 |
| Render test, real `next/dynamic` | The fallback shows first and the right component shows after load. | LB-1 to LB-3 |
| Loader identity | Each loader resolves to its own module. | LB-1 |
| Boundary test | A failed chunk load shows the reload button. | R-7 |
| Behavior test | A native replacement returns what lodash returned. | LB-5 |
| Build marker check | The lazy unit is in no initial chunk of the lesson route and in at least one chunk of the build. `--assert-lazy`. | LB-1, LB-2 |
| Measurement | Initial JS bytes per route from the build, by one command, before and after. | all |
| Runtime check | A real browser loads the lazy chunks on the after build. Task 4.4. | NFR-2 |

A static test proves the import graph of a source file. It does not prove the bytes. The bytes come from the measurement only. A pass note names the evidence class (A5).

## 5. Per item

### LB-1 Lazy lesson phases

- Tests: `lb1-static-imports`, `lb1-loader-identity`, `lb1-lazy-phases`, `lb1-lesson-progress-bar`, `lb1-phase-load-boundary`, and `lb-closure-scan`.
- Build check: `--assert-lazy` exits 0 and the 14 phase markers show initial 0, whole 1 or more.
- Existing tests that must stay green: `__tests__/qa-lesson-page/*`, `__test__/audio-highlight-correctness.test.tsx`. No existing test renders `LessonProgressBar`. `lb1-lesson-progress-bar.test.tsx` is the first one.

### LB-2 Lazy phase-10 games

- Tests: `lb2-phase10-games`, `lb2-dynamic-options` (also covers the 14 phases), the static test in `lb1-static-imports.test.ts` for the phase 10 file, and `lb-closure-scan`.
- Build check: the four game markers show initial 0, whole 1 or more.
- Existing tests that must stay green: `components/games/**/*.test.tsx`, `__tests__/host-proof-game-client.test.tsx`.

### LB-3 Lazy dashboard chart

- Tests: `lb3-xp-velocity-chart`, the chart rows of `lb2-dynamic-options`, and `lb-closure-scan`. No existing test renders `XPVelocityWidget`. `__test__/broken-ux-behavior.test.tsx` mocks the widget, so it guards nothing here.
- Build check: `recharts-wrapper` count 0 in the dashboard and reports initial set.

### LB-4 to LB-6 (hygiene)

- Tests: `lb4-lb6-static-imports`, `lb5-lodash-parity`, and the edited `rating-popup-local-state.test.tsx`.
- No byte target counts these items (spec, `## Verified items`). The chunk counts of the `lodash` and `MuiRating` markers are informational in `after.md`.

## 6. Mutation plan

Each mutation is applied by an edit, run against the named test, and reverted by an edit. No mutation is committed. Each mutation must fail the named test.

| ID | Mutation | Test that must fail |
|----|----------|---------------------|
| m1 | Re-add a static `Phase7MultipleChoice` import in `lesson-progress-bar.tsx` | `lb1-static-imports` |
| m2 | Swap the loaders of phases 7 and 8 in `lazy-phases.tsx` | `lb1-loader-identity` and `lb1-lazy-phases` |
| m3 | Set one `loading` to `() => null` in `lazy-phases.tsx` | `lb1-lazy-phases` and `lb2-dynamic-options` |
| m4 | Drop `ssr: false` of one game | `lb2-dynamic-options` |
| m5 | Restore the barrel `Rating` import in one file | `lb4-lb6-static-imports` and `rating-popup-local-state` |
| m6 | Restore `from "lodash"` in `locales/en.ts` | `lb4-lb6-static-imports` |
| m7 | Replace `(list ?? []).filter` with `list.filter` in one file | `lb5-lodash-parity` |
| m8 | Remove the await of `prefetchPhase(validPhase)` before `setCurrentPhase` | `lb1-lesson-progress-bar` |
| m9 | Add a static import of `phase3-first-reading` in another file under `components` | `lb-closure-scan` |
| m10 | Remove the `PhaseLoadBoundary` wrap in `lesson-progress-bar.tsx` | `lb1-phase-load-boundary` |
| m11 | Re-add `from "recharts"` in `student-xp-velocity.tsx` | `lb3-xp-velocity-chart` and `lb-closure-scan` |

Task 2.7 runs m1 to m4 and m8 to m10. Task 3.7 runs m5 to m7 and m11. A mutation that no test catches is a defect of the tests. Fix the test and run the mutation again.

## 7. Anti-pattern defence (`measure/anti-patterns.md`)

- A4 vacuous pass: every static test first asserts that the source file exists and holds a non-empty import list, then asserts the absence. A missing file fails the test. The closure scan first asserts that it found the known importer (`phase10-vocabulary-matching.tsx` imports the games before Green, `lazy-phases.tsx` after).
- A5 false claim: a test name states only what the test proves ("has no static import of X"), never "is lazy".
- A7 over-broad filter: the import regex matches `import ... from "<module>"`, `export ... from "<module>"`, and `import("<module>")`. The helper strips comments first, and a fixture with a commented-out import proves it.
- Red must be real: before each Green task, run the new test files and record the failing test names. A test that passes before the change is wrong and gets fixed.

## 8. Measurement protocol

- One command of record (see `spec.md`, `## Measurement method`). Same command in `baseline.md` and `after.md`.
- The build output folder is set with `NEXT_DIST_DIR` so the measurement does not touch the `.next` folder of another stream.
- The noise floor is one gzip byte per route (two builds of one tree, `baseline.md`). T-3 and T-4 use it with the growth rule of the spec.
- A build failure for a reason outside this track (missing env, database) is recorded with its exact error, and the track falls back to the route list from a static count, with the fallback named in `baseline.md`.

## 9. Gates

- Phase gate: new tests green, full app Jest suite shows no new failing suite against the Task 1.2 count, `check-types` shows no new error against the Task 1.2 count.
- Phase 2 gate: Task 2.6 meets T-1. Phase 3 gate: Task 3.6 meets T-2.
- Final gate: `after.md` meets the target in `spec.md`; the Task 4.4 runtime check is recorded.

## 10. Known limits

- Static tests do not prove that Turbopack emits a separate chunk. The build marker check and the measurement prove that (R-5).
- The render tests run in `jsdom`. They do not prove real network chunk loading. Task 4.4 covers that on the after build.
- The `ssr: false` option cannot be seen in `jsdom`. `lb2-dynamic-options.test.tsx` reads it from the recorded options.
