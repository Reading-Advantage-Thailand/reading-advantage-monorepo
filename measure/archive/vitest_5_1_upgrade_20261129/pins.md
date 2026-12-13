# Vitest pins and the 5.1 target (task 1.1)

Date: 2026-12-13. Base: master `ace36fb63`. No package file changed by this task.

## Result in short

- 63 vitest-family pin lines in 44 `package.json` files (44 `vitest`, 18 `@vitest/coverage-v8`, 1 `@vitest/ui`).
- The lockfile resolves `vitest` to one version, `4.1.8`, for 44 importers.
- The latest Vitest 5.1 version on npm is `5.1.2` (published 2026-11-25). dist-tag `latest` is `5.1.2`.
- The upgrade needs no Vite change. The upgrade needs no Node change on CI and in the Docker images.
- The upgrade needs one new Node floor for local use and for the `engines` field of two services (see "Node").
- Three workspaces use Jest, not Vitest: `apps/advantage-games`, `apps/reading-advantage`, `packages/reading-advantage-scripts`.

## Pins by file

One override in `pnpm-workspace.yaml` forces every `vitest` request to `4.1.8`. This includes the `catalog:` request in `packages/read-along`. The catalog has no `vitest` entry.

| File | Line | Entry | Version |
|---|---|---|---|
| `pnpm-workspace.yaml` | 54 | catalog `@vitest/coverage-v8` | `^4.1.8` |
| `pnpm-workspace.yaml` | 121 | overrides `vitest` | `4.1.8` |
| `pnpm-workspace.yaml` | 122 | overrides `vite` (context) | `8.1.6` |
| `pnpm-workspace.yaml` | 128 | overrides `@vitejs/plugin-react` (context) | `6.0.3` |
| `pnpm-workspace.yaml` | 72 | catalog `jsdom` (context) | `^29.1.1` |
| `pnpm-workspace.yaml` | 51 | catalog `@types/node` (context) | `^20.19.25` |
| `apps/accounting/package.json` | 45 | `vitest` | `4.1.8` |
| `apps/accounts/package.json` | 36 | `@vitest/coverage-v8` | `catalog:` |
| `apps/accounts/package.json` | 41 | `vitest` | `4.1.8` |
| `apps/codecamp-advantage/package.json` | 71 | `vitest` | `4.1.8` |
| `apps/marketing/package.json` | 42 | `vitest` | `4.1.8` |
| `apps/primary-advantage/package.json` | 131 | `vitest` | `4.1.8` |
| `apps/sales-advantage/package.json` | 63 | `vitest` | `4.1.8` |
| `apps/science-advantage/package.json` | 95 | `@vitest/coverage-v8` | `catalog:` |
| `apps/science-advantage/package.json` | 96 | `@vitest/ui` | `^4.1.8` |
| `apps/science-advantage/package.json` | 105 | `vitest` | `4.1.8` |
| `apps/storytime/package.json` | 44 | `vitest` | `4.1.8` |
| `apps/workbooks/package.json` | 30 | `vitest` | `4.1.8` |
| `apps/www-reading-advantage/package.json` | 70 | `@vitest/coverage-v8` | `catalog:` |
| `apps/www-reading-advantage/package.json` | 79 | `vitest` | `4.1.8` |
| `packages/activity-react/package.json` | 31 | `@vitest/coverage-v8` | `catalog:` |
| `packages/activity-react/package.json` | 37 | `vitest` | `4.1.8` |
| `packages/activity-runtime/package.json` | 31 | `@vitest/coverage-v8` | `catalog:` |
| `packages/activity-runtime/package.json` | 33 | `vitest` | `4.1.8` |
| `packages/activity-tutorial/package.json` | 32 | `vitest` | `4.1.8` |
| `packages/advantage-play-kit-3d/package.json` | 139 | `@vitest/coverage-v8` | `catalog:` |
| `packages/advantage-play-kit-3d/package.json` | 142 | `vitest` | `4.1.8` |
| `packages/advantage-play-kit/package.json` | 87 | `@vitest/coverage-v8` | `catalog:` |
| `packages/advantage-play-kit/package.json` | 92 | `vitest` | `4.1.8` |
| `packages/ai/package.json` | 42 | `vitest` | `4.1.8` |
| `packages/api/package.json` | 70 | `vitest` | `4.1.8` |
| `packages/architecture-enforcement/package.json` | 38 | `@vitest/coverage-v8` | `catalog:` |
| `packages/architecture-enforcement/package.json` | 40 | `vitest` | `4.1.8` |
| `packages/auth-client/package.json` | 37 | `vitest` | `4.1.8` |
| `packages/auth/package.json` | 62 | `vitest` | `4.1.8` |
| `packages/avatar-kit/package.json` | 26 | `vitest` | `4.1.8` |
| `packages/backend/package.json` | 66 | `vitest` | `4.1.8` |
| `packages/codecamp-knowledge/package.json` | 48 | `@vitest/coverage-v8` | `catalog:` |
| `packages/codecamp-knowledge/package.json` | 51 | `vitest` | `4.1.8` |
| `packages/config/package.json` | 28 | `vitest` | `4.1.8` |
| `packages/db/package.json` | 112 | `vitest` | `4.1.8` |
| `packages/domain/package.json` | 236 | `vitest` | `4.1.8` |
| `packages/game-cartridges-3d/package.json` | 472 | `@vitest/coverage-v8` | `catalog:` |
| `packages/game-cartridges-3d/package.json` | 476 | `vitest` | `4.1.8` |
| `packages/game-cartridges/package.json` | 43 | `@vitest/coverage-v8` | `catalog:` |
| `packages/game-cartridges/package.json` | 46 | `vitest` | `4.1.8` |
| `packages/game-contracts/package.json` | 29 | `@vitest/coverage-v8` | `catalog:` |
| `packages/game-contracts/package.json` | 32 | `vitest` | `4.1.8` |
| `packages/integrations/github/package.json` | 32 | `vitest` | `4.1.8` |
| `packages/knowledge-space-core/package.json` | 62 | `@vitest/coverage-v8` | `catalog:` |
| `packages/knowledge-space-core/package.json` | 64 | `vitest` | `4.1.8` |
| `packages/knowledge-space-practice/package.json` | 36 | `@vitest/coverage-v8` | `catalog:` |
| `packages/knowledge-space-practice/package.json` | 38 | `vitest` | `4.1.8` |
| `packages/mastery-runtime-compat/package.json` | 39 | `vitest` | `4.1.8` |
| `packages/practice-core/package.json` | 36 | `@vitest/coverage-v8` | `catalog:` |
| `packages/practice-core/package.json` | 38 | `vitest` | `4.1.8` |
| `packages/read-along/package.json` | 25 | `vitest` | `catalog:` (no catalog entry; the override gives `4.1.8`) |
| `packages/sales-knowledge/package.json` | 34 | `vitest` | `4.1.8` |
| `packages/srs-engine/package.json` | 77 | `@vitest/coverage-v8` | `catalog:` |
| `packages/srs-engine/package.json` | 79 | `vitest` | `4.1.8` |
| `packages/storage/package.json` | 35 | `vitest` | `4.1.8` |
| `packages/types/package.json` | 40 | `vitest` | `4.1.8` |
| `packages/ui/package.json` | 56 | `vitest` | `4.1.8` |
| `packages/utils/package.json` | 50 | `vitest` | `4.1.8` |
| `packages/webhooks/package.json` | 33 | `vitest` | `4.1.8` |
| `services/session-service/package.json` | 51 | `@vitest/coverage-v8` | `catalog:` |
| `services/session-service/package.json` | 55 | `vitest` | `4.1.8` |
| `services/worker/package.json` | 51 | `@vitest/coverage-v8` | `catalog:` |
| `services/worker/package.json` | 54 | `vitest` | `4.1.8` |

Other files checked:

- Root `package.json`: no vitest pin. Script `test:codecamp-cold-start` (line 18) runs `node node_modules/vitest/vitest.mjs`. Vitest 5.1.2 still has `bin.vitest = ./vitest.mjs`, so the path stays valid. `nodeLinker: hoisted` puts vitest in the root `node_modules`.
- `.pnpmfile.cjs`: only a `drizzle-orm` peer fix. No vitest entry.
- `.nvmrc`: absent. Root `package.json`: no `engines`. `packageManager` is `pnpm@11.8.0`.
- `apps/advantage-games/.agents/skills/react-three-fiber/assets/starter_r3f/package.json` has `vite ^6.0.11`. It is a skill asset, not a workspace. Out of scope.
- `vite` pins (context): `apps/marketing` `8.1.0` (line 41), `apps/activity-vinext-fixture` `8.1.0` (line 18), `packages/game-cartridges-3d` `catalog:` (line 477). The override forces all to `8.1.6`.

## Lockfile (`pnpm-lock.yaml`)

Overrides block (lines 319 to 334) holds `vitest: 4.1.8` and `vite: 8.1.6`.

| Package | Resolved version | Importers |
|---|---|---|
| `vitest` | `4.1.8` | 44 (every importer in the table above that has a `vitest` line, including `packages/read-along`) |
| `@vitest/coverage-v8` | `4.1.8` | 18 |
| `@vitest/ui` | `4.1.9` | 1 (`apps/science-advantage`; the range `^4.1.8` resolved above the override) |
| `vite` | `8.1.6` | 3 (`apps/activity-vinext-fixture`, `apps/marketing`, `packages/game-cartridges-3d`) |
| `jsdom` | `29.1.1` | 17 |
| `@vitejs/plugin-react` | `6.0.3` | 2 |
| `@types/node` | `20.19.43` | 31 importers (a `26.6.5` build also exists as a peer of some vitest snapshots) |

The lockfile has five `vitest@4.1.8(...)` snapshots. They differ in the `@types/node` (20.19.43 or 26.6.5), `vite`, and `@vitest/ui` peer sets.

## Config files (git-tracked)

46 vitest config files (the root file included) and 3 vite config files (`apps/activity-vinext-fixture`, `apps/marketing`, `packages/game-cartridges-3d/qc`):

- Root: `vitest.config.ts` (sets `testTimeout: 120_000` only).
- Apps: `apps/accounting`, `apps/accounts`, `apps/codecamp-advantage`, `apps/marketing`, `apps/primary-advantage`, `apps/sales-advantage`, `apps/storytime`, `apps/workbooks`, `apps/www-reading-advantage` (each `vitest.config.ts`); `apps/marketing/vite.config.ts`; `apps/activity-vinext-fixture/vite.config.ts`.
- `apps/science-advantage`: `vitest.config.ts`, `vitest.unit.config.ts`, `vitest.integration.config.ts`, `vitest.scripts.config.ts`, `vitest.verification.config.ts`, `lib/__tests__/vitest.config.ts` (uses `mergeConfig` with the unit config).
- Packages (each `vitest.config.ts`): `activity-react`, `activity-runtime`, `advantage-play-kit-3d`, `advantage-play-kit`, `ai`, `api`, `auth-client`, `auth`, `avatar-kit`, `backend`, `codecamp-knowledge`, `db`, `domain`, `game-cartridges-3d` (plus `qc/vite.config.ts`), `game-cartridges`, `game-contracts`, `integrations/github`, `knowledge-space-core`, `knowledge-space-practice`, `mastery-runtime-compat`, `practice-core`, `sales-knowledge`, `srs-engine`, `storage`, `types`, `ui`, `utils`, `webhooks`.
- Services: `services/session-service/vitest.config.ts`, `services/worker/vitest.config.ts`.
- No `vitest.workspace` file. No `test.projects`. No `poolOptions`. No `extends`.
- Four workspaces with a vitest pin have no config file: `packages/activity-tutorial`, `packages/architecture-enforcement`, `packages/config`, `packages/read-along`.

## Latest 5.1.x and its peers

Source: `pnpm view vitest` on 2026-12-13. dist-tags: `latest` 5.1.2, `beta` 5.2.0-beta.2, `rc` 5.0.0-rc.4, `V4` 4.1.12, `V3` 3.2.7. The 5.1 versions are `5.1.0` (2026-11-02), `5.1.1` (2026-11-18), `5.1.2` (2026-11-25). Target: `5.1.2`.

| Item | Requirement of 5.1.2 | Repository value | Fits |
|---|---|---|---|
| Node (`engines`) | `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` | local `v24.19.0`; CI `22` (setup-node); Dockerfiles `node:22-alpine` | yes |
| `vite` (peer, required) | `^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0` | `8.1.6` (override) | yes |
| `jsdom` (peer, optional) | `*` | `29.1.1` | yes |
| `@types/node` (peer, optional) | `^22.0.0 \|\| >=24.0.0` | `20.19.43` in 31 importers | no (warning only) |
| `@vitest/coverage-v8` (peer of vitest) | exactly `5.1.2` | catalog `^4.1.8` | change needed |
| `@vitest/ui` (peer of vitest) | exactly `5.1.2` | `^4.1.8` | change needed |
| `@vitest/coverage-v8` peer `vitest` | exactly `5.1.2` | override `4.1.8` | change needed |
| `@opentelemetry/api` (peer, optional) | `^1.9.0` | `1.9.1` | yes |

`vite` is a required peer of Vitest 5, not a dependency. `pnpm` installs peers automatically. `vite` already resolves from the override, so no workspace needs a new `vite` entry.

### Node

- No change for CI, the Docker images, or the Node you use here.
- Vitest 5 does not run on Node 20. `services/session-service/package.json` and `services/worker/package.json` declare `engines.node >=20.12.0` (line 8). The services build on `node:22-alpine`. Proposal: raise both to `>=22.12.0` in task 1.2 so the declaration is true. This is an optional edit.
- The Jest app `apps/advantage-games` has a Node 20 workflow in its own `.github` folder. Jest is not affected.

### `@types/node`

- The catalog holds `^20.19.25`. The peer of Vitest 5.1.2 wants `^22 || >=24`. The peer is optional, so pnpm prints a warning and installs. No `@types/node` change is needed to run tests.
- Decide in task 1.2: accept the warning, or add `peerDependencyRules.allowedVersions` for `vitest>@types/node`. Do not change the `@types/node` catalog in this card.

## Vitest 5 breaking changes that touch this repository

Source: https://vitest.dev/guide/migration (read 2026-12-13, page for Vitest 5.0, site shows v5.1.2).

| # | Breaking change | Where it touches us | Action |
|---|---|---|---|
| 1 | `clearMocks` defaults to `true` | 43 of 46 vitest configs do not set `clearMocks`. `packages/advantage-play-kit`, `advantage-play-kit-3d`, `game-cartridges-3d` already set it. | Run the full suite. If a test fails because call history was cleared, fix the test or set `clearMocks: false` in that config. |
| 2 | No config lookup in parent directories | `packages/activity-tutorial`, `architecture-enforcement`, `config`, `read-along` have no config. In 4.1.8 they may load the root `vitest.config.ts` (`testTimeout: 120_000`). In 5.1 they use the 5 s default. `architecture-enforcement` parses source trees. | Add a `vitest.config.ts` with `testTimeout: 120_000` to the four packages if a test times out. Check in task 1.3. |
| 3 | Coverage `include` and `exclude` match relative to the project root, and a pattern without a wildcard is a directory | Configs with `coverage.include`: `apps/accounts`, `apps/www-reading-advantage` (`src/**`), `packages/activity-react`, `activity-runtime`, `advantage-play-kit`, `services/session-service`, `services/worker`. `exclude` in `activity-react`, `activity-runtime`, `advantage-play-kit`. | Compare the covered file list before and after. All patterns are already relative. |
| 4 | Glob coverage thresholds no longer inherit `perFile` | No config sets `perFile`. | None. |
| 5 | Hoisted `vi.mock`, `vi.unmock`, `vi.hoisted` outside the top level now throw | A text scan found 4 indented `vi.hoisted(` lines in `apps/marketing/app/__tests__/ai-credential-lifecycle.test.ts`, `apps/marketing/app/__tests__/phase-2-settings-structured-logging.test.ts`, `apps/primary-advantage/components/lesson/games/__tests__/cloze-deck-prefetch.behavior.test.tsx`, `apps/primary-advantage/components/lesson/games/__tests__/audio-unmount-cleanup.behavior.test.tsx`. They are probably wrapped lines of a top-level `const x = vi.hoisted(...)`. | Confirm in task 1.3 (the suite shows any real fault). |
| 6 | Unawaited `resolves` and `rejects` assertions fail the test | The scan found no line in `apps`, `packages`, `services` with a bare `expect(...).resolves/rejects` and no `await` or `return` on the same line. Multi-line forms are not covered by the scan. | Suite run in task 1.3 finds the rest. |
| 7 | Class mocks keep prototype methods | Not scannable. | Suite run in task 1.3. |
| 8 | Fake timers mock `Temporal` | The repository has no `Temporal.` use. | None. |
| 9 | `toThrow("")` matches any message | No `toThrow("")` in the repository. | None. |
| 10 | `testNamePattern` matches the `>`-joined name | No script in a tracked `package.json` uses `-t`. | Use `-t` with one segment in the `AGENTS.md` lines (task 1.4). |
| 11 | JSON and JUnit reporters write to a file; HTML reporter moved to `.vitest/` | No config or CI step selects a test reporter. Coverage `reporter` entries (`text`, `lcov`, `html`, `json-summary`) are coverage reporters and are not affected. | None. Add `.vitest` to `.gitignore` when a run creates it (`.gitignore` has no `vitest` line). |
| 12 | Worker ids are 1-based (`VITEST_POOL_ID`, `VITEST_WORKER_ID`) | `apps/storytime/scripts/checks/runner.ts:136` tests `process.env.VITEST_WORKER_ID !== undefined`. | Safe: the test is for presence, not for the value `0`. |
| 13 | Removed entry points (`vitest/coverage`, `vitest/reporters`, `vitest/environments`, `vitest/snapshot`, `vitest/runners`, `vitest/suite`, `vitest/mocker`) | No import of these in `apps`, `packages`, `services`. | None. |
| 14 | `@vitest/expect`, `@vitest/runner`, `@vitest/ws-client` no longer used by vitest | No direct use in `apps`, `packages`, `services`. | None. |
| 15 | Assertion types take `<R, T>`; `jest.Matchers` is not read | No `jest.Matchers` or `Assertion<` declaration in `apps`, `packages`, `services`. `@testing-library/jest-dom` types are used in setup files. | Run `check-types` in task 1.3 for the packages that import `@testing-library/jest-dom/vitest`. |
| 16 | Benchmark API rewrite; `test.sequential` removed | No `bench` import and no `.sequential` in `apps`, `packages`, `services`. | None. |
| 17 | Inline projects inherit root config; shared Vite server | No config uses `test.projects`. | None. |
| 18 | Vitest UI needs a token URL | `apps/science-advantage` depends on `@vitest/ui`. No tracked script uses `--ui`, `bench`, `--reporter`, or `-t`. | Open the URL that Vitest prints when you start the UI by hand. No config change. |
| 19 | DOM environment globals update the window | 17 jsdom importers. | Suite run in task 1.3. |
| 20 | `vite` is a peer, not a dependency | The override pins `vite` to `8.1.6`. | None. |

Latent issue, not caused by Vitest 5: `packages/advantage-play-kit/vitest.config.ts:6` sets `environmentMatchGlobs`. Vitest 4 removed this option, so it is already ignored. Tests in `src/assets` and `scripts` run in `jsdom`. Do not fix it in this card. Record it in `measure/tech-debt.md` only if task 1.3 shows a failure from it.

## Jest workspaces (verified by dependency scan of 50 tracked `package.json` files)

- `apps/advantage-games`: `jest`, `jest-environment-jsdom` (catalog).
- `apps/reading-advantage`: `jest`, `jest-environment-jsdom` (catalog), `@types/jest ^30.0.0`.
- `packages/reading-advantage-scripts`: `jest` (catalog).

These three have no Vitest pin. The upgrade does not touch them. The `pnpm-workspace.yaml` Jest catalog entries (`jest ^30.2.0`, `jest-environment-jsdom ^30.2.0`) stay.

## Proposed change list for task 1.2

Work on a branch in a worktree. Do not push to master: a push that changes a `package.json` or `pnpm-lock.yaml` starts the CD workflows.

1. `pnpm-workspace.yaml`:
   - line 54: catalog `"@vitest/coverage-v8": ^4.1.8` to `5.1.2`.
   - line 121: overrides `vitest: 4.1.8` to `5.1.2`.
   - Leave `vite: 8.1.6` as is.
2. 43 `package.json` files with an exact `"vitest": "4.1.8"`: change to `5.1.2`. They are the files of the table above, except `packages/read-along/package.json`. Two lines are not `vitest`: `apps/science-advantage/package.json` line 96 `@vitest/ui ^4.1.8` to `5.1.2`.
3. `packages/read-along/package.json` line 25: `"vitest": "catalog:"` has no catalog entry. Keep as is (the override resolves it) or change to `5.1.2` for consistency. Recommended: `5.1.2`.
4. The 18 `@vitest/coverage-v8` lines use `catalog:`. No edit.
5. `services/session-service/package.json` and `services/worker/package.json` line 8: `engines.node` `>=20.12.0` to `>=22.12.0` (optional).
6. `pnpm-lock.yaml`: regenerate with `pnpm install --lockfile-only`, run through `heavy-run.sh`. Expect the `overrides` block, 44 `vitest` importers, 18 `@vitest/coverage-v8` importers, and the `@vitest/ui` importer to change.
7. Config files: no edit planned. Candidates after task 1.3: a `vitest.config.ts` with `testTimeout: 120_000` in the four packages without a config (risk 2), or `clearMocks: false` in a config (risk 1).
8. `.gitignore`: add `.vitest` only if a run creates the directory.
9. `AGENTS.md` (task 1.4, not 1.2): two lines, Red/Green loops use `vitest --changed <base>`; gates run the full suite.
