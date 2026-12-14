# Red record: Task 4.1s (partial)

## Scope and evidence

The phase base and role base are `6a90c95078baecc8752abb1611f75297c8738f6c`.
The plan marker commit is `83840531c`.

This round added safety fixtures for duplicate `host` and `hostaddr` values, remote overrides, a non-Postgres scheme, Unix sockets, and a username override. It added a `main` dependency-injection contract probe. It also changed the Phase 4 parity fixture so `id` differs from `vocabulary`.

The requested `main` export contract is `main({ argv, env, deps })`. The dependencies must inject the database client factory, login/API client, and browser. The current script exports `main(cfg, { argv, env })`, so the new contract probe fails before it can verify side effects.

## Red test command

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && pnpm exec jest __tests__/lazy-bundles/lb1-lesson-progress-bar.test.tsx __tests__/lazy-bundles/lb5-lodash-parity.test.ts __tests__/scripts/lazy-bundles-runtime-safety.test.ts --runInBand --silent'
```

The command exited 1. It ran 3 suites and 52 tests. Eight tests failed and 44 passed. The failures show current runtime-guard bypasses and the missing injected `main` API.

| Finding | Failing test | Current failure |
|---|---|---|
| B2-1/A2-1 | `refuses duplicate host with a remote last value before accepting the target` | `validateFixtureSafety` accepted the duplicate host. |
| A2-1 | `refuses mixed duplicate hostaddr before accepting the target` | `validateFixtureSafety` accepted duplicate hostaddr. |
| A2-1 | `refuses local first hostaddr and remote last hostaddr before accepting the target` | `validateFixtureSafety` accepted a remote last hostaddr. |
| A2-1 | `refuses non-Postgres protocol before accepting the target` | `validateFixtureSafety` accepted an HTTP URL. |
| A2-1 | `refuses Unix socket host query before accepting the target` | `validateFixtureSafety` accepted a socket override. |
| A2-1 | `refuses Unix socket URL form before accepting the target` | `validateFixtureSafety` accepted a socket URL. |
| A2-1 | `refuses username override before accepting the target` | `validateFixtureSafety` accepted a username override. |
| A2-2/B2-3 | `exports main with injected argv, env, and dependencies for a no-write refusal test` | The current `main` does not accept the injected API shape. |

These added cases passed because the behavior already holds: `shows the Back destination after a successful save when its prefetch resolves false`; `does not advance after a failed Next save`; Phase 4 parity with non-matching `id` and `vocabulary`.

## Verification

Targeted Jest: 3 suites; 8 failed, 44 passed; exit 1.
Targeted `check-types`: exit 0 with no diagnostics.
Targeted ESLint: exit 0; 0 errors and 13 existing `require()` warnings.

I did not run the complete requested test set. I did not run a temporary Green implementation. I did not run mutation proofs. Those results are not claimed.

## Remaining Red gaps

The broad `main` behavioral test is incomplete. It does not yet assert zero writes, logins, or database deletes for rejected hosts and missing rows. It does not test the valid control path or validation-before-connect.

The Back/Next/Skip additions are incomplete. The tests do not yet cover every save/prefetch rejection timing, every phase callback and identifier, both Skip/Back click orders, duplicate Skip clicks, Skip failure recovery, 500 ms control recovery, or exact Skip payloads.

The tests do not yet prove boundary remount after phase change. They do not prove the reload action through the runtime path. B2-8 cleanup is not done.

I did not run the mutations M1-M16 or N1-N16 against a temporary implementation. No mutation result is claimed.

## Part 1 continuation

This continuation adds the remaining requested tests. It does not change production code.
The chosen main contract is `main({ argv, env, deps })`.
The injected dependencies expose `database.createClient`, `api.login` and request methods, `browser.launch`, and `runCases`.
The mock records connection strings, connects, reads, writes, logins, and deletes.

### Coverage added

1. Runtime tests cover a rejected host, missing user, missing article, a valid reset control, a conflicting operational database URL, and host validation before connect.
   The prior source-order `indexOf` test is removed.
2. Bar tests cover separate pending saves and raw loader rejection before and after successful and failed saves for Start, Next, and Back.
   Table-driven phase tests cover phases 2 to 13; Start tests cover phase 1.
   They assert phase IDs, completion-driven lesson saves, and the user/article URL.
   Phase 13 receives the article object, not separate ID props; its stub asserts the article ID.
   Skip tests cover both click orders, duplicate clicks, exact payloads, failed-request recovery, phase-14 Back recovery, and target-prefetch order.
   A Start-order control proves phase-2 prefetch starts before the new-lesson POST. It passes at HEAD and records existing behavior.
3. Boundary tests cover remount after moving from a failed phase to phase 2.
   They test both the injected reload callback and the default reload action.
   The default reload test observes jsdom's navigation error because jsdom does not support page navigation.
4. The Phase 4 fixture uses word IDs that differ from vocabulary strings.

### Test run and lint

The final targeted Jest run exited 1:
4 suites; 14 failed; 78 passed; 92 tests total.
The command ran through the required heavy-run wrapper.

| Finding | Failing tests |
|---|---|
| A2-1/B2-1 | `refuses duplicate host with a remote last value before accepting the target`; `refuses mixed duplicate hostaddr before accepting the target`; `refuses local first hostaddr and remote last hostaddr before accepting the target`; `refuses non-Postgres protocol before accepting the target`; `refuses Unix socket host query before accepting the target`; `refuses Unix socket URL form before accepting the target`; `refuses username override before accepting the target` |
| A2-2/B2-3/B2-6 | `rejects a host override before connect, login, writes, or deletes`; `missing demo user causes no login, writes, or fixture deletes`; `missing article causes no login, writes, or fixture deletes`; `reaches the fixture reset on a valid disposable target`; `uses only the validated argv database URL for every database client`; `checks the target before opening the injected database client` |
| A2-5/B2-2 | `prevents Skip from racing a pending Back save` is a passing control. Existing test `keeps the old phase inert during a pending phase-13 skip request` covers the reverse order. `starts phase 2 prefetch before the new-lesson POST` passes at HEAD; the current implementation already satisfies this order. |
| B2-7 | `leaves phase 13 usable after a rejected Skip request`; the current uncaught activity request rejection fails the test. |

The first three attempted runs exposed test assertion defects. The final run follows corrections to the Back payload, Skip elapsed-time payload, and phase-14 control expectation. Those earlier results are superseded.

Targeted ESLint exited 0 with 23 `require()` warnings and no errors. The app `check-types` command exited 0.

### Handoff

Points (1) through (4) have test code. The failing main tests use the selected dependency-injection contract.
The pure URL tests fail because the current guard accepts those URL forms.
The main tests fail because the current export does not accept the selected contract.
The Skip test fails on the uncaught rejection. No production files changed.
The phase-14 lock reset has no visible control to assert because phase 14 renders no Back control.
No temporary Green or mutation run is claimed in this test-writing round.

## Part 2: proof attempt

Route: `openai/gpt-6-luna#high`, run 11070. The base and role base are `6a90c95078baecc8752abb1611f75297c8738f6c`. The starting HEAD is `cb13997060c7237b5ac0be3eea64c2eb07b36b78`.

The test for a mismatched `DATABASE_URL` was added. It passes at the current production code. The rejected-Skip test already checks that Back and Next become enabled after the failed request.

A temporary implementation validated the URL before connecting, injected the database/API/browser dependencies, and caught Skip request failures. The full track command passed 19 suites and 250 tests. The production files were restored. `git status --short -- apps/reading-advantage` then showed only the new test edit.

The Red command on restored production exited 1: four suites, 14 failed, and 79 passed (93 tests). The failures are the 13 existing URL/main tests and `leaves phase 13 usable after a rejected Skip request`. The new mismatched-`DATABASE_URL` assertion passes at HEAD.

Targeted ESLint exited 0 with 23 warnings and no errors. `check-types` exited 0.

### Mutation proof status

The review artifacts describe mutation effects, but they do not contain the per-mutation Perl edits requested for replay. No mutation is claimed as run in Part 2.

| Mutation IDs | Catching test |
|---|---|
| M1–M16 | NOT RUN; exact edit recipes are not present in the cited artifacts. |
| N1–N16 | NOT RUN; exact edit recipes are not present in the cited artifacts. |

The round-3 gate has not run. This record does not claim mutation completion or gate acceptance.

## Round 5: production mutation batch A

The loop ran the control first, then each requested mutation through the heavy-run wrapper. Each mutation restored its production file from `.mutbak`. Three first attempts reported `NOAPPLY`; corrected expressions were applied and rerun. The applied reruns caught named tests.

| Mutation | Derived effect | Catching test |
|---|---|---|
| N1 | Swap the phase 7 and phase 8 lazy loaders. | `PHASE_LOADERS[7] resolves to the stub of its own phase file` |
| N2 | Remove the `isTransitioning` guard from Skip. | `prevents Skip from racing a pending Back save` |
| N3 | Omit the 500 ms Skip transition-lock reset. | `clears the Skip transition lock after a rejected request` |
| N4 | Move the stale-resume guard after `setCurrentPhase`. | `ignores a stale resume after the article changes and completes the restarted load` |
| N5 | Prefetch `currentPhase + 2` instead of the next phase. | `uses the safe wrapper for background lookahead and contains its rejection` |
| N6 | Remove the boundary key from JSX while leaving the key in a comment. | `mounts a fresh boundary when navigation moves from a failed phase to the next phase` |
| N7 | Make the fallback page reload unreachable. | `invokes the default page reload when the reload button is clicked` |
| N8 | Remove the Phase 9 skeleton fallback. | `LazyPhase9 renders content while it loads` |
| N9 | Load Dragon Flight from the Rune Match module path. | `Rune Match shows its loading fallback first, then only its own stub and saves completion` |
| N10 | Enable SSR for the XP velocity chart. | `the XP velocity chart dynamic() call has ssr: false` |
| N11 | Replace the Rating subpath import with the MUI barrel import. | `components/lesson/practics/lesson-saq.tsx exists and has no bare @mui/material import` |
| N12 | Compare vocabulary IDs instead of vocabulary strings in Phase 4. | `executes the product phase-4 filter and includes expression against lodash` |
| N16 | Show phase 2 before Start prefetch completes. | `saves Start before awaiting its pending prefetch and then shows phase 2` |
| M3 | Remove the transition guard from Skip. | `prevents Skip from racing a pending Back save` |
| M4 | Leave the Skip transition lock set after a rejected request. | `clears the Skip transition lock after a rejected request` |
| M5 | Return from Back when the prefetch resolves false after a successful save. | `shows the Back destination after a successful save when its prefetch resolves false` |
| M6 | Advance after a failed Next save. | `does not advance after a failed Next save` |
| M7 | Pass the Phase 7 completion callback to Phase 8. | `passes phase identity and completion to phase 8, then saves its user and article IDs` |
| M13 | Save phase 12 instead of phase 13 for Skip. | `sends one exact Skip payload for duplicate clicks` |
| M15 | Start phase 2 prefetch only after the new-lesson POST. | `starts phase 2 prefetch before the new-lesson POST` |
| M16 | Pass the article ID as Phase 8's user ID. | `passes phase identity and completion to phase 8, then saves its user and article IDs` |

The table covers the production-code mutations requested in batch A. Runtime-script mutations are not part of this batch. The initial control found the existing Red failure `leaves phase 13 usable after a rejected Skip request`; the new transition-lock test passed at the unmutated production source.

## Round 6: runtime mutation batch B and final Red result

The temporary implementation was applied to the runtime script and the Skip handler. It validated the target before connecting, injected `database.createClient`, API, browser, and case-runner dependencies, used only the validated argv URL, checked fixture rows before login or deletion, and caught rejected Skip requests. The full command passed 19 suites and 251 tests. Both production files were restored before final tests and commits.

| Mutation | Derived effect | Catching test |
|---|---|---|
| N13 | Remove the `host` and `hostaddr` query checks from fixture validation. | `refuses remote host override before accepting the target`; `refuses remote hostaddr override before accepting the target` |
| N14 | Remove the `DATABASE_URL` versus `--db-url` comparison. | `rejects a DATABASE_URL that differs from the validated argv target` |
| N15 | Catch and suppress the preflight validation error, then continue. | `rejects a host override before connect, login, writes, or deletes`; `checks the target before opening the injected database client` |
| M1 | Remove the preflight validation call from injected `main`. | `rejects a host override before connect, login, writes, or deletes`; `checks the target before opening the injected database client` |
| M-A | Move target validation after the injected database connection. | `rejects a host override before connect, login, writes, or deletes`; `checks the target before opening the injected database client` |
| M-B | Give the injected database client a URL other than the validated argv URL. | `uses only the validated argv database URL for every database client` |

N15's first Perl expression did not apply. The corrected expression applied, and both named tests failed. No test was needed for batch B.

### Final Red command

Command: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && pnpm exec jest __tests__/lazy-bundles __test__/rating-popup-local-state.test.tsx __tests__/scripts --runInBand --silent'`.

Exit 1. The run reported 19 suites: 17 passed and 2 failed. It ran 251 tests: 237 passed and 14 failed. The 14 failures are the expected Red findings:

- URL safety: `refuses duplicate host with a remote last value before accepting the target`; `refuses mixed duplicate hostaddr before accepting the target`; `refuses local first hostaddr and remote last hostaddr before accepting the target`; `refuses non-Postgres protocol before accepting the target`; `refuses Unix socket host query before accepting the target`; `refuses Unix socket URL form before accepting the target`; `refuses username override before accepting the target`.
- Injected main: `rejects a host override before connect, login, writes, or deletes`; `missing demo user causes no login, writes, or fixture deletes`; `missing article causes no login, writes, or fixture deletes`; `reaches the fixture reset on a valid disposable target`; `uses only the validated argv database URL for every database client`; `checks the target before opening the injected database client`.
- Skip recovery: `leaves phase 13 usable after a rejected Skip request`.

Targeted ESLint exited 0 with 19 warnings and no errors. `pnpm run check-types` exited 0.

The selected production contract is `main({ argv, env, deps })`. Green must validate the URL and fixture rows before login or writes, use the validated argv URL for every database client, and contain rejected Skip requests. The temporary implementation passed the full target suite. It was not retained.

Batch A and batch B caught every requested mutation. The earlier “NOT RUN” entries in Part 2 describe the state before batches A and B; the tables above supersede them. No production file remains modified.
