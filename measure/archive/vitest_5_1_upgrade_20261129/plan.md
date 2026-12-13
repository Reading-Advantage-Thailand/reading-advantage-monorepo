# Plan — Vitest 5.1 upgrade (light card)

PM order (2026-11-29, from Daniel's links): "Vitest 5.1 adds `--changed <git-ref>` and `--since-last-run`, which run only the tests a change can affect. You are on Vitest 4.1. After your current In-progress card, take a small tooling card: upgrade to Vitest 5.1, then use `--changed` in Red/Green inner loops and keep the full suite for gates (add both lines to AGENTS.md). Lightest gates: the full suite passes on 5.1."
Started 2026-12-13: typescript7_native_migration_20260710 is archived (2026-12-08). Version policy: this card is the explicit migration task for the Vitest major upgrade.

## Phase 1

- [x] 1.1 Find every vitest pin (package.json files, catalogs, the lockfile) and the latest 5.1.x on npm; record them. `232e906f5`
  - Evidence: `measure/tracks/vitest_5_1_upgrade_20261129/pins.md`.
  - 44 `package.json` files hold a vitest pin (44 `vitest`, 18 `@vitest/coverage-v8`, 1 `@vitest/ui`; 63 lines). Override `vitest: 4.1.8` in `pnpm-workspace.yaml` line 121.
  - Lockfile resolves `vitest` to `4.1.8` only (44 importers); `@vitest/ui` to `4.1.9` (1 importer).
  - Latest 5.1.x is `5.1.2` (2026-11-25). Peers: `vite ^6.4 || ^7 || ^8` (repo has `8.1.6`), Node `^22.12 || ^24 || >=26` (repo CI and Docker use 22). No Vite or Node change needed; `@types/node` 20 gives a peer warning only.
  - Jest workspaces: `apps/advantage-games`, `apps/reading-advantage`, `packages/reading-advantage-scripts`.
- [x] 1.2 Upgrade all vitest pins (and @vitest/* companions) to 5.1.x in one change; refresh the lockfile. `ba18e090d`
  - Evidence: branch `deps/vitest-5-1` (pushed, not merged), worktree `/home/daniebo/Desktop/rama-worktrees/vitest-5-1`. Upgrade commit `ba18e090d`; a test fix follows in `82b3f9182` (task 1.3).
  - Pins changed to `5.1.2`: `pnpm-workspace.yaml` override `vitest` and catalog `@vitest/coverage-v8` (exact, no caret), 43 `package.json` files with `"vitest"`, `@vitest/ui` in `apps/science-advantage`. `packages/read-along` keeps `catalog:`. 45 files, +325 -408 lines; the lockfile is +279 -362.
  - Only `package.json` files, `pnpm-workspace.yaml` and `pnpm-lock.yaml` changed. `pnpm install --no-frozen-lockfile` passed; the log shows one generic peer warning line (the `@types/node` 20 peer of Vitest 5 is the expected cause; `pnpm peers check` not run).
  - Lockfile: no runtime (non-test) package moved. Moved or added: `@vitest/*` 5.1.2, `chai`, `tinybench`, `tinyexec`, `why-is-node-running`, `expect-type`, `ast-v8-to-istanbul`, `js-tokens` 10.0.2 (via ast-v8-to-istanbul), `flatted` 3.6.1 (via `@vitest/ui`). Dropped old duplicates: `@babel/helper-string-parser`, `es-module-lexer`, `obug`, `std-env`, `tinyrainbow`, `siginfo`, `stackback`, `@vitest/expect`, `@vitest/runner`, `@vitest/snapshot`.
  - Not done (optional): `engines.node` of `services/session-service` and `services/worker` stays `>=20.12.0`.
- [x] 1.3 Full suite on 5.1: every workspace with a vitest test script passes, or each failure matches the pre-upgrade failure set by name. `82b3f9182`
  - Evidence: `measure/tracks/vitest_5_1_upgrade_20261129/suite-5.1.md`. 44 workspaces in both runs, none skipped; Science ran with a throwaway Postgres 16 container and `build-graph scan`.
  - Baseline (4.1.8): 25575 tests, 9 failed in 5 workspaces (`storytime` 1, `www-reading-advantage` 2, `architecture-enforcement` 2, `db` 3 plus 2 suite failures, `game-cartridges-3d` 1). 5.1.2 first run: 10 failed.
  - One real Vitest 5 fault: `packages/types` `wave2-types-regression-guard` read the JSON reporter from stdout (Vitest 5 writes a file). Fixed in `82b3f9182` (temp `--outputFile.json`; `.vitest` added to `.gitignore`). `packages/types` 318 of 318 pass.
  - Two `apps/storytime` `make-accounts` failures (baseline: one, same file) come from my `.vitest-result.json` files that appear during the run (the tests check `git status`). The file passes alone on 4.1.8 and 5.1.2; `storytime` full test on 5.1: 2017 passed, 0 failed.
  - The remaining failures equal the baseline by name (primary-page-images drift guard, 2 `architecture-enforcement`, `db` topology tests and the unbuilt `sales-knowledge` suites, Typing Duel port). One baseline failure (`storytime-page-images` SHA-256) passed on 5.1; its cause is not investigated. After the fix I re-ran only `types` and `storytime`.
  - Coverage: `activity-runtime` `test:coverage` gives the same report on 4.1.8 and 5.1.2. clearMocks, parent-config timeout, `vi.hoisted`: no failure.
  - Facts changed for the company: none.
- [x] 1.4 Add two lines to AGENTS.md: Red/Green inner loops use `vitest --changed <base>`; gates run the full suite. `d5a76655f`
  - Evidence: branch `deps/vitest-5-1` commit `d5a76655f` (pushed): two lines in the root `AGENTS.md` "Project-Specific Testing" list.
  - "- **Inner loops**: Red and Green inner loops run `vitest --changed <base>` (Vitest 5.1: runs only the tests that a change can affect); add `--since-last-run` for a re-run."
  - "- **Gates**: gates (role gates, phase acceptance, closeout) run the full suite, never `--changed`."
  - The lines reach master with the merge of task 1.5.
- [x] 1.5 Commit, push, and record the commit on each task. `92d4aae97`
  - Merge `92d4aae97` pushed 2026-12-13 06:19:19 UTC (13:19 ICT). Branch commits `ba18e090d`, `82b3f9182`, `d5a76655f`. Record: `measure/tracks/vitest_5_1_upgrade_20261129/rollout.md`.
  - www: cd-www-reading-advantage run 49076034569 success; revision `www-reading-advantage-00286-gd7` took traffic about 06:35 UTC; codes equal the earlier release; ERROR logs 0 before, 0 at 6 and 10 minutes after. Rollback target `www-reading-advantage-00285-nrm`.
  - cd-apps run 49076034573 built 5 of 6 gated apps; `codecamp-advantage` failed the `next build` type check (jest-dom matchers missing on `Assertion`: the d.ts imported `@testing-library/jest-dom`, not `@testing-library/jest-dom/vitest`). Fixed in `e3f6ec979` (pushed 2026-12-13 06:53 UTC). cd-apps run 49078922566 success; candidate `codecamp-advantage-00043-xis` (tag `sso-candidate`, no traffic); live `00029-jir` unchanged.
  - Sweep: `turbo run check-types`: no Vitest or jest-dom type error in any app or package; `storytime` and `reading-advantage` show missing image module types only (no generated `next-env.d.ts` in the worktree). codecamp build and tests (1117 passed) pass. Details: `rollout.md`.
  - Closing facts (nonblocking): the `check-types` sweep showed `storytime` (4 errors) and `reading-advantage` (9 errors), all TS2307 for `.webp`, `.svg` and `.jpg` imports. It ran in a worktree without a generated `next-env.d.ts`. It is not shown to predate Vitest 5 (the CI build of `storytime` passed).
  - The `storytime-page-images` SHA-256 test failed on the baseline and passed on 5.1; the cause is not known.
  - Optional, not done: raise `engines.node` in `services/session-service` and `services/worker` from `>=20.12.0` to `>=22.12.0` (Vitest 5 needs Node 22.12 or newer; CI and the Docker images use Node 22).
