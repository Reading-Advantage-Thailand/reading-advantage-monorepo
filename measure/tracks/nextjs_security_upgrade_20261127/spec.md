# Specification — Next.js security upgrade 16.4.1 to 16.4.6

**Track ID:** `nextjs_security_upgrade_20261127`
**Status:** active. PM approval 2026-11-30 at 05:20 and 05:35. This track activates the existing light card. It supersedes the light-card intent recorded in `plan.md`.
**Author model:** opencode-go/hy4-flash-free
**Scope owner:** PM. No new public claim, no date claim, no deploy authorization.
**Amended 2026-11-30:** after independent spec review `spec-review-2e3df2c` (status fail). Findings F1 to F5 are closed in this revision and in `plan.md`. Scope is otherwise unchanged.

## 1. Why

The monorepo pins Next.js 16.4.1. The PM approved seven advisory IDs from 2026-11-16 to 2026-11-19. Each advisory names version 16.4.1 as affected and fixes the issue in 16.4.5. npm publishes 16.4.6 as the latest patch. The fix is one patch-level version change plus a minimal lockfile regeneration.

Advisory IDs (official URLs `https://github.com/advisories/<id>`):

- GHSA-f3mh-rxg3-f5g2
- GHSA-7qx7-33qx-rqx2
- GHSA-pc58-hwjq-p385
- GHSA-rhh4-g77r-r9qj
- GHSA-vvgp-ww4w-46vf
- GHSA-vc7v-qv4w-wrv8
- GHSA-mfr8-8qww-v76h

Releases v16.4.2 to v16.4.6 carry no explicit breaking or migration note. npm lists Node >=20.9 for both the baseline and the target. The React peer ranges stay the same. React 19.2.9 and TypeScript 5.9.3 do not change.

## 2. Goal

Set every in-scope Next.js pin and the workspace override to 16.4.6 in one commit. Regenerate the lockfile with the exact pnpm version already pinned in the repo. Keep the pin change and the lockfile change inside one patch change. Prove normal behavior on each affected app. Do not reproduce an exploit, build a payload, or run an offensive probe.

## 3. Exact scope

### 3.1 Files in scope

- `pnpm-workspace.yaml`: the `overrides.next` entry at line 118, NOT a catalog entry. The catalog has no `next` key. The `overrides` block at lines 116 onward holds the exact resolution pin. `pnpm-lock.yaml` lines 319 to 321 mirror that override and change with the lockfile regeneration.
- Hard pins in these eleven app `package.json` files, in this order, with `primary-advantage` LAST:
  1. `apps/www-reading-advantage/package.json`
  2. `apps/accounting/package.json`
  3. `apps/accounts/package.json`
  4. `apps/advantage-games/package.json`
  5. `apps/codecamp-advantage/package.json`
  6. `apps/reading-advantage/package.json`
  7. `apps/sales-advantage/package.json`
  8. `apps/science-advantage/package.json`
  9. `apps/storytime/package.json`
  10. `apps/workbooks/package.json`
  11. `apps/primary-advantage/package.json`
- `packages/api/package.json`: hard pin at line 67 becomes 16.4.6. The broad peer range at line 73 stays unchanged.
- The lockfile: minimal regeneration only.
- Existing live version-expectation references in these guard files, limited to the minimum edits needed for the patch contract:
  - `tests/security-upgrade-version-guard.test.ts`: `REQUIRED_OVERRIDE_PINS.next` at line 163 and the `next` guard entry `fixedVersion` at line 275. Live assertions that compare against those values change to 16.4.6. Historical fixture strings and comments that describe older versions stay as evidence.
  - `tests/security-upgrade-guard-list.ts`: the `next` row `fixedVersion` at line 43 becomes 16.4.6. Other rows stay.
  - `tests/security-upgrade-adversarial.test.ts`: the live `next: "16.4.1"` expectation at line 47 and the workspace/lock fixture lines 855, 859, and 867 that describe the live contract change to 16.4.6. The advisory specific tests, historical fixtures, and the `fixed=16.4.1` fixture row at line 908 stay as historical evidence.
  - `tests/security-upgrade-p2-adversarial.test.ts`: the live `POST_UPGRADE_NEXT` at line 111, the live `next: "16.4.1"` at line 710, and the live fixture lines 1122 and 1192. The historical and exploit-specific cases stay.
  - `tests/security-upgrade-redeploy-list.test.ts`, `tests/security-upgrade-verification-ledger.test.ts`: inspect only. Change a version expectation here only when a live check fails because of the patch. Preserve historical evidence in every case.

### 3.2 Files out of scope

- React, TypeScript, pnpm, and every other framework or tool version. The other `overrides` entries stay exact.
- Source code, unrelated tests, manifests outside the list in 3.1, and lockfile churn beyond the 16.4.6 resolution.
- Historical evidence, advisory specific guards, exploit or vulnerability reproduction tests, and any new testing framework.
- Any deploy, push, merge, production check, or public claim.

## 4. Functional requirements

- FR-1: A pin guard reads `pnpm-workspace.yaml` `overrides.next` and the hard pin in each in-scope manifest. It fails on 16.4.1 and passes only when the override and every in-scope pin are 16.4.6. The guard reuses `tests/security-upgrade-version-guard.test.ts` and its existing override and direct-manifest checks.
- FR-2: Existing app-level regression tests are reused as behavior guards. Each guard covers defensive normal behavior: auth and cookie settings, ordinary account access, cache behavior, and image handling. Categories that do not apply to an app are marked N/A with source evidence. Tests name real existing files, or one precise new file and case where none exists. No guard builds an exploit or a vulnerability payload.
- FR-3: The Green phase changes the override, all hard pins, and only the necessary live guard expectations in one commit. It regenerates the lockfile with the exact pnpm version pinned in `package.json` (`pnpm@11.8.0`).
- FR-4: After lockfile regeneration, install with the frozen lockfile and prove, per app, that the resolved installed `next` is 16.4.6. `pnpm-workspace.yaml:140` sets `verifyDepsBeforeRun: false`, so a stale `node_modules` can survive a lockfile-only change. Record this evidence per app before the heavy checks. Do not let an app use a stale tree.
- FR-5: After the installed-version evidence, each app runs type check, tests, and build one at a time through the heavy-run wrapper with `HEAVY_MIN_AVAIL_MB=1500` and `p2`. `primary-advantage` runs last.
- FR-6: A browser check confirms normal render on each app when a browser is available. No production environment is used.
- FR-7: Rollback means setting the override, the pins, and the lockfile back to 16.4.1, together with the live guard expectations changed in Green. It is not a deploy instruction.

## 5. Per-app guard categories

The PM scope covers four categories. Each app lists the category as applicable or N/A with source evidence. Normal cases cover ordinary use. Boundary cases cover ordinary limits, never attack payloads. The plan names the exact existing test files and any precise new file where a category has no test.

| App | Auth and cookies | Ordinary account access | Cache | Images |
|---|---|---|---|---|
| www-reading-advantage | N/A: `apps/www-reading-advantage/docs/releases/v1.0.0-auth-removal.md` records auth removal | N/A: same source records no user accounts | applicable | applicable |
| accounting | applicable | applicable | boundary only if no existing test | boundary only if no existing test |
| accounts | applicable | applicable | N/A unless a test exists | N/A unless a test exists |
| advantage-games | applicable | applicable | applicable | applicable |
| codecamp-advantage | applicable | applicable | applicable | applicable |
| reading-advantage | applicable | applicable | applicable | applicable |
| sales-advantage | applicable | applicable | N/A unless a test exists | N/A unless a test exists |
| science-advantage | applicable | applicable | applicable | applicable |
| storytime | applicable | applicable | boundary only if no existing test | applicable |
| workbooks | applicable | applicable | boundary only if no existing test | applicable |
| primary-advantage | applicable | applicable | applicable | applicable |

## 6. Acceptance criteria

- AC-1: Red pin guard fails on 16.4.1.
- AC-2: Green pin guard passes on 16.4.6 for `overrides.next`, all eleven apps, and `packages/api`; the peer range stays broad.
- AC-3: Only the live version expectations in 3.1 changed. Historical evidence and advisory specific tests are intact.
- AC-4: The lockfile diff contains only the resolution change for this patch. No React, TypeScript, pnpm, or framework major change appears.
- AC-5: Frozen install succeeds and each app proves installed `next` 16.4.6 before the heavy checks.
- AC-6: Per-app type check, tests, and build pass one at a time with the heavy-run settings in FR-5.
  - **Amendment 2026-11-30, PM 10:15 and 16:05:** AC-6 is read as "no patch-only failure; matched failures accepted".
  - The 20 per-app commands with matched baseline failures are NON-REGRESSION evidence under the PM 08:05 baseline rule. They are not passes.
  - The Reading OOM is check-types exit 134, not the build. The Reading build exits 1 on matching missing workspace dists.
  - Both Primary build-only Cloud Builds succeeded. The 30-step lists match, and production remained unchanged.
  - Doctor and CI architecture drift match on both trees and predate the patch. Semantic parity is unproven because the checker stops on "Analyzer report hashes do not match current byte-identical reports".
  - Evidence: `measure/runs/nextjs_security_upgrade_20261127/primary-paired/`, `baseline/comparison-report.md`, and `doctor-comparison/comparison.md`. AC-5 and AC-6 are not claimed as all pass.
- AC-7: Normal-render browser checks pass where available.
  - **Amendment 2026-11-30, PM 10:15 and 16:05:** No browser runtime was available. AC-7 remains conditional and is not claimed.
- AC-8: No merge, push, or deploy happens in this track. PM decides production rollout after the branch passes. Master push stays held until P4.8 on a separate implementation branch.

## 7. CD impact

A patch that touches pins and the lockfile triggers `cd-apps` and `cd-www`. The affected services are the services built by those workflows. Each service is either gated or direct, per the existing CD traffic guard. No traffic moves in this track. The PM decides rollout mode in a separate decision.

## 8. Gates and reviews

The canonical mandatory spec review and test strategy run mechanically on the owner-specified scope only. PM asks for one review pass. No broad design-strategy pass applies. One review pass and the immutable acceptance gate close the same single phase. Independent spec review ran before Red; this revision closes its findings.

## 9. Non-goals

- No exploit reproduction, payload, or offensive probe.
- No new public claim, status, count, limit, or date.
- No Thai text.
- No deletion of unrelated work. Existing dirty files and untracked files stay untouched.
