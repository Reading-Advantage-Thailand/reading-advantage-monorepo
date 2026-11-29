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

### P1.2 Implementation (Green)

- [ ] P1.2 Implementation (Green): in one commit, change `pnpm-workspace.yaml` `overrides.next` at line 118 to 16.4.6, NOT a catalog entry. Set the eleven app hard pins to 16.4.6 in this order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST. Set `packages/api/package.json` line 67 hard pin to 16.4.6; keep the line 73 broad peer range. Change only the live version expectations named in P1.1. Regenerate the lockfile with `pnpm@11.8.0` from `package.json:5`. Minimal lock diff only; no React, TypeScript, pnpm, or framework major change. Re-run the guards; all pass.

### P1.3 Frozen-install and installed-version evidence

- [ ] P1.3 Frozen-install evidence: `pnpm-workspace.yaml:140` sets `verifyDepsBeforeRun: false`, so a lockfile-only change can leave stale `node_modules`. Install with the frozen lockfile using the exact pinned pnpm. Before any heavy check, prove per app that the installed `next` resolves to 16.4.6 and record that evidence per app. Do not run an app check against a stale tree.

### P1.4 Rollback evidence

- [ ] P1.4 Rollback evidence: record the rollback procedure, setting `overrides.next`, the hard pins, the live guard expectations, and the lockfile back to 16.4.1. This is not a deploy instruction.

### P1.5 Per-app sequential verification

- [ ] P1.5 Per-app sequential verification: after P1.3 evidence, for each app one at a time run type check, tests, and build through the heavy-run wrapper with `HEAVY_MIN_AVAIL_MB=1500` and `p2`. Run the normal-render browser check when a browser is available. Do not use production. Order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST.

### P1 final CD impact and handoff record

- [ ] P1 final CD impact and handoff record: report that the pin and lock change triggers `cd-apps` and `cd-www`, list the affected services and their gated or direct mode, and note that no traffic moves. Hand the passing branch to the PM. No merge, no push, and no deploy. Master push stays held until P4.8.

## Close, after the phase

One review pass covers the override, pins, live guard expectations, and lock diff: exact scope, app order, the `packages/api` peer range, and the minimal lockfile change. The immutable acceptance gate then records the phase result. Both sit in this same phase and use the role gate, not a separate incomplete review task. The PM decides production rollout and master push separately after the branch passes.
