# Implementation Plan: Memory — i18n Namespace Split

Track ID: `reading_mem_i18n_namespaces_20260918`. Type: chore. Lane: standard. See [spec.md](./spec.md).

Spec review: round 3 passed at `0fc9dadf5`. See the response in `spec.md`. Author model: openai/gpt-6.3-astra#low

Use another model family for review. The strategy role writes `test-strategy.md` after review.
Run commands from the repository root. Set `T=measure/tracks/reading_mem_i18n_namespaces_20260918`.
Use `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'` for heavy commands. Export `T` and `START` first.
Keep Primary builds in CI. Record each Red failure before its Green task. Reject setup failures as Red evidence.

## Production files

Paths start at `apps/reading-advantage/` or `apps/primary-advantage/`. Keep guards and redirects before provider rendering.
Use async server wrappers for nested layouts. Each wrapper passes only additional messages into `NamespaceMessages`.

| App | File | Entry or responsibility |
|---|---|---|
| Reading | `i18n/namespaces.ts` | Typed layout map and `selectMessages` |
| Reading | `components/providers/namespace-messages.tsx` | Client `NamespaceMessages` merges additions by path |
| Reading | `components/providers/locale-provider.tsx` | Select the root or nested entry from the requested locale |
| Reading | `app/[locale]/(admin)/admin/layout.tsx` | `(admin)/admin`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(auth)/auth/layout.tsx` | `(auth)/auth`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(host-proof)/layout.tsx` | `(host-proof)`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(index)/layout.tsx` | `(index)`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(student)/level/layout.tsx` | `(student)/level`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(student)/settings/layout.tsx` | `(student)/settings`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(student)/student/layout.tsx` | `(student)/student`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(system)/system/layout.tsx` | `(system)/system`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/(teacher)/teacher/layout.tsx` | `(teacher)/teacher`: wrap the shell with LocaleProvider |
| Reading | `app/[locale]/layout.tsx` | `root`: pass the root entry to LocaleProvider |
| Reading | `app/[locale]/role-selection/layout.tsx` | `role-selection`: wrap the shell with LocaleProvider |
| Primary | `i18n/namespaces.ts` | Typed layout map and `selectMessages` |
| Primary | `components/providers/namespace-messages.tsx` | Client `NamespaceMessages` merges additions by path |
| Primary | `components/providers/locale-provider.tsx` | Server selector for nested entries after fallback |
| Primary | `app/[locale]/(index)/layout.tsx` | `(index)`: wrap the shell with LocaleProvider |
| Primary | `app/[locale]/(student)/settings/layout.tsx` | `(student)/settings`: wrap the shell with LocaleProvider |
| Primary | `app/[locale]/(student)/student/layout.tsx` | `(student)/student`: wrap the shell with LocaleProvider |
| Primary | `app/[locale]/[...not-found]/layout.tsx` | `[...not-found]`: wrap the shell with LocaleProvider |
| Primary | `app/[locale]/admin/layout.tsx` | `admin`: wrap the shell with LocaleProvider |
| Primary | `app/[locale]/auth/layout.tsx` | `auth`: wrap the shell with LocaleProvider |
| Primary | `app/[locale]/layout.tsx` | `root`: select explicit messages for NextIntlClientProvider |
| Primary | `app/[locale]/system/layout.tsx` | `system`: wrap the shell with LocaleProvider |
| Primary | `app/[locale]/teacher/layout.tsx` | `teacher`: wrap the shell with LocaleProvider |

Primary `root` supplies `Error` for `app/[locale]/{(student),(index),auth,admin,teacher,system}/error.tsx` and `NotFound` for `app/[locale]/not-found.tsx`.
The student entry supplies lesson and reading groups for `(student)/student/lesson/[id]/error.tsx`.
The root also covers Primary `b/[book]` and `unauthorized` pages and Reading `[...not-found]/page.tsx`.

## Test support files

| App | File | Task and purpose |
|---|---|---|
| Reading | `test-support/i18n-namespaces/scan.ts` | 1.2: use `typescript5.createSourceFile`, `resolveSpecifier` and `listValueEdges` per FR-3. |
| Primary | `test-support/i18n-namespaces/scan.ts` | 1.2: create the directory and use `oxc-parser` `parseSync`. |
| Reading | `test-support/i18n-namespaces/mutation-fixtures.ts` | 1.3: apply Jest fixture mutations outside Jest test discovery. |
| Primary | `test-support/i18n-namespaces/mutation-fixtures.ts` | 1.3: apply Vitest fixture mutations. |

## Capture commands

Export `I18N_CAPTURE_DIR="$PWD/$T"` only during measurement. Run these commands separately at each measurement.

- Reading: `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/providers`
- Primary: `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/providers`

Unset `I18N_CAPTURE_DIR` afterwards. Keep raw captures local. Retain the report and JSON summaries without message text.

## Mutation checks

Task 1.3 creates `mutations.mjs`. The runner applies one in-memory test fixture change per invocation.
It runs only the app test command from AC-2 or AC-3 with `I18N_MUTATION` set to the named case.
Append `-t` with the exact assertion title. Require a matching test result, not just a nonzero process exit.
The normal suite must pass first. Each mutation must exit nonzero at the named assertion, not during setup.
Record the app, revision, command, exit and assertion in `mutations-<app>.json`.
`--check <app>` requires all applicable rows at the current candidate revision. Reject skipped cases and unrelated failures.

The Red column assigns the exact test title to its task. Use `source.test.ts` for scanner cases and `providers.test.tsx` for provider cases.
Use synthetic siblings for the Reading merge case. The real Reading root can have an empty selection.

| Red | Guard | Fixture change | Command | Expected failing assertion |
|---|---|---|---|---|
| 2.1 | Layout coverage | Add an unused group to `(teacher)/teacher` | `node "$T/mutations.mjs" --run reading entry` | `matches every layout entry exactly` |
| 2.1 | Layout selection | Add a `usePathname` edge to a fixture copy | `node "$T/mutations.mjs" --run reading pathname` | `selects by layout id, not by pathname` |
| 2.1 | Dynamic scope | Drop the chapter rating arm | `node "$T/mutations.mjs" --run reading dynamic` | `covers both rating scopes` |
| 2.1 | Reading selection | Pass all groups | `node "$T/mutations.mjs" --run reading full` | `excludes other teacher paths` |
| 2.1 | Reading map | Remove `pages.student` | `node "$T/mutations.mjs" --run reading map` | `covers student prefixes` |
| 2.1 | Raw and rich | Remove raw and rich edges from a synthetic fixture | `node "$T/mutations.mjs" --run reading methods` | `finds raw and rich paths` |
| 2.1 | Reading integrity | Swap Thai and English values | `node "$T/mutations.mjs" --run reading partition` | `reconstructs the locale` |
| 2.1 | Root isolation | Add a child-only fixture to the root | `node "$T/mutations.mjs" --run reading root` | `keeps root needs exact` |
| 2.1 | Server exclusion | Count a server-only fixture as a client | `node "$T/mutations.mjs" --run reading server` | `excludes server translations` |
| 2.1 | Role branch | Remove `pages.teacher.AssignmentPage` | `node "$T/mutations.mjs" --run reading staff` | `keeps the staff assignment child` |
| 2.1 | Unknown calls | Silently skip an unresolved fixture | `node "$T/mutations.mjs" --run reading unknown` | `rejects unknown scopes` |
| 2.1 | Reading unscoped | Drop the sign-in prefix from scan output | `node "$T/mutations.mjs" --run reading unscoped` | `finds sign-in keys` |
| 2.1 | Variable scope | Ignore the class detail variable | `node "$T/mutations.mjs" --run reading variable` | `resolves variable scopes` |
| 2.3 | Gap parity | Fill one recorded reachable `cn` gap with English in the split context. Use an exact absent path from Reading’s `### Locale gaps` in `inventory.md`. | `node "$T/mutations.mjs" --run reading gap` | `matches the control on recorded locale gaps` |
| 2.3 | Merge conflict | Overwrite a conflicting leaf silently | `node "$T/mutations.mjs" --run reading conflict` | `rejects conflicting leaves` |
| 2.3 | Chain equality | Inject an extra leaf and independently change the time zone on a second copy | `node "$T/mutations.mjs" --run reading chain` | `matches the exact route subset` |
| 2.3 | Control equality | Remove a full-control group | `node "$T/mutations.mjs" --run reading control` | `matches the full catalogue` |
| 2.3 | Reading merge | Replace inherited `pages` siblings | `node "$T/mutations.mjs" --run reading merge` | `retains parent siblings` |
| 2.3 | Diagnostic | Suppress the missing lesson prefix in the diagnostic | `node "$T/mutations.mjs" --run reading probe` | `identifies the lesson route and prefix` |
| 3.1 | Layout coverage | Add an unused group to `teacher` | `node "$T/mutations.mjs" --run primary entry` | `matches every layout entry exactly` |
| 3.1 | Layout selection | Add a `usePathname` edge to a fixture copy | `node "$T/mutations.mjs" --run primary pathname` | `selects by layout id, not by pathname` |
| 3.1 | Prop branch | Remove `TeacherStudents` | `node "$T/mutations.mjs" --run primary audience` | `keeps both report audiences` |
| 3.1 | Primary dynamic | Remove the cloze alternative | `node "$T/mutations.mjs" --run primary dynamic` | `covers both cloze scopes` |
| 3.1 | Primary selection | Omit the explicit root prop | `node "$T/mutations.mjs" --run primary full` | `requires explicit root messages` |
| 3.1 | Student map | Add `Admin` to the student entry | `node "$T/mutations.mjs" --run primary map` | `excludes admin groups` |
| 3.1 | Integrity | Replace a selected value before reconstruction | `node "$T/mutations.mjs" --run primary partition` | `reconstructs the locale` |
| 3.1 | Server exclusion | Count server metadata as a client | `node "$T/mutations.mjs" --run primary server` | `excludes server translations` |
| 3.1 | Unknown calls | Silently skip an unresolved fixture | `node "$T/mutations.mjs" --run primary unknown` | `rejects unknown scopes` |
| 3.1 | Unscoped translator | Ignore the root translator in the game host | `node "$T/mutations.mjs" --run primary unscoped` | `finds the unscoped game translator` |
| 3.3 | Gap parity | Record a false gap for an effective Vietnamese public group | `node "$T/mutations.mjs" --run primary gap` | `matches the control on recorded locale gaps` |
| 3.3 | Merge conflict | Overwrite a conflicting leaf silently | `node "$T/mutations.mjs" --run primary conflict` | `rejects conflicting leaves` |
| 3.3 | Chain equality | Inject an extra leaf and independently change the time zone on a second copy | `node "$T/mutations.mjs" --run primary chain` | `matches the exact route subset` |
| 3.3 | Control equality | Remove a full-control group | `node "$T/mutations.mjs" --run primary control` | `matches the full catalogue` |
| 3.3 | Primary fallback | Skip the Vietnamese overlay | `node "$T/mutations.mjs" --run primary fallback` | `keeps English public labels` |
| 3.3 | Primary merge | Discard inherited `Error` | `node "$T/mutations.mjs" --run primary merge` | `renders inherited errors` |
| 3.3 | Diagnostic | Suppress the missing flashcard branch in the diagnostic | `node "$T/mutations.mjs" --run primary probe` | `identifies the route and game branch` |
| 3.3 | Primary raw | Omit `RpgRewards` | `node "$T/mutations.mjs" --run primary raw` | `resolves raw rewards` |

## Phase 1: Baseline and strategy

- [x] Task 1.1: Record the unchanged application baseline. ad0f1aa17
  - Evidence: `baseline.md` at `ad0f1aa17`. `START=9dfc80362e74e954e4a92ca7586f939ad086daa1`. Reading jest, Reading check-types, Primary vitest and Primary check-types each exited 0. The failure lists are empty.
  - Record `git rev-parse HEAD` as `START` in `baseline.md`.
  - Run `pnpm --dir apps/reading-advantage test --runInBand` and `pnpm --dir apps/reading-advantage check-types` separately.
  - Run `pnpm --dir apps/primary-advantage test` and `pnpm --dir apps/primary-advantage check-types` separately.
  - Record failures by file and diagnostic.
- [x] Task 1.2: Green (tooling) — Build the independent source helper and characterization fixtures. 43048c621
  - Evidence: `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/scan` exit 0 and `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/scan` exit 0 at `43048c621`. Both `check-types` runs exit 0 with the new files. Evidence class: scanner characterization (artifact test, not app behavior). Primary uses `oxc-parser`; Reading uses `typescript5` with `resolveSpecifier` and `listValueEdges`. Reading Jest mapper unchanged.
  - Place each reusable scanner at `test-support/i18n-namespaces/scan.ts` in its app.
  - Add `__tests__/i18n-namespaces/scan.test.ts` in each app. Cover every FR-3 input class, including an unresolved fixture.
  - Use the parser row for each app. Reuse Reading’s static edge helpers without changing its Jest mapper.
  - Give both suites equivalent cases for every FR-3 class, including role and prop branches.
  - Export normalized fixture paths and classifications alongside scan results during capture.
  - Write `$T/scan-reading.json` and `$T/scan-primary.json` for `inventory.mjs`.
  - Run `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/scan`.
  - Run `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/scan`.
  - Require both commands to pass. Export the classified rows as JSON only during explicit capture.
  - Create `$T/inventory.mjs` for a one-time comparison with filesystem routes and independent call-site discovery.
  - Keep all imports from track files out of app tests.
- [x] Task 1.2b: Measure — Record the namespace inventory. ffa61300e
  - Evidence: captures at `43048c621` with `I18N_CAPTURE_DIR` set, then unset. `node "$T/inventory.mjs" --check-parity` exit 0. `node "$T/inventory.mjs" --list --markdown` exit 0: call sites, route files and edges match the independent text search and the filesystem. `groups.json` and `inventory.md` at `ffa61300e`. Root consumers recorded: Reading `__test__/structural-ux-shell-part2.test.ts`, Primary `app/[locale]/__tests__/time-zone.test.ts`. Raw `scan-*.json` captures stay local and uncommitted.
  - Repeat the scan commands with `I18N_CAPTURE_DIR="$PWD/$T"` exported. Then unset it.
  - Run `node "$T/inventory.mjs" --check-parity`. Require identical normalized fixture results from both scanners.
  - Run `node "$T/inventory.mjs" --list`. Require exact coverage before writing `groups.json`.
  - Record file:line, expression, finite alternatives, route, layout, server/client context and locale gaps in `inventory.md`.
  - Run `rg -l 'app/\[locale\]/layout|RootLayout' apps/{reading,primary}-advantage -g '*.test.*'`.
  - Record root consumers, including Reading `__test__/structural-ux-shell-part2.test.ts` and Primary `app/[locale]/__tests__/time-zone.test.ts`.
- [x] Task 1.3: Green (tooling) — Prove capture and measurement before production edits. ccfa94681
  - Evidence: `node --test "$T/tooling.test.mjs"` exit 0 (22 tests). Both scan suites exit 0. Both capture commands exit 0 twice. `measure.mjs --baseline` ran twice with byte-identical reports. `inventory.mjs --check-parity`, `--check-exceptions`, `measure.mjs --assert-groups --projected` and `--compare --projected` exit 0. Both full app suites and both `check-types` exit 0 with no failure. No additional T-1 or T-2 conflict exists, so the spec holds no new exception. Numbers, versions, commands and group lists are in `baseline.md` (`e49564c8a`). Evidence class: tooling and measurement (artifact tests); provider tests prove only the original chain. The Reading `jest.config.ts` now transforms `next-intl` and its ESM-only dependencies.
  - Add the FR-4 provider tests in each app. Start with original providers and full controls.
  - Create both `test-support/i18n-namespaces/mutation-fixtures.ts` files. Read `I18N_MUTATION` only in these helpers.
  - Use FR-1 fixture shapes without importing production modules. Map hooks copy a `readonly string[]` of paths.
  - Use plain message trees for full, merge, control, fallback and partition hooks.
  - Apply `pathname` to a source copy and `entry` to a copied path list. Use a test merge adapter for `conflict`.
  - Apply `gap` to copied Reading messages or the Primary gap record. Use separate context copies for each `chain` fault.
  - Model the omitted Primary prop by removing `messages` from a copied props object.
  - Connect these helpers to actual inputs in the assigned Red tasks.
  - Apply the matching table change to a fresh in-memory copy. Reject unknown names. Leave ordinary runs unchanged.
  - Import the helper only from tests. Prove an unset variable preserves the input in each `scan.test.ts`.
  - Create `$T/measure.mjs` and `$T/mutations.mjs`. Cover missing rows, stale revisions and false mutation evidence.
  - Create `$T/tooling.test.mjs` for these checks.
  - Run `node --test "$T/tooling.test.mjs"`. Require exit zero.
  - Run both capture commands. Run `node "$T/measure.mjs" --baseline` twice on fresh captures.
  - Require identical reports. Record runtime versions, commands, source sizes, boundary totals and group lists in `baseline.md`.
  - Use the independent expected groups to simulate nested selection and sibling merging in test fixtures.
  - Run `node "$T/measure.mjs" --assert-groups --projected`. Require exact T-1 and T-2 exclusions in every locale.
  - Run `node "$T/measure.mjs" --compare --projected`. Require T-3 on the simulated boundary objects.
  - Require `pages.teacher.AssignmentPage` in Reading’s student entry. Reject all other teacher siblings there.
  - Require `TeacherStudents` in Primary’s student entry. Check each exception against the cited branch.
  - For any additional verified conflict, add a narrow exception to the spec with its file and line.
  - Commit that amendment separately as documentation. Update the independent inventory. Repeat the projection and continue without escalation.
  - Reject unsupported additions. Resolve projected growth before Phase 2.
- [x] Task 1.4: Measure — Hand off the walk fixtures. 0fa61d1ed
  - Evidence: `walk-fixtures.md` at `0fa61d1ed`, generated by `node "$T/inventory.mjs" --write-walk` from the FR-5 route set of the scans (data sources, roles, expected redirects, visible label groups, fixture IDs, no credential). `node "$T/inventory.mjs" --check-walk --fixtures <matrix without one case>` exit 1 with `missing case reading:student/read/[articleId] in the fixture matrix`. The same failure and the full-matrix pass are cases of `tooling.test.mjs` (exit 0). The environment-specific IDs stay `to record before Task 4.3`. The fixture matrix and the provider findings go to the strategy role in the report; this role did not edit `test-strategy.md`.
  - Generate `walk-fixtures.md` from the FR-5 route set. Record data sources, roles, expected redirects and visible labels.
  - Reading: the agent starts the local database with `pnpm db:start`.
  - The agent creates one student login through the app's authorized `POST /api/auth/register` path.
  - The agent records concrete article, story and lesson IDs from that local database. Add no seed script.
  - Primary: the agent uses an existing student login and concrete IDs from the tagged candidate.
  - Complete environment-specific IDs before Task 4.3 visits each case. Keep credentials out of the record.
  - Give the fixture matrix and provider findings to the strategy role. Only that role edits `test-strategy.md`.
  - Test `node "$T/inventory.mjs" --check-walk` against an incomplete fixture. Require a missing-case failure.
- [x] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md). b7462b25d
  - Evidence: PM accepted 2026-12-14 on labels.mjs at e49564c8a; render walk in Task 4.3
  - `node "$T/labels.mjs"` checked catalogue paths only. See `baseline.md`, section “Phase 1 manual verification: agent portion”.

## Phase 2: Reading Advantage

- [x] Task 2.1: Red — Reading selection and coverage. 46616fd7f, 403dcd7b3, c2eae4b88, 742fc319f, 8c8ffca18, 1caf895d1, 881d58706, dbf46ad36
  - Replace `keeps the provider at the root layout in the original chain` in `providers.test.tsx`.
  - Name its replacement `puts a provider in each nested layout of the plan table`.
  - Require `nestedProviderLayouts(routes)` to equal the nested Reading layouts in the production file table.
  - Add `selects by layout id, not by pathname` to `source.test.ts`.
  - It fails when `i18n/namespaces.ts`, `namespace-messages.tsx` or `locale-provider.tsx` has a value edge to `usePathname`, `next/headers` or `headers()`.
  - Add `matches every layout entry exactly` to `source.test.ts`.
  - Use every exact assertion title in mutation rows marked `2.1`. Connect each case to its named fixture hook.
  - Add `source.test.ts` under `apps/reading-advantage/__tests__/i18n-namespaces/`. Cover every Reading row from `inventory.md`.
  - Run `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces`.
  - Show that the current full provider fails exact selection for the student layout.
  - Cover unscoped keys, scoped wrappers, indirect arguments, locale gaps and server-only calls.
  - Evidence: `red-tests-2-1.md`; exact command exited 1 with the named selection failures and extra provider groups.
  - Retry evidence: corrected tests pass on Green commit `841b12841`; they fail with named selection defects on baseline `b7462b25d`. See `red-tests-2-1.md`.
- [x] Task 2.2: Green — Reading map and providers. 841b12841, afe2483b1
  - Implement FR-1 through FR-3 in Reading. Connect the independent check to Jest.
  - Preserve the `getMessages({ locale })` contract. Update `components/providers/locale-provider.test.tsx` for explicit selection.
  - Repeat Task 2.1. Require exit zero.
  - Evidence: at `e7b006098`, `jest --runInBand i18n-namespaces components/providers` exit 0 (59 passed), full Reading `jest --runInBand` exit 0 (1952 passed, 14 skipped), `check-types` exit 0, eslint on the changed files exit 0 (1 old warning). Evidence class: provider integrity and source guard (app tests).
- [x] Task 2.3: Red — Reading runtime coverage. d2d3c16d4, 968386297, 5c4561ff8, 66da080b0c6308dff846552c05de6ce9118f483f, 3d447a3417eb69d097bfabd468a39329345ae91f, c6b70de3f20eff341c7ce963d6d6f459d07bc410, c15e60450d3f39148a18c95cbbf2621c39bbd00b, 7bb2f012e182130efe5303957aaecb63fa2c951e, 4acf6a4681084a686072ff2fca04c84e25db09aa, 93899722b18c1becd34ccf3497503b00bf747019, 8c47f187bb1b47f37d76053bd8e692708e629bc4, edb24a00090257cfdd534aebe18774b4cd64bcf1, 7e9cf35fa67dc8040f6ff7917938252ae5e1fe00, dcaf583debb1d6da2204cca1db12ec45cab1dcb3, 6ae5d0532d8288f1d38e00d0a74dd88f85d6f2b3
  - Only the diagnostic title must fail at Red. The other titles of this task may pass at Red. Their failure evidence is their mutation row in Task 2.4.
  - Add `rejects conflicting leaves` to `providers.test.tsx`. A child addition with a different value at a parent leaf must throw.
  - In `matches the exact route subset`, also compare `useLocale()` and `useTimeZone()` of the deepest context with the control.
  - Use every exact assertion title in mutation rows marked `2.3`. Connect each case to its named fixture hook.
  - Add `matches the control on recorded locale gaps` to `providers.test.tsx`.
  - Compare the recorded reachable Reading `cn` gaps from `inventory.md` under FR-4.
  - Use the exact absent paths for each locale from Reading’s `### Locale gaps` list in the app fixture.
  - Test FR-2 equality per entry, chain and full control in every locale.
  - Add FR-4 probes and shared component tests to the same suite.
  - Require the runtime guard to report the route and missing prefix when a fixture omits `pages`.
  - Record the failed diagnostic assertion before the guard exists. A generic next-intl error cannot satisfy it.
  - Verify that the full control still renders. Keep the negative fixture separate from production.
  - Evidence: `red-tests-2-3.md`; targeted Jest exits 1 only at the diagnostic assertion (`MISSING_MESSAGE` lacks the required route), 58 assertions pass; check-types and eslint exit 0.
  - Review 2 evidence: focused Jest passed 4 suites and 57 tests; the 19 mutation rows and `--check` passed at pinned SHA `05a2b450f1f226e953be4fac289c5d99c65c3be5`. The restricted diff proof was empty. See the `Pinned mutation proof` section in `red-tests-2-3.md` and `mutations-reading.json` committed at `c15e60450d3f39148a18c95cbbf2621c39bbd00b`.
  - Review round 3 remediation: the inventory probe, real consumer, sibling chain, LocaleSwitcher menu, and all-server-layout guards are committed at the SHAs above. Focused Jest passed 60 tests; the full suite passed 1,953 tests with 14 skipped; capture, `--assert-groups`, `--compare`, `check-types`, and changed-test eslint exited 0. Temporary breakage proofs and the AppLayout test fix are recorded in `red-tests-2-3.md`.
- [x] Task 2.4: Green — Reading runtime guard. 29a729170, f6133e6af
  - Implement the route-aware diagnostic in the test harness. Require every unmodified route to pass.
  - Repeat Task 2.1. Run the Reading capture command.
  - Run `node "$T/measure.mjs" --assert-groups --app reading` and `node "$T/measure.mjs" --compare --app reading` separately.
  - Require both commands to exit zero. Run each Reading mutation row separately.
  - Run `node "$T/mutations.mjs" --check reading`. Require exit zero.
  - Evidence: at `38bd54152`, the combined Task 2.1 command `jest --runInBand i18n-namespaces components/providers` exit 0 (55 passed then; 57 passed at `538f90543`); the standalone `jest --runInBand i18n-namespaces` exit 0 (52 passed at `538f90543`); capture exit 0; `measure.mjs --assert-groups --app reading` exit 0 and `--compare --app reading` exit 0 (T-1, T-2, T-3 hold; result in `after.md`); all 19 `mutations.mjs --run reading` rows exit 0 and `--check reading` exit 0 (`mutations-reading.json`); full Reading jest exit 0 (1948 passed, 14 skipped); `check-types` exit 0; eslint exit 0. Evidence class: provider integrity, source guard and mutation evidence (app tests); measurement of captured boundary objects.
- [x] Task: Measure - User Manual Verification 'Phase 2: Reading Advantage' (Protocol in workflow.md). b234571
  - Evidence: agent jsdom check, `phase2-verification.md` at b234571 (th and vi, `student/dashboard`, `student/read`, `student/lesson/[articleId]`: 0 differences, 0 empty labels, 0 raw keys, 0 errors).
  - Close this check with the agent’s jsdom comparison and its recorded results. Task 4.3 supplies browser evidence.
  - Inspect the `th` and `vi` jsdom outputs for `student/dashboard`, `student/read` and `student/lesson/[articleId]`.
  - Compare headings and controls with full renders. Reject empty labels, raw keys or error overlays.

## Phase 3: Primary Advantage

- [x] Task 3.1: Red — Primary selection and coverage. 165b6e60b, 01020434655004bfb8ccf2b013d2bb02ba4cffd3
  - Evidence: `red-tests-3-1.md`; the targeted time-zone test exited 1 only at the missing explicit `messages` assertion. The namespace command exited 1 with 11 named missing-selection, nested-provider, full-inheritance and partition failures. `check-types` and eslint exited 0.
  - Replace `keeps the provider at the root layout in the original chain` in `providers.test.tsx`.
  - Name its replacement `puts a provider in each nested layout of the plan table`.
  - Require `nestedProviderLayouts(routes)` to equal the nested Primary layouts in the production file table.
  - Add `selects by layout id, not by pathname` to `source.test.ts`.
  - It fails when `i18n/namespaces.ts`, `namespace-messages.tsx` or `locale-provider.tsx` has a value edge to `usePathname`, `next/headers` or `headers()`.
  - Add `matches every layout entry exactly` to `source.test.ts`.
  - Use every exact assertion title in mutation rows marked `3.1`. Connect each case to its named fixture hook.
  - Add `source.test.ts` under `apps/primary-advantage/__tests__/i18n-namespaces/`. Cover every Primary row from `inventory.md`.
  - Add `passes explicit root messages with the time zone` to `time-zone.test.ts`.
  - Extend `apps/primary-advantage/app/[locale]/__tests__/time-zone.test.ts:10,56` to require explicit root messages.
  - Run `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts`. Expect the missing prop assertion to fail.
  - Run `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces`.
  - Show that implicit full inheritance fails exact selection. Include Vietnamese fallback and both game configurations.
- [x] Task 3.2: Green — Primary map and providers. a7325bd3c
  - Evidence: at `a7325bd3c`, `vitest run time-zone.test.ts` exit 0 (3 passed), `vitest run i18n-namespaces` exit 0 (43 passed), full Primary `vitest run` exit 0 (2943 passed), `check-types` exit 0, eslint exit 0 on the changed files (1 old warning). The two layout tests mock `LocaleProvider`. Evidence class: provider integrity and source guard (app tests).
  - Implement FR-1 through FR-3 in Primary. Connect the independent check to Vitest.
  - Select after the request overlay. Supply explicit messages to each server provider.
  - Extend the `next-intl/server` mock in `apps/primary-advantage/app/[locale]/__tests__/time-zone.test.ts:10` with `getMessages`.
  - Keep the root render at line 56 and its time-zone assertion.
  - Run `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts`. Require exit zero.
  - Repeat Task 3.1. Require exit zero.
- [x] Task 3.3: Red — Primary runtime coverage. 487fda824, a2a2e86b0, 8fb253a83, 588a195ecc7ac4874dfda3a7bd4e7b501947710b, 9ff69ba4a, cd6552aa8, 9426cbc04, 51d29e0b0, 4051ef908, 004ce69ea, bff22e8b8, 409aa4178, feef332bb, ebe12ba42
  - Evidence: `red-tests-3-3.md`. Commit `330f534c8` adds inventory-derived client/server probes and a full-catalogue server consumer assertion. `vitest run i18n-namespaces` passed 58 tests; eslint and check-types passed. Replacing `selectMessages` with `{}` failed both probe titles at value comparisons. The remaining named consumer branches are listed in the report.
  - Only the diagnostic title must fail at Red. The other titles of this task may pass at Red. Their failure evidence is their mutation row in Task 3.4.
  - Add `rejects conflicting leaves` to `providers.test.tsx`. A child addition with a different value at a parent leaf must throw.
  - In `matches the exact route subset`, also compare `useLocale()` and `useTimeZone()` of the deepest context with the control.
  - Add `matches the control on recorded locale gaps` to `providers.test.tsx`.
  - Compare the recorded Primary gaps from `inventory.md`.
  - Use the exact absent paths after fallback for each locale from Primary’s `### Locale gaps` list in the app fixture.
  - Use every exact assertion title in mutation rows marked `3.3`. Connect each case to its named fixture hook.
  - Test FR-2 equality per entry, chain and full control in every locale, including Vietnamese after fallback.
  - Add FR-4 probes and transition tests to the same suite.
  - Omit `SentenceFlashcards` in a test-only provider fixture. Require a diagnostic with the route and configuration branch.
  - Record the failed diagnostic assertion against a passing full control.
- [x] Task 3.4: Green — Primary runtime guard. 416e5703e
  - Evidence: at `c6b70de3f`, `vitest run i18n-namespaces` exit 0 (53 passed), `time-zone.test.ts` exit 0, Primary capture exit 0, `measure.mjs --assert-groups --app primary` exit 0 and `--compare --app primary` exit 0 (T-2 and T-3 hold, result in `after.md`), all 18 `mutations.mjs --run primary` rows exit 0 individually (`mutations-primary.json`); `--check primary` exited 0 at `c6b70de3f`, but later commits moved HEAD, so it now exits 1 on a revision mismatch and Task 4.1 reruns the rows and `--check` at one HEAD, full Primary vitest exit 0 (2953 passed), `check-types` exit 0, eslint exit 0. Evidence class: provider integrity, source guard and mutation evidence (app tests); measurement of captured boundary objects. The harness diagnostic is `vitest.i18n-route-diagnostic.ts`.
  - Implement the branch diagnostic in the test harness. Require successful output for every real route.
  - Repeat Task 3.1. Run the Primary capture command.
  - Run `node "$T/measure.mjs" --assert-groups --app primary` and `node "$T/measure.mjs" --compare --app primary` separately.
  - Require both commands to exit zero. Run each Primary mutation row separately.
  - Run `node "$T/mutations.mjs" --check primary`. Require exit zero.
- [x] Task: Measure - User Manual Verification 'Phase 3: Primary Advantage' (Protocol in workflow.md). b7461263b
  - Evidence: agent jsdom check, `phase3-verification.md` at b7461263b (th and vi, `student/home`, `student/read`, `student/lesson/[id]`: 0 differences, 0 empty labels, 0 raw keys, 0 errors).
  - Close this check with the agent’s jsdom comparison and its recorded results. Task 4.3 supplies browser evidence.
  - Inspect the `th` and `vi` jsdom outputs for `student/home`, `student/read` and `student/lesson/[id]`.
  - Compare headings and controls with full renders. Reject empty labels, raw keys or error overlays.

## Phase 4: After measurement and review

- Late finding: [Reading probes, redirects and merge](../../tech-debt.md#i18n-namespace-findings). Phase 2: A2R3-1, A2R3-2, C3R-1, C3R-2, N1.
- Late finding: [Primary probes and records](../../tech-debt.md#i18n-namespace-findings). Phase 3: A3R3-1 through A3R3-4, C3R3-1, C3R3-2.
- Late finding: [Walk evidence, Reading stories, Primary login and retention](../../tech-debt.md#i18n-namespace-findings). Phase 4: A4-5, A4-7, A4-8, A4R-1 through A4R-4.
- Late finding: [Static limits, comments and mutation gaps](../../tech-debt.md#i18n-namespace-findings). Phase 4: A4R3-2, A5R-1, A6R-1, C4R6-1, F12, F13, F15.

- [x] Task 4.1: Run final measurements. eed3b94ad, 5d5abc57b
  - Evidence: `after.md` records the exact groups, byte comparisons and mutation checks at `49bbdd65a`. Both apps passed.
  - Started 2026-12-15 to open the guard for the bounded breakage proofs of the Phase 2 and Phase 3 review remediation; the final measurements follow after the reviews pass.
  - Run both AC-1 commands. Run both capture commands on the same candidate.
  - Run `node "$T/measure.mjs" --assert-groups`. Require no missing, extra or forbidden groups.
  - Run `node "$T/measure.mjs" --compare`. Record T-1 through T-3 and the candidate SHA in `after.md`.
  - Repeat all mutation rows on this candidate. Run both mutation checks.
- [x] Task 4.2: Verify scope and regressions. Exclude `packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json` from `P` only in commits `906e9da3e` and `4ab150387` (each as a full commit SHA and exact path pair, see AC-6). 04190ab4f, 88889e435, 353a41260
  - Evidence: `after.md` records the regression checks at `49bbdd65a` and the AC-6 rerun with both V2 pin pairs at `88889e435` (nonempty check exit 0; scope and catalogue greps exit 1 without output; negative control and probes print).
  - Compute `P` once with AC-6. Require exit 0 for the nonempty check.
  - Require exit 1 without output from each AC-6 grep on `P`. Repeat Task 1.1 on both apps.
  - Require no new failures.
  - Run AC-2 and AC-3. Require exit zero.
- [x] Task 4.3: Agent browser verification for Reading and Primary. 554220157, a8dc963e2, c0b963834, 2d69589a5, c25101a37, 85710ef6f
  - Evidence: check-walk exit 0; Reading 105 rows pass; Primary signed-out and covered rows; Known limit in spec FR-5
  - Use agent-browser or Playwright for both apps. Confirm the tested checkout with `git rev-parse HEAD`.
  - Start the Task 1.4 local database with `pnpm db:start`. Connect Reading to that database.
  - Build Reading with `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage build'`.
  - Start Reading with `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage start -H 127.0.0.1 -p 3111'`.
  - Create the local student account through `POST /api/auth/register` with an authorized administrator session.
  - Visit `reading:level` before the level test is complete. Then complete the level test before the other Reading cases. Verify Reading at `http://127.0.0.1:3111`.
  - Stop the foreground server after the Reading walk.
  - Primary pre-step: before the first Primary case, read the `pa-` revision name, URL and full SHA from the deployment of the qualifying push. Complete the `Candidate inputs` table and the Primary fixture IDs of `walk-fixtures.md`. Record the candidate SHA and the Candidate code identity proof line (the deployed code equals the tested code except the V2 pin file).
  - Primary: use the tagged no-traffic URL after the PM-approved push. Record each authenticated row as `covered: jsdom <exact title>` (several titles joined by ` + `). Each title is the exact title of a committed test in `apps/primary-advantage/__tests__/i18n-namespaces/providers.test.tsx` or `source.test.ts` that renders the route chain of that row. The signed-out redirect check of the row stays a browser result. A browser result replaces a covered row when the PM supplies a QA login.
  - Report the Primary revision name to the orchestrator. Do not promote the revision.
  - Match the deployment revision to the tested commit. Never build Primary locally.
  - Visit every case in `walk-fixtures.md` under FR-5. Capture a screenshot for each case and locale.
  - Inspect the Phase 1 `th` and `vi` control renders for Reading `student/dashboard`, Primary `student/home` and Primary `student/read`.
  - Compare visible headings with source labels. Record each result and screenshot path in `walk.md`.
  - Record any empty labels or raw keys in `baseline.md`.
  - Run `node "$T/inventory.mjs" --check-walk`. Require exit zero before closeout.
- [x] Task 4.4: Review evidence and exclude temporary captures from the commit. e0ec0fa9a
  - Evidence: reports retained by forced add; temporary captures stay untracked
  - Retain the reports, mutation results and candidate links. Repeat affected checks after remediation.
- [x] Task: Measure - User Manual Verification 'Phase 4: After measurement and review' (Protocol in workflow.md). 2d69589a5
  - Evidence: agent browser record walk.md, th and vi rows of sign-in, student read and not-found in both apps; no new raw key, empty label, login redirect after authentication or error overlay
  - Close this check with the agent’s jsdom results, screenshots and passing browser record in `walk.md`.
  - Review Task 4.3 for every route. Check `th` and `vi` sign-in, student read and not-found in both apps.
  - Reject new raw keys, empty labels, redirects to login after authentication and error overlays.
- [x] Task 4.5: Closeout — final acceptance passed at 688d7c3a9; archived in 800285e8c. 800285e8c
