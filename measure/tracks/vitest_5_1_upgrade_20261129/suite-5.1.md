# Full suite on Vitest 5.1.2 against the baseline (tasks 1.2 and 1.3)

Date: 2026-12-13. Baseline: `origin/master` `ff39cdfca` (Vitest 4.1.8), detached worktree. Branch: `deps/vitest-5-1`, tip `82b3f9182` (pushed, not merged). Node v24.19.0, pnpm 11.8.0.

## Result in short

- The upgrade commit is `ba18e090d`. One fix commit follows: `82b3f9182`.
- 44 workspaces have a Vitest test script. Both runs covered all 44. No workspace was skipped.
- The final failure set equals the baseline set by name, except for two harness effects and one improvement (see "Failure sets").
- One Vitest 5 breaking change broke a test: the JSON reporter writes to a file (item 11 of `pins.md`). The fix is commit `82b3f9182`.
- clearMocks, the missing parent config (120 s timeout), the coverage glob and `vi.hoisted` caused no failure.

## Command (same in both worktrees)

```
HEAVY_MEMORY_MAX=14G heavy-run.sh -c 'CI=true COMPANY_IDENTITY_TEST_ADMIN_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres COMPANY_IDENTITY_TEST_POSTGRES_CONTAINER=vitest-base-pg pnpm turbo run test --continue --concurrency=3 --force --filter=!vocabulary-games --filter=!reading-advantage --filter=!@reading-advantage/scripts -- --reporter=default --reporter=json --outputFile.json=.vitest-result.json'
```

- The three excluded workspaces use Jest or `node --test`. They have no Vitest pin.
- Science used a throwaway `postgres:16-alpine` container on port 5432 and `build-graph scan . ./graph.db` (heavy-run). The container is stopped after the card.
- No PgBouncer ran. This causes the `packages/db` topology failures in the baseline.
- Each workspace wrote `.vitest-result.json`. The counts below come from these files (files = test suites).
- Raw data: `/tmp/opencode/vitest-base.json`, `/tmp/opencode/vitest-51.json`, logs `/tmp/opencode/vitest-base-run.log`, `/tmp/opencode/vitest-51-run.log` (outside the repository).

## Counts per workspace

| Workspace | Base files/tests/pass/fail/skip | 5.1 files/tests/pass/fail/skip | Exit base/5.1 |
|---|---|---|---|
| apps/accounting | 145/578/578/0/0 | 145/578/578/0/0 | 0/0 |
| apps/accounts | 57/162/161/0/1 | 57/162/161/0/1 | 0/0 |
| apps/codecamp-advantage | 323/1317/1117/0/200 | 323/1317/1117/0/200 | 0/0 |
| apps/marketing | 188/573/573/0/0 | 188/573/573/0/0 | 0/0 |
| apps/primary-advantage | 1069/2897/2897/0/0 | 1069/2897/2897/0/0 | 0/0 |
| apps/sales-advantage | 140/578/569/0/9 | 140/578/569/0/9 | 0/0 |
| apps/science-advantage | 639/1589/1588/0/1 | 639/1589/1588/0/1 | 0/0 |
| apps/storytime | 559/2032/2020/1/11 | 559/2032/2019/2/11 | 1/1 |
| apps/workbooks | 79/268/268/0/0 | 79/268/268/0/0 | 0/0 |
| apps/www-reading-advantage | 410/1631/1629/2/0 | 410/1631/1630/1/0 | 1/1 |
| packages/activity-react | 10/21/21/0/0 | 10/21/21/0/0 | 0/0 |
| packages/activity-runtime | 27/66/66/0/0 | 27/66/66/0/0 | 0/0 |
| packages/activity-tutorial | 2/16/16/0/0 | 2/16/16/0/0 | 0/0 |
| packages/advantage-play-kit-3d | 69/175/175/0/0 | 69/175/175/0/0 | 0/0 |
| packages/advantage-play-kit | 161/755/755/0/0 | 161/755/755/0/0 | 0/0 |
| packages/ai | 131/267/264/0/3 | 131/267/264/0/3 | 0/0 |
| packages/api | 187/370/370/0/0 | 187/370/370/0/0 | 0/0 |
| packages/architecture-enforcement | 85/415/413/2/0 | 85/415/413/2/0 | 1/1 |
| packages/auth-client | 12/32/32/0/0 | 12/32/32/0/0 | 0/0 |
| packages/auth | 137/370/361/0/9 | 137/370/361/0/9 | 0/0 |
| packages/avatar-kit | 6/12/12/0/0 | 6/12/12/0/0 | 0/0 |
| packages/backend | 253/1209/1157/0/52 | 253/1209/1157/0/52 | 0/0 |
| packages/codecamp-knowledge | 28/90/90/0/0 | 28/90/90/0/0 | 0/0 |
| packages/config | 8/11/11/0/0 | 8/11/11/0/0 | 0/0 |
| packages/db | 562/1677/1625/3/49 | 562/1677/1625/3/49 | 1/1 |
| packages/domain | 732/2610/2591/0/19 | 732/2610/2591/0/19 | 0/0 |
| packages/game-cartridges-3d | 450/2144/2143/1/0 | 450/2144/2143/1/0 | 1/1 |
| packages/game-cartridges | 135/800/800/0/0 | 135/800/800/0/0 | 0/0 |
| packages/game-contracts | 47/290/290/0/0 | 47/290/290/0/0 | 0/0 |
| packages/integrations/github | 6/6/6/0/0 | 6/6/6/0/0 | 0/0 |
| packages/knowledge-space-core | 250/695/648/0/47 | 250/695/648/0/47 | 0/0 |
| packages/knowledge-space-practice | 168/422/422/0/0 | 168/422/422/0/0 | 0/0 |
| packages/mastery-runtime-compat | 17/63/63/0/0 | 17/63/63/0/0 | 0/0 |
| packages/practice-core | 70/202/202/0/0 | 70/202/202/0/0 | 0/0 |
| packages/read-along | 35/122/122/0/0 | 35/122/122/0/0 | 0/0 |
| packages/sales-knowledge | 8/23/23/0/0 | 8/23/23/0/0 | 0/0 |
| packages/srs-engine | 117/303/303/0/0 | 117/303/303/0/0 | 0/0 |
| packages/storage | 22/82/82/0/0 | 22/82/82/0/0 | 0/0 |
| packages/types | 80/318/318/0/0 | 80/318/317/1/0 | 0/1 |
| packages/ui | 24/30/30/0/0 | 24/30/30/0/0 | 0/0 |
| packages/utils | 10/30/30/0/0 | 10/30/30/0/0 | 0/0 |
| packages/webhooks | 103/243/240/0/3 | 103/243/240/0/3 | 0/0 |
| services/session-service | 12/33/26/0/7 | 12/33/26/0/7 | 0/0 |
| services/worker | 10/48/48/0/0 | 10/48/48/0/0 | 0/0 |

Totals: baseline 25575 tests, 25155 passed, 9 failed, 411 skipped. Vitest 5.1 first run: 25575 tests, 25154 passed, 10 failed, 411 skipped. The test count is the same.

## Failure sets

Baseline (9 tests):

- `apps/storytime`: `make-accounts.test.ts` "fails closed on a class cell that starts with a tab". 
- `apps/www-reading-advantage`: `primary-page-images.test.ts` drift guard; `storytime-page-images.test.ts` "10 manifest entries and each source SHA-256 matches".
- `packages/architecture-enforcement`: `architecture-reconciliation-cli.test.ts` (production default boundaries); `architecture-v2-route-14d.test.ts` (preview_stages_current_delta_and_rebinds_four_files).
- `packages/db`: `connection-topology.integration.test.ts` (3 tests, need PgBouncer on 6432); `sales-phase2-review-a-durable.red.test.ts` and `sales-phase2-transaction-atomicity.red.test.ts` (suite failure: `@reading-advantage/sales-knowledge` is not built).
- `packages/game-cartridges-3d`: `typing-duel-port.test.ts` "matches the Forge source and tests without drift".

Vitest 5.1 first run, the differences from the baseline:

1. `packages/types` `wave2-types-regression-guard.test.ts` "remains test-bearing with at least 88 test cases". NEW. Cause: Vitest 5 breaking change 11. The test starts a nested `vitest run --reporter=json` and reads the JSON from stdout. Vitest 5 writes the JSON to `.vitest/json/output.json`. Fixed in `82b3f9182`: the test passes `--outputFile.json=<temp file>` and reads that file. The commit also adds `.vitest` to `.gitignore`. Result: `packages/types` 318 of 318 pass (`pnpm test`).
2. `apps/storytime` `make-accounts.test.ts`: 2 tests fail in the 5.1 run ("name cell" and "keeps the tree clean"). The baseline had 1 failure in the same file ("class cell"). These tests compare `git status` before and after. The `.vitest-result.json` files of the parallel workspaces appear as new untracked files during the run. This is an effect of the harness, not of Vitest. Proof: the file passes alone on both versions (26 of 26), and `pnpm --filter storytime test` on 5.1 without the JSON files gives 2017 passed, 4 expected fail, 11 skipped, 0 failed. The baseline failure of the same file has the same cause.
3. `apps/www-reading-advantage` `storytime-page-images.test.ts` (SHA-256 check) failed in the baseline and passed on 5.1. It reads image files. The cause is not investigated; do not count it as a gain of Vitest 5.
4. Remaining on 5.1: `primary-page-images` drift guard, the 2 `architecture-enforcement` tests, the 3 `db` topology tests with the 2 `db` suite failures, and the `game-cartridges-3d` Typing Duel test. All fail in the baseline by the same name. They are outside this card (the first is a known drift guard; the `db` ones need PgBouncer and a built `sales-knowledge`).

I re-ran only the changed workspaces after the fix (`packages/types`, `apps/storytime`), not the full suite a second time.

## Breaking changes checked (items of `pins.md`)

- 1 clearMocks default: no new failure in 43 configs without `clearMocks`. No config edit.
- 2 No parent config: `activity-tutorial`, `architecture-enforcement`, `config`, `read-along` ran with no timeout failure (the `architecture-enforcement` failures are in the baseline too).
- 3 Coverage glob: `activity-runtime` `test:coverage` (uses `coverage.include`) gives the same report on 4.1.8 and 5.1.2: 66 tests, 91.79 % statements, 81.91 % branches, 96.07 % functions, 93.56 % lines, same file list.
- 5 Indented `vi.hoisted`: the 4 files in `apps/marketing` and `apps/primary-advantage` pass. They are wrapped lines.
- 11 JSON reporter: the one test fault above.

## Lint and types

- No `vitest.config.ts` changed. The only edited source file is the `packages/types` test. `pnpm --filter @reading-advantage/types lint`: 0 errors, 2 warnings (existing `no-unused-vars` in `shared-contracts.test.ts`). `check-types` (`tsc --noEmit`): exit 0.

## Commits on the branch

| Sha | Header |
|---|---|
| `ba18e090d` | chore(deps): upgrade vitest to 5.1.2 |
| `82b3f9182` | fix(types): read Vitest 5 JSON reporter file in guard |
