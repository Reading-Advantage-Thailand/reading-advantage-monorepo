# Plan — Next.js security upgrade 16.4.1 to 16.4.6

Author model: opencode-go/hy4-flash-free
Status: active. PM approval 2026-11-30 at 05:20 and 05:35.

## Superseded note

The original light card recorded this work only and required no spec, review, or gate. PM 05:20 and 05:35 activate the existing track beside Reading and promote it to a minimal managed Red and Green workflow. The light-card text below is retained as superseded intent and is not in force.

> Light card. One registry line in `measure/tracks.md`. This card records the work only. Do not run the upgrade and do not change a dependency or a lockfile in this change. The www build prints `next upgrade --agent=security`. Each app gets its own upgrade, gates, render check, and own CD push. The CD deploy-traffic guard of d9c242832 reports held traffic for gated services; no traffic move is implied here. No spec, no review, no gates.

## Implementation location

Implementation runs on a dedicated worktree at `/home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade` on branch `security/nextjs-16-4-6-20261130`, cut from master. Do not reuse the older branch `security/next-16-4-6`; it sits 605 commits behind. No push, gcloud, deploy, production action, or merge into master at any point in this track. Master push stays held until P4.8. The PM decides production rollout after the branch passes. The isolated worktree holds ignored audit artifacts from review run `6582` at `measure/runs/nextjs_security_upgrade_20261127/spec-review-2e3df2c.*`; preserve them through the fast-forward.

## Setup, before the phase

Authoring on master is complete: `spec.md`, `plan.md`, `metadata.json`, and the author model line in `spec-review.md` were committed, and the registry row moved from Shelved to Active `[~]`. The independent spec review (`spec-review-2e3df2c`, status fail) ran before Red. This revision closes F1 to F5. `test-strategy.md` is written mechanically on the owner-specified scope. The PM asks for one review pass. No broad design-strategy pass applies. No task blocks on a decision.

## Phase 1: Next.js security patch and verification

Managed Measure roles Red, Green, review, and immutable acceptance run inside this one phase. Red writes the guards and fails on 16.4.1. Green makes the single patch change and the guards pass. Review and immutable acceptance gate the same phase. No separate Red, Green, verification, or review phase applies. All guards cover defensive normal behavior only: no exploit reproduction, no payload, and no offensive probe.

### P1.1 Guards (Red)

Add or reuse the exact files below. Do not introduce a testing framework.

**Pin guard file:** `tests/security-upgrade-version-guard.test.ts`. Reuse its existing `overrides` and direct-manifest checks. Red changes only the live `REQUIRED_OVERRIDE_PINS.next` expectation at line 163 and the `next` guard `fixedVersion` at line 275 to the failing 16.4.6 target, plus the accompanying live assertions. It must fail on 16.4.1. Supporting live version files: `tests/security-upgrade-guard-list.ts` line 43 (`next.fixedVersion`), `tests/security-upgrade-adversarial.test.ts` line 47 and live workspace/lock fixtures at 855, 859, 867, and `tests/security-upgrade-p2-adversarial.test.ts` lines 111, 710, 1122, 1192. Inspect `tests/security-upgrade-redeploy-list.test.ts` and `tests/security-upgrade-verification-ledger.test.ts` and edit only a live expectation that fails because of the patch. Preserve every historical fixture, comment, advisory specific case, and exploit or vulnerability reproduction test.

**Behavior guards:** reuse existing normal auth/cookie, account access, cache, and image regression tests. Where a category has no existing file, add the one precise new file and case named in the table below. Cases cover normal use and ordinary limits only.

| App | Auth and cookies | Ordinary account access | Cache | Images |
|---|---|---|---|---|
| www-reading-advantage | N/A (`docs/releases/v1.0.0-auth-removal.md`) | N/A (same source) | new `src/__tests__/next-cache-behavior.test.ts`: ordinary cache header on public page | `src/lib/__tests__/storytime-page-images.test.ts`, `src/lib/__tests__/primary-page-images.test.ts` |
| accounting | `app/api/auth/session/route.test.ts`, `app/api/auth/logout/route.test.ts`, `proxy.test.ts` | `app/api/auth/company/start/route.test.ts` | new `app/api/__tests__/cache-behavior.test.ts`: ordinary response caching | new `app/__tests__/image-handling.test.ts`: normal image render |
| accounts | `app/api/admin/employees/[accountId]/sessions/route.test.ts` | `scripts/demo-accounts.test.ts`, `scripts/product-role-rejection.test.ts` | N/A (no live cache guard; normal cache verified by browser check) | N/A (no image guard; normal image verified by browser check) |
| advantage-games | `src/lib/auth/server.test.ts`, `src/hooks/useSession.test.ts` | `src/features/auth/LoginForm.test.tsx`, `src/app/login/page.test.tsx` | `src/lib/adaptive-difficulty/session-persistence.test.ts` | `src/components/apk/AssetContractV2Qc.test.tsx`, `src/components/games/r3f/__tests__/SmokeScene.test.tsx` |
| codecamp-advantage | `lib/__tests__/company-oidc-cookie.test.ts`, `app/api/auth/session/route.test.ts` | `lib/__tests__/prod-smoke/phase-3-authentication-and-authorization.test.ts` | `lib/__tests__/prod-smoke/phase-7-cdn-and-caching.test.ts` | `lib/__tests__/smoke-local-image-script.test.ts` |
| reading-advantage | `__test__/session-schema.test.ts`, `__tests__/actions/sensitive-auth-boundaries.test.ts` | `__tests__/controllers/classroom-authorization.test.ts` | new `__tests__/cache-behavior.test.ts`: ordinary cache header | new `__tests__/image-handling.test.ts`: normal lesson image |
| sales-advantage | `lib/company-oidc-cookie.test.ts`, `app/api/auth/session/route.test.ts` | `app/api/auth/login/route.test.ts`, `lib/__tests__/sign-in-href.test.ts` | N/A (no live cache guard; normal cache verified by browser check) | N/A (no image guard; normal image verified by browser check) |
| science-advantage | `lib/auth/session.integration.test.ts`, `lib/auth/rate-limit.test.ts` | `lib/auth/server.integration.test.ts`, `lib/auth/session-id-separation.test.ts` | `lib/platform/cache-adapter.test.ts` | `scripts/__tests__/validate-images.test.ts` |
| storytime | `__tests__/login-session-policy.test.ts`, `__tests__/login-signin-handler.test.ts` | `__tests__/make-accounts.test.ts`, `__tests__/login-page-guard.test.tsx` | new `__tests__/cache-behavior.test.ts`: ordinary response caching | `__tests__/login-media-sign.test.ts` |
| workbooks | `proxy.test.ts` | `app/lib/workbook-permissions.test.ts`, `app/api/editions/route.test.ts` | new `app/lib/__tests__/cache-behavior.test.ts`: ordinary response caching | `app/lib/resolve-article-image-urls.test.ts` |
| primary-advantage | `lib/__tests__/proxy-matcher.test.ts`, `actions/__tests__/signupAction.test.ts` | `actions/__tests__/classroom.authorization.test.ts`, `actions/__tests__/article-actions.authorization.test.ts` | new `lib/__tests__/cache-behavior.test.ts`: ordinary response caching | `components/ui/__tests__/bucket-image.test.tsx` |

Run the guards and record the failing pin guard and the behavior-guard baseline. Red edits only guard files.

- [~] P1.1 Guards (Red): add or reuse the files in the tables above; pin guard fails on 16.4.1; behavior baseline recorded; no source, manifest, or lockfile edit. Strategy: `test-strategy.md`; role record: `measure/runs/nextjs_security_upgrade_20261127/strategy-5036274.log`.

**Red evidence (mid-red, 2026-11-30, branch `security/nextjs-16-4-6-20261130`).**
`phase_base_sha` and `role_base_sha` are both `7a4be820bba63408dda48b7ccf3308f5d468aa34` (strategy gate PASS). Frozen install ran `pnpm install --frozen-lockfile` under pnpm v11.8.0 through the heavy wrapper; installed root `next` resolves to 16.4.1. No manifest or lockfile change (`git status` shows only the guard files below).
- Pin guard edits (live expectations only, 16.4.1 to 16.4.6): `tests/security-upgrade-version-guard.test.ts` (`REQUIRED_OVERRIDE_PINS.next` line 163, refutation `nextEntry.fixedVersion` line 275 with its labeled assertions at lines 285/289/291, and the override-contract assertion at line 371) and `tests/security-upgrade-guard-list.ts` (`next.fixedVersion` line 43). Historical fixtures, comments, peer ranges, and exploit-specific tests untouched.
- Targeted Red command `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts`: 30 tests, 28 pass, 2 fail. Exact failures: `workspace contract > keeps the ten override pins exact ...` with `key=next expected=16.4.6 actual=16.4.1`, and `live version guard > fails while any locked version ...` with `package=next locked=16.4.1 fixed=16.4.6`. Both fail solely because the tree pins 16.4.1. A third failure line in the same live guard, `missing_line=image-size 2.`, also fails at unmodified HEAD (verified via `git stash` rerun: 1 failed / 29 passed at HEAD); it is pre-existing and out of scope.
- New ordinary behavior guards (8, all pass at HEAD): www `src/__tests__/next-cache-behavior.test.ts` (2 pass); accounting `app/api/__tests__/cache-behavior.test.ts` (2 pass) and `app/__tests__/image-handling.test.ts` (2 pass); reading `__tests__/cache-behavior.test.ts` (2 pass) and `__tests__/image-handling.test.ts` (2 pass); storytime `__tests__/cache-behavior.test.ts` (2 pass); workbooks `app/lib/__tests__/cache-behavior.test.ts` (2 pass); primary `lib/__tests__/cache-behavior.test.ts` (2 pass, runs LAST).
- Existing normal guards sampled in plan order: www storytime/primary page-images pass except the pre-existing `primary-page-images drift guard` failure (untouched file, fails at HEAD); accounting session route suite 7 pass (after workspace `utils` build; `auth` tsc emits dist despite a pre-existing `src/session.ts` TS7006); reading `__test__/session-schema.test.ts` + `controllers/classroom-authorization.test.ts` 28 pass; advantage-games `session-persistence.test.ts` 24 pass; codecamp `company-oidc-cookie.test.ts` 1 pass (after workspace `db` build); science `cache-adapter.test.ts` 16 pass via `vitest.unit.config.ts` and `validate-images.test.ts` 3 pass from the app dir with the DB-free root config; storytime `login-page-guard.test.tsx` 6 pass while `login-media-sign.test.ts` 4 fail base-expected (`lib/media/sign.ts` absent, per that file's own header); workbooks `resolve-article-image-urls.test.ts` 6 pass while `editions/route.test.ts` fails at collection on the unbuilt `@reading-advantage/domain` chain (pre-existing, untouched file); primary `proxy-matcher.test.ts` + `bucket-image.test.tsx` pass (12 tests total with the new guard); sales session route 3 pass; accounts sessions route blocked at collection on unbuilt `@reading-advantage/backend` (pre-existing).
- Pre-existing blocks left untouched (no source edit made): `@reading-advantage/auth` tsc reports `src/session.ts(98,55) TS7006` but still emits dist; `@reading-advantage/domain` build fails (`game-contracts`/`sales-knowledge` dists absent, `sales-mastery.ts` TS7006); science default vitest config requires a live test Postgres (unavailable), so DB-free configs are used; `validate-images.test.ts` must run with the app dir as CWD.

### P1.2 Implementation (Green)

- [x] P1.2 Implementation (Green): in one commit, change `pnpm-workspace.yaml` `overrides.next` at line 118 to 16.4.6, NOT a catalog entry. Set the eleven app hard pins to 16.4.6 in this order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST. Set `packages/api/package.json` line 67 hard pin to 16.4.6; keep the line 73 broad peer range. Change only the live version expectations named in P1.1. Regenerate the lockfile with `pnpm@11.8.0` from `package.json:5`. Minimal lock diff only; no React, TypeScript, pnpm, or framework major change. Re-run the guards; all pass.
  - Evidence: implementation commit `9613f5f8ffb223aa0a4c04d9d713b5f73c7147b9` changes exactly 14 files: `pnpm-workspace.yaml` (`overrides.next` only; catalog untouched), the eleven app `package.json` hard pins, `packages/api/package.json` hard pin at line 67 (line 73 broad peer `>=15.0.0 || >=16.0.0` unchanged), and `pnpm-lock.yaml`. No guard file, source file, React, TypeScript, pnpm, or framework major changed.
  - Gate: narrow command `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts -t "keeps the ten override pins exact|every direct next/react/react-dom entry"` exit 0, 2 passed / 28 skipped. Full pin guard `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts` exit 1 with 29 passed / 1 failed; the only failure is the pre-existing `missing_line=image-size 2.` at unmodified HEAD. Both Next-specific Red failures (`key=next expected=16.4.6 actual=16.4.1`, `package=next locked=16.4.1 fixed=16.4.6`) are gone. No new failure.
  - Lock diff: 107 insertions / 107 deletions, 41 hunks; only Next 16.4.1 to 16.4.6 resolution strings and ten `@next/*` / `next` integrity hashes. Unrelated registry drift (`caniuse-lite`, `baseline-browser-mapping`, AWS deprecation text, terser peer suffixes) is excluded.

### P1.3 Frozen-install and installed-version evidence

- [x] P1.3 Frozen-install evidence: `pnpm-workspace.yaml:140` sets `verifyDepsBeforeRun: false`, so a lockfile-only change can leave stale `node_modules`. Install with the frozen lockfile using the exact pinned pnpm. Before any heavy check, prove per app that the installed `next` resolves to 16.4.6 and record that evidence per app. Do not run an app check against a stale tree.
  - Evidence: frozen install `HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout 900 corepack pnpm@11.8.0 install --frozen-lockfile'` exit 0, "Already up to date", `Done in 465ms using pnpm v11.8.0`. First self-switching `pnpm install --frozen-lockfile` attempt hung on the shared pnpm store index lock; PM authorized termination of that exact heavy-run tree (exit 143 SIGTERM) and a single no-self-switch rerun, which passed. No dependency drift occurred.
  - Installed-version proof: resolved `next/package.json` from each workspace directory after frozen install. All twelve resolve to 16.4.6: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage, packages/api.

### P1.4 Rollback evidence

- [x] P1.4 Rollback evidence: record the rollback procedure, setting `overrides.next`, the hard pins, the live guard expectations, and the lockfile back to 16.4.1. This is not a deploy instruction.
  - Evidence: rollback is `git revert 9613f5f8ffb223aa0a4c04d9d713b5f73c7147b9`. That single revert restores `overrides.next`, the eleven app hard pins, the `packages/api` hard pin, and `pnpm-lock.yaml` to their 16.4.1 state. Green changed no guard expectation, so no guard file needs reverting; the live guard expectations stay at Red's 16.4.6 target and the pin guard returns to its expected Red failure. Then run `timeout 900 corepack pnpm@11.8.0 install --frozen-lockfile` to restore `node_modules` to Next 16.4.1. Never executed: no rollback, no deploy, no push.

### P1.5 Per-app sequential verification

- [ ] P1.5 Per-app sequential verification: after P1.3 evidence, for each app one at a time run type check, tests, and build through the heavy-run wrapper with `HEAVY_MIN_AVAIL_MB=1500` and `p2`. Run the normal-render browser check when a browser is available. Do not use production. Order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST.

### P1 final CD impact and handoff record

- [ ] P1 final CD impact and handoff record: report that the pin and lock change triggers `cd-apps` and `cd-www`, list the affected services and their gated or direct mode, and note that no traffic moves. Hand the passing branch to the PM. No merge, no push, and no deploy. Master push stays held until P4.8.

## Close, after the phase

One review pass covers the override, pins, live guard expectations, and lock diff: exact scope, app order, the `packages/api` peer range, and the minimal lockfile change. The immutable acceptance gate then records the phase result. Both sit in this same phase and use the role gate, not a separate incomplete review task. The PM decides production rollout and master push separately after the branch passes.
