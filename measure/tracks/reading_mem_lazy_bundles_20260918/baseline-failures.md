# Baseline failures: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Task 1.2. Date: 2026-12-13. Code tree: `HEAD` `32e09717451a2a5c4f1b7734402f845163cb1844`. No code of this track exists yet.

A later gate compares its output with this file. Any suite path, test name, or diagnostic identity that is not listed here is a new failure.

## Conditions

- Install: `node_modules/.pnpm/lock.yaml` is byte-equal to `pnpm-lock.yaml`. No install ran.
- Package `dist` folders (`db`, `auth`, `domain`, `types`, `utils`, `ui`, `api`, `storage`, `ai`, `auth-client`, `game-contracts`, `game-cartridges`, `advantage-play-kit`) exist. Their `src` folders hold no file newer than the `dist` index, except test files. No rebuild ran.
- `apps/reading-advantage/next-env.d.ts` is tracked, has no change, and names `.next/bundle-baseline-2/types`. The folder `.next/bundle-baseline-2` exists.
- The dirty files of other streams (`apps/*/next-env.d.ts` of other apps, `apps/www-reading-advantage/AGENTS.md`, `packages/advantage-play-kit-3d`) are not imported by this app. No baseline failure comes from them.

## Full Jest suite

Command (through `heavy-run.sh -c`, from the repository root, scratch folder outside the repository):

```bash
pnpm --filter reading-advantage exec jest --json --outputFile=<scratch>/jest.json; echo "jest-exit=$?"
```

- Exit status: `jest-exit=0`.
- Start 2026-12-13T18:02:05Z, end 2026-12-13T18:03:30Z (about 85 s, Jest time 77.55 s).
- Suites: 237 total, 223 passed, 0 failed, 14 skipped (pending).
- Tests: 1638 total, 1624 passed, 0 failed, 14 skipped.
- Failing suite paths: none.
- Failing test names: none.

## Type check

Command (through `heavy-run.sh -c`):

```bash
pnpm --filter reading-advantage check-types > <scratch>/tsc.log 2>&1; echo "tsc-exit=$?"
```

- Exit status: `tsc-exit=0`.
- Start 2026-12-13T18:03:38Z, end 2026-12-13T18:03:56Z (about 18 s; `tsconfig.json` sets `incremental`).
- `error TS` lines: 0. Diagnostic identities: none.

## Result

Both baselines are clean. Every failing suite, failing test, or diagnostic that a later gate finds is a new failure.

## Phase 3 full suite (Task 3.5)

Date: 2026-12-14. Code tree: `HEAD` `7705bf3c7` (last code commit `0e5eb60ee`). Commands as in `test-strategy.md` section 1, through `heavy-run.sh -c`. `next-env.d.ts` names `.next/bundle-phase2/types`, and that folder exists.

- Run 1 of the Jest command: the wrapper stopped the job (`heavy-run: job stopped by the kernel OOM killer`, MemoryMax 6G). A wrapper stop is not a test result. The same command ran again with no change.
- `jest-exit=0` (run 2, 2026-12-13T20:13:10Z to 20:13:31Z UTC, Jest time 15.98 s).
- Suites: 249 total, 235 passed, 0 failed, 14 skipped. Tests: 1805 total, 1791 passed, 0 failed, 14 skipped. `success: true`.
- Failing suite paths: none (`failed-suites.txt` has 0 lines). Failing test names: none (`failed-tests.txt` has 0 lines). This equals the baseline list (none).
- `tsc-exit=0` (2026-12-13T20:13:38Z to 20:13:49Z UTC). `error TS` lines: 0. Diagnostic identities: none. This equals the baseline list (none).

Difference against the baseline (237 suites, 1638 tests, 14 skipped):

| Item | Baseline | Phase 3 | Difference |
|---|---|---|---|
| Suites | 237 | 249 | +12 |
| Tests | 1638 | 1805 | +167 |
| Skipped tests | 14 | 14 | 0 |
| Failed suites, failed tests, diagnostics | 0 | 0 | 0 |

The new tests are the measure script test (1 suite, 25 tests) and the 11 suites of `__tests__/lazy-bundles/` (142 tests, none skipped). Together they are 12 suites and 167 tests, so the difference has no other source. The edited popup test keeps its 2 tests. No baseline failure disappeared, because the baseline held none. No new failure exists. All new tests pass.
