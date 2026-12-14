# Red record: Task 3.3 (Primary runtime coverage)

Track `reading_mem_i18n_namespaces_20260918`. Phase: `Phase 3: Primary Advantage`. Date: 2026-12-15.

## Red command

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'T=measure/tracks/reading_mem_i18n_namespaces_20260918; pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces'
```

Exit code: 1. The expected route-and-branch diagnostic assertion failed. The source and scanner suites passed.

## Failing test and first failure line

| Test | First failure line | Expected behavior missing |
|---|---|---|
| `identifies the route and game branch` | `expected 'MISSING_MESSAGE: MISSING_MESSAGE: Cou…' to contain 'student/lesson/[id]'` | Omitting `SentenceFlashcards` reports only the generic next-intl error. The diagnostic does not name the route or branch. |

This is the required Red failure. The generic error does not satisfy the route-aware diagnostic contract.

## Task 3.3 assertions that pass at Red

| Test | Red result | Task 3.4 mutation proof |
|---|---|---|
| `rejects conflicting leaves` | Passes against the current conflict guard. | `conflict` makes the merge adapter overwrite the differing leaf. |
| `matches the exact route subset` | Passes for each discovered route and locale. The deepest context matches the independently scanned route union, locale and time zone. | `chain` adds an extra leaf and separately changes the copied context time zone. |
| `matches the full catalogue` | Passes for the effective catalogue in every locale. | `control` removes a group from the control tree. |
| `keeps English public labels` | Passes for the Vietnamese public overlay. | `fallback` removes the effective public groups from a copied tree. |
| `renders inherited errors` | Passes with the real student route context and inherited `Error` group. | `merge` removes the inherited `Error` group. |
| `matches the control on recorded locale gaps` | Passes for every exact absent path recorded in Primary’s locale-gap fixture and compares probes with a full control. | `gap` adds an effective Vietnamese path as a false recorded gap. |
| `resolves raw rewards` | Passes for the raw `RpgRewards` consumer across locales. | `raw` removes `RpgRewards` from the copied route context. |
| `renders scoped and dynamic consumers in the route chain` | Passes the scoped and finite dynamic-scope probes against the full control. | No Task 3.3 mutation row names this test. |
| `wires every layout id from the plan table` | Passes; each expected nested layout source names its mapped id. | No Task 3.3 mutation row names this test. |

The other Task 3.3 assertions pass at Red because Primary’s Phase 3 Green code is already present. Their required breakage evidence belongs to Task 3.4 mutation runs.

## Verification

| Command | Result |
|---|---|
| `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` | Exit 1; only `identifies the route and game branch` failed. |
| `pnpm --dir apps/primary-advantage check-types` | Exit 0. |
| `pnpm --dir apps/primary-advantage exec eslint __tests__/i18n-namespaces/providers.test.tsx` | Exit 0. |

All commands ran through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`.

## Test commits

- `487fda824a225cfc799014137a9b91874b211d61` adds the provider tests and the Primary recorded-gap fixture.
- `a2a2e86b01637c74ca3672a73a82f0cc1ac7ee9b` removes the duplicate recorded-gap fixture from `__tests__`.
- `8fb253a83905b744572e14bd3bbe5ce61aa9bcf4` embeds the exact recorded gaps in the provider test.

The unexpected amend of the Reading commit was recovered with forward commits. No Reading file was staged or committed by this role.

## Retry 2

Green added the route diagnostic at `416e5703e`. Review found that the Primary capture gave every route only the root boundary. The test now renders and records one real provider boundary per layout in each route chain, including messages, locale and time zone.

| Command | Result |
|---|---|
| `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` | Exit 0; 53 tests passed. |
| `I18N_CAPTURE_DIR="$PWD/$T" pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/providers` | Exit 0; 26 tests passed. |
| `node "$T/measure.mjs" --assert-groups --app primary` | Exit 0; exact groups and Primary T-1/T-2 checks passed. |
| `node "$T/measure.mjs" --compare --app primary` | Exit 0; T-3 held for every locale. |
| `pnpm --dir apps/primary-advantage check-types` | Exit 0. |
| `pnpm --dir apps/primary-advantage exec eslint __tests__/i18n-namespaces/providers.test.tsx` | Exit 0. |

The first capture retry failed because its root probe was omitted. The helper was corrected to render the root probe; the recorded capture command then passed. All commands ran through `heavy-run.sh`.

The test fix is committed as `588a195ecc7ac4874dfda3a7bd4e7b501947710b`.
