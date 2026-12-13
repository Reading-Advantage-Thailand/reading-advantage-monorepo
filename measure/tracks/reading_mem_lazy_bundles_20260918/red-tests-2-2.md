# Red record: Task 2.2 (lesson bar and load boundary)

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14.

## Red command

`/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage exec jest __tests__/lazy-bundles --runInBand'`

Exit code: 1. Seven suites failed; 97 tests ran, 89 failed and 8 passed. The command output is captured at `/tmp/opencode/lb2-red-jest.log`.

## Task 2.2 tests

| Test | Contract and expected-value source | Red result |
|---|---|---|
| Bar `marks the phase area with lesson-phase-area` | AC-2(e), spec FR-1 item 4: the phase-area test id is `lesson-phase-area`. | Failed: no phase area with this id. |
| Bar `prefetches phase 1 at mount through the safe wrapper` | Spec FR-1 item 5: phase 1 uses `tryPrefetchPhase(1)` at mount. | Failed: no safe prefetch call. |
| Bar `prefetches saved phase N before showing it`, N=1–14 | Spec FR-1 item 7: await safe prefetch of the saved phase before setting current phase. | All 14 failed: no safe prefetch call. |
| Bar `shows the phase destination before skip PUT settles and keeps it after a failed PUT` | Spec FR-1 item 6: skip advances before its PUT and keeps the destination after failure. | Failed: destination did not render. |
| Bar `uses the safe wrapper for background lookahead and contains its rejection` | Spec FR-1 items 6 and 8: background calls use `tryPrefetchPhase`; the strategy requires no unhandled rejection. | Failed: no phase-2 prefetch call. |
| Bar `keeps the old phase when a start save fails` | Spec FR-1 item 6: failed start save keeps the current phase. | Passed as an unchanged-behavior control. |
| Bar `shows the destination after a successful save even when prefetch resolves false` | Spec FR-1 item 6: success advances even after safe prefetch returns false. | Failed: the safe wrapper was not called for phase 2. |
| Boundary `shows recovery content when a child throws` | Spec FR-1 item 9: failure shows “Something went wrong” and “Reload lesson”. | Failed: `phase-load-boundary` does not exist. |
| Boundary `calls the provided onReload callback` | Spec FR-1 item 9: the reload button calls `onReload`. | Failed: `phase-load-boundary` does not exist. |
| Boundary `catches a rejected React.lazy phase in the lesson bar` | AC-2(f), Task 1.6 spike: a rejected `React.lazy` component must reach the error boundary. | Failed while creating the virtual lazy-phase mock; it reports the missing `lazy-phases` path. This case needs correction before Green. |
| Static group `lesson-progress-bar.tsx has no static import of the phases barrel` | Spec FR-1 item 4: no source imports `phases/index.ts`. | Failed: bar imports `./phases`. |
| Static group `lesson-progress-bar.tsx has no static import of a phaseN- file` | Spec FR-1 item 4: phase files are not static imports of the bar. | Passed; current import is through the barrel. The assertion should be tightened to reject `./phases`. |
| Static group `lesson-progress-bar.tsx imports lazy-phases` | Spec FR-1 item 4: the bar imports `./phases/lazy-phases`. | Failed: import is absent. |
| Closure rule S2 | Strategy section 7: outside the barrel's known phase re-exports, no edge reaches the phases barrel or its folder. | Failed: `lesson-progress-bar.tsx` reaches `phases/index.ts`. |

The tests use a typed `require` inside each test for not-yet-created modules. The bar's existing phase barrel is mocked to avoid importing game dependencies.

## Existing Task 2.1 failures and passing controls

Task 2.1's missing-module failures remain: 1 skeleton test and 15 lazy-phase tests (`phase-skeleton` or `lazy-phases`); 17 dynamic-options tests; 24 loader-identity tests; 6 lazy-phase static tests; and S3. All name the missing expected module or missing source edge. Task 2.1 static group and S3 fail because `lazy-phases.tsx` is absent.

Eight tests passed. These include the phase-file catalog control, the closure-scan fixture and non-empty-scan controls, known-edge control, S1, the failed-start-save behavior, and the no-direct-phase-file static check. The Task 2.1 prior record lists its original five passing controls.

## Verification limits

Lint passed with six `require()` warnings and no errors. `check-types` passed with exit 0.

I did not complete the temporary correct implementation or the eight requested mutations. Therefore, this record does not claim a passing simulated Green run or mutation proof. The skip test and the rejected-React.lazy integration test need correction. No production file changed.
