# Plan — Next.js 16.5 upgrade (light card)

PM queued this card on 2026-12-03 05:50. Reason, in the PM's words: "Cold Turbopack builds about 2x faster and peak build memory about 38% lower. That matters on our one shared build machine." (source: nextjs.org/blog/next-16-5, 2026-12-02)

Start conditions met: TypeScript 7 archived as shipped 2026-12-08, Reading production cutover done 2026-12-05. Started 2026-12-12. Out of scope: Go route handlers, `next upgrade --ci`, experimental imgOptSafeMode. Note: turbopackGc is now on by default.

## Phase 1

- [x] 1.1 Measure the cold build time and peak memory of one large app on next 16.4.6, inside heavy-run (baseline). `b9c92bb`
  - Evidence: raw numbers and full method in `measure/tracks/nextjs_16_5_20261203/baseline-16.4.6.md`. App: apps/reading-advantage, commit 570ff2bbb, 2026-12-12. Recorded in commit b9c92bbb2.
  - Versions: next 16.4.6 (Turbopack), node v24.19.0, pnpm 11.8.0.
  - Command: `HEAVY_MEMORY_MAX=14G heavy-run.sh --next-build -c 'cold-build.sh <run>'`. The script deletes `.next`, then runs `/usr/bin/time -v pnpm build` (`cross-env NODE_OPTIONS=--max-old-space-size=8192 next build`) with `NEXT_TELEMETRY_DISABLED=1` and `NODE_ENV=production`. No secret and no `.env.local`.
  - Method: detached worktree `/home/daniebo/Desktop/rama-worktrees/nextjs-baseline-16-4-6`; `pnpm install --frozen-lockfile --filter "reading-advantage..."`; untimed `pnpm turbo run build --filter="reading-advantage^..."` before the timed run; a ps sampler (0.5 s) sums the RSS of the process tree; the 6G heavy-run default scope killed an earlier attempt, so 14G.
  - Run 1: 100.51 s wall, peak 5722 MiB (tree sum), 4831 MiB (largest process), CPU 169.7 s.
  - Run 2: 38.93 s wall, peak 7109 MiB (tree sum), 4964 MiB (largest process), CPU 179.3 s.
  - Mean: 69.72 s wall, 6416 MiB (tree sum), 4898 MiB (largest process). The wall time depends on machine load (CPU share 168 % and 460 %); compare CPU time and peak memory on task 1.6.
- [x] 1.2 Upgrade next to 16.5.x in every app and packages/api; lockfile updated. `3c1095e`
  - Branch deps/nextjs-16-5, commit 3c1095e78 (pushed to origin; not merged). Worktree: /home/daniebo/Desktop/rama-worktrees/nextjs-16-5.
  - Version: next 16.5.1 (newest stable; 16.5.0 and 16.5.1 are the only stable 16.5 releases). The 16.5 release notes list no breaking change for our config; no config change was needed.
  - Files changed: 11 app package.json files, packages/api/package.json, pnpm-workspace.yaml (overrides next), pnpm-lock.yaml. 14 files, +628 -167 lines; the lockfile is +769 lines in the diff, and it includes 12 new @next/safe-image-optimization packages (the base package and 11 platform packages, all 0.0.5) that next 16.5.1 adds, plus a few small bumps (for example @swc/helpers 0.5.24).
  - Not changed: @next/mdx ^16.2.9 and @next/env 16.2.9 (they do not pin next's own version); eslint-config-next ^16.0.0 (catalog range).
- [x] 1.3 Types, lint, tests and build pass for each app. `e61a37f`
  - Evidence: branch deps/nextjs-16-5 tip f7af314b0. 13 apps pass check-types, lint and build. Tests pass except the www-reading-advantage primary-page-images drift guard (1 of 1631; it also fails on master and failed at the Managed Service card before any 16.5 change). The Science tests pass (1588) with a throwaway Postgres. The root guard suite fails the same 16 of 121 tests as master.
  - Result on 3c1095e78 (build with turbo through heavy-run, HEAVY_MEMORY_MAX=14G): all 13 apps pass check-types, lint and build on 16.5.1. Tests pass for 12 apps.
  - codecamp-advantage build: failed once with a Google Fonts network timeout, passed on retry (not a 16.5 fault).
  - science-advantage test: passes (1588 tests) with a throwaway Postgres 16 container and `build-graph scan` (as CI does); without them it fails with ECONNREFUSED and a missing graph.db.
  - Open: www-reading-advantage test fails 1 of 1631, src/lib/__tests__/primary-page-images.test.ts "drift guard" (two Primary Advantage fixture strings are not a cell of the brief). The test compares repository files only; the branch changes none of them. Treat as pre-existing; not fixed here.
  - Review A minor A-3: the 7 regenerated apps/*/next-env.d.ts files are not committed. Only 5 of the 7 gain the import of ./.next/types/root-params.d.ts; apps/marketing and apps/activity-vinext-fixture switch to vinext/types, and apps/sales-advantage moves its routes.d.ts path (Review A A-4). No app imports next/root-params, so nothing breaks.
  - Review A blocker A-1 fixed: branch commit f7af314b0 (tip of deps/nextjs-16-5, pushed) moves the live next guard pin from 16.4.6 to 16.5.1 in tests/security-upgrade-version-guard.test.ts (4 refutation fixtures included), tests/security-upgrade-guard-list.ts, tests/security-upgrade-adversarial.test.ts and tests/security-upgrade-p2-adversarial.test.ts. Historical fixtures (16.4.1, 16.2.9) unchanged. Guard files, 121 tests: branch before 18 failed / 103 passed; after 16 failed / 105 passed; master 3a9cd9538 is 16 failed / 105 passed with the same 16 test names (out of scope). The two new failures (version-guard.test.ts:592, adversarial.test.ts:956) are gone. The second Review A runs next.
- [x] 1.4 One review pass. `e61a37f`
  - Evidence: branch deps/nextjs-16-5 tip f7af314b0. Review A round 1 fail (A-1 Blocker, fixed in f7af314b0). Round 2 pass (Blocker 0, Major 0, Minor 1: A-4). Route minimax-cn-coding-plan/MiniMax-M3.1-Flash (claude built the change). Logs under `measure/runs/nextjs_16_5_20261203/` (review-a-3c1095e.*, review-a-f7af314.*).
- [x] 1.5 Review deploys of the six gated apps and www. The review deploys use the branch deps/nextjs-16-5 at the tip recorded in the plan (f7af314b0). Brief: docs/deployment/nextjs-16-5-rollout-brief.md. PM decision 2026-12-12 18:40: GO, not a Daniel gate. Rollout as for 16.4.6: orchestrator merges and pushes, www goes direct through cd-www-reading-advantage, the gated apps build no-traffic candidates through cd-apps and are smoked; the PM runs every traffic command, primary-advantage last, --update-tags only. `01761d9`
  - Evidence: merge commit 01761d91e pushed 2026-12-12 11:36:59Z (18:36:59 ICT), 18 files (14 plus 4 tests), no conflict. Quick gate: install --frozen-lockfile passed, www tsc exit 0.
  - Migration check: no .sql and no packages/db/drizzle file changed since the live revisions (2026-11-30).
  - Runs: cd-www-reading-advantage 48969555937 success; cd-apps 48969555933 success (6 gated builds).
  - www: revision www-reading-advantage-00285-nrm took traffic about 11:54:45Z; 7 paths ok (307, 200, 404); ERROR logs 0 before, 0 at 5 minutes, 0 at 10 minutes.
  - Candidates (no traffic): primary-advantage-app-00171-jec, storytime-app-00057-gep, accounting-00032-leh, codecamp-advantage-00041-tom, marketing-00045-map, accounts-00040-zuk. Smoke bad=0 for 5 of 6; codecamp `/` 500 PUBLIC_ORIGIN_INVALID is also on live 00029-jir (pre-existing).
  - Record and PM commands: `measure/tracks/nextjs_16_5_20261203/rollout-candidates.md` (commit 37663f9b3).
- [x] 1.6 Measure the cold build time and peak memory of the same app on 16.5.x, inside heavy-run, and record the difference. `17c3756`
  - Evidence: `measure/tracks/nextjs_16_5_20261203/measure-16.5.1.md`, same method as the baseline, branch tip f7af314b0, node v24.19.0, both runs cold ("No build cache found", Next.js 16.5.1 Turbopack).
  - Run 1: 27.82 s wall, peak 5019 MiB (tree sum), 3720 MiB (largest process), CPU 146.9 s (527 % share). Run 2: 26.87 s, 5597 MiB, 3761 MiB, CPU 151.0 s (562 %).
  - Mean: 27.35 s wall, 5308 MiB (tree sum), 3741 MiB (largest), CPU 148.9 s.
  - Summary: wall time -60.8 percent against the baseline mean, but only -29.7 percent against baseline run 2 (run 1 had a 168 percent CPU share); tree-sum peak -17.3 percent; largest process -23.6 percent; CPU time -14.6 percent (the PM expected about 2x faster and 38 percent lower peak; this app shows about 1.4x faster and 17 percent lower peak).
  - Against 16.4.6 means: wall -60.8 % (inflated: baseline run 1 had a 168 % CPU share; against baseline run 2 only, -29.7 %), tree-sum peak -17.3 %, largest process -23.6 %, CPU time -14.6 %. The PM expectation was about 2x faster and 38 % lower peak memory; this app shows about 1.4x (fair wall comparison) and 17 % lower peak.
- [x] 1.7 Promotion by the team, as for 16.4.6. Brief: docs/deployment/nextjs-16-5-rollout-brief.md. PM decision 2026-12-12 18:40. Done by the PM 2026-12-13. `01761d9`
  - Order run (2026-12-13, ICT): marketing 10:31, accounting 10:42, storytime-app 10:52, accounts 11:03, primary-advantage-app 11:14 (last).
  - codecamp-advantage skipped: pre-existing "/" 500 on live; its own card.
  - Each move: `--update-tags=rollback=<old live> --to-tags=<candidate tag>=100` in one command (gcloud accepted the combination).
  - Now serving 100 percent: marketing-00045-map, accounting-00032-leh, storytime-app-00057-gep, accounts-00040-zuk, primary-advantage-app-00171-jec.
  - Tag rollback = old live revision: 00033-hip, 00025-giy, 00051-sam, 00028-pit, 00157-yit (same app order).
  - Checks per app, codes at 1 and 10 minutes equal the smoke codes: marketing / 200 and /login 200; accounting / 307 and /login 200; storytime / 307 and /en/sign-in 200; accounts / 200 and /api/health 200; primary / 307 and /en 200.
  - ERROR logs: 0 in the 10 minutes before and 0 in the 10 minutes after, every app.
  - Not moved: the newer no-traffic candidates from the print kit push (accounts-00041-yij, primary-advantage-app-00172-kek, codecamp-advantage-00042-tuf, marketing-00047-gab); their promotion is a separate PM step.
  - Facts changed for the company: none (framework upgrade, no customer-facing change).
  - Evidence (outside this repository): /home/daniebo/Desktop/handoff/nextjs-16-5-promotions-20261213/promote-1651.log and promote-1651.sh.
