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

## Retry: corrected tests

The original Red record above remains unchanged. The initial run at `4567bfb75` failed with the exact titles listed above.

I verified each retry claim against the spec, plan, scan output and Green source. I changed only the two Reading test files.

| Reported defect | Resolution |
|---|---|
| `inv.layouts.teacher` does not use the plan-table key | The test now compares every plan-table ID with `inv.layouts[id]`. It applies only the documented `pages.teacher.AssignmentPage` refinement. |
| `components.levelTestChat` belongs to the level layout | The student-chain assertion compares the union of its four layout entries. Separate assertions require the level entry to own `components.levelTestChat` and the student entry to omit it. |
| `mutateRows` takes rows before the environment | The test now calls `mutateRows(rows)` and lets the fixture helper read `I18N_MUTATION`. |
| `inv()` is undefined | The root assertion now calls the local `inventory()` helper. |
| TypeScript rejects scan rows as fixture rows | Tests pass copied plain rows to the mutation helper. `check-types` exits zero. |
| Existing root assertions expect the full catalogue | The root boundary now equals `selectMessages(effective, map.root)` in all locales. The full-catalogue control remains checked against the full effective catalogue. The deep route context equals the exact selected route union. |

### Breakage proof on the original provider

I created a temporary worktree at `b7462b25d9ea88eab0366e744d07e64437b39533` and copied the corrected tests into it. The exact Reading Jest command ran through `heavy-run.sh`.

The run exited 1 with 24 named assertion failures and 31 passing assertions across three suites. Failures included all 11 source selections, the nested-provider assertion, the full-catalogue student-chain exclusion, five root-selection locale cases, five exact-route locale cases, and locale reconstruction. The full-catalogue control cases passed. These failures name absent selection behavior or extra groups from the original provider. The worktree was removed with `git worktree remove --force`, then pruned.

### Mutation proof on Green

Each row ran through `mutations.mjs` with a temporary runner that invoked the Reading Jest command through `heavy-run.sh`. Each unmutated title passed, and only its named title failed under its hook.

| Hook | Failing title |
|---|---|
| `entry` | `matches every layout entry exactly` |
| `pathname` | `selects by layout id, not by pathname` |
| `dynamic` | `covers both rating scopes` |
| `full` | `excludes other teacher paths` |
| `map` | `covers student prefixes` |
| `methods` | `finds raw and rich paths` |
| `partition` | `reconstructs the locale` |
| `root` | `keeps root needs exact` |
| `server` | `excludes server translations` |
| `staff` | `keeps the staff assignment child` |
| `unknown` | `rejects unknown scopes` |
| `unscoped` | `finds sign-in keys` |
| `variable` | `resolves variable scopes` |

### Retry verification

| Command | Result |
|---|---|
| `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces components/providers` | Exit 0; 59 tests passed. |
| `pnpm --dir apps/reading-advantage exec jest --runInBand` | Exit 0; 242 suites passed, 14 skipped; 1,952 tests passed, 14 skipped. |
| `pnpm --dir apps/reading-advantage check-types` | Exit 0. |
| `pnpm --dir apps/reading-advantage exec eslint __tests__/i18n-namespaces/source.test.ts __tests__/i18n-namespaces/providers.test.tsx` | Exit 0. |

The retry test commits are `403dcd7b3`, `c2eae4b88`, `742fc319f`, `8c8ffca18`, `1caf895d1`, `881d58706` and `dbf46ad36`. They change only the two Reading test files.
