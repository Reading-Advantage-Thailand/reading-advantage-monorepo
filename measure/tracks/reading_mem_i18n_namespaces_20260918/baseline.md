# Baseline: Memory — i18n Namespace Split

Track `reading_mem_i18n_namespaces_20260918`. Task 1.1 records the unchanged application baseline.

## START

`START=9dfc80362e74e954e4a92ca7586f939ad086daa1` (`git rev-parse HEAD` before any file change of this role).

AC-6 reads this value. The apps had no change of this track when the four commands ran. The new
`test-support/i18n-namespaces/` folders and `__tests__/i18n-namespaces/` folders did not exist yet.

## Runtime

- Node `v24.19.0`.
- zlib `1.3.2.1-motley-3246f1b`.

## Commands and exit statuses

Each command ran alone through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.

| App | Command | Exit status |
|---|---|---|
| Reading | `pnpm --dir apps/reading-advantage exec jest --runInBand --json --outputFile=<scratch>/reading-jest.json` | 0 |
| Reading | `pnpm --dir apps/reading-advantage check-types` | 0 |
| Primary | `pnpm --dir apps/primary-advantage exec vitest run --reporter=json --outputFile=<scratch>/primary-vitest.json` | 0 |
| Primary | `pnpm --dir apps/primary-advantage check-types` | 0 |

The Reading command is the plan form `pnpm --dir apps/reading-advantage test --runInBand` with a JSON report
(`"test": "jest"`, so the runner and the options are the same). The Primary command is the plan form
`pnpm --dir apps/primary-advantage test` with a JSON report (`"test": "vitest run"`).

## Failures

Failure identity: the file and the full test name from the JSON report, or the file, the code and the
message of an `error TS` line without line and column.

| Command | Failure identities |
|---|---|
| Reading `jest --runInBand` | None. The report has `success: true`, no failed test, no failed suite and no runtime error suite. |
| Reading `check-types` | None. No `error TS` line. |
| Primary `vitest run` | None. The report has `success: true`, no failed test and no failed suite. |
| Primary `check-types` | None. No `error TS` line. |

A later gate lists each identity that is absent from this file. Every failure that it finds is a new failure.
The Primary suite prints `Not implemented: HTMLMediaElement's pause() method` and `navigation to another Document`
notices from jsdom. These lines are not failures: the exit status is 0.
