# Rollout of the Vitest 5.1.2 merge (task 1.5)

Date: 2026-12-13. Merge commit `92d4aae97` on master.

## Merge

- Branch `deps/vitest-5-1`, tip `d5a76655f`. Commits: `ba18e090d` (upgrade), `82b3f9182` (types guard fix), `d5a76655f` (`AGENTS.md` lines).
- Merge `92d4aae97` (no fast-forward, no conflict) pushed 2026-12-13 06:19:19 UTC (13:19:20 ICT). Parent was `055bfd60f`.
- The merge diff: 43 `package.json` files, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.gitignore`, `AGENTS.md`, `packages/types/src/__tests__/wave2-types-regression-guard.test.ts`. No other file.
- Before the push, in the merge worktree: `pnpm install --frozen-lockfile` passed; `packages/types` vitest 318 of 318 passed; `www-reading-advantage` `tsc --noEmit` exit 0.

## Lockfile movers (merge range)

All belong to the Vitest chain. No runtime package moved.

| Package | Old | New |
|---|---|---|
| vitest | 4.1.8 | 5.1.2 |
| @vitest/coverage-v8, mocker, spy | 4.1.8 | 5.1.2 |
| @vitest/ui | 4.1.9 | 5.1.2 |
| @vitest/pretty-format, utils | 4.1.8, 4.1.9 | 5.1.2 |
| @vitest/expect, runner, snapshot | 4.1.8 | removed |
| @vitest/istanbul-lib-coverage, istanbul-lib-report | none | 2.1.2 |
| ast-v8-to-istanbul | 1.0.7 | 1.1.1 |
| chai | 6.2.2 | 6.3.0 |
| expect-type | 1.3.0 | 1.4.0 |
| tinybench | 2.9.0 | 6.2.5 |
| why-is-node-running | 2.3.0 | 3.2.1 |
| tinyexec | 0.3.2, 1.2.4 | adds 1.5.1 |
| js-tokens | 10.0.0, 4.0.0 | adds 10.0.2 |
| flatted | 3.4.2 | adds 3.6.1 |
| siginfo, stackback | 2.0.0, 0.0.2 | removed |
| @babel/helper-string-parser, es-module-lexer, obug, std-env, tinyrainbow | duplicate old versions | removed |

## Affected apps (`scripts/ci/affected-apps.mjs`, mode from `scripts/ci/apps.json`)

- direct: `www-reading-advantage`.
- gated: `primary-advantage`, `storytime`, `accounting`, `codecamp-advantage`, `marketing`, `accounts`.
- excluded: `sales-advantage`, `workbooks`, `reading-advantage`.

## Runs

| Run | Id | Result |
|---|---|---|
| CD — www-reading-advantage | 49076034569 | success (16 min 40 s) |
| CD — apps | 49076034573 | failure: 5 of 6 builds passed; `codecamp-advantage` failed |

### codecamp-advantage build failure (cd-apps)

- Failing step: Cloud Build `f54e8084-b061-4379-847b-29861a1f6ba3`, step 0 `build-image`, `codecamp-advantage#build` (`next build` type check).
- Log tail:
  - `app/[locale]/page.test.tsx(56,23): error TS2339: Property 'toHaveTextContent' does not exist on type 'Assertion<void, HTMLElement>'.`
  - `components/auth-entry.test.tsx(57,18): error TS2339: Property 'toHaveAttribute' does not exist on type 'Assertion<void, HTMLElement>'.` (5 errors in 2 files), then `Failed to type check.`
- Cause (diagnosis, not fixed): `apps/codecamp-advantage/jest-dom.d.ts` holds `import "@testing-library/jest-dom";`. That import extends the Jest matcher types. Vitest 5 does not read `jest.Matchers` (breaking change 15 of `pins.md`). The Vitest entry is `@testing-library/jest-dom/vitest`. The app tsconfig includes `**/*.ts` and excludes only `**/__tests__/**`, so `next build` checks the two test files that sit outside `__tests__`.
- Gap in task 1.3: the suite and the per-workspace checks did not run `check-types` or `build` for the apps. Tests do not type check.
- Effect: no codecamp-advantage candidate revision exists from this merge. Live codecamp traffic is unchanged (`codecamp-advantage-00029-jir`, 100 percent). The app cannot build on master until the import changes.

## www-reading-advantage (direct deploy)

- Before: live revision `www-reading-advantage-00285-nrm` (created 2026-12-12 11:54:20 UTC), 100 percent. ERROR logs in the 10 minutes before the push: 0 (also 0 in the 60 minutes before).
- After: revision `www-reading-advantage-00286-gd7` (created 06:34:58 UTC) took 100 percent traffic. The run ended 06:36:01 UTC.
- Rollback target: `www-reading-advantage-00285-nrm`. The PM runs every traffic command. Tags kept on the service: `www-rollback` (`00274-pp5`), `next1646` (`00277-gqj`).
- Codes on `https://www.reading-advantage.com` at 06:37 and 06:46 UTC: `/` 307, `/en` 200, `/th` 200, `/en/blog` 200, `/th/blog` 200, `/en/services/managed-service` 200, `/en/products/science-advantage` 200. Same as the earlier release.
- ERROR logs since 06:35 UTC (service `www-reading-advantage`, project `www-reading-advantage`): 0 at 06:41 (about 6 minutes after) and 0 at 06:45 (about 10 minutes after).

## Gated candidates from this merge (no traffic)

| App | Candidate revision | Tag |
|---|---|---|
| primary-advantage | `primary-advantage-app-00174-fov` | `pa-d8e0bece` |
| storytime | `storytime-app-00059-waj` | `st-de9f1f6e` |
| accounting | `accounting-00034-fos` | `candidate` |
| marketing | `marketing-00048-yon` | `ca538c976` |
| accounts | `accounts-00043-fem` | `ac-49a00bfa` |
| codecamp-advantage | none (build failed) | none |

Live revisions stay as before: primary `00171-jec`, storytime `00057-gep`, accounting `00032-leh`, marketing `00045-map`, accounts `00040-zuk`.

Facts changed for the company: none (test tooling; the www revision has the same runtime code).

## Fix for the codecamp-advantage build (added 2026-12-13)

- Fix commit `e3f6ec979` `fix(codecamp): import jest-dom from the vitest entry`: `apps/codecamp-advantage/jest-dom.d.ts` now holds `import "@testing-library/jest-dom/vitest";` (one line changed). The runtime setup `lib/__tests__/setup.ts` already uses `@testing-library/jest-dom/matchers` with `expect.extend`; it needed no change.
- Pushed to master 2026-12-13 06:53:13 UTC (13:53:13 ICT). `affected-apps` on the push printed `["codecamp-advantage"]` (gated).
- Checks in the fix worktree (all through heavy-run, `HEAVY_MEMORY_MAX=14G`):
  - `pnpm install --frozen-lockfile` passed.
  - `turbo run check-types --force`: 69 of 71 tasks passed. `codecamp-advantage` passes. Two tasks fail: `storytime` (4 errors TS2307, `.webp` and `.svg` modules not found) and `reading-advantage` (9 errors TS2307, `.jpg`, `.webp`, `.svg` modules not found). The cause is not Vitest: the worktree has no generated `next-env.d.ts` (the Next image module types), because no `next build` ran there before the check. CI runs the build first. No `toHaveTextContent`, jest-dom or vitest type error appears in any app or package. I did not run the same sweep on the commit before the merge.
  - `turbo run build --filter=codecamp-advantage --force` (as the Dockerfile does, `NODE_ENV=production`, no secret): exit 0, 23 of 23 tasks passed.
  - `pnpm --filter codecamp-advantage exec vitest run`: 1117 passed, 200 skipped, 0 failed (same counts as the baseline).
- cd-apps run `49078922566`: success (12 min 37 s). Build and deploy `codecamp-advantage`: success.
- Candidate: `codecamp-advantage-00043-xis`, tag `sso-candidate` (no traffic). Live stays `codecamp-advantage-00029-jir` at 100 percent (read-only check).
- All six gated apps now have a candidate from the Vitest 5.1.2 merge (five in the table above, codecamp here).
