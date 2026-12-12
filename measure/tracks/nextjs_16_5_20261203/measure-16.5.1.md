# Measurement: cold production build of apps/reading-advantage on next 16.5.1

Measured 2026-12-12 for task 1.6 of nextjs_16_5_20261203. The method is the method of `baseline-16.4.6.md`.

## Result

| Run | Wall time (s) | Peak memory, sum of the process tree (MiB) | Largest single process, getrusage (MiB) | User CPU (s) | System CPU (s) | CPU (s) | CPU share |
|-----|---------------|--------------------------------------------|------------------------------------------|--------------|----------------|---------|-----------|
| 1   | 27.82         | 5019                                       | 3720                                     | 109.87       | 36.99          | 146.9   | 527 %     |
| 2   | 26.87         | 5597                                       | 3761                                     | 110.40       | 40.64          | 151.0   | 562 %     |
| Mean | 27.35        | 5308                                       | 3741                                     | 110.14       | 38.82          | 148.9   | -         |

Both runs were cold: the build printed "No build cache found" each time and `Next.js 16.5.1 (Turbopack)`. Run 1 compiled in 15.6 s, run 2 in 15.0 s. Each run made 130 static pages with 11 workers.

## Baseline (next 16.4.6, `baseline-16.4.6.md`)

| Run | Wall time (s) | Peak, tree sum (MiB) | Largest process (MiB) | CPU (s) | CPU share |
|-----|---------------|----------------------|-----------------------|---------|-----------|
| 1   | 100.51        | 5722                 | 4831                  | 169.7   | 168 %     |
| 2   | 38.93         | 7109                 | 4964                  | 179.3   | 460 %     |
| Mean | 69.72        | 6416                 | 4898                  | 174.5   | -         |

## Difference (16.5.1 mean against 16.4.6 mean)

| Value | 16.4.6 | 16.5.1 | Change |
|-------|--------|--------|--------|
| Wall time, mean | 69.72 s | 27.35 s | -60.8 % |
| Wall time, against baseline run 2 only (460 % CPU) | 38.93 s | 27.35 s | -29.7 % |
| Peak memory, tree sum, mean | 6416 MiB | 5308 MiB | -17.3 % |
| Largest single process, mean | 4898 MiB | 3741 MiB | -23.6 % |
| CPU time (user plus system), mean | 174.5 s | 148.9 s | -14.6 % |

How to read the numbers:

- The baseline run 1 shared the CPUs with other jobs (CPU share 168 %). The mean wall change of -60.8 % therefore overstates the gain. The fair wall comparison is baseline run 2, which got 460 % of the CPU: -29.7 %.
- The load of the machine was low for both 16.5.1 runs: load average 1.41 before run 1, 3.85 before run 2; CPU share 527 % and 562 %.
- CPU time and peak memory are the stable values. CPU time fell 14.6 %. The tree-sum peak fell 17.3 %. The largest process fell 23.6 %.
- The PM expectation was "about 2x faster" for a cold build and "about 38 % lower" peak memory. The measured gain is smaller on this app: wall time about 1.4x faster (against baseline run 2), peak memory 17 % lower.
- The tree-sum peak counts shared pages more than once. It is an upper bound.

## Method (equal to the baseline)

- App: apps/reading-advantage. Command: `HEAVY_MEMORY_MAX=14G heavy-run.sh --next-build -c 'cold-build.sh <run>'`. The script is the baseline script with only the worktree path changed.
- Each run: `rm -rf apps/reading-advantage/.next`, then `/usr/bin/time -v pnpm build` with `NEXT_TELEMETRY_DISABLED=1` and `NODE_ENV=production`, and a 0.5 s `ps` sampler that sums the RSS of the process tree.
- Untimed dependency build before the runs: `pnpm turbo run build --filter="reading-advantage^..."` through heavy-run (22 tasks, all cached).
- Environment values: names only (`NEXT_TELEMETRY_DISABLED`, `NODE_ENV`, `HEAVY_MEMORY_MAX`). No `.env.local`, no secret, no production value.
- node v24.19.0. Machine: 12 cores, 31 GB RAM.

Deviations from the baseline:

- Worktree: `/home/daniebo/Desktop/rama-worktrees/nextjs-16-5`, branch deps/nextjs-16-5 at tip f7af314b0. The baseline used a detached worktree at 570ff2bbb. The branch holds the same app code plus the 16.5.1 upgrade and four test files; the install in this worktree was done at the 16.5.1 upgrade (the build printed 16.5.1).
- The worktree had no other stream's changes in apps/reading-advantage. The build regenerates some `next-env.d.ts` files in the worktree; they are not committed.
- The pnpm version was not re-read for this run (baseline: 11.8.0).
