# Red report: Task 4.1r

## Scope and evidence

Phase base, role base, and gate baseline: `d67611c250e3336aeed0b0a31347d462678bf3d7`.

The plan marker commit is `ac5092860b5447d3fec9e10348f72cd59c8405e5`.
The follow-up Red test commit is `c7997542332c17a4b2056f6ec77df40054d86d03`.
The Red tests cover the review findings listed below. Production files match the marker commit after temporary proof work.

The final Red command was:

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage exec jest __tests__/lazy-bundles __test__/rating-popup-local-state.test.tsx __tests__/scripts/lazy-bundles-runtime-safety.test.ts --runInBand --silent'
```

It exited 1 with 15 suites: 6 failing tests and 152 passing tests.
The type probe and phase-10 integration test passed.

The mid-red gate used baseline `c7997542332c17a4b2056f6ec77df40054d86d03`.
Commit `3a1a13995` touched a test-support path that `c79975423` deleted.
The net diff from `d67611c25` contains only test and Measure files.

The expected failures were:

| Finding | Failing test | Failure evidence |
|---|---|---|
| A-3 | `lazy bundle runtime fixture safety rejects inherited DATABASE_URL and requires an explicit disposable local database` | The script does not export `validateFixtureSafety`. |
| A-3 | `lazy bundle runtime fixture safety requires the demo user and article before any fixture write` | The script does not export `validateFixtureSafety`. |
| A-3 | `lazy bundle runtime fixture safety validates the fixture before createFixture can write lesson rows` | No validation call exists before the first fixture write. |
| A-5/B-6 | `LessonProgressBar phase prefetch contract does not update the timer after a pending resume prefetch resolves following unmount` | The stale resume calls `setTimer` after cleanup. |
| A-5 | `LessonProgressBar phase prefetch contract ignores a stale resume after the article changes and completes the restarted load` | The stale resume sets the timer to the old article value. |
| A-6 | `LessonProgressBar phase prefetch contract keeps the old phase inert during a pending phase-13 skip request` | Back starts a phase-12 prefetch during Skip and can race its save. |

The type check also fails for the intended reason:

```text
`__tests__/lazy-bundles/lb2-lazy-phase-props.typecheck.test.tsx(13,1): error TS2578: Unused '@ts-expect-error' directive.`
```

`LazyPhase10` currently accepts the missing required `onCompleteChange` prop through `ComponentType<any>`.
The type test has a trivial Jest assertion and is included by `check-types`.

The A-2 integration test is `lb2-phase10-completion.test.tsx`.
It renders the real bar and phase 10, with only the game stubbed.
The test passes when phase 10 calls the bar callback and Next saves phase 10.
Removing `onCompleteChange={phaseCallbacks[9]}` at the bar failed the test.
The failure showed that the phase-10 PUT did not occur.
I restored the production file after this proof.

## Covered behavior and current passing evidence

- A-1/B-1: Start, Next, and Back tests hold the phase prefetch pending.
  They assert exact request URLs, methods, bodies, request order, retained phase, and destination phase.
- A-1: An early `false` prefetch result does not prevent the Next save or destination.
- B-2: The lookahead test compares raw loader calls with safe-wrapper calls.
  Mutation R4b adds a raw call and fails the named test.
- A-2: The type probe fails on the current untyped lazy phase.
  The existing `lb2-phase10-games` test exercises the real phase 10 with stub games and verifies its completion callback and save.
  Mutation M20, which removes the bar callback, fails `check-types`.
- A-4: The game fallback test asserts the dark panel and spinner.
  An empty fallback fails the test. Mutation M18 failed the named test.
- B-3: The parity test evaluates the expression read from the product phase-4 source.
  Mutation R12, which negates the `includes` result, failed the test.
- B-4: The boundary test asserts `key={currentPhase}` in the bar source.
  Mutation R3 failed the test.
- B-5: The mount test separates the phase-1 mount prefetch from saved-phase resume by call order.
  Removing the mount call failed the test.
- A-5/B-6: Unmount and article-change cases expose stale updates after the resume prefetch.
- A-6: The test uses the safe behavior because the spec does not settle a Skip/Back race.
  It checks that Back does not start while a phase-13 Skip request is pending.
- B-7: No new test is needed for the out-of-phase lint errors. The exact locations are listed below.
- Review minors A-7 and A-8 are recorded for Green. They do not require Red tests.

## Temporary correct implementation proof

I changed only these production files for the temporary proof:

- `components/lesson/lesson-progress-bar.tsx`
- `components/lesson/phases/lazy-phases.tsx`
- `scripts/lazy-bundles-runtime-check.mjs`

The temporary patch added a post-await mount guard, a transition guard for Skip, prop types derived from all 14 lazy phase modules, and the runtime fixture safety helper.
It restored the production files with `git checkout --` before the final Red run.

The temporary targeted command, including the existing popup suite, exited 0:
13 suites and 156 tests passed.
The temporary `check-types` command exited 0.
No production file remains changed.

## Mutation table

Each mutation ran through `heavy-run.sh`.
The driver restored the source file after each run.
The mutations used the temporary correct implementation as their baseline, except M18, which tested the current game fallback.

| Mutation | Expected test | Result |
|---|---|---|
| R3 — remove the boundary key | `keys the boundary by the current phase` | Caught |
| R7 — replace page reload with a no-op | `uses a real page reload when no reload callback is supplied` | Caught |
| R12 — negate the phase-4 word membership check | `executes the product phase-4 filter and includes expression against lodash` | Caught |
| R13 — remove the Back prefetch wait | `saves Back to the requested phase before waiting for that phase chunk` | Caught |
| R14 — remove the Start prefetch wait | `saves Start before awaiting its pending prefetch and then shows phase 2` | Caught |
| R15 — remove mount phase-1 prefetch | `prefetches phase 1 at mount through the safe wrapper` | Caught |
| R17 — prefetch the wrong Back phase | `saves Back to the requested phase before waiting for that phase chunk` | Caught |
| R4b — add raw background prefetch | `uses the safe wrapper for background lookahead and contains its rejection` | Caught |
| M1 — keep the old phase after Back | `saves Back to the requested phase before waiting for that phase chunk` | Caught |
| M2 — suppress the successful Back transition | `saves Back to the requested phase before waiting for that phase chunk` | Caught |
| M3 — remove mount prefetch | `prefetches phase 1 at mount through the safe wrapper` | Caught |
| M4 — remove Start's awaited prefetch | `saves Start before awaiting its pending prefetch and then shows phase 2` | Caught |
| M5 — remove Skip prefetch | `keeps the old phase inert during a pending phase-13 skip request` | Caught |
| M18 — replace the spinner with an empty div | `Wizard vs Zombie shows its loading fallback first, then only its own stub and saves completion` | Caught |
| M20 — remove the phase-10 callback from the bar | `check-types` and `lb2-phase10-completion.test.tsx` | Caught: type error and missing phase-10 PUT |

No listed mutation survived.
I did not rerun R16 or M6-M17, M19, or M21-M24.

## Green handoff

The expected runtime safety helper export is:

```js
export function validateFixtureSafety({ argv, env, demoUser, article })
```

The helper must reject inherited or remote `DATABASE_URL` values.
It must require an explicit disposable local database and local runtime server.
The script must verify the `demo-student-a1` user and an article before its first fixture write.

The test does not connect to a database.
Green must keep the helper pure and call it after fixture records are read but before `createFixture`.

The A-6 contract question is: “When a phase-13 Skip is pending, should Back remain available, or should navigation stay inert until Skip finishes?”
The Red test uses the safe behavior: Back must not issue a competing request while Skip is pending.

The phase-10 game test covers callback completion, and the type mutation catches a missing callback in the bar.
The suite does not yet combine the real bar and real phase 10 in one render.
Green should add that integration test if the existing test architecture supports it.

Review minor A-7: remove the second production `console.error` from `phase-load-boundary.tsx:38-44`.
Keep the error boundary and reload action.

Review minor A-8: correct the Phase 3 gzip range in `after.md:143` and `plan.md:102` to `-295,437 through -1,001`.

Review finding B-7: `scripts/measure-route-js.mjs` has 20 `no-undef` errors:

```text
216:5 process
216:24 process
217:16 process
219:5 console
222:5 process
227:5 console
228:5 process
239:23 process
242:5 console
243:29 console
246:7 console
247:7 process
251:7 console
253:19 process
253:32 process
255:5 console
256:48 console
257:30 console
259:5 console
261:7 process
```

Green can add `/* global process, console */` to that script.

Review finding B-8 also noted a dead mock in `lb1-phase-load-boundary.test.tsx`, two tautological array-length checks in `lb4-lb6-static-imports.test.ts`, and `require()` lint warnings.
The final targeted lint exited 0 with 14 `require()` warnings and no errors.
