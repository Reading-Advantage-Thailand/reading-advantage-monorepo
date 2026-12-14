# Red record: Task 2.3 (Reading runtime coverage)

Track `reading_mem_i18n_namespaces_20260918`. Phase: `Phase 2: Reading Advantage`. Date: 2026-12-14.

## Red command

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces'
```

Exit code: 1. The source and scan suites passed. The provider suite had one expected failing assertion and 58 passing assertions.

## Failing test and first failure line

| Test | First failure line | Expected behavior missing |
|---|---|---|
| `identifies the lesson route and prefix` | `Expected substring: "student/lesson/[articleId]"; Received string: "MISSING_MESSAGE: pages.student.lessonPage (cn)"` | The missing-`pages` fixture gets only the generic next-intl error. The diagnostic does not identify its route. |

This is the required Red failure. A generic next-intl error does not satisfy the route-aware diagnostic contract.

## New assertions that pass at Red

| Test | Red result | Mutation evidence expected in Task 2.4 |
|---|---|---|
| `rejects conflicting leaves` | Passes against the current merge implementation. | `conflict` makes the test merge overwrite the differing leaf without throwing. |
| `matches the exact route subset in <locale>` | Passes against the current nested provider chain, including the control locale and time zone. | `chain` separately adds an extra leaf and changes a copied context time zone. |
| `matches the full catalogue in <locale>` | Passes against the current full-catalogue control. | `control` removes a group from the copied control tree. |
| `retains parent siblings` | Passes against the current merge implementation. | `merge` replaces inherited siblings under a shared parent. |
| `matches the control on recorded locale gaps` | Passes for the exact Reading `cn` path `pages.student.lessonPage.audio unavailable`; control and split probes return the same error and fallback text. | `gap` adds English fallback text at that exact missing path in a copied split context. |

The locale-gap assertion reads the exact path recorded in `inventory.md`. It does not compare a count.
The full-control test still renders the complete effective catalogue.
The negative missing-`pages` fixture exists only inside the test.

## Additional verification

| Command | Result |
|---|---|
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage check-types'` | Exit 0. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec eslint __tests__/i18n-namespaces/providers.test.tsx test-support/i18n-namespaces/mutation-fixtures.ts'` | Exit 0. |

## Test commit

Commit `d2d3c16d4cec41d98cca85139024768ff96799b4` adds the Reading provider tests and mutation fixture cases.
Commit `968386297150d4bca88e8fd8a16e975c8833194e` refines the assertion names and recorded evidence. Neither commit changes production code.
