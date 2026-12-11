# Red tests — task 2.1

Failing tests for DSH-9 to DSH-13 and the cases of section 7 of `spec.md`. Round 2 after review A adds the date contract tests of section 5.1 and the barrel contract test. It also strengthens the T-ids named in the review. The directory tests import the public API through `../index.js`, so a missing export line fails a test. The fixture file `fixtures/student-day-fixture.ts` imports no stub name.

| File | T-ids | Rule ids | Module it imports | Failing reason today |
|---|---|---|---|---|
| `metric-invalid-day.test.ts` | A1 | section 5.1 | `../index.js` (`metricWindow`, `seatHolders`, `schoolRow`, `classRow`, `daysSinceLastActivity`, `lastActivityDay`, `schoolNeedsCall`, `seatsSoldUsed`, `licenceEndDay`, `feedDayState`, `assertDayCorrectable`) | Seven functions do not throw `RangeError` for day `2026-13-01`: `seatHolders`, `schoolRow`, `classRow`, `schoolNeedsCall`, `seatsSoldUsed`, `licenceEndDay`, `feedDayState`. `metricWindow`, `daysSinceLastActivity`, `lastActivityDay` and `assertDayCorrectable` pass |
| `directory-index-contract.test.ts` | A7 | section 8 | `../index.js` | Passes today: every export line of section 8 is present |
| `dsh-2-read-side.pglite.test.ts` | T-2.1 | DSH-2 | `../index.js` | Passes today |
| `dsh-9-windows.pglite.test.ts` | T-9.1, T-9.2, T-9.3, T-9.4, T-9.5, T-9.6, T-9.7 | DSH-9 | `../index.js` | Passes today |
| `dsh-10-attribution.pglite.test.ts` | T-10.1, T-10.2, T-10.3, T-10.4, T-10.5, T-10.6, T-10.7, T-10.8 | DSH-10, DSH-1, PRV-4 | `../index.js` | Passes today |
| `dsh-11-corrections.pglite.test.ts` | T-11.1, T-11.2, T-11.3 | DSH-11, PRV-4 | `../index.js` | Passes today |
| `dsh-12-zero-absent.pglite.test.ts` | T-12.1, T-12.2, T-12.3, T-12.4 | DSH-12 | `../index.js` | Passes today |
| `dsh-13-active-percent.test.ts` | T-13.1, T-13.2, T-13.3, T-13.4, T-13.5, T-13.6, T-13.7, T-13.8 | DSH-13 | `../index.js` | Passes today |
| `student-day-privacy.pglite.test.ts` | T-P.1 | PRV-2 | `../index.js` | Passes today |

## Round 2 changes

- A1: one invalid-date test for each public metric function that takes a day or a window. The functions are `metricWindow`, `seatHolders`, `schoolRow`, `classRow`, `daysSinceLastActivity`, `lastActivityDay`, `schoolNeedsCall` (day and licence end), `seatsSoldUsed`, `licenceEndDay`, `feedDayState` and `assertDayCorrectable` (day, today and term end).
- A2: T-10.1 compares every day from 2026-09-20 through 2026-10-13. It asserts the school set of the day, the row count against Primary active students, and one row for each student. `collectorNumbers` counts rows, not distinct persons. T-11.1 also compares the lesson-step day 2026-10-08.
- A3: T-10.3 gives the school-less student three events and adds a person with no view entry and two events. It asserts the exact rejected event sum (5) and unchanged accepted rows.
- A4: T-13.1 adds a membership that starts tomorrow and a membership of another school. It also adds a membership revoked on the last day and a membership revoked on the next day. Only the last one is a holder on the last day (QM-10).
- A5: T-12.4 throws one sentinel error object on the third statement, asserts the exact object and asserts that the third statement was reached.
- A6: T-9.7 asserts the complete alert result. T-12.2 asserts `last_run_at` with a fixed `now`. T-12.3 asserts the complete feed state and adds the fact-without-feed case.
- A7: `directory-index-contract.test.ts` imports every public collector name through `../index.js`. The other test files import the public API through `../index.js`.

## RED command

```bash
pnpm --filter @reading-advantage/domain exec vitest run src/directory/__tests__
```

## Failing run

The command exits 1. The A1 tests fail because the seven functions named in the first row do not throw `RangeError`. Every other test in the folder passes.
