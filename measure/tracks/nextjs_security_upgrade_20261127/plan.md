# Plan — Next.js security upgrade 16.4.1 to 16.4.6

Author model: opencode-go/hy4-flash-free
Status: active. PM approval 2026-11-30 at 05:20 and 05:35.

## Superseded note

The original light card recorded this work only and required no spec, review, or gate. PM 05:20 and 05:35 activate the existing track beside Reading and promote it to a minimal managed Red and Green workflow. The light-card text below is retained as superseded intent and is not in force.

> Light card. One registry line in `measure/tracks.md`. This card records the work only. Do not run the upgrade and do not change a dependency or a lockfile in this change. The www build prints `next upgrade --agent=security`. Each app gets its own upgrade, gates, render check, and own CD push. The CD deploy-traffic guard of d9c242832 reports held traffic for gated services; no traffic move is implied here. No spec, no review, no gates.

## Implementation location

Implementation runs on a dedicated worktree at `/home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade` on branch `security/nextjs-16-4-6-20261130`, cut from the newly committed master at the docs commit. Do not reuse the older branch `security/next-16-4-6`; it sits 605 commits behind. No dependency install or test runs in this authoring change. No push, gcloud, deploy, production action, or merge into master at any point in this track. Master push stays held until P4.8. The PM decides production rollout after the branch passes.

## Setup, before the phase

Authoring on master is complete: `spec.md`, `plan.md`, `metadata.json`, and the author model line in `spec-review.md` were committed, and the registry row moved from Shelved to Active `[~]`. Before Red starts, the orchestrator runs the independent spec review on another model family (`spec-review.md`) and writes `test-strategy.md` mechanically, both on the owner-specified scope only. The PM asks for one review pass. No broad design-strategy pass applies. No task blocks on a decision: the target version, app order, rollback, and rollout owner are fixed in the spec.

## Phase 1: Next.js security patch and verification

Managed Measure roles Red, Green, review, and immutable acceptance run inside this one phase. Red writes the guards and fails on 16.4.1. Green makes the single patch change and the guards pass. Review and immutable acceptance gate the same phase. No separate Red, Green, verification, or review phase applies. All guards cover defensive normal behavior only: no exploit reproduction, no payload, and no offensive probe.

- [ ] P1.1 Guards (Red): add a pin guard that reads `pnpm-workspace.yaml` catalog `next`, the hard pin in each of the eleven app manifests, and the `packages/api/package.json` hard pin. It fails on 16.4.1. Add legitimate behavior guards per app for auth and cookie settings, ordinary account access, cache behavior, and image handling. Run the guards and record the failing pin guard and the behavior-guard baseline. Red edits only guard files.
- [ ] P1.2 Implementation (Green): in one commit, set the catalog `next` and all eleven app hard pins to 16.4.6 in this order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST. Set the `packages/api` hard pin to 16.4.6 and preserve its broad peer range. Regenerate the lockfile with the exact pnpm version pinned in the repo. Minimal lock diff only; no React, TypeScript, pnpm, or framework major change. Re-run the guards; all pass.
- [ ] P1.3 Rollback evidence: record the rollback procedure, setting the pins and the lockfile back to 16.4.1. This is not a deploy instruction.
- [ ] P1.4 Per-app sequential verification: for each app one at a time, run type check, tests, and build through the heavy-run wrapper with `HEAVY_MIN_AVAIL_MB=1500` and `p2`. Run the normal-render browser check when a browser is available. Do not use production. Order: www-reading-advantage, accounting, accounts, advantage-games, codecamp-advantage, reading-advantage, sales-advantage, science-advantage, storytime, workbooks, primary-advantage LAST.
- [ ] P1 final CD impact and handoff record: report that the pin and lock change triggers `cd-apps` and `cd-www`, list the affected services and their gated or direct mode, and note that no traffic moves. Hand the passing branch to the PM. No merge, no push, and no deploy. Master push stays held until P4.8.

## Close, after the phase

One review pass covers the pin and lock diff: exact scope, app order, the `packages/api` peer range, and the minimal lockfile change. The immutable acceptance gate then records the phase result. Both sit in this same phase and use the role gate, not a separate incomplete review task. The PM decides production rollout and master push separately after the branch passes.
