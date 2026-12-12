# Plan — Next.js 16.5 upgrade (light card)

PM queued this card on 2026-12-03 05:50. Reason, in the PM's words: "Cold Turbopack builds about 2x faster and peak build memory about 38% lower. That matters on our one shared build machine." (source: nextjs.org/blog/next-16-5, 2026-12-02)

Start conditions met: TypeScript 7 archived as shipped 2026-12-08, Reading production cutover done 2026-12-05. Started 2026-12-12. Out of scope: Go route handlers, `next upgrade --ci`, experimental imgOptSafeMode. Note: turbopackGc is now on by default.

## Phase 1

- [x] 1.1 Measure the cold build time and peak memory of one large app on next 16.4.6, inside heavy-run (baseline).
  - Evidence: raw numbers and full method in `measure/tracks/nextjs_16_5_20261203/baseline-16.4.6.md`. App: apps/reading-advantage, commit 570ff2bbb, 2026-12-12. Recorded in commit b9c92bbb2.
  - Versions: next 16.4.6 (Turbopack), node v24.19.0, pnpm 11.8.0.
  - Command: `HEAVY_MEMORY_MAX=14G heavy-run.sh --next-build -c 'cold-build.sh <run>'`. The script deletes `.next`, then runs `/usr/bin/time -v pnpm build` (`cross-env NODE_OPTIONS=--max-old-space-size=8192 next build`) with `NEXT_TELEMETRY_DISABLED=1` and `NODE_ENV=production`. No secret and no `.env.local`.
  - Method: detached worktree `/home/daniebo/Desktop/rama-worktrees/nextjs-baseline-16-4-6`; `pnpm install --frozen-lockfile --filter "reading-advantage..."`; untimed `pnpm turbo run build --filter="reading-advantage^..."` before the timed run; a ps sampler (0.5 s) sums the RSS of the process tree; the 6G heavy-run default scope killed an earlier attempt, so 14G.
  - Run 1: 100.51 s wall, peak 5722 MiB (tree sum), 4831 MiB (largest process), CPU 169.7 s.
  - Run 2: 38.93 s wall, peak 7109 MiB (tree sum), 4964 MiB (largest process), CPU 179.3 s.
  - Mean: 69.72 s wall, 6416 MiB (tree sum), 4898 MiB (largest process). The wall time depends on machine load (CPU share 168 % and 460 %); compare CPU time and peak memory on task 1.6.
- [ ] 1.2 Upgrade next to 16.5.x in every app and packages/api; lockfile updated.
- [ ] 1.3 Types, lint, tests and build pass for each app.
- [ ] 1.4 One review pass.
- [ ] 1.5 Review deploys of the six gated apps and www.
- [ ] 1.6 Measure the cold build time and peak memory of the same app on 16.5.x, inside heavy-run, and record the difference.
- [ ] 1.7 Promotion by the team, as for 16.4.6.
