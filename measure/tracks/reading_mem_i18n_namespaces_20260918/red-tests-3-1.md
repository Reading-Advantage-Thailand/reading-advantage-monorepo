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
