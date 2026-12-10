# Red tests — task 2.1

Failing tests for DSH-9 to DSH-13 and the cases of section 7 of `spec.md`. Each file imports a module of section 8 that does not exist yet, so each file fails at import today. The fixture file `fixtures/student-day-fixture.ts` imports no stub name and loads today.

| File | T-ids | Rule ids | Module it imports | Failing reason today |
|---|---|---|---|---|
| `dsh-2-read-side.pglite.test.ts` | T-2.1 | DSH-2 | `../collect-student-day.js` | `Cannot find module '../collect-student-day.js'` |
| `dsh-9-windows.pglite.test.ts` | T-9.1, T-9.2, T-9.3, T-9.4, T-9.5, T-9.6, T-9.7 | DSH-9 | `../metrics.js`, `../collect-student-day.js` | `Cannot find module '/src/directory/metrics.js'` |
| `dsh-10-attribution.pglite.test.ts` | T-10.1, T-10.2, T-10.3, T-10.4, T-10.5, T-10.6, T-10.7, T-10.8 | DSH-10, DSH-1, PRV-4 | `../collect-student-day.js` | `Cannot find module '../collect-student-day.js'` |
| `dsh-11-corrections.pglite.test.ts` | T-11.1, T-11.2, T-11.3 | DSH-11, PRV-4 | `../collect-student-day.js`, `../correction-guard.js`, `../metrics.js` (type) | `Cannot find module '../collect-student-day.js'` |
| `dsh-12-zero-absent.pglite.test.ts` | T-12.1, T-12.2, T-12.3, T-12.4 | DSH-12 | `../collect-student-day.js`, `../feed-coverage.js` | `Cannot find module '../collect-student-day.js'` |
| `dsh-13-active-percent.test.ts` | T-13.1, T-13.2, T-13.3, T-13.4, T-13.5, T-13.6, T-13.7, T-13.8 | DSH-13 | `../metrics.js` | `Cannot find module '../metrics.js'` |
| `student-day-privacy.pglite.test.ts` | T-P.1 | PRV-2 | `../collect-student-day.js` | `Cannot find module '../collect-student-day.js'` |

## RED command

```bash
pnpm --filter @reading-advantage/domain exec vitest run src/directory/__tests__
```

## Failing run

The command exits 1. The seven files above fail at import for the missing module named in the table. `fixture-rows.test.ts` passes.
