# Gate baselines: Reading Standard Base

Track: `reading_standard_base_20261126`. This folder holds the four initial gate baselines for Phase P1.
The app owns these gates: `test`, `check-types`, `lint`, and `build`. A baseline is a recorded run, not a
claim that the gate is green. Keep every raw log, including a log from a tool failure.

## Preparation

Build the workspace dependencies before an app gate. `turbo.json` makes `build` depend on `^build` and
`test` depend on `^build`. CI uses `--filter=<app>...` so dependencies build first. Earlier tracks use
`--filter=<app>^...` before an app gate. From this worktree root, run the dependency build as its own heavy
job: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm turbo run build --filter=reading-advantage^...'`.
Record its exit in `baseline.md`. Without this step a fresh worktree has no `packages/*/dist`, and the
gates report module-not-found errors that are not Reading defects.

CI writes the Next type references when the app commits none. Do the same before `check-types`: write
`/// <reference types="next" />` and `/// <reference types="next/image-types/global" />` to the gitignored
`apps/reading-advantage/next-env.d.ts`. This generated file prevents TS2307 errors for static assets.
Do not change app code and do not set `ignoreBuildErrors` to hide an error.

## Capture files

Capture three files for each gate under `measure/tracks/reading_standard_base_20261126/gates/`:

1. `<gate>.log` — the command output, saved exactly as the wrapper printed it.
2. `<gate>.exit` — the wrapper exit code as a single integer.
3. `<gate>-wrapper.log` — the new wrapper lines after the line count recorded before the run.

Before the run, record the line count of `$HEAVY_RUN_LOG`. After the run, save the lines added after that
count as `<gate>-wrapper.log`. The wrapper writes the `job ended exit <code>` line to `$HEAVY_RUN_LOG`,
which defaults to `$HOME/.local/state/heavy-run.log`. That line is not in the command output. All heavy
runs use `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh` in the foreground, one at a time.
The build run uses `HEAVY_MEMORY_MAX=8G` because the app build asks for an 8192 MB heap.

## Completion rules

`checks/gate-status.py` reads the three files and prints:

`gate=<name> status=FINISHED|TOOL-FAILURE exit=<n> marker=<0|1> reason=<name>`

The checker exits 0 for `FINISHED` and 1 for `TOOL-FAILURE`. A gate finishes only when all four rules hold:

1. The last `job ended exit <code>` line in the wrapper log matches the integer in `<gate>.exit`.
2. The exit code is not an infrastructure code: 2, 64, 65, 70, 75, 76, 77, 78, 124, or 201.
3. Neither log holds an out-of-memory line, a JavaScript heap line, an OOM-kill line, a hang-kill line,
   or a deadline-exceeded line.
4. The command output holds the summary marker for the gate kind.

A gate that fails any rule is `TOOL-FAILURE`. Record the reason from the checker in `baseline.md`. Keep the
raw log. If a baseline did not finish, apply the resource remedy for that gate, capture a fresh baseline,
and compare final gates only against a finished baseline. Never claim a regression pass from an
unfinished baseline. The build baseline records `ignoreBuildErrors: true` from `next.config.ts`.

## Summary markers

- `test`: a Jest summary line that starts with `Tests:` and a digit, for example `Tests: 5 passed, 5 total`.
- `check-types`: `Found 0 errors`, or a clean exit 0 with no `error TS` diagnostic.
- `lint`: an ESLint summary with ` error ` or `problem`, or a clean exit 0.
- `build`: `Compiled successfully` or `Failed to compile`.

## Failure names and comparison

Run `checks/gate-failure-names.py gates/<gate>.log > gates/baseline-<gate>.txt` after each gate. The parser
uses one anchored pattern per gate kind: Jest failure marks, `error TS` lines, ESLint error lines, or Next
build error lines. An empty name file is a valid baseline.

`checks/subset.py <final> <baseline> --exit <code>` exits 0 only when every name in the final file occurs
in the baseline file. `--exit` is required; pass the exit recorded in `gates/<gate>.exit`. A comparison
without `--exit` exits 2 and is invalid. A disappeared failure is a pass. A new failure blocks the phase.
A nonzero exit with an empty final file exits 1 with `empty_failure_list=1`. Do not use `diff -u` for this
comparison.

## Gate commands

Run each command from the worktree root. `T` below is shorthand for
`measure/tracks/reading_standard_base_20261126`; write the full prefix in every command.

- `test`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand'`
- `check-types`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter reading-advantage check-types'`
- `lint`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage lint'`
- `build`: `HEAVY_MEMORY_MAX=8G /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage build'`

After each run, call `python3 T/checks/gate-status.py T/gates/<gate>` and record `FINISHED` or
`TOOL-FAILURE` in `baseline.md`.
