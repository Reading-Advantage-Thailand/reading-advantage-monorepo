# Initial gate baselines: Reading Standard Base

Track: `reading_standard_base_20261126`. Phase: P1. All runs use the worktree root
`/home/daniebo/Desktop/rama-worktrees/reading-standard-base` and the heavy-run wrapper. The phase base is
`3281fa0af7b3e23b78ae87e6ed815ad47b871a47`. The role base is the Red commit
`c8d963b9449023b7e860c82325dab40731a6fa90`. The Red change is the only commit in
`phase_base_sha..role_base_sha`. This record replaces the first captures; those raw logs stay under
`gates/*-before-deps.*`.

## Install (P1.4)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm install --frozen-lockfile'`

install exit: 0

The root `node_modules` directory exists after the run. The install adds no dependency. The wrapper log
holds `job ended exit 0` for this job. Three `tutorial-check` bin warnings appear; they do not change the
exit code.

## Dependency preparation (P1.5 to P1.8)

The workspace owns this step. `turbo.json` makes `build` depend on `^build` and `test` depend on `^build`.
The CI matrix in `.github/workflows/ci.yml` runs app gates with `--filter=<app>...`, which includes
dependencies. Earlier tracks use `--filter=<app>^...` before an app gate. A fresh worktree has no
`packages/*/dist`, so the first captures reported module-not-found errors from unbuilt packages.

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm turbo run build --filter=reading-advantage^...'`

deps build exit: 0

Turbo reports `Tasks: 22 successful, 22 total`, with 21 cached. The wrapper log holds `job ended exit 0`.

CI also writes the Next type references when the app commits none. The worktree had no
`apps/reading-advantage/next-env.d.ts`, so the same two lines were written to that gitignored generated
file: `/// <reference types="next" />` and `/// <reference types="next/image-types/global" />`. No app code
changed. After the dependency build but before that step, check-types held 9 TS2307 errors for SVG assets;
that raw log is `gates/check-types-after-deps-before-nextenv.log`.

## Test baseline (P1.5)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand'`

test exit: 0

test: FINISHED exit=0 marker=1 reason=ok

The wrapper log holds `job ended exit 0` for this job. The Jest summary reads `Tests: 1063 passed, 1063
total` and `Test Suites: 152 passed, 152 total`. The extraction holds 0 names
(`gates/baseline-test.txt`); an empty name file is valid. The first capture held 5 names from unbuilt
dependencies; those raw files are `gates/test-before-deps.*`.

## Check-types baseline (P1.6)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter reading-advantage check-types'`

check-types exit: 0

check-types: FINISHED exit=0 marker=1 reason=ok

The wrapper log holds `job ended exit 0` for this job. The output holds no `error TS` diagnostic. The
extraction holds 0 names (`gates/baseline-check-types.txt`); an empty name file is valid. The first capture
held 1335 names from unbuilt packages; those raw files are `gates/*-before-deps.*`. No
`ignoreBuildErrors` setting is used to hide an error.

## Lint baseline (P1.7)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage lint'`

lint exit: 0

lint: FINISHED exit=0 marker=1 reason=ok

The wrapper log holds `job ended exit 0` for this job. The ESLint summary reads `2154 problems (0 errors,
2154 warnings)`. A clean exit is a valid baseline. The extraction holds 0 names
(`gates/baseline-lint.txt`); an empty name file is valid.

## Build baseline (P1.8)

Command: `HEAVY_MEMORY_MAX=8G HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage build'`

build exit: 0

build: FINISHED exit=0 marker=1 reason=ok

The wrapper log holds `job ended exit 0` for this job. The resource remedy `HEAVY_MEMORY_MAX=8G` was applied.
The output holds `Compiled successfully` and the route table. The extraction holds 0 names
(`gates/baseline-build.txt`); an empty name file is valid.

The first capture after the dependency build compiled successfully but exited 1 on a one-time Next.js
security-upgrade notice. Repo precedent allows one retry. The retry exits 0 with no upgrade command. Those
raw files are `gates/build-before-retry.*`. The first capture before the dependency build held 26 names from
unbuilt packages; those raw files are `gates/*-before-deps.*`.

The config holds `typescript.ignoreBuildErrors: true` at `apps/reading-advantage/next.config.ts:46`. This
baseline records that setting and does not change it.
