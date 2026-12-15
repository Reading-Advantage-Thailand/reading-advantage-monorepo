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

## Review 3 remediation

The Phase 3 review findings are closed by three test commits:

- `9ff69ba4a` corrects the Primary gap paths, calls the production merge wrapper, adds exact layout-entry checks, and removes vacuous positive checks.
- `cd6552aa8` adds a real `getTranslations` consumer probe and a sibling-route transition probe.
- `9426cbc04` binds the transition probe to discovered `student/home` and `student/sentences` route entries.

Both new probes pass for `en`, `th`, `cn`, `tw`, and `vi`. The `vi` probes use the effective request catalogue after the English public fallback.

## Review round 3 remediation

This gap-closing round adds inventory probes and real consumer checks. The inventory loop probes 2,328 of 2,328 reachable client sites and 5,133 of 5,133 finite client branches. It compares rendered values and `onError` lists with full-catalogue controls in all five locales.

| Guard family | Breakage proof |
|---|---|
| Inventory client probe | Neutralizing `selectMessages` made `checks every client hook site and finite branch against each route control` fail on the text comparison. |
| Inventory server probe | Neutralizing `selectMessages` made `checks every inventory server getTranslations path against split and full controls` fail on the server text comparison. |
| UserAccountNav | Neutralization failed `renders translated UserAccountNav role branches after opening its menu`: the English student account trigger was missing. |
| AppLayout | Neutralization failed `renders both AppLayout navigation areas through their route chains`: the expected home label was absent and the raw key remained. |
| GameHost | Neutralization failed `renders both real GameHost reward configurations through the game route chain`: the selected `RpgRewards` group was missing. |
| Avatar | Neutralization failed `renders avatar and task preview branches through their route chains` at the avatar preview-note assertion. |
| Task preview | Removing only `Lesson.Summary` from the student entry failed the same test at `Preview: nothing is saved.`; raw `Lesson.Summary.*` keys remained. |
| Staff preview | Neutralization failed `renders the staff StudentPageLayout preview with TeacherStudents through its route chain`: the translated banner title was absent. |
| Student sign-in and school profile | Neutralization failed `renders sign-in and school-profile consumer branches through their route chains` at the translated student sign-in switch assertion. |

Every temporary production change was restored. The post-restore Primary diff contained no production changes.

At candidate `ebe12ba42a8c7104d0f62d0974203bd00440154c`, `vitest run i18n-namespaces time-zone.test.ts` passed 70 tests. Capture passed 40 tests. Group checks passed 660 cases, including 265 student-chain cases. `--compare` found no raw or gzip growth. All 18 Primary mutation rows and `--check primary` passed. The full Primary suite passed 2,970 tests. Type checking and changed-test ESLint passed. Each command exited 0.

| Breakage proof | Neutralized behavior | Result |
|---|---|---|
| Server `getTranslations` probe | `readMessagePath` returned `undefined` for every path. | Exit 1; the server consumer rendered `missing:` text instead of the expected title. |
| Sibling-route transition probe | `splitRouteTree` returned the consumer without an intl provider. | Exit 1; next-intl reported `No intl context found`. |

The helper changes were restored. The namespace suite then passed with 56 tests. The capture suite passed with 58 tests.

| Command | Result |
|---|---|
| `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` with `I18N_CAPTURE_DIR="$PWD/$T"` | Exit 0; 58 tests passed. |
| `node "$T/measure.mjs" --assert-groups --app primary` | Exit 0; 660 cases checked. |
| `node "$T/measure.mjs" --compare --app primary` | Exit 0; T-3 held in all five locales. Candidate was `cd6552aa85347a507ad3e3afdd867d7cd125d259`. |
| All 18 `node "$T/mutations.mjs" --run primary <row>` commands | Exit 0 for every row. |
| `node "$T/mutations.mjs" --check primary` | Exit 1; Reading committed changes during the batch, so row revisions differed. |
| `pnpm --dir apps/primary-advantage exec vitest run` | Exit 0; 407 files and 2,959 tests passed at `538f905437449b7e7f5b2483c34d5bc34962d7f0`. |
| `pnpm --filter primary-advantage check-types` | Exit 0. |
| ESLint on the three owned test files | Exit 0. |
| Final `vitest run i18n-namespaces` after the sibling-route refinement | Exit 0; 56 tests passed. |

The final mutation rerun also ran all 18 rows in one shell. Its start revision was `9426cbc044ae1d8558ac3c438460ddc0136787ab`; its end revision was `8c47f187bb1b47f37d76053bd8e692708e629bc4`. The check failed because rows recorded different revisions:

```text
primary gap: row revision 9426cbc044ae1d8558ac3c438460ddc0136787ab differs from 8c47f187bb1b47f37d76053bd8e692708e629bc4
primary map: row revision 93899722b18c1becd34ccf3497503b00bf747019 differs from 8c47f187bb1b47f37d76053bd8e692708e629bc4
primary server: row revision 93899722b18c1becd34ccf3497503b00bf747019 differs from 8c47f187bb1b47f37d76053bd8e692708e629bc4
```

`mutations-primary.json` records all 18 individual mutation results. The aggregate revision check remains open because another session advanced the shared HEAD during both mutation batches.

## Review round 3 remediation

This gap-closing round adds inventory-derived probes and a server-consumer assertion. The new tests pass at the current production implementation.

| Test | Coverage |
|---|---|
| `checks every client hook site and finite branch against each route control` | Compares finite scanner paths, translated text and `onError` lists against the full control for all five locales. |
| `checks every inventory server getTranslations path against split and full controls` | Compares finite server translation paths and errors against a full-catalogue control for all five locales. |
| `renders a real server getTranslations consumer with the full locale catalogue` | Renders the ordering page and checks its title, description and empty-deck message against the effective catalogue. |

### Breakage proofs

The working copy temporarily changed `selectMessages` to return `{}`. The original file was restored before the runs ended. `git diff --stat -- apps/primary-advantage` showed only test changes.

| Test | First failure evidence |
|---|---|
| `checks every client hook site and finite branch against each route control` | `locale en, route /: hook text differs from control`; the split value was `Error.title` and the control value was `Something went wrong`. |
| `checks every inventory server getTranslations path against split and full controls` | `en server app/[locale]/(index)/about/page.tsx:16:768 PublicAbout.meta.title differs from route control`; the split value was the key and the control value was `About us | Primary Advantage`. |

The focused provider suite passed after restoring production code. The full namespace suite passed with 58 tests. ESLint and `check-types` passed before the final server-consumer assertion edit; rerun them before acceptance.

### Remaining test gaps

This task remains `[~]`. The inventory probes do not replace real consumer coverage for both game-host configurations, both `AppLayout` nav areas, `UserAccountNav` role branches, `ChibiIntroGate`, teacher `HelpPanel`, student `CEFREntry`, avatar and task branches, or the staff `StudentPageLayout` preview and `TeacherStudents` exception. These cases need route-chain controls and opened Radix menus where applicable.
