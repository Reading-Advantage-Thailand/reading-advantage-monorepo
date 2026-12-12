# Baseline: cold production build of apps/reading-advantage on next 16.4.6

Measured 2026-12-12 for task 1.1 of nextjs_16_5_20261203. Task 1.6 must repeat this method exactly.

## Result

| Run | Wall time (s) | Peak memory, sum of the process tree (MiB) | Largest single process, getrusage (MiB) | User CPU (s) | System CPU (s) | CPU share |
|-----|---------------|--------------------------------------------|------------------------------------------|--------------|----------------|-----------|
| 1   | 100.51        | 5722                                       | 4831                                     | 140.70       | 29.00          | 168 %     |
| 2   | 38.93         | 7109                                       | 4964                                     | 148.33       | 30.93          | 460 %     |
| Mean | 69.72        | 6416                                       | 4898                                     | 144.52       | 29.97          | -         |

Both runs were cold: the build printed "No build cache found" each time.

How to read the numbers:

- The wall time depends on the machine load. Run 1 shared the CPUs with other jobs (load average 4.3 before, 13.6 after). Run 2 got 460 % of the CPU.
- The CPU time (user plus system) is stable: 169.7 s and 179.3 s. Compare CPU time and peak memory on task 1.6. Treat wall time as a rough value.
- The peak of the tree sum counts shared pages more than once. It is an upper bound. The getrusage value is the largest single process.

## Versions

| Item | Value |
|------|-------|
| next | 16.4.6, printed by the build as `Next.js 16.4.6 (Turbopack)` |
| Bundler | Turbopack (the Next.js 16 default for `next build`) |
| node | v24.19.0 |
| pnpm | 11.8.0 |
| Commit measured | 570ff2bbb (master, 2026-12-12) |
| Machine | 12 cores, 31 GB RAM, 12 GB swap, Linux 7.0.0-48-generic |
| Build output | Compiled in 46 s (run 1) and 22.6 s (run 2); 130 static pages; output standalone |

## Method (repeat exactly on task 1.6)

1. Worktree: a detached worktree of the commit above, because the shared checkout had a stale install (next 16.4.1, not the 16.4.6 pin).
   - Path: `/home/daniebo/Desktop/rama-worktrees/nextjs-baseline-16-4-6`
   - Create: `git worktree add --detach <path> <commit>`
   - Remove after the record: `git worktree remove <path>`, then `git worktree prune`.
2. Install, through heavy-run: `pnpm install --frozen-lockfile --filter "reading-advantage..."`. The install gave next 16.4.6 at `node_modules/next`.
3. Dependency build, untimed, through heavy-run: `pnpm turbo run build --filter="reading-advantage^..."` (22 tasks, 19 cached). Without it the app build fails with a "Module not found" error for `@reading-advantage/utils/ffmpeg-process`.
4. Timed run, through heavy-run with `HEAVY_MEMORY_MAX=14G`:
   `heavy-run.sh --next-build -c '<scratch>/cold-build.sh <run>'`
   - The default heavy-run memory scope is 6G. It killed the first attempt during "Collecting page data". Use 14G.
   - The queue wait of heavy-run is not part of the time.
5. The script `cold-build.sh` does these steps:
   - `rm -rf apps/reading-advantage/.next` (the cold start; the app has no other build cache).
   - Export `NEXT_TELEMETRY_DISABLED=1` and `NODE_ENV=production`.
   - Run `/usr/bin/time -v bash -c 'echo $$ > pidfile; exec pnpm build'` in `apps/reading-advantage`. The app script is `cross-env NODE_OPTIONS=--max-old-space-size=8192 next build`.
   - In parallel, a loop samples every 0.5 s: it takes the root pid, finds all descendants with `pgrep -P`, sums their RSS with `ps -o rss=`, and keeps the largest sum. This is the "tree sum" column.
   - The wall time and the largest-process value come from `/usr/bin/time -v` (`Elapsed`, `Maximum resident set size`).
6. Environment values: names only. `NEXT_TELEMETRY_DISABLED=1`, `NODE_ENV=production`, `HEAVY_MEMORY_MAX=14G`. The app build needs no other value. The worktree has no `.env.local`, so the build read no secret and no production value. The Dockerfile sets only `NEXT_PUBLIC_BASE_URL`, and the build ran without it.
7. Run the timed step twice. Delete `.next` before each run.

## Failed attempts (not counted)

- Attempt in the shared checkout: heavy-run killed the build at 6G ("Killed") during page data collection. That checkout also had next 16.4.1 installed.
- First attempt in the worktree: "Module not found" for `@reading-advantage/utils/ffmpeg-process` because the dependency packages had no `dist`. Step 3 fixed it.

## Record

Recorded in the commit that adds this file (see `git log -- measure/tracks/nextjs_16_5_20261203/baseline-16.4.6.md`).
