# Plan — Next.js security upgrade 16.4.1 to 16.4.6

Author model: opencode-go/hy4-flash-free
Status: active. PM approval 2026-11-30 at 05:20 and 05:35.

## Superseded note

The original light card recorded this work only and required no spec, review, or gate. PM 05:20 and 05:35 activate the existing track beside Reading and promote it to a minimal managed Red and Green workflow. The light-card text below is retained as superseded intent and is not in force.

> Light card. One registry line in `measure/tracks.md`. This card records the work only. Do not run the upgrade and do not change a dependency or a lockfile in this change. The www build prints `next upgrade --agent=security`. Each app gets its own upgrade, gates, render check, and own CD push. The CD deploy-traffic guard of d9c242832 reports held traffic for gated services; no traffic move is implied here. No spec, no review, no gates.

## Implementation location

Implementation runs on a dedicated worktree at `/home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade` on branch `security/nextjs-16-4-6-20261130`, cut from the newly committed master at the docs commit. Do not reuse the older branch `security/next-16-4-6`; it sits 605 commits behind. No dependency install or test runs in this authoring change. No push, gcloud, deploy, production action, or merge at any point in this track. Master push stays held until P4.8. The PM decides production rollout after the branch passes.

## Phase 0: Planning and gates

- [~] 0.1 Author `spec.md`, `plan.md`, `metadata.json`, and the author model line in `spec-review.md` on master. Promote the registry row from Shelved to Active `[~]`. Keep the original light-card intent as a superseded note. Evidence: this docs commit.
- [ ] 0.2 Independent spec review on another model family, on the owner-specified scope only. Record the result in `spec-review.md`. One review pass; no broad design-strategy pass.
- [ ] 0.3 Write `test-strategy.md` mechanically for the owner-specified scope. No new decision. No hash field, no checksum, and no new manifest.

## Phase 1: Red

- [ ] 1.1 Add a pin guard test that reads `pnpm-workspace.yaml` catalog `next` and the hard pin in each of the eleven app manifests and in `packages/api/package.json`. It fails on 16.4.1. No source, manifest, lockfile, or unrelated test edit.
- [ ] 1.2 Add legitimate behavior guards per app for auth and cookie settings, ordinary account access, cache behavior, and image handling. No exploit reproduction, no payload, no offensive probe.
- [ ] 1.3 Run the Red guards and record the failing pin guard and the behavior-guard baseline. Red edits only the guard files.

## Phase 2: Green

- [ ] 2.1 In one commit, set the catalog `next` and all eleven app hard pins to 16.4.6 in this order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST. Set the `packages/api` hard pin to 16.4.6 and preserve its broad peer range. Regenerate the lockfile with the exact pnpm version pinned in the repo. Minimal lock diff only; no React, TypeScript, pnpm, or framework major change.
- [ ] 2.2 Run the pin guard and the behavior guards. All pass.
- [ ] 2.3 Record the rollback procedure: set the pins and the lockfile back to 16.4.1. This is not a deploy instruction.

## Phase 3: Per-app verification

Run each app one at a time through the heavy-run wrapper with `HEAVY_MIN_AVAIL_MB=1500` and `p2`. Type check, tests, and build per app. Run the normal-render browser check when a browser is available. Do not use production. Order:

- [ ] 3.1 www-reading-advantage
- [ ] 3.2 accounting
- [ ] 3.3 accounts
- [ ] 3.4 advantage-games
- [ ] 3.5 codecamp-advantage
- [ ] 3.6 reading-advantage
- [ ] 3.7 sales-advantage
- [ ] 3.8 science-advantage
- [ ] 3.9 storytime
- [ ] 3.10 workbooks
- [ ] 3.11 primary-advantage LAST

## Phase 4: Review and handoff

- [ ] 4.1 One review pass over the pin and lock diff. Check the exact scope, the order, the `packages/api` peer range, and the minimal lockfile change.
- [ ] 4.2 Report CD impact: `cd-apps` and `cd-www` trigger on the pin and lock change. List the affected services and their gated or direct mode. No traffic move. The PM decides rollout mode separately.
- [ ] 4.3 Hand the passing branch to the PM. No merge, no push, no deploy. Master push stays held until P4.8.
