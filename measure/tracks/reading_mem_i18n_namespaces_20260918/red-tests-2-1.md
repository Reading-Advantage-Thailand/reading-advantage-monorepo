# Red record: Task 2.1 (Reading selection and coverage)

Track `reading_mem_i18n_namespaces_20260918`. Phase: `Phase 2: Reading Advantage`. Date: 2026-12-14.

## Red command

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces'
```

Exit code: 1. The command collected the namespace source and provider suites. The scanner suite passed.

## Failing tests and first failure lines

| Test | First failure line | Expected behavior missing |
|---|---|---|
| `matches every layout entry exactly` | `missing selection for (teacher)/teacher: i18n/namespaces.ts does not export layoutNamespaces` | The independent scan has no production layout map to compare. |
| `selects by layout id, not by pathname` | `missing selection source: i18n/namespaces.ts, components/providers/namespace-messages.tsx` | The map and nested merge source do not exist. |
| `covers both rating scopes` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student selection has no map entry. |
| `covers student prefixes` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student selection has no map entry. |
| `finds raw and rich paths` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student selection has no map entry. |
| `excludes server translations` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student selection has no map entry to exclude server-only paths. |
| `keeps the staff assignment child` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student selection has no map entry. |
| `rejects unknown scopes` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student selection has no map entry for the independent coverage check. |
| `finds sign-in keys` | `missing selection for (auth)/auth: i18n/namespaces.ts does not export layoutNamespaces` | The auth selection has no map entry. |
| `resolves variable scopes` | `missing selection for (teacher)/teacher: i18n/namespaces.ts does not export layoutNamespaces` | The teacher selection has no map entry. |
| `keeps root needs exact` | `missing selection for root: i18n/namespaces.ts does not export layoutNamespaces` | The root selection has no map entry. |
| `puts a provider in each nested layout of the plan table` | `Expected` nested layout IDs; `Received Array []` | No nested Reading layout has a namespace provider. |
| `excludes other teacher paths` | `the original provider still sends extra pages.teacher groups: studentProgressPage, dashboardPage, dashboard, classdetail, workbookGeneratorPage` | The original root provider sends teacher siblings not allowed in the student chain. |
| `reconstructs the locale` | `missing locale selection: selectMessages is not implemented` | The production selector cannot partition and reconstruct the locale catalogue. |

The nested provider test replaces the prior root-only assertion. The provider exclusion test reads the real English catalogue and current provider output. Its failure names the extra groups.

## Test commit

Commit `46616fd7f0cb7087216601d6f07758e379cd0122` contains the two Reading test files. It contains no production code.

## Scope notes

The source assertions use the independent Reading scan and the named mutation hooks. They cover unscoped keys, scoped wrappers, indirect arguments, locale gaps, server-only calls, and all Task 2.1 mutation titles.

The scanner and provider tests run against the current full provider. The map and selector failures name missing selection behavior, not an import-only error.
