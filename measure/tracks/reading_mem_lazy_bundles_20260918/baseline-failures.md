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
