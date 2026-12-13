# Red record: Task 2.2 (lesson bar and load boundary)

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14.

## Red command

`/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage exec jest __tests__/lazy-bundles --runInBand'`

The initial Red run exited 1. Seven suites failed; 97 tests ran, 89 failed and 8 passed. Its output is captured at `/tmp/opencode/lb2-red-jest.log`.

## Task 2.2 tests

| Test | Contract and expected-value source | Red result |
|---|---|---|
| Bar `marks the phase area with lesson-phase-area` | AC-2(e), spec FR-1 item 4: the phase-area test id is `lesson-phase-area`. | Failed: no phase area with this id. |
| Bar `prefetches phase 1 at mount through the safe wrapper` | Spec FR-1 item 5: phase 1 uses `tryPrefetchPhase(1)` at mount. | Failed: no safe prefetch call. |
| Bar `prefetches saved phase N before showing it`, N=1–14 | Spec FR-1 item 7: await safe prefetch of the saved phase before setting current phase. | All 14 failed: no safe prefetch call. |
| Bar `shows the phase destination before skip PUT settles and keeps it after a failed PUT` | Spec FR-1 item 6: after any phase-13 activity-log request, skip advances before its lesson progress PUT and keeps the destination after failure. | The corrected test asserts GET, activity-log PUT, then phase-13 lesson PUT. It holds the activity request open, then confirms phase 14 appears before the lesson PUT settles. |
| Bar `uses the safe wrapper for background lookahead and contains its rejection` | Spec FR-1 items 6 and 8: background calls use `tryPrefetchPhase`; the strategy requires no unhandled rejection. | Failed: no phase-2 prefetch call. |
| Bar `keeps the old phase when a start save fails` | Spec FR-1 item 6: failed start save keeps the current phase. | Passed as an unchanged-behavior control. |
| Bar `shows the destination after a successful save even when prefetch resolves false` | Spec FR-1 item 6: success advances even after safe prefetch returns false. | Failed: the safe wrapper was not called for phase 2. |
| Boundary `shows recovery content when a child throws` | Spec FR-1 item 9: failure shows “Something went wrong” and “Reload lesson”. | Failed: `phase-load-boundary` does not exist. |
| Boundary `calls the provided onReload callback` | Spec FR-1 item 9: the reload button calls `onReload`. | Failed: `phase-load-boundary` does not exist. |
| Boundary `catches a rejected React.lazy phase in the lesson bar` | AC-2(f), Task 1.6 spike: a rejected `React.lazy` component must reach the error boundary. | The corrected test declares a relative-path virtual mock at file scope and rejects the real phase barrel's phase-1 component. It no longer fails while resolving the mock. |
| Static group `lesson-progress-bar.tsx has no static import of the phases barrel` | Spec FR-1 item 4: no source imports `phases/index.ts`. | Failed: bar imports `./phases`. |
| Static group `lesson-progress-bar.tsx has no static import of a phaseN- file` | Spec FR-1 item 4: phase files are not static imports of the bar. | This check remains separate from the barrel-import assertion. |
| Static group `lesson-progress-bar.tsx imports lazy-phases` | Spec FR-1 item 4: the bar imports `./phases/lazy-phases`. | Failed: import is absent. |
| Closure rule S2 | Strategy section 7: outside the barrel's known phase re-exports, no edge reaches the phases barrel or its folder. | Failed: `lesson-progress-bar.tsx` reaches `phases/index.ts`. |

The tests use a typed `require` inside each test for not-yet-created modules. Virtual mocks use the relative module path. The bar's existing phase barrel is mocked to avoid importing game dependencies.

## Existing Task 2.1 failures and passing controls

Task 2.1's missing-module failures remain: 1 skeleton test and 15 lazy-phase tests (`phase-skeleton` or `lazy-phases`); 17 dynamic-options tests; 24 loader-identity tests; 6 lazy-phase static tests; and S3. All name the missing expected module or missing source edge. Task 2.1 static group and S3 fail because `lazy-phases.tsx` is absent.

The initial Red run had eight passing controls: the phase-file catalog, closure-scan fixture and non-empty-scan controls, known-edge control, S1, failed-start-save behavior, and no-direct-phase-file static check. The Task 2.1 prior record lists its original five passing controls.

## Corrected-test and simulation evidence

The skip test now follows the current request order. At phase 13, the handler first awaits the activity-log PUT. It then changes the phase and sends the lesson progress PUT. The test holds the activity-log response, verifies the request list, releases it, and verifies phase 14 before the lesson PUT settles.

The rejected-phase test now uses a file-scope virtual mock of `../../components/lesson/phases/lazy-phases`. It also mocks the existing phase barrel with a rejected `React.lazy` phase-1 export. The test reaches the boundary assertion rather than failing during mock resolution.

A temporary implementation of the four Task 2.3/2.4 production files passed all 99 lazy-bundle tests: 7 suites passed, 99 tests passed. This implementation was not committed. All temporary production files were removed, and `lesson-progress-bar.tsx` was restored before the final Red run.

| Mutation | Named failing test |
|---|---|
| Skip calls `setCurrentPhase` only after the lesson PUT | `shows the phase destination before skip PUT settles and keeps it after a failed PUT` |
| Remove the transition await of safe prefetch | `keeps the old phase until a successful save and its phase prefetch settle` |
| Remove the `PhaseLoadBoundary` wrapper | `catches a rejected React.lazy phase in the lesson bar` |
| Make the reload button a no-op | `calls the provided onReload callback` |
| Use raw `prefetchPhase` for lookahead | `uses the safe wrapper for background lookahead and contains its rejection` |
| Swap phase 7 and 8 in the bar switch | `prefetches saved phase 7 before showing it` |
| Remove `data-testid="lesson-phase-area"` | `marks the phase area with lesson-phase-area` |
| Replace the skeleton with `null` | `keeps phase-skeleton visible while saved phase prefetch is pending` |

Each mutation run exited nonzero and printed its named test failure. The mutation script restored the temporary correct implementation after every run. No production file remains changed or added.

## Final Red result

The final Red command exited 1. Seven suites failed; 99 tests ran, 90 failed and 9 passed. The output is captured at `/tmp/opencode/lb2-red-final.log`.

Task 2.1 failures: `lb1-lazy-phases.test.tsx` (16 cases: skeleton, export set, and 14 renders); `lb1-loader-identity.test.ts` (24 loader, prefetch, and safe-prefetch cases); `lb2-dynamic-options.test.tsx` (17 phase option/render cases); `lb1-static-imports.test.ts` group `lazy-phases` (6 checks); and closure rule S3 (one check). These failures report the absent `phase-skeleton.tsx` or `lazy-phases.tsx` module and dynamic edges.

Task 2.2 failures: `lb1-lesson-progress-bar.test.tsx` (20 cases: phase-area id, mount prefetch, pending resume skeleton, 14 saved-phase prefetches, lookahead containment, false-prefetch success, and transition wait); `lb1-phase-load-boundary.test.tsx` (3 boundary and rejected-phase cases); `lb1-static-imports.test.ts` group `lesson-progress-bar` (barrel absence and lazy-phases import); and closure rule S2. The corrected skip request-order test passes. The unchanged failed-start-save test and the no-direct-phase-file check also pass.

ESLint exited 0 with 7 `require()` warnings. `check-types` exited 0 with no TypeScript diagnostics.

The nine passing controls comprise Task 2.1 controls and Task 2.2 controls. The failing-first contract holds: each incomplete Task 2.1 and Task 2.2 requirement has named failing tests, while the corrected skip case proves the existing skip behavior.
