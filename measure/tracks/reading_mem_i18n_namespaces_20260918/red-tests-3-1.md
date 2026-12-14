# Red record: Task 3.1 (Primary selection and coverage)

Track `reading_mem_i18n_namespaces_20260918`. Phase: `Phase 3: Primary Advantage`. Date: 2026-12-14.

## Red commands

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts'
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces'
```

The time-zone command exited 1. Two tests passed. The explicit-message assertion failed.
The namespace command exited 1. The scanner suite passed. Eleven named assertions failed; 32 assertions passed.

## Failing tests and first failure lines

| Test | First failure line | Expected behavior missing |
|---|---|---|
| `matches every layout entry exactly` | `expected [] to deeply equal [ '(index)', …(8) ]` | The production map does not provide Primary layout selections. |
| `selects by layout id, not by pathname` | `missing selection source: i18n/namespaces.ts, components/providers/namespace-messages.tsx, components/providers/locale-provider.tsx` | The selection map and provider modules do not exist. |
| `keeps both report audiences` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student entry has no selection for `TeacherStudents`. |
| `covers both cloze scopes` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student entries do not select both game configurations. |
| `excludes admin groups` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student entry has no selection to check for excluded groups. |
| `excludes server translations` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student entry has no selection to check against server-only paths. |
| `rejects unknown scopes` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The independent site scan has no production map to match. |
| `finds the unscoped game translator` | `missing selection for (student)/student: i18n/namespaces.ts does not export layoutNamespaces` | The student entry does not select the `RpgRewards` namespace. |
| `puts a provider in each nested layout of the plan table` | `expected [] to deeply equal [ '(index)', …(7) ]` | None of the plan's nested layouts has a provider. |
| `requires explicit root messages` | `implicit full inheritance sends extra groups: Admin, AdminDashboard, AdminStudents, AdminTeachers, ApkHost, ...` | The implicit root provider still receives the full catalogue instead of only its root selection. |
| `reconstructs the locale` | `expected 'undefined' to be 'function'` | Primary has no selector to partition the source and effective catalogues. |
| `passes explicit root messages with the time zone` | `expected undefined to be defined` | The root `NextIntlClientProvider` has no explicit `messages` prop. |

The explicit-root failure includes real catalogue groups beyond the independently scanned root entry.
The Vietnamese fixture checks the public fallback. The source tests cover both cloze-game configuration pairs.

## Verification

| Command | Result |
|---|---|
| `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts` | Exit 1; only `passes explicit root messages with the time zone` failed. |
| `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` | Exit 1; 11 named Red assertions failed. No suite or import setup failure occurred. |
| `pnpm --dir apps/primary-advantage check-types` | Exit 0. |
| `pnpm --dir apps/primary-advantage exec eslint __tests__/i18n-namespaces/source.test.ts __tests__/i18n-namespaces/providers.test.tsx app/[locale]/__tests__/time-zone.test.ts` | Exit 0. |

All commands ran through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`.

## Test commit

Commit `165b6e60b7ac51e8b959c4790bd8faafe0a28732` contains the Primary tests only.
It changes `source.test.ts`, `providers.test.tsx`, and `time-zone.test.ts`.
No production source or test-support file changed.

## Retry

Retry base: `100e92f4578bec429b386d0282a79b0b6243ad26`. The Green production changes remained uncommitted.
The retry changed only `source.test.ts` and `providers.test.tsx`, in commit `01020434655004bfb8ccf2b013d2bb02ba4cffd3`.

### Corrections verified against FR-1, FR-2, and the plan

1. Removed the unconditional `usePathname` expectation. `mutateSource` now supplies that edge only for the `pathname` hook.
2. Added a `getMessages()` mock backed by the real request config. Each root-layout call sets its locale first, so the Vietnamese public overlay remains in the test path. Root assertions compare the selected root with a separate full-catalogue control.
3. Allowed exactly one unresolved scanner site: `useMessages()` in `components/providers/namespace-messages.tsx`. FR-1 requires this client-wrapper read. The test still rejects every other unresolved site.

### Retry verification

| Command | Result |
|---|---|
| `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` | Exit 0; 43 tests passed. |
| `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts` | Exit 0; 3 tests passed. |
| `pnpm --dir apps/primary-advantage check-types` | Exit 0. |
| ESLint on the three changed test files | Exit 0. |

All four commands ran through `heavy-run.sh`.

The ten Task 3.1 mutation rows each passed unmutated and failed only their named test under mutation at retry HEAD:

| Hook | Required failing title |
|---|---|
| `entry` | `matches every layout entry exactly` |
| `pathname` | `selects by layout id, not by pathname` |
| `audience` | `keeps both report audiences` |
| `dynamic` | `covers both cloze scopes` |
| `full` | `requires explicit root messages` |
| `map` | `excludes admin groups` |
| `partition` | `reconstructs the locale` |
| `server` | `excludes server translations` |
| `unknown` | `rejects unknown scopes` |
| `unscoped` | `finds the unscoped game translator` |

The earlier Red run also had `puts a provider in each nested layout of the plan table` and
`passes explicit root messages with the time zone`. Both now pass with Green's working-tree changes.
Neither title has a Task 3.1 mutation row. No production mutation or workspace stash was used.
The runner's ten-row receipt is `mutations-primary.json`; every row records its named failure,
zero unrelated failures, no suite error, and a passing unmutated test at retry test HEAD.
