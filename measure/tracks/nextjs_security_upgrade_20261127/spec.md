# Specification — Next.js security upgrade 16.4.1 to 16.4.6

**Track ID:** `nextjs_security_upgrade_20261127`
**Status:** active. PM approval 2026-11-30 at 05:20 and 05:35. This track activates the existing light card. It supersedes the light-card intent recorded in `plan.md`.
**Author model:** opencode-go/hy4-flash-free
**Scope owner:** PM. No new public claim, no date claim, no deploy authorization.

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

Set every in-scope Next.js pin and the workspace catalog to 16.4.6 in one commit. Regenerate the lockfile with the exact pnpm version already pinned in the repo. Keep the pin change and the lockfile change inside one patch change. Prove normal behavior on each affected app. Do not reproduce an exploit, build a payload, or run an offensive probe.

## 3. Exact scope

### 3.1 Files in scope

- `pnpm-workspace.yaml`: the `catalog` entry for `next`.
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
- `packages/api/package.json`: hard pin only. Preserve the broad peer range for `next`.
- The lockfile: minimal regeneration only.

### 3.2 Files out of scope

- React, TypeScript, pnpm, and every other framework or tool version.
- Source code, tests unrelated to the pin guard and behavior guards, manifests outside the list in 3.1, and lockfile churn beyond the 16.4.6 resolution.
- Any deploy, push, merge, production check, or public claim.

## 4. Functional requirements

- FR-1: A pin guard reads the catalog and each in-scope manifest. It fails on 16.4.1 and passes only when every in-scope pin is 16.4.6.
- FR-2: A behavior guard covers defensive normal behavior per app: auth and cookie settings, ordinary account access, cache behavior, and image handling. Each guard runs against legitimate requests only. No guard builds an exploit or a vulnerability payload.
- FR-3: The Green phase changes all pins in one commit and regenerates the lockfile with the exact pnpm version pinned in the repo.
- FR-4: After Green, each app runs type check, tests, and build one at a time through the heavy-run wrapper with `HEAVY_MIN_AVAIL_MB=1500` and `p2`. `primary-advantage` runs last.
- FR-5: A browser check confirms normal render on each app when a browser is available. No production environment is used.
- FR-6: Rollback means setting the pins and the lockfile back to 16.4.1. It is not a deploy instruction.

## 5. Acceptance criteria

- AC-1: Red pin guard fails on 16.4.1.
- AC-2: Green pin guard passes on 16.4.6 for the catalog, all eleven apps, and `packages/api`.
- AC-3: `packages/api` keeps its broad `next` peer range.
- AC-4: The lockfile diff contains only the resolution change for this patch. No React, TypeScript, pnpm, or framework major change appears.
- AC-5: Per-app type check, tests, and build pass one at a time with the heavy-run settings in FR-4.
- AC-6: Normal-render browser checks pass where available.
- AC-7: No merge, push, or deploy happens in this track. PM decides production rollout after the branch passes. Master push stays held until P4.8 on a separate implementation branch.

## 6. CD impact

A patch that touches pins and the lockfile triggers `cd-apps` and `cd-www`. The affected services are the services built by those workflows. Each service is either gated or direct, per the existing CD traffic guard. No traffic moves in this track. The PM decides rollout mode in a separate decision.

## 7. Gates and reviews

The canonical mandatory spec review and test strategy run mechanically on the owner-specified scope only. PM asks for one review pass. No broad design-strategy pass applies. Independent spec review runs before Red on another model family, and the result is recorded in `spec-review.md`.

## 8. Non-goals

- No exploit reproduction, payload, or offensive probe.
- No new public claim, status, count, limit, or date.
- No Thai text.
- No deletion of unrelated work. Existing dirty files and untracked files stay untouched.
