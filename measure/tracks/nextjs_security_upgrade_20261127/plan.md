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

- [x] P1.1 Guards (Red): add or reuse the files in the tables above; pin guard fails on 16.4.1; behavior baseline recorded; no source, manifest, or lockfile edit. Strategy: `test-strategy.md`; role record: `measure/runs/nextjs_security_upgrade_20261127/strategy-5036274.log`. Evidence: Red commit `2d04adaf553d7bfcbacb95c5b14ceb155f9e6bcc` (pin guard 28 pass / 2 fail on 16.4.1; 8 new guards pass; baseline recorded); Green verification commit `a6fe894b07ab364ae6cd02fa46f637b1228935a4` aligns the two remaining live 16.4.1 expectations. No source, manifest, or lockfile edit was made in Red.

**Red evidence (mid-red, 2026-11-30, branch `security/nextjs-16-4-6-20261130`).**
`phase_base_sha` and `role_base_sha` are both `7a4be820bba63408dda48b7ccf3308f5d468aa34` (strategy gate PASS). Frozen install ran `pnpm install --frozen-lockfile` under pnpm v11.8.0 through the heavy wrapper; installed root `next` resolves to 16.4.1. No manifest or lockfile change (`git status` shows only the guard files below).
- Pin guard edits (live expectations only, 16.4.1 to 16.4.6): `tests/security-upgrade-version-guard.test.ts` (`REQUIRED_OVERRIDE_PINS.next` line 163, refutation `nextEntry.fixedVersion` line 275 with its labeled assertions at lines 285/289/291, and the override-contract assertion at line 371) and `tests/security-upgrade-guard-list.ts` (`next.fixedVersion` line 43). Historical fixtures, comments, peer ranges, and exploit-specific tests untouched.
- Targeted Red command `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts`: 30 tests, 28 pass, 2 fail. Exact failures: `workspace contract > keeps the ten override pins exact ...` with `key=next expected=16.4.6 actual=16.4.1`, and `live version guard > fails while any locked version ...` with `package=next locked=16.4.1 fixed=16.4.6`. Both fail solely because the tree pins 16.4.1. A third failure line in the same live guard, `missing_line=image-size 2.`, also fails at unmodified HEAD (verified via `git stash` rerun: 1 failed / 29 passed at HEAD); it is pre-existing and out of scope.
- New ordinary behavior guards (8, all pass at HEAD): www `src/__tests__/next-cache-behavior.test.ts` (2 pass); accounting `app/api/__tests__/cache-behavior.test.ts` (2 pass) and `app/__tests__/image-handling.test.ts` (2 pass); reading `__tests__/cache-behavior.test.ts` (2 pass) and `__tests__/image-handling.test.ts` (2 pass); storytime `__tests__/cache-behavior.test.ts` (2 pass); workbooks `app/lib/__tests__/cache-behavior.test.ts` (2 pass); primary `lib/__tests__/cache-behavior.test.ts` (2 pass, runs LAST).
- Existing normal guards sampled in plan order: www storytime/primary page-images pass except the pre-existing `primary-page-images drift guard` failure (untouched file, fails at HEAD); accounting session route suite 7 pass (after workspace `utils` build; `auth` tsc emits dist despite a pre-existing `src/session.ts` TS7006); reading `__test__/session-schema.test.ts` + `controllers/classroom-authorization.test.ts` 28 pass; advantage-games `session-persistence.test.ts` 24 pass; codecamp `company-oidc-cookie.test.ts` 1 pass (after workspace `db` build); science `cache-adapter.test.ts` 16 pass via `vitest.unit.config.ts` and `validate-images.test.ts` 3 pass from the app dir with the DB-free root config; storytime `login-page-guard.test.tsx` 6 pass while `login-media-sign.test.ts` 4 fail base-expected (`lib/media/sign.ts` absent, per that file's own header); workbooks `resolve-article-image-urls.test.ts` 6 pass while `editions/route.test.ts` fails at collection on the unbuilt `@reading-advantage/domain` chain (pre-existing, untouched file); primary `proxy-matcher.test.ts` + `bucket-image.test.tsx` pass (12 tests total with the new guard); sales session route 3 pass; accounts sessions route blocked at collection on unbuilt `@reading-advantage/backend` (pre-existing).
- Pre-existing blocks left untouched (no source edit made): `@reading-advantage/auth` tsc reports `src/session.ts(98,55) TS7006` but still emits dist; `@reading-advantage/domain` build fails (`game-contracts`/`sales-knowledge` dists absent, `sales-mastery.ts` TS7006); science default vitest config requires a live test Postgres (unavailable), so DB-free configs are used; `validate-images.test.ts` must run with the app dir as CWD.

### P1.2 Implementation (Green)

- [x] P1.2 Implementation (Green): in one commit, change `pnpm-workspace.yaml` `overrides.next` at line 118 to 16.4.6, NOT a catalog entry. Set the eleven app hard pins to 16.4.6 in this order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST. Set `packages/api/package.json` line 67 hard pin to 16.4.6; keep the line 73 broad peer range. Change only the live version expectations named in P1.1. Regenerate the lockfile with `pnpm@11.8.0` from `package.json:5`. Minimal lock diff only; no React, TypeScript, pnpm, or framework major change. Re-run the guards; all pass. Evidence commits: `9613f5f8ffb223aa0a4c04d9d713b5f73c7147b9` (patch) and `a6fe894b07ab364ae6cd02fa46f637b1228935a4` (two live guard expectations). The full pin guard retains its pre-existing `missing_line=image-size 2.` failure, so not all guards pass.
  - Evidence: implementation commit `9613f5f8ffb223aa0a4c04d9d713b5f73c7147b9` changes exactly 14 files: `pnpm-workspace.yaml` (`overrides.next` only; catalog untouched), the eleven app `package.json` hard pins, `packages/api/package.json` hard pin at line 67 (line 73 broad peer `>=15.0.0 || >=16.0.0` unchanged), and `pnpm-lock.yaml`. No guard file, source file, React, TypeScript, pnpm, or framework major changed.
  - Gate: narrow command `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts -t "keeps the ten override pins exact|every direct next/react/react-dom entry"` exit 0, 2 passed / 28 skipped. Full pin guard `pnpm exec vitest run tests/security-upgrade-version-guard.test.ts` exit 1 with 29 passed / 1 failed; the only failure is the pre-existing `missing_line=image-size 2.` at unmodified HEAD. Both Next-specific Red failures (`key=next expected=16.4.6 actual=16.4.1`, `package=next locked=16.4.1 fixed=16.4.6`) are gone. No new failure.
  - Lock diff: 107 insertions / 107 deletions, 41 hunks; only Next 16.4.1 to 16.4.6 resolution strings and ten `@next/*` / `next` integrity hashes. Unrelated registry drift (`caniuse-lite`, `baseline-browser-mapping`, AWS deprecation text, terser peer suffixes) is excluded.

### P1.3 Frozen-install and installed-version evidence

- [x] P1.3 Frozen-install evidence: `pnpm-workspace.yaml:140` sets `verifyDepsBeforeRun: false`, so a lockfile-only change can leave stale `node_modules`. Install with the frozen lockfile using the exact pinned pnpm. Before any heavy check, prove per app that the installed `next` resolves to 16.4.6 and record that evidence per app. Do not run an app check against a stale tree. Evidence commit: `f2741a3fc271ecbf48da9b33226b9010aa4ac2b4`.
  - Evidence: frozen install `HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout 900 corepack pnpm@11.8.0 install --frozen-lockfile'` exit 0, "Already up to date", `Done in 465ms using pnpm v11.8.0`. First self-switching `pnpm install --frozen-lockfile` attempt hung on the shared pnpm store index lock; PM authorized termination of that exact heavy-run tree (exit 143 SIGTERM) and a single no-self-switch rerun, which passed. No dependency drift occurred.
  - Installed-version proof: resolved `next/package.json` from each workspace directory after frozen install. All twelve resolve to 16.4.6: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage, packages/api.

### P1.4 Rollback evidence

- [x] P1.4 Rollback evidence: record the rollback procedure, setting `overrides.next`, the hard pins, the live guard expectations, and the lockfile back to 16.4.1. This is not a deploy instruction. Evidence commits: `f2741a3fc271ecbf48da9b33226b9010aa4ac2b4` (procedure record) and `a6fe894b07ab364ae6cd02fa46f637b1228935a4` (two live guard expectations Green changed).
  - Evidence: rollback is a coherent revert of both Green implementation commits, in this order: `git revert a6fe894b07ab364ae6cd02fa46f637b1228935a4` then `git revert 9613f5f8ffb223aa0a4c04d9d713b5f73c7147b9`. Green did change two live guard expectations in `a6fe894b0`: `STRATEGY_REQUIRED_PINS.next` in `security-upgrade-adversarial.test.ts` line 47 and `REQUIRED_OVERRIDE_PINS.next` in `security-upgrade-p2-adversarial.test.ts` line 710. The first revert restores those two live expectations to their phase-base 16.4.1 values. The second revert restores `overrides.next`, the eleven app hard pins, the `packages/api` hard pin, and `pnpm-lock.yaml` to their phase-base 16.4.1 state. Red's live expectations in `security-upgrade-version-guard.test.ts` and `security-upgrade-guard-list.ts` remain at the 16.4.6 target from the appropriate version-guard commits, so the pin guard returns to its expected Red failure. Then run `timeout 900 corepack pnpm@11.8.0 install --frozen-lockfile` to restore `node_modules` to Next 16.4.1. Never executed: no rollback, no deploy, no push.

### P1.5 Per-app sequential verification

- [x] P1.5 Per-app sequential verification: after P1.3 evidence, for each app one at a time run type check, tests, and build through the heavy-run wrapper with `HEAVY_MIN_AVAIL_MB=1500` and `p2`. Run the normal-render browser check when a browser is available. Do not use production. Order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST. Evidence commits: `4a9e04a09c41fd727c00ff3b6c1d929727d35175` (per-app command outcomes) and `a4803dbab0f7941098d46acb26ca21f850615125` (doctor note). These are verification attempts with recorded outcomes, not a claim that AC5 or the aggregate suite passed; multiple checks exited nonzero, the Primary build was refused, and no browser check ran.
  - Evidence: every command ran one at a time in the foreground with true exit captured. Form: `HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter <app> run <script>'`. Installed `next` 16.4.6 was proved per app first (P1.3). No source was edited.
  - www-reading-advantage: check-types exit 0; test exit 1 (1516 pass, 1 fail: recorded `primary-page-images` drift guard); build exit 0.
  - accounting: check-types exit 0 after existing builds of backend/storage/ui/ai/auth-client; test exit 1 (577 pass, 1 self-declared missing `intake-documents-list` component); build exit 0.
  - accounts: check-types exit 0; test exit 1 (155 pass, one suite collection-blocked on unbuilt `codecamp-knowledge`, whose build fails on pre-existing source errors); build exit 0.
  - advantage-games: check-types exit 2 (pre-existing `game-cartridges` TS2339 in untouched `wizard-vs-zombie.ts`); test exit 1 (1726 pass, 14 suites blocked on unbuilt `api`/`game-cartridges`; api build fails on pre-existing source errors); build exit 1 (pre-existing `content-route.ts` TS2322 after `game-cartridges` built).
  - codecamp-advantage: check-types exit 2 (untouched app source implicit-any plus missing `activity-react`); test exit 1 (1097 pass, 4 recorded baseline failures: session expiry, cold-start, Cloud Run deploy); build exit 1 (unbuilt `domain` dist chain).
  - reading-advantage: check-types exit 134 (V8 OOM, recorded heap-limit baseline); test exit 1 (1066 pass, 1 meta-test blocked by the pre-existing api TS2322); build exit 1 (unbuilt `domain` dist chain).
  - sales-advantage: check-types exit 0; test exit 1 (349 pass, 3 recorded curriculum/approval failures plus unbuilt knowledge packages); build exit 1 (unbuilt `domain` dist chain).
  - science-advantage: check-types exit 0; app `test` exit 1 (ECONNREFUSED 127.0.0.1:5432, recorded DB baseline); DB-free `vitest.unit.config.ts` 1163 pass / 11 pre-existing audit/graph failures; build exit 0.
  - storytime: check-types exit 2 (missing generated `.webp`/`.svg` assets); test exit 1 (2018 pass, 10 Phase-5 media-list asset failures); build exit 0.
  - workbooks: check-types exit 0; test exit 1 (131 pass, 10 suites collection-blocked on unbuilt `knowledge-space-core`); build exit 1 (unbuilt `domain` dist chain).
  - primary-advantage LAST: check-types exit 2 (one pre-existing untouched app source `learningEvidence` TS2339 after 3d packages built); test exit 1 (2568 pass, 36 failures including recorded `app-nav`, `chapter-page`, and preview-guard files); build exit 65 — heavy-run refused by PM rule 11-10-03:20 (no local Primary Next build on this machine). Exit 65 is a policy refusal, not a test failure.
  - Eight new ordinary guards: all 16 pass with the correct app runner configs (www 2; accounting 4; reading 4 with `--globals`; storytime 2; workbooks 2; primary 2).
  - Named behavior samples: www 11 pass / 1 known drift fail; accounting session 7 pass; reading jest 28 pass; advantage-games jest 24 pass; codecamp 1 pass; science cache-adapter 16 pass and validate-images 3 pass; storytime login-page-guard 6 pass and login-media-sign 4 pass; workbooks 6 pass; primary 10 pass; accounts sessions 4 pass; sales 3 pass.
  - Verification attempts are recorded verbatim, including multiple nonzero exits and the Primary build refusal (exit 65). No browser runtime was available, so no normal-render browser check ran. AC5 and the aggregate suite are not claimed passed. Failure attribution requires exact baseline evidence and the review pass; an untouched file alone does not prove a check is unaffected by the patch. No failure was suppressed.
  - Controlled baseline comparison: clean detached worktree at pre-patch Red HEAD `00db249a385216b14ee9ac94bfbf500b554b2707`, frozen install under `corepack pnpm@11.8.0`, same commands and prerequisites. Full per-app table, exact identifiers, raw logs, and the standing Primary build deny policy are in `measure/runs/nextjs_security_upgrade_20261127/baseline/comparison-report.md`. No patch-only regression identified; two first-run differences were dist-state artifacts resolved by matched-precondition re-runs. No tech-debt row added: the file is at 54 lines, over the 50-line cap, and these failures are already recorded in the 2026-10-28 row.

  - Primary paired build, PM run `6829` (2026-11-30): project `primary-advantage` ran two build-only Cloud Builds.
    - Prepatch `00db249a385216b14ee9ac94bfbf500b554b2707` = build `751b220c-8611-4514-8e2a-339d9cb53864`: `SUCCESS`.
    - Upgrade `38619e4cba70191cdc7cc31e9033658246ab6ff6` = build `3a11c49b-8419-4b95-bebb-21845a4add82`: `SUCCESS`.
    - Both complete logs contain the same 30-step list. The configuration has one Docker build step and no image output.
    - No image push or deploy ran. Production service `primary-advantage-app` is identical before and after.
    - Traffic remains 100% on `primary-advantage-app-00141-q2d`; latest ready remains `primary-advantage-app-00155-xah`. `primary-service.diff.txt` is empty.
    - Evidence: `measure/runs/nextjs_security_upgrade_20261127/primary-paired/`. Runbook commit: `00aa2293e8e560e1821f1379451e6a6e042e027c`.
    - This result closes F1 in `phase-acceptance-38619e4`.
  - PM decision, 2026-11-30 10:15 and 16:05: 20 per-app commands have matched baseline failures after matched-precondition reruns. They are NON-REGRESSION evidence under the PM 08:05 rule, not passes.
    - AC-6 is read as "no patch-only failure; matched failures accepted".
    - The Reading OOM is check-types exit 134, not the build. The Reading build exits 1 on matching missing workspace dists.
    - No browser runtime was available. AC-7 remains conditional and is not claimed.
    - Doctor and CI architecture drift match on both trees and predate the patch. Semantic parity is unproven because the checker stops on "Analyzer report hashes do not match current byte-identical reports".
    - Evidence: `baseline/comparison-report.md`, `doctor-comparison/comparison.md`, and the Primary paired folder. AC-5 and AC-6 are not claimed as all pass.

### P1 final CD impact and handoff record

- [x] P1 final CD impact and handoff record: report that the pin and lock change triggers `cd-apps` and `cd-www`, list the affected services and their gated or direct mode, and note that no traffic moves. Hand the passing branch to the PM. No merge, no push, and no deploy. Master push stays held until P4.8. Evidence commits: `4a9e04a09c41fd727c00ff3b6c1d929727d35175` (CD impact record) and `a4803dbab0f7941098d46acb26ca21f850615125` (doctor note).
  - Evidence: read-only `node scripts/ci/affected-apps.mjs --base 00db249a385216b14ee9ac94bfbf500b554b2707 --head a6fe894b07ab364ae6cd02fa46f637b1228935a4` exit 0. Same output for `--base 7a4be820bba63408dda48b7ccf3308f5d468aa34`. Affected ids: accounting, accounts, codecamp-advantage, marketing, primary-advantage, reading-advantage, sales-advantage, storytime, workbooks, www-reading-advantage.
  - Modes from `scripts/ci/apps.json`: direct = www-reading-advantage (cd-www-reading-advantage). Gated = accounting, accounts, codecamp-advantage, marketing, primary-advantage, storytime (cd-apps). Excluded = reading-advantage, sales-advantage, workbooks. advantage-games and science are not in the CD app table.
  - No traffic moves. No merge, push, gcloud, production action, or deploy. Master push stays held until P4.8. Branch `security/nextjs-16-4-6-20261130` is ready for review, not passed and not production-ready. One review pass may proceed; the PM decides rollout separately.

## Phase 2: Rollout

PM decision 2026-11-30 16:00 approved shipping Next.js 16.4.6 for security.
Merge `9e863f4f785e290d1c5d94590e8689513c3d0693` was pushed to `origin/master` (`e4210965f..9e863f4f7`).
The card closes when tasks 2.1 to 2.9 are `[x]`.
The PM runs every production traffic command.

Agents run no traffic-changing `gcloud` commands.
Stop at the first failure.
Promote services in the listed order.
Run `primary-advantage` LAST.
Gated promotion blocks use --update-tags, never --set-tags (set-tags replaces all tags). Each app is independent: a failed or pre-existing-broken app is recorded and skipped, the others still go (PM 2026-11-30 17:05). CodeCamp: if its candidate 500 also occurs on the live revision it is pre-existing and skipped; if new, it stays on the live revision with a tech-debt row.
Migration analysis (orchestrator, 2026-11-30): no .sql/drizzle/schema file changed since 2026-11-10. The newest migration is 0074 (2026-10-23), which predates every live revision. The traffic builds' migrate and doctor steps were no-ops. A plain update-traffic was safe.

- [x] 2.1 www-reading-advantage: promoted `www-reading-advantage-00277-gqj` to 100% via `cd-www`.
  - Evidence: PM 2026-11-30 17:05 reports task 2.1 done.
  - Preflight showed 100% traffic on `www-reading-advantage-00274-pp5`.
  - `cd-www` run `46388627261` created `www-reading-advantage-00277-gqj` at 09:27:36Z (image `sha256:16520b86...`).
  - The run failed at `Check Cloud Run traffic` with `latest created revision is not ready`.
  - The service `latestReady` stayed on the rejected cost-card revision `www-reading-advantage-costfix`.
  - Revision `www-reading-advantage-00277-gqj` reported `Ready=True` with `reason=Retired`.
  - Before promotion, production was still on Next.js 16.4.1.
  - The PM tagged `www-reading-advantage-00277-gqj` as `next1646` with `--set-tags`.
  - `--set-tags` replaced all tags, so `www-review-fr05` and `costfix` were removed.
  - Later blocks use `--update-tags`.
  - Codes and titles matched between the live URL and tag: `/` 307, `/en` 200, blog 200, products 200, and missing page 404.
  - The missing page title was 'This page could not be found'; `bad=0`.
  - The PM promoted `www-reading-advantage-00277-gqj` to 100% by revision name.
  - Live paths returned 200/307.
  - `www.reading-advantage.com/en` returned 200.
  - No ERROR logs for `00277` appeared in 10 minutes.
  - `latestCreated == latestReady == www-reading-advantage-00277-gqj`.
  - The PM then ran `--to-latest`; traffic is 100% `LATEST` on `www-reading-advantage-00277-gqj`.
  - Tags are now `www-rollback` = `www-reading-advantage-00274-pp5` and `next1646` = `www-reading-advantage-00277-gqj`.
  - Rollback target: `www-reading-advantage-00274-pp5`.

    ```bash
    gcloud run services update-traffic www-reading-advantage --project www-reading-advantage --region asia-southeast1 --to-revisions=www-reading-advantage-00274-pp5=100
    ```

  - PM page checks at 390/980/1280 covered `/en` and `/en/products/primary-advantage`.
  - All photos were shown. None were hidden or blank.
  - Page-check evidence: `/tmp/opencode/pagecheck-next1646/summary.txt`.
  - Done when: the revision name, smoke curl codes, 100% traffic result, rollback target, and page-check results are recorded.

- [x] 2.2 marketing: promoted `marketing-00033-hip` to 100%.
  - Evidence: candidate smoke returned the expected codes with `bad=0`. Live codes were re-checked after promotion. No ERROR logs for the new revision appeared in 10 minutes.
  - Codes: `/` 200 and `/login` 200.
  - Rollback tag target: `marketing-00030-siz`.
  - Done when: the revision name, app-home curl code `200`, 100% traffic result, and rollback target are recorded.

- [b] 2.3 codecamp-advantage: SKIPPED by PM 2026-11-30 17:30: live revision also returns 500 on / (PUBLIC_ORIGIN_INVALID), pre-existing; stays on 16.4.1; promotion moves to card codecamp_public_origin_fix_20261130; deferred:codecamp_fix.
  - Evidence: live revision `codecamp-advantage-min0c` and candidate `codecamp-advantage-00029-jir` return HTTP 500 on `/` with `PUBLIC_ORIGIN_INVALID`. `/en`, `/api/auth/session`, and `/api/auth/mode` return 200.
  - Done when: `codecamp_public_origin_fix_20261130` records the fix and the Next.js 16.4.6 promotion.

- [x] 2.4 accounting: promoted `accounting-00025-giy` to 100%.
  - Evidence: candidate smoke returned the expected codes with `bad=0`. Live codes were re-checked after promotion. No ERROR logs for the new revision appeared in 10 minutes.
  - Codes: `/` 307 and `/login` 200.
  - Rollback tag target: `accounting-min0a`.
  - PM upload check: live image `sha256:47eaa8af...` was created at `2026-11-27T06:30:17Z`.
  - The artifacts list `createTime` is after the 2026-11-14 grants change. A plain promote was safe.
  - Done when: the revision name, app-home curl code `200`, 100% traffic result, and rollback target are recorded.

- [x] 2.5 storytime-app: promoted `storytime-app-00051-sam` to 100%.
  - Evidence: candidate smoke returned the expected codes with `bad=0`. Live codes were re-checked after promotion. No ERROR logs for the new revision appeared in 10 minutes.
  - Codes: `/` 307 and `/en/sign-in` 200.
  - Rollback tag target: `storytime-app-00048-xel`.
  - Done when: the revision name, app-home curl code `200`, 100% traffic result, and rollback target are recorded.

- [x] 2.6 accounts: promoted `accounts-00028-pit` to 100%.
  - Evidence: candidate smoke returned the expected codes with `bad=0`. Live codes were re-checked after promotion. No ERROR logs for the new revision appeared in 10 minutes.
  - Codes: `/` 200 and `/api/health` 200.
  - Rollback tag target: `accounts-00021-qox`.
  - Done when: the revision name, sign-in curl code, 100% traffic result, and rollback target are recorded.

- [x] 2.7 primary-advantage-app: promoted `primary-advantage-app-00157-yit` to 100% LAST.
  - Evidence: candidate smoke returned the expected codes with `bad=0`. Live codes were re-checked after promotion. No ERROR logs for the new revision appeared in 10 minutes.
  - Codes: `/` 307, `/en` 200, and `primary.reading-advantage.com/en` 200.
  - Rollback tag target: `primary-advantage-app-00141-q2d`.
  - Done when: the revision name, app-home curl code `200`, 100% traffic result, and rollback target are recorded.

- [x] 2.8 ensure-traffic: fix `cd-www`, and fix `cd-apps` if the same check applies.
  - Name the revision that the run created.
  - Wait for that revision's `Ready` condition.
  - Never move traffic with `--to-latest` unless the service `latestReady` equals that revision.
  - Add tests in `scripts/ci/__tests__/ensure-traffic.test.sh`.
  - `scripts/ci` is not in the CD path filters, so pushing it deploys nothing.
  - IAM granted by PM 2026-11-30 17:30: `roles/run.viewer` for the CI service account on projects `reading-advantage` and `primary-advantage`.
  - The missing role caused the six `cd-apps` `PERMISSION_DENIED` failures.
  - The ensure-traffic fix has a review with 3 blockers.
  - PM 2026-11-30 18:05: accepted: manual traffic commands by humans can race a CD run; CD-vs-CD races removed by the cd-www concurrency group. Lands after the round 3 review passes. Round 2 commit 3f9799e3d (33 shell tests); independent re-review: B2 and B3 fixed, B1 stale-read fixed; residual B1 accepted above; cd-apps IAM gap fixed by PM (roles/run.viewer) 2026-11-30 17:30.
  - Evidence: landed on master at merge commit 82618e6bccb908cd2b8ee2ad3cfd5cc8d49f06d3 and pushed (9e863f4f7..82618e6bc). `scripts/ci/__tests__/ensure-traffic.test.sh` passed 44 of 44. The merged paths are `cd-www-reading-advantage.yml`, `ensure-traffic.sh`, and the two test files. The `cd-www` and `cd-apps` path filters do not include `.github/workflows` or `scripts/ci`, so no deploy started.
  - Done when: the tests pass, and the task line records the fix commit SHA.

- [x] 2.9 reading-advantage, sales-advantage, and workbooks: record each as "Next.js 16.4.6 in code, production still 16.4.1 until their own rollout".
  - CD does not deploy these apps from a push because their mode is `excluded`.
  - Reading's rollout comes after P4.8.
  - Evidence: the exact status is recorded for all three apps. `scripts/ci/apps.json` marks all three as `excluded`. Reading's rollout comes after P4.8.
  - Done when: the exact status is recorded for all three apps, and Reading's P4.8 dependency is recorded.

Closeout: when 2.1 to 2.9 are [x], archive the card and move typescript7_native_migration_20260710 back to Active [~] (Phase 5 first).

## Close, after the phase

One review pass covers the override, pins, live guard expectations, and lock diff: exact scope, app order, the `packages/api` peer range, and the minimal lockfile change. The immutable acceptance gate then records the phase result. Both sit in this same phase and use the role gate, not a separate incomplete review task. The PM decides production rollout and master push separately after the branch passes.
