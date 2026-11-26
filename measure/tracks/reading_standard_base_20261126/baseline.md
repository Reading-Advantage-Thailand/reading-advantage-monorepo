# Initial gate baselines: Reading Standard Base

Track: `reading_standard_base_20261126`. Phase: P1. All runs use the worktree root
`/home/daniebo/Desktop/rama-worktrees/reading-standard-base` and the heavy-run wrapper. The phase base is
`3281fa0af7b3e23b78ae87e6ed815ad47b871a47`. The role base is the Red commit
`c8d963b9449023b7e860c82325dab40731a6fa90`. The Red change is the only commit in
`phase_base_sha..role_base_sha`.

## Install (P1.4)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm install --frozen-lockfile'`

install exit: 0

The root `node_modules` directory exists after the run. The install adds no dependency. The wrapper log
holds `job ended exit 0` for this job. Three `tutorial-check` bin warnings appear; they do not change the
exit code.

## Test baseline (P1.5)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand'`

test exit: 1

test: FINISHED exit=1 marker=1 reason=ok

The wrapper log holds `job ended exit 1` for this job. The gate finishes; the suite holds failures. The
Jest summary reads `Tests: 3 failed, 959 passed, 962 total` and `Test Suites: 11 failed, 141 passed, 152
total`. The extraction script maps repeated suite failures to one name.

Failure names (`gates/baseline-test.txt`, 5 names):

- `Test suite failed to run`
- `Console`
- `PB-4 assignment status shared enum & lifecycle (Red) › packages/api check-types exits 0 (proves progress.ts:54 TS2322 fixed)`
- `PB-8 FSRS scheduling after ratings (Red) › exports a server-side FSRS scheduler from @reading-advantage/domain`
- `PB-8 FSRS scheduling after ratings (Red) › hard rating yields earlier due date than easy rating`

## Check-types baseline (P1.6)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter reading-advantage check-types'`

check-types exit: 2

check-types: TOOL-FAILURE exit=2 marker=0 reason=infrastructure_exit_2

The wrapper log holds `job ended exit 2` for this job. The checker rejects exit 2 as an infrastructure
code. The command output holds 1335 `error TS` diagnostics, so the run is not a clean gate. The extraction
holds 1335 names (`gates/baseline-check-types.txt`). The first names are `TS2307` in the advantage-games
APK fixtures and e2e helpers. No OOM or hang line appears. No `ignoreBuildErrors` setting is used to hide
these errors.

## Lint baseline (P1.7)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage lint'`

lint exit: 0

lint: FINISHED exit=0 marker=1 reason=ok

The wrapper log holds `job ended exit 0` for this job. The ESLint summary reads `2154 problems (0 errors,
2154 warnings)`. A clean exit is a valid baseline. The extraction holds 0 names
(`gates/baseline-lint.txt`); an empty name file is valid.

## Build baseline (P1.8)

Command: `HEAVY_MEMORY_MAX=8G HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage build'`

build exit: 1

build: TOOL-FAILURE exit=1 marker=0 reason=no_summary_marker

The wrapper log holds `job ended exit 1` for this job. The resource remedy `HEAVY_MEMORY_MAX=8G` was applied
on this run. Turbopack wrote `Error: Turbopack build failed with 235 errors:`; the checker expects
`Failed to compile` or `Compiled successfully`, so no summary marker exists. No OOM or hang line appears.
The extraction holds 26 names (`gates/baseline-build.txt`). The first names are module-not-found errors for
`@reading-advantage/auth`, `@reading-advantage/storage`, `@reading-advantage/advantage-play-kit`, and
`@reading-advantage/api`.

The config holds `typescript.ignoreBuildErrors: true` at `apps/reading-advantage/next.config.ts:46`. This
baseline records that setting and does not change it.
