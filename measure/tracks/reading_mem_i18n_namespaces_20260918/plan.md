# Implementation Plan: Memory — i18n Namespace Split

Track ID: `reading_mem_i18n_namespaces_20260918`. Type: chore. Lane: standard. See [spec.md](./spec.md).

Spec review: round 1 failed at `ab33bf583`. See the response in `spec.md`. Author model: openai/gpt-6.3-astra#low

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

## Capture commands

Export `I18N_CAPTURE_DIR="$PWD/$T"` only during measurement. Run these commands separately at each measurement.

- Reading: `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/providers`
- Primary: `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/providers`

Unset `I18N_CAPTURE_DIR` afterwards. Keep raw captures local. Retain the report and JSON summaries without message text.

## Mutation checks

Task 1.3 creates `mutations.mjs`. The runner applies one in-memory test fixture change per invocation.
It runs the app command from AC-2 or AC-3 with `I18N_MUTATION` set to the named case.
The normal suite must pass first. Each mutation must exit nonzero at the named assertion, not during setup.
Record the app, revision, command, exit and assertion in `mutations-<app>.json`.
`--check <app>` requires all applicable rows at the current candidate revision. Reject skipped cases and unrelated failures.

| Guard | Fixture change | Command | Expected failing assertion |
|---|---|---|---|
| Reading map | Remove `pages.student` | `node "$T/mutations.mjs" --run reading map` | `covers student prefixes` |
| Reading integrity | Swap Thai and English values | `node "$T/mutations.mjs" --run reading partition` | `reconstructs the locale` |
| Reading unscoped | Drop the sign-in prefix from scan output | `node "$T/mutations.mjs" --run reading unscoped` | `finds sign-in keys` |
| Reading merge | Replace inherited `pages` siblings | `node "$T/mutations.mjs" --run reading merge` | `retains parent siblings` |
| Reading selection | Pass all groups | `node "$T/mutations.mjs" --run reading full` | `excludes pages.teacher` |
| Primary dynamic | Remove the cloze alternative | `node "$T/mutations.mjs" --run primary dynamic` | `covers both cloze scopes` |
| Primary raw | Omit `RpgRewards` | `node "$T/mutations.mjs" --run primary raw` | `resolves raw rewards` |
| Primary fallback | Skip the Vietnamese overlay | `node "$T/mutations.mjs" --run primary fallback` | `keeps English public labels` |
| Primary selection | Omit the explicit root prop | `node "$T/mutations.mjs" --run primary full` | `requires explicit root messages` |
| Primary merge | Discard inherited `Error` | `node "$T/mutations.mjs" --run primary merge` | `renders inherited errors` |

## Phase 1: Baseline and strategy

- [ ] Task 1.1: Record the unchanged application baseline.
  - Record `git rev-parse HEAD` as `START` in `baseline.md`.
  - Run `pnpm --dir apps/reading-advantage test --runInBand` and `pnpm --dir apps/reading-advantage check-types` separately.
  - Run `pnpm --dir apps/primary-advantage test` and `pnpm --dir apps/primary-advantage check-types` separately.
  - Record failures by file and diagnostic.
- [ ] Task 1.2: Green (tooling) — Build the independent source helper and characterization fixtures.
  - Place each reusable scanner at `test-support/i18n-namespaces/scan.ts` in its app.
  - Add `__tests__/i18n-namespaces/scan.test.ts` in each app. Cover every FR-3 input class, including an unresolved fixture.
  - Run `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/scan`.
  - Run `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/scan`.
  - Require both commands to pass. Export the classified rows as JSON only during explicit capture.
  - Create `$T/inventory.mjs` for a one-time comparison with filesystem routes and independent call-site discovery.
  - Keep all imports from track files out of app tests.
- [ ] Task 1.2b: Measure — Record the namespace inventory.
  - Repeat the scan commands with `I18N_CAPTURE_DIR="$PWD/$T"` exported. Then unset it.
  - Run `node "$T/inventory.mjs" --list`. Require exact coverage before writing `groups.json`.
  - Record file:line, expression, finite alternatives, route, layout, server/client context and locale gaps in `inventory.md`.
  - Run `rg -l 'app/\[locale\]/layout|RootLayout' apps/{reading,primary}-advantage -g '*.test.*'`.
  - Record root consumers, including Reading `__test__/structural-ux-shell-part2.test.ts` and Primary `app/[locale]/__tests__/time-zone.test.ts`.
- [ ] Task 1.3: Green (tooling) — Prove capture and measurement before production edits.
  - Add the FR-4 provider tests in each app. Start with original providers and full controls.
  - Create `$T/measure.mjs` and `$T/mutations.mjs`. Cover missing rows, stale revisions and false mutation evidence.
  - Run `node --test "$T/tooling.test.mjs"`. Require exit zero.
  - Run both capture commands. Run `node "$T/measure.mjs" --baseline` twice on fresh captures.
  - Require identical reports. Record runtime versions, commands, source sizes, boundary totals and group lists in `baseline.md`.
  - Use the independent expected groups to simulate nested selection and sibling merging in test fixtures.
  - Run `node "$T/measure.mjs" --assert-groups --projected`. Require exact T-1 and T-2 exclusions in every locale.
  - Run `node "$T/measure.mjs" --compare --projected`. Require T-3 on the simulated boundary objects.
  - Stop before Phase 2 if required content conflicts with an exclusion or the projected totals grow.
  - Record the blocking route, namespace and source in `baseline.md`.
- [ ] Task 1.4: Measure — Hand off the walk fixtures.
  - Generate `walk-fixtures.md` from the FR-5 route set. Record concrete IDs, roles, expected redirects and visible labels.
  - Give the fixture matrix and provider findings to the strategy role. Only that role edits `test-strategy.md`.
  - Test `node "$T/inventory.mjs" --check-walk` against an incomplete fixture. Require a missing-case failure.
- [ ] Task: Measure - User Manual Verification 'Phase 1: Baseline and strategy' (Protocol in workflow.md).
  - Inspect `th` and `vi` control renders for Reading dashboard, Primary home and Primary read.
  - Compare the visible headings with the source labels. Record empty labels or raw keys in `baseline.md`.

## Phase 2: Reading Advantage

- [ ] Task 2.1: Red — Reading selection and coverage.
  - Add `source.test.ts` under `apps/reading-advantage/__tests__/i18n-namespaces/`. Cover every Reading row from `inventory.md`.
  - Run `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces`.
  - Show that the current full provider fails exact selection for the student layout.
  - Cover unscoped keys, scoped wrappers, indirect arguments, locale gaps and server-only calls.
- [ ] Task 2.2: Green — Reading map and providers.
  - Implement FR-1 through FR-3 in Reading. Connect the independent check to Jest.
  - Preserve the `getMessages({ locale })` contract. Update `components/providers/locale-provider.test.tsx` for explicit selection.
  - Repeat Task 2.1. Require exit zero.
- [ ] Task 2.3: Red — Reading runtime coverage.
  - Add FR-4 probes and shared component tests to the same suite.
  - Require the runtime guard to report the route and missing prefix when a fixture omits `pages`.
  - Record the failed diagnostic assertion before the guard exists. A generic next-intl error cannot satisfy it.
  - Verify that the full control still renders. Keep the negative fixture separate from production.
- [ ] Task 2.4: Green — Reading runtime guard.
  - Implement the route-aware diagnostic in the test harness. Require every unmodified route to pass.
  - Repeat Task 2.1. Run the Reading capture command.
  - Run `node "$T/measure.mjs" --assert-groups --app reading` and `node "$T/measure.mjs" --compare --app reading` separately.
  - Require both commands to exit zero. Run each Reading mutation row separately.
  - Run `node "$T/mutations.mjs" --check reading`. Require exit zero.
- [ ] Task: Measure - User Manual Verification 'Phase 2: Reading Advantage' (Protocol in workflow.md).
  - Inspect the `th` and `vi` jsdom outputs for `student/dashboard`, `student/read` and `student/lesson/[articleId]`.
  - Compare headings and controls with full renders. Reject empty labels, raw keys or error overlays.

## Phase 3: Primary Advantage

- [ ] Task 3.1: Red — Primary selection and coverage.
  - Add `source.test.ts` under `apps/primary-advantage/__tests__/i18n-namespaces/`. Cover every Primary row from `inventory.md`.
  - Extend `apps/primary-advantage/app/[locale]/__tests__/time-zone.test.ts:10,56` to require explicit root messages.
  - Run `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts`. Expect the missing prop assertion to fail.
  - Run `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces`.
  - Show that implicit full inheritance fails exact selection. Include Vietnamese fallback and both game configurations.
- [ ] Task 3.2: Green — Primary map and providers.
  - Implement FR-1 through FR-3 in Primary. Connect the independent check to Vitest.
  - Select after the request overlay. Supply explicit messages to each server provider.
  - Extend the `next-intl/server` mock in `apps/primary-advantage/app/[locale]/__tests__/time-zone.test.ts:10` with `getMessages`.
  - Keep the root render at line 56 and its time-zone assertion.
  - Run `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts`. Require exit zero.
  - Repeat Task 3.1. Require exit zero.
- [ ] Task 3.3: Red — Primary runtime coverage.
  - Add FR-4 probes and transition tests to the same suite.
  - Omit `SentenceFlashcards` in a test-only provider fixture. Require a diagnostic with the route and configuration branch.
  - Record the failed diagnostic assertion against a passing full control.
- [ ] Task 3.4: Green — Primary runtime guard.
  - Implement the branch diagnostic in the test harness. Require successful output for every real route.
  - Repeat Task 3.1. Run the Primary capture command.
  - Run `node "$T/measure.mjs" --assert-groups --app primary` and `node "$T/measure.mjs" --compare --app primary` separately.
  - Require both commands to exit zero. Run each Primary mutation row separately.
  - Run `node "$T/mutations.mjs" --check primary`. Require exit zero.
- [ ] Task: Measure - User Manual Verification 'Phase 3: Primary Advantage' (Protocol in workflow.md).
  - Inspect the `th` and `vi` jsdom outputs for `student/home`, `student/read` and `student/lesson/[id]`.
  - Compare headings and controls with full renders. Reject empty labels, raw keys or error overlays.

## Phase 4: After measurement and review

- [ ] Task 4.1: Run final measurements.
  - Run both AC-1 commands. Run both capture commands on the same candidate.
  - Run `node "$T/measure.mjs" --assert-groups`. Require no missing, extra or forbidden groups.
  - Run `node "$T/measure.mjs" --compare`. Record T-1 through T-3 and the candidate SHA in `after.md`.
  - Repeat all mutation rows on this candidate. Run both mutation checks.
- [ ] Task 4.2: Verify scope and regressions.
  - Run both AC-6 diff commands. Repeat Task 1.1 on both apps. Require no new failures.
  - Run AC-2 and AC-3. Require exit zero.
- [b] Task 4.3: Human verification on no-traffic candidates — deferred:walk Task 4.3
  - Wait for CI deployment of the tested revision. Confirm the candidate SHA for each app.
  - Visit every case in `walk-fixtures.md` under FR-5. Record the outcomes in `walk.md`.
  - Run `node "$T/inventory.mjs" --check-walk`. Require exit zero before closeout.
- [ ] Task 4.4: Review evidence and exclude temporary captures from the commit.
  - Retain the reports, mutation results and candidate links. Repeat affected checks after remediation.
- [ ] Task: Measure - User Manual Verification 'Phase 4: After measurement and review' (Protocol in workflow.md).
  - Review Task 4.3 for every route. Check `th` and `vi` sign-in, student read and not-found in both apps.
  - Reject raw keys, empty labels, redirects to login after authentication and error overlays.
- [b] Task 4.5: Closeout — deferred:closeout Task 4.5
