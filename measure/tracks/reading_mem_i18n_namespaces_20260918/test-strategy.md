# Test strategy: Memory — i18n Namespace Split

> **Track:** `reading_mem_i18n_namespaces_20260918` · **Spec:** [spec.md](./spec.md) · **Plan:** [plan.md](./plan.md)
> **Written:** 2026-12-14, after spec review round 3 and the fixes in `e838f2e46`. Chore track, classic spec. Apps: `apps/reading-advantage` and `apps/primary-advantage`.
> **No hash, no checksum, no manifest.** The track adds none (AGENTS.md, Hashing and Provenance Policy). Git commit identity is the only provenance. `measure.mjs` reads JSON sizes only.
> **No counts here.** Route, row, group and byte counts belong in `baseline.md` and `after.md`. This document names files, titles and commands only.

## 1. Rules

- Run every test, type check and build command through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. A wrapper stop is not a test result.
- Run commands from the repository root. Export `T=measure/tracks/reading_mem_i18n_namespaces_20260918` and `START` (from `baseline.md`) first.
- Runners:
  - Reading uses Jest (`apps/reading-advantage/package.json` `"test": "jest"`, `jest.config.ts` with `testEnvironment: "jsdom"` and `next/jest`). Reading has no Vitest, so its inner loop has no `--changed` form. The inner loop runs `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces`.
  - Primary uses Vitest 5.1 (`"test": "vitest run"`, `vitest.config.ts` with `environment: "node"`). Its `include` collects `**/__tests__/**/*.{test,spec}.{ts,tsx}`. Every `.tsx` render test starts with `// @vitest-environment jsdom`. The inner loop runs `pnpm --dir apps/primary-advantage exec vitest run --changed "$phase_base_sha" i18n-namespaces`. Add `--since-last-run` for a re-run.
  - Gates (phase acceptance, Task 4.2, closeout) run the full app suite, never `--changed`.
- Full suite and type check commands. Run each one as its own command and keep each exit status:

  ```bash
  pnpm --dir apps/reading-advantage exec jest --runInBand --json --outputFile=<scratch>/reading-jest.json; echo "jest-exit=$?"
  pnpm --dir apps/reading-advantage check-types > <scratch>/reading-tsc.log 2>&1; echo "tsc-exit=$?"
  pnpm --dir apps/primary-advantage exec vitest run --reporter=json --outputFile=<scratch>/primary-vitest.json; echo "vitest-exit=$?"
  pnpm --dir apps/primary-advantage check-types > <scratch>/primary-tsc.log 2>&1; echo "tsc-exit=$?"
  ```

  A failure identity is the file and the full test name (from the JSON report), or the file, the code and the message of an `error TS` line without line and column. A runner crash (exit not 0 with no failed test and no `error TS` line) is a failure, not an empty list.
- Task 1.1 records the four exit statuses and the sorted failure identities in `baseline.md`. A later gate lists each identity that is absent from `baseline.md`. Any such identity is a new failure. A baseline failure that disappears is recorded, and it does not hide a new one.
- No local Primary build (PM rule 2026-11-10). Primary `check-types` and `vitest run` are not builds and are allowed. The only build is the Reading build of Task 4.3, run by the agent.
- No dev server in a Red or Green loop. No push. No deploy. No change to workflows, Dockerfiles, catalogues, `package.json` files or the lockfile (AC-6).
- `I18N_CAPTURE_DIR` is set only for the capture commands of the plan, then unset. `I18N_MUTATION` is set only by `mutations.mjs`. A normal suite run with both unset must not write a file under `$T`.
- Red evidence. A Red failure is an assertion failure inside a named test: an `expect` diff, or a named diagnostic. A collection error, a mock factory error, a missing jsdom or a syntax error is a setup failure and is never Red evidence (plan, line 10).
  - Collection safety. A test never imports a module that Green creates at the top level. Each test loads `@/i18n/namespaces` and `@/components/providers/namespace-messages` through a local `loadOptional(path)` helper inside its body. The helper catches only a module-not-found error for that exact path and returns `undefined`. The next `expect` then fails with a diff, for example `expect(entry).toEqual(expect.arrayContaining(expected))` on `undefined`.

## 2. Test files

`R` is `apps/reading-advantage/`. `P` is `apps/primary-advantage/`. App tests never import a file under `measure/` (FR-3, A9).

| File | Task | Item | What it proves |
|------|------|------|----------------|
| `R/__tests__/i18n-namespaces/scan.test.ts` | 1.2 | FR-3 | The Reading scanner (`typescript5.createSourceFile`, `resolveSpecifier`, `listValueEdges`) classifies one synthetic fixture for each input class of the spec table: scoped, unscoped, variable or conditional scope, configuration or prop, raw and rich, server, dynamic import, re-export, type-only edge, role branch, prop branch. An unresolved fixture throws with file, expression and prefix. An unset `I18N_MUTATION` returns the input unchanged. |
| `P/__tests__/i18n-namespaces/scan.test.ts` | 1.2 | FR-3 | The same cases with `oxc-parser` `parseSync`. `inventory.mjs --check-parity` compares the normalized results of both files (Task 1.2b). |
| `R/__tests__/i18n-namespaces/source.test.ts` | 2.1 | FR-1, FR-3, T-1 | The independent scan of all production Reading modules, compared with `layoutNamespaces` only after extraction. Titles in section 5. |
| `P/__tests__/i18n-namespaces/source.test.ts` | 3.1 | FR-1, FR-3, T-2 | The same for Primary. Titles in section 6. |
| `R/__tests__/i18n-namespaces/providers.test.tsx` | 1.3, 2.1, 2.3 | FR-2, FR-4 | Jest jsdom. The real async layout chain and the real `NextIntlClientProvider` for each localized route and locale, with a full effective catalogue control. Task 1.3 adds the control and the capture. Tasks 2.1 and 2.3 add the titles. |
| `P/__tests__/i18n-namespaces/providers.test.tsx` | 1.3, 3.1, 3.3 | FR-2, FR-4 | The same for Primary, with `// @vitest-environment jsdom`, the `vi` public overlay and preview mode. |
| `P/app/[locale]/__tests__/time-zone.test.ts` (edited) | 3.1, 3.2 | FR-2 | The root layout passes explicit `messages` and keeps `timeZone: "Asia/Bangkok"`. |
| `R/components/providers/locale-provider.test.tsx` (edited) | 2.2 | FR-2 | `LocaleProvider` passes the selection of its entry, not the whole `getMessages` result. |
| `$T/tooling.test.mjs` | 1.3 | measurement | `node --test`. `measure.mjs`, `mutations.mjs` and `inventory.mjs --check-walk` on fixture JSON. Section 9. |

Support files: `R/test-support/i18n-namespaces/scan.ts`, `P/test-support/i18n-namespaces/scan.ts`, and the two `mutation-fixtures.ts` files. Jest does not collect `test-support/`. Primary Vitest does not collect it either, because the folder is not `__tests__` and the names have no `.test.` part.

## 3. Fixtures, mocks and live behavior

Allowed test doubles (FR-4): `next/font/*`, `next/headers`, `next/navigation`, session, auth, subscriptions and external data access. Guard fixtures use `@/lib/auth-guard` in Reading, and `@/lib/layout-guard` and `@/lib/session` in Primary.

Never mocked: the catalogues (`R/locales/*.ts`, `P/messages/*.json`), `P/i18n/public-fallback.ts`, the request configs (`R/i18n.ts`, `P/i18n/request.ts`), `next-intl` client hooks, `layoutNamespaces`, `selectMessages`, `NamespaceMessages` and `NextIntlClientProvider`.

- The server request API is adapted, not mocked. `getMessages` in the test calls the real request config with the route locale. So Reading `cn` keeps its real gaps, and Primary `vi` gets the real overlay.
- No test asserts a mock. A test that reads a captured prop compares it with `selectMessages(realCatalogue, expectedPaths)`. `expectedPaths` comes from the independent scan, not from `layoutNamespaces`. A pass-through of the whole catalogue fails, because each real catalogue holds a group outside each entry.
- `R/components/providers/locale-provider.test.tsx` today asserts that `messages` equals the mocked `getMessages` value. Task 2.2 changes the mock fixture to hold one group inside the entry and one group outside it. The test then requires the outside group to be absent. The old pass-through fails this test.
- The time-zone test mocks `getMessages` (Task 3.2). Its new assertion compares `messages` with `selectMessages(fixture, layoutNamespaces.root)` and requires a fixture group outside the root entry to be absent. A missing `messages` prop fails.
- Probes. Each probe is a small client component in the test file that calls the real hook (`useTranslations`, `useScopedI18n`, `t.raw`, `t.rich`) with the path and valid ICU arguments from `inventory.md`. It renders the result as text. The same probe renders under the split chain and under the full control. The test compares both texts and both lists of `onError` calls.
- Live behavior. jsdom proves the provider contexts, not browser rendering, hydration or network size. The agent browser walk of Task 4.3 is the only live-behavior proof (FR-5). It runs on a Reading `next start` build and on the Primary no-traffic candidate.

## 4. Evidence classes

| Class | What it proves | What it cannot prove | Items |
|---|---|---|---|
| Scanner characterization (`scan.test.ts`) | Each input class gives the expected prefix, and an unresolved site throws. | That the production scan sees every real site. | FR-3 |
| Independent source guard (`source.test.ts`) | The scan result of production code equals `layoutNamespaces`: no omission, no unused group, no forbidden group. | Runtime merge behavior, or the values that reach the client. | FR-1, FR-3, T-1, T-2 |
| Provider integrity (`providers.test.tsx`) | Partition, exact route subset, full control, merge and gap parity in each locale, with real catalogues. | Browser rendering, server-rendered HTML, or real payload bytes. | FR-2, FR-4 |
| Mutation evidence (`mutations.mjs`) | Each named guard fails when its fixture is changed. | That no other defect exists. | all guards |
| Measurement (`measure.mjs`) | Raw and gzip bytes of the captured boundary objects per route. | Real RSC payload size or memory use. | T-1 to T-3 |
| Tooling tests (`tooling.test.mjs`) | The scripts reject stale, missing, duplicate and false evidence. | Anything about the apps. | AC-4, AC-5 |
| Agent browser walk (`walk.md`) | Visible labels, redirects and no raw keys on a real build. | Coverage of branches that the agent cannot reach. | FR-5, AC-5 |

The tooling tests and the inventory records are artifact tests. They prove the measure tools. Only `source.test.ts`, `providers.test.tsx`, the edited app tests and the walk prove app behavior. A pass note names its evidence class (A5).

## 5. Phase 2 titles: Reading

Command for every row: `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces`. The title is exact. Mutation commands are in section 7.

### Task 2.1 Red

| Title | File | Fixture hook | Red state (before Task 2.2) | Green state (after Task 2.2) |
|---|---|---|---|---|
| `matches every layout entry exactly` | `source.test.ts` | `entry` | Required module or entry absent. | Every layout entry equals the independent scan, including non-student entries. |
| `selects by layout id, not by pathname` | `source.test.ts` | `pathname` | Required module or entry absent. | The map, selector and provider files exist. No value edge reaches `usePathname`, `next/headers` or `headers()`. |
| `covers both rating scopes` | `source.test.ts` | `dynamic` | Scan finds both arms of `components/rating-popup.tsx:41`. `layoutNamespaces` is `undefined`, so `arrayContaining` fails. | Both prefixes are in the `(student)/student` entry. |
| `excludes other teacher paths` | `providers.test.tsx` | `full` | The captured student chain holds the full `pages.teacher`. The diff lists the siblings of `AssignmentPage`. | The chain union holds `pages.teacher.AssignmentPage` and no other child of `pages.teacher`, and no `pages.admin`, `pages.system` or `pages.systemLicense`. |
| `covers student prefixes` | `source.test.ts` | `map` | The map is `undefined`. `arrayContaining` fails. | Every scanned prefix of the student chain is in the chain union of the map. |
| `finds raw and rich paths` | `source.test.ts` | `methods` | The synthetic raw and rich fixture resolves. The production rows have no map entry to compare, so the comparison fails. | The raw and rich paths of the fixture and of production code are in their entries. |
| `reconstructs the locale` | `providers.test.tsx` | `partition` | `selectMessages` is `undefined`. `expect(typeof select).toBe("function")` fails. | For each entry and locale (en, th, cn, tw, vi), the selection plus its complement in catalogue key order gives `JSON.stringify` equality with the catalogue. |
| `keeps root needs exact` | `source.test.ts` | `root` | The captured root `messages` is the full catalogue. It differs from the scanned root set (which can be empty). | The root entry equals the scanned root set. The root `messages` prop is defined, and it is `{}` for an empty set. |
| `excludes server translations` | `source.test.ts` | `server` | The map is `undefined`. The expected exclusion of server-only prefixes (`locales/server.ts` call sites) has no entry to check. | No prefix that only server code reads is in a client entry. |
| `keeps the staff assignment child` | `source.test.ts` | `staff` | The map is `undefined`. | `pages.teacher.AssignmentPage` is in the `(student)/student` entry (`components/teacher/assign-dialog.tsx:98`). |
| `rejects unknown scopes` | `source.test.ts` | `unknown` | The unresolved fixture throws (passes since Task 1.2). The check "every production site maps to an entry" fails, because the map is `undefined`. | No unclassified site, no unbounded prefix, no unmatched entry. |
| `finds sign-in keys` | `source.test.ts` | `unscoped` | Scan finds `pages.signInForm.*` through `useI18n()` at `components/user-signin-form.tsx:16`. The `(auth)/auth` entry is `undefined`. | The sign-in prefix is in the entry that renders the form. |
| `resolves variable scopes` | `source.test.ts` | `variable` | Scan resolves `scope` at `components/dashboard/class-detail-dashboard.tsx:51`. The `(teacher)/teacher` entry is `undefined`. | `pages.teacher.dashboardPage.classDetail` is in its entry. |

Replaced Phase 1 case (Task 2.1). Task 1.3 added `keeps the provider at the root layout in the original chain` to `R/__tests__/i18n-namespaces/providers.test.tsx`. It asserts that `nestedProviderLayouts(routes)` is empty. Task 2.2 puts a provider in nested layouts, so this case fails for a correct reason. Task 2.1 replaces it. The replacement case requires `nestedProviderLayouts(routes)` to equal the nested Reading layouts of the plan table that hold a provider. It fails at Red with a diff against the empty list. Its proposed title is `puts a provider in each nested layout of the plan table` (gap 8). Task 2.1 does not delete the case without the replacement, and it does not mark it as skipped (A4).

### Task 2.3 Red

| Title | File | Fixture hook | Red state (after Task 2.2, before Task 2.4) | Green state (after Task 2.4) |
|---|---|---|---|---|
| `rejects conflicting leaves` | `providers.test.tsx` | `conflict` | May pass (guard case). | A child value that differs from a parent leaf must throw. |
| `matches the exact route subset` | `providers.test.tsx` | `chain` | May pass (guard case, section 11). | For each route and locale, the deepest client context equals the effective catalogue restricted to the chain union. An extra path fails before the ordering step. Compare `useLocale()` and `useTimeZone()` of the deepest context with the control. |
| `matches the full catalogue` | `providers.test.tsx` | `control` | May pass (guard case). | The control context equals the whole effective catalogue. |
| `retains parent siblings` | `providers.test.tsx` | `merge` | May pass (guard case). Uses synthetic siblings, because the real root can be empty. | A child addition under `pages` keeps the parent siblings under `pages`. |
| `identifies the lesson route and prefix` | `providers.test.tsx` | `probe` | Fails. A fixture that omits `pages` gives only the generic next-intl `MISSING_MESSAGE`. It names no route. | The harness diagnostic names the route `student/lesson/[articleId]` and the prefix. |
| `matches the control on recorded locale gaps` | `providers.test.tsx` | `gap` | May pass (guard case). | For each locale, the test reads the exact absent paths of the Reading `### Locale gaps` list in `inventory.md`. It does not hardcode them. For each recorded path on a reachable route, the probe gives the same errors in order (code, path, message) and the same fallback text as the control. |

Gap parity uses the recorded exact paths, never a count. Reading `cn` lacks many `components.*` groups that the other locales hold, so its effective group set is smaller. A test that compares group counts between locales, or that expects one count in every locale, is wrong. The test first asserts that the recorded `cn` list is not empty and that each recorded path is absent from the effective `cn` catalogue (A4). Then it compares the probes. The `gap` hook (row r-gap) fills one recorded reachable `cn` path with its English value in the split context. The `lesson` sites of `components/lesson/lesson-vocabulary-collection.tsx:62` and `lesson-vocabulary-preview.tsx` are `unreachable` in `inventory.md`, so they are not probes (section 16, gap 9).

## 6. Phase 3 titles: Primary

Command for every row: `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces`. The time-zone row uses `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts`.

### Task 3.1 Red

| Title | File | Fixture hook | Red state (before Task 3.2) | Green state (after Task 3.2) |
|---|---|---|---|---|
| `matches every layout entry exactly` | `source.test.ts` | `entry` | Required module or entry absent. | Every layout entry equals the independent scan, including non-student entries. |
| `selects by layout id, not by pathname` | `source.test.ts` | `pathname` | Required module or entry absent. | The map, selector and provider files exist. No value edge reaches `usePathname`, `next/headers` or `headers()`. |
| `keeps both report audiences` | `source.test.ts` | `audience` | Scan finds `TeacherStudents` through `components/dashboard/report-panels.tsx:42` and `user-level-indicator.tsx:54,91`. The map is `undefined`. | `TeacherStudents` is in the `(student)/student` entry. |
| `covers both cloze scopes` | `source.test.ts` | `dynamic` | Scan finds `LessonCloze` and `SentencesPage.clozeTestGame` (`lesson-sentence-cloze-test.tsx:453`). The map is `undefined`. | Both prefixes are in their entries. The flashcard pair of `lesson-flashcard-game.tsx:277` is in the same check. |
| `requires explicit root messages` | `providers.test.tsx` | `full` | The root props have no `messages` key (implicit full inheritance). | The root props hold `messages`, equal to the root selection after the overlay. |
| `excludes admin groups` | `source.test.ts` | `map` | The captured student chain holds `Admin*`, `Teacher*`, `System*` and `Public*`. | The chain union holds none of these, except `TeacherStudents`. |
| `reconstructs the locale` | `providers.test.tsx` | `partition` | `selectMessages` is `undefined`. | The partition holds for each entry and locale, on the source catalogue and on `vi` after the overlay. |
| `excludes server translations` | `source.test.ts` | `server` | The map is `undefined`. | No server-only prefix (for example the metadata calls of `student/read/page.tsx:49`) is in a client entry. |
| `rejects unknown scopes` | `source.test.ts` | `unknown` | As in Reading. | As in Reading. |
| `finds the unscoped game translator` | `source.test.ts` | `unscoped` | Scan follows `tRoot.raw("RpgRewards")` in `components/games/game-host.tsx:87,234`. The map is `undefined`. | `RpgRewards` is in the entries that render the game host. |
| `passes explicit root messages with the time zone` | `time-zone.test.ts` | none (direct Red failure) | `messages` is `undefined` on the `NextIntlClientProvider` element of line 56. | `messages` equals `selectMessages(fixture, layoutNamespaces.root)`. A fixture group outside the root entry is absent. `timeZone` stays `"Asia/Bangkok"`. |

Replaced Phase 1 case (Task 3.1). `P/__tests__/i18n-namespaces/providers.test.tsx` holds `keeps the provider at the root layout in the original chain` from Task 1.3. Task 3.2 puts a provider in nested Primary layouts, so Task 3.1 replaces this case as in Reading (section 5). The replacement requires `nestedProviderLayouts(routes)` to equal the nested Primary layouts of the plan table that hold a provider. It fails at Red with a diff against the empty list. The proposed title is `puts a provider in each nested layout of the plan table` (gap 8).

Primary gaps. `inventory.md` records exact absent Primary paths in every locale, before and after the overlay. So the Task 3.3 gap title has real input, and the "records none" branch of plan Task 3.3 does not apply (gap 9). The test reads that list as in Reading.

### Task 3.3 Red

| Title | File | Fixture hook | Red state (after Task 3.2, before Task 3.4) | Green state (after Task 3.4) |
|---|---|---|---|---|
| `matches the control on recorded locale gaps` | `providers.test.tsx` | `gap` | May pass (guard case). | Check the recorded gaps against nonempty effective inputs. Assert the inventory records none if the overlay closes all gaps. Compare any remaining gaps with the control. |
| `rejects conflicting leaves` | `providers.test.tsx` | `conflict` | May pass (guard case). | A child value that differs from a parent leaf must throw. |
| `matches the exact route subset` | `providers.test.tsx` | `chain` | May pass (guard case). | Compare the subset, `useLocale()` and `useTimeZone()` with the control, including `vi` after fallback and preview mode. |
| `matches the full catalogue` | `providers.test.tsx` | `control` | May pass (guard case). | As in Reading. |
| `keeps English public labels` | `providers.test.tsx` | `fallback` | May pass (guard case). | For `vi`, the public groups in the split context hold the English overlay values. |
| `renders inherited errors` | `providers.test.tsx` | `merge` | May pass (guard case). | The `Error` group of the root reaches `app/[locale]/(student)/error.tsx` and `student/lesson/[id]/error.tsx` through the child wrapper. |
| `identifies the route and game branch` | `providers.test.tsx` | `probe` | Fails. A fixture that omits `SentenceFlashcards` gives only the generic error. | The diagnostic names the route and the configuration branch. |
| `resolves raw rewards` | `providers.test.tsx` | `raw` | May pass (guard case). | `t.raw("RpgRewards")` under the split chain equals the control. |

## 7. Mutation plan

Owner: Task 1.3 writes the `I18N_MUTATION` hooks in each `test-support/i18n-namespaces/mutation-fixtures.ts` and `$T/mutations.mjs`. Each Red task connects its rows to the real inputs. The hook reads `I18N_MUTATION` only in that helper. It changes a fresh in-memory copy: a `readonly string[]` for map hooks, a copied props object for the Primary root prop or a plain message tree for message changes. The plan defines the source, conflict, gap and context copies. It throws on an unknown name.

Each hook copies its input with `JSON.parse(JSON.stringify(value))` (`test-support/i18n-namespaces/mutation-fixtures.ts:34` in both apps). The Reading Jest jsdom environment has no `structuredClone`. The JSON copy is safe because each input is a message tree, a path list or a plain props object. A hook that receives a function, a React element, a `Date` or an `undefined` value must not use this copy. A JSON copy drops these values without an error. A change of a hook to `structuredClone` fails in Reading Jest.

The runner applies one row per call. It runs the AC-2 or AC-3 command with `-t "<title>"` and a JSON reporter (Jest `--json --outputFile`, Vitest `--reporter=json --outputFile`). A row passes only when the JSON shows the named title with status `failed`, no suite-level error, and the unmutated run of the same title passed first (A1, A3). A nonzero exit alone is not evidence.

| ID | App | Hook | Change | Command | Test that must fail |
|---|---|---|---|---|---|
| r-gap | Reading | `gap` | Fill the cn lesson gap with English in the split context | `node "$T/mutations.mjs" --run reading gap` | `matches the control on recorded locale gaps` |
| r-conflict | Reading | `conflict` | Overwrite a conflicting leaf silently | `node "$T/mutations.mjs" --run reading conflict` | `rejects conflicting leaves` |
| r-entry | Reading | `entry` | Add an unused group to `(teacher)/teacher` | `node "$T/mutations.mjs" --run reading entry` | `matches every layout entry exactly` |
| r-pathname | Reading | `pathname` | Add a `usePathname` edge to a fixture copy | `node "$T/mutations.mjs" --run reading pathname` | `selects by layout id, not by pathname` |
| r-dynamic | Reading | `dynamic` | Drop the chapter rating arm | `node "$T/mutations.mjs" --run reading dynamic` | `covers both rating scopes` |
| r-full | Reading | `full` | Pass all groups | `node "$T/mutations.mjs" --run reading full` | `excludes other teacher paths` |
| r-map | Reading | `map` | Remove `pages.student` | `node "$T/mutations.mjs" --run reading map` | `covers student prefixes` |
| r-methods | Reading | `methods` | Remove raw and rich edges from a synthetic fixture | `node "$T/mutations.mjs" --run reading methods` | `finds raw and rich paths` |
| r-partition | Reading | `partition` | Swap Thai and English values | `node "$T/mutations.mjs" --run reading partition` | `reconstructs the locale` |
| r-root | Reading | `root` | Add a child-only fixture to the root | `node "$T/mutations.mjs" --run reading root` | `keeps root needs exact` |
| r-server | Reading | `server` | Count a server-only fixture as a client | `node "$T/mutations.mjs" --run reading server` | `excludes server translations` |
| r-staff | Reading | `staff` | Remove `pages.teacher.AssignmentPage` | `node "$T/mutations.mjs" --run reading staff` | `keeps the staff assignment child` |
| r-unknown | Reading | `unknown` | Silently skip an unresolved fixture | `node "$T/mutations.mjs" --run reading unknown` | `rejects unknown scopes` |
| r-unscoped | Reading | `unscoped` | Drop the sign-in prefix from scan output | `node "$T/mutations.mjs" --run reading unscoped` | `finds sign-in keys` |
| r-variable | Reading | `variable` | Ignore the class detail variable | `node "$T/mutations.mjs" --run reading variable` | `resolves variable scopes` |
| r-chain | Reading | `chain` | Inject an extra leaf and independently change the time zone on a second copy | `node "$T/mutations.mjs" --run reading chain` | `matches the exact route subset` |
| r-control | Reading | `control` | Remove a full-control group | `node "$T/mutations.mjs" --run reading control` | `matches the full catalogue` |
| r-merge | Reading | `merge` | Replace inherited `pages` siblings | `node "$T/mutations.mjs" --run reading merge` | `retains parent siblings` |
| r-probe | Reading | `probe` | Suppress the missing lesson prefix in the diagnostic | `node "$T/mutations.mjs" --run reading probe` | `identifies the lesson route and prefix` |
| p-gap | Primary | `gap` | Record a false gap for an effective Vietnamese public group | `node "$T/mutations.mjs" --run primary gap` | `matches the control on recorded locale gaps` |
| p-conflict | Primary | `conflict` | Overwrite a conflicting leaf silently | `node "$T/mutations.mjs" --run primary conflict` | `rejects conflicting leaves` |
| p-entry | Primary | `entry` | Add an unused group to `teacher` | `node "$T/mutations.mjs" --run primary entry` | `matches every layout entry exactly` |
| p-pathname | Primary | `pathname` | Add a `usePathname` edge to a fixture copy | `node "$T/mutations.mjs" --run primary pathname` | `selects by layout id, not by pathname` |
| p-audience | Primary | `audience` | Remove `TeacherStudents` | `node "$T/mutations.mjs" --run primary audience` | `keeps both report audiences` |
| p-dynamic | Primary | `dynamic` | Remove the cloze alternative | `node "$T/mutations.mjs" --run primary dynamic` | `covers both cloze scopes` |
| p-full | Primary | `full` | Omit the explicit root prop | `node "$T/mutations.mjs" --run primary full` | `requires explicit root messages` |
| p-map | Primary | `map` | Add `Admin` to the student entry | `node "$T/mutations.mjs" --run primary map` | `excludes admin groups` |
| p-partition | Primary | `partition` | Replace a selected value before reconstruction | `node "$T/mutations.mjs" --run primary partition` | `reconstructs the locale` |
| p-server | Primary | `server` | Count server metadata as a client | `node "$T/mutations.mjs" --run primary server` | `excludes server translations` |
| p-unknown | Primary | `unknown` | Silently skip an unresolved fixture | `node "$T/mutations.mjs" --run primary unknown` | `rejects unknown scopes` |
| p-unscoped | Primary | `unscoped` | Ignore the root translator in the game host | `node "$T/mutations.mjs" --run primary unscoped` | `finds the unscoped game translator` |
| p-chain | Primary | `chain` | Inject an extra leaf and independently change the time zone on a second copy | `node "$T/mutations.mjs" --run primary chain` | `matches the exact route subset` |
| p-control | Primary | `control` | Remove a full-control group | `node "$T/mutations.mjs" --run primary control` | `matches the full catalogue` |
| p-fallback | Primary | `fallback` | Skip the Vietnamese overlay | `node "$T/mutations.mjs" --run primary fallback` | `keeps English public labels` |
| p-merge | Primary | `merge` | Discard inherited `Error` | `node "$T/mutations.mjs" --run primary merge` | `renders inherited errors` |
| p-probe | Primary | `probe` | Suppress the missing flashcard branch in the diagnostic | `node "$T/mutations.mjs" --run primary probe` | `identifies the route and game branch` |
| p-raw | Primary | `raw` | Omit `RpgRewards` | `node "$T/mutations.mjs" --run primary raw` | `resolves raw rewards` |

Task 2.4 runs every `r-` row, then `node "$T/mutations.mjs" --check reading`. Task 3.4 runs every `p-` row, then `--check primary`. Task 4.1 repeats all rows on the final candidate. A row that no test catches is a defect of the tests: fix the test and run the row again. `--check` rejects a row at another revision, a skipped row and a row whose failing title differs.

## 8. Baseline commands (Task 1.1, Task 1.2b, Task 1.3)

1. `git rev-parse HEAD` into `baseline.md` as `START`.
2. The four commands of section 1, one at a time. Store exit statuses and failure identities in `baseline.md`.
3. Scan: `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/scan` and `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/scan`. Both exit 0.
4. Capture the scan with `I18N_CAPTURE_DIR="$PWD/$T"`, then `node "$T/inventory.mjs" --check-parity` and `node "$T/inventory.mjs" --list`.
5. `node --test "$T/tooling.test.mjs"`. Exit 0.
6. Both provider capture commands of the plan. Then `node "$T/measure.mjs" --baseline`. Repeat steps 6 on fresh captures. Require identical reports.
7. `node "$T/measure.mjs" --assert-groups --projected` and `node "$T/measure.mjs" --compare --projected`. Both exit 0 before Phase 2.

`baseline.md` records the Node version, the zlib version, each command and its exit status. Sizes and group lists go there, not here.

## 9. Tooling tests (`$T/tooling.test.mjs`)

Each case runs a script on fixture JSON in a temporary folder and checks the exit status and the named reason. Cases:

- `measure.mjs`: a stale capture revision, a missing route case, a duplicate row and an empty inventory each exit nonzero. A route that grows by one raw byte fails `--compare`. A forbidden path in a student boundary fails `--assert-groups`. A clean fixture exits 0.
- `mutations.mjs`: a JSON report where the named title passed, a report where another title failed, a report with a suite-level error, a row at another revision and a missing row each fail `--check`.
- `inventory.mjs --check-walk`: an incomplete fixture matrix fails with a missing-case reason (Task 1.4). A revision mismatch fails. A full matrix with a pass for each case exits 0.

These are artifact tests. They do not prove app behavior.

## 10. Per phase

### Phase 1: Baseline and strategy

- Risk: medium. No product file changes. Wrong tooling can make every later gate vacuous.
- Red: none. Tasks 1.2 and 1.3 are tooling Green tasks.
- Targeted commands: section 8 steps 3 and 5.
- Green gate: both `scan.test.ts` files pass. Each has one failing-fixture case (the unresolved fixture throws) and one unset-hook case. `tooling.test.mjs` passes. `--check-parity` exits 0. Both projections exit 0.
- Closeout gate: section 8 complete. `baseline.md`, `inventory.md`, `groups.json` and `walk-fixtures.md` committed. The full suites show the baseline lists only (no app code changed). Manual verification of the plan.
- Anti-patterns: A4 (scan tests assert a non-empty classified list before they assert an absence), A5 (titles state the class they test), A7 (the scanner ignores type-only edges and nothing else; a fixture with a type-only edge and a value edge proves it), A9 (no app test imports `$T`), A1 and A3 (the runner reads structured JSON, not a substring or a bare number), A16 (one shared tree, no worktree).

### Phase 2: Reading Advantage

- Risk: high. A missing group shows a raw key or throws in a student route (R-1, R-4).
- Red: Task 2.1 (section 5), command `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces`. Task 2.3 the same command. Record the failing titles and their diffs in the Red log before each Green task.
- Green gates: Task 2.2, the same command exits 0, and `pnpm --dir apps/reading-advantage exec jest --runInBand components/providers/locale-provider` exits 0. Task 2.4, the same command exits 0, the Reading capture, `node "$T/measure.mjs" --assert-groups --app reading`, `node "$T/measure.mjs" --compare --app reading`, every `r-` row, and `node "$T/mutations.mjs" --check reading`.
- Closeout gate: the full Reading suite and `check-types` show no new failure against `baseline.md`. The Primary suite is not affected and is not re-run here. Manual verification of the plan.
- Anti-patterns: A4 (each exclusion test first asserts that the captured chain is non-empty and holds the student groups), A5 (a test title never claims "smaller payload"; only `measure.mjs` claims bytes), A7 (the exclusion check matches whole dot paths, so `pages.teacher.AssignmentPage` does not hide `pages.teacherX`), A3 (byte reports carry labels per route and per boundary).

### Phase 3: Primary Advantage

- Risk: high. The root moves from implicit to explicit messages. The `vi` overlay and preview mode add paths (R-4, R-5).
- Red: Task 3.1 (section 6), commands `pnpm --dir apps/primary-advantage exec vitest run time-zone.test.ts` and `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces`. Task 3.3 the second command.
- Green gates: Task 3.2, both commands exit 0. Task 3.4, the second command exits 0, the Primary capture, `node "$T/measure.mjs" --assert-groups --app primary`, `node "$T/measure.mjs" --compare --app primary`, every `p-` row, and `node "$T/mutations.mjs" --check primary`.
- Closeout gate: the full Primary suite (`vitest run`, not `--changed`) and `check-types` show no new failure. The existing `app/[locale]/__tests__/layout-role-guards.test.tsx` and `error-boundaries.test.tsx` stay green, so guards still run before provider rendering. No local Primary build. Manual verification of the plan.
- Anti-patterns: as Phase 2, plus A4 for the fallback (the `vi` test first asserts that the source `vi` lacks the public groups and that the effective catalogue has them).

### Phase 4: After measurement and review

- Risk: medium. No new code. Stale evidence is the main risk.
- Commands: both AC-1 commands, both capture commands, `node "$T/measure.mjs" --assert-groups`, `node "$T/measure.mjs" --compare`, all mutation rows, both `--check` runs, the AC-6 pipeline once, Task 1.1 on both apps, AC-2 and AC-3.
- Green gate: every command of Task 4.1 and Task 4.2 exits as the plan says, on one candidate SHA recorded in `after.md`.
- Closeout gate: `node "$T/inventory.mjs" --check-walk` exits 0 after Task 4.3. The agent records results and screenshots for each case.
- Anti-patterns: A4 (`--check-walk` rejects an empty `walk.md`), A6 and A11 (Task 4.3 needs passing agent evidence before completion), A10 (regenerate generated facts after the board change), A13 (archive move removes the track folder).

## 11. Red must be real

- Each Red task records each failing title and its first diff line before its Green task.
- In Tasks 2.3 and 3.3, only the diagnostic title must fail at Red. The other titles may pass at Red. Their mutation rows in Tasks 2.4 and 3.4 prove failure detection.
- In Tasks 2.1 and 3.1, every title must fail at Red. The scanner half of a title can pass. The comparison half fails by a diff against `undefined` or against the current full provider.
- Any other new case that passes at Red is wrong and gets fixed before Green.

## 12. Architecture guardrails and changed contracts

- New contract in each app: `i18n/namespaces.ts` exports `LayoutId`, `layoutNamespaces` and `selectMessages` (FR-1). Reading keeps `i18n.ts` as the next-intl plugin config (`next.config.ts` `createNextIntlPlugin("./i18n.ts")`). The new `i18n/` folder sits next to it. No Reading file imports `@/i18n` today, so the folder does not change a resolution.
- Primary has no `components/providers/locale-provider.tsx` today. Task 3.2 creates it.
- Changed test contract (Phase 1). `apps/reading-advantage/jest.config.ts` now extends the `next/jest` `transformIgnorePatterns` with an ESM allowlist: `next-intl`, `use-intl`, `icu-minify`, `intl-messageformat` and `@formatjs/*`. The provider tests render the real `NextIntlClientProvider`, and next-intl ships ESM only. The config throws when `next/jest` changes the pattern shape. So a `next/jest` upgrade fails at config load and gives no silent pass. Every Reading Jest test now transforms these packages. A new failure in an unrelated Reading suite after Task 1.3 is checked against this change first.
- Changed contracts: Reading `LocaleProvider` gains an entry argument. Primary root `NextIntlClientProvider` gains an explicit `messages` prop. Server code keeps full messages (`getTranslations`, `getMessages` on the server are unchanged).
- Guards and redirects stay before provider rendering. A layout must not read a pathname to pick an entry (FR-1).
- No business logic moves. No adapter is bypassed. No dependency is added (the scanners use `typescript5` and `oxc-parser`, which the apps already list).

## 13. Review applicability

| Review | Applies | Reason |
|---|---|---|
| Security review | No, with one check | No auth, data access or input path changes. The phase review confirms that guards still run before the provider and that no server-only message moves to a client entry. |
| UX/API review | Yes, API only | The `layoutNamespaces`, `selectMessages` and `NamespaceMessages` contracts are new internal API. No visible text changes, so no UX review beyond the walk. |
| Adversarial testing | Yes | The mutation rows are the adversarial tests. The reviewer also tries one unlisted dynamic scope against `rejects unknown scopes`. |
| Browser review | Yes, Phase 4 only | Task 4.3 uses agent-browser or Playwright. jsdom does not replace it. |

## 14. Coverage

| Target | Tests and commands |
|---|---|
| FR-1 | `covers student prefixes`, `keeps root needs exact`, `excludes other teacher paths`, `excludes admin groups`, `retains parent siblings`, `renders inherited errors`, `selects by layout id, not by pathname`, `rejects conflicting leaves`, `matches every layout entry exactly` |
| FR-2 | `reconstructs the locale` (both apps), `matches the exact route subset`, `matches the full catalogue`, `requires explicit root messages`, `passes explicit root messages with the time zone`, `keeps English public labels`, `matches the control on recorded locale gaps` |
| FR-3 | both `scan.test.ts` files, every `source.test.ts` title, `--check-parity` |
| FR-4 | every `providers.test.tsx` title, both diagnostic titles, the capture commands |
| FR-5 | Task 4.3, `walk.md`, `inventory.mjs --check-walk` |
| AC-1 | both `source` commands |
| AC-2, AC-3 | both `i18n-namespaces` commands and both `--check` runs |
| AC-4 | `measure.mjs --assert-groups` and `--compare`, with `tooling.test.mjs` |
| AC-5 | `--check-walk`, with its tooling cases |
| AC-6 | the pipeline of Task 4.2 and the baseline comparison of section 1 |
| T-1 | `excludes other teacher paths`, `keeps the staff assignment child`, `measure.mjs --assert-groups --app reading` |
| T-2 | `excludes admin groups`, `keeps both report audiences`, `measure.mjs --assert-groups --app primary` |
| T-3 | `measure.mjs --compare` per app and at Task 4.1 |
| Student chain scope | `measure.mjs --assert-groups` applies T-1 and T-2 to every route whose chain holds a layout id that starts with `(student)/` (`isStudentChain`, `measure.mjs:39`). These layouts are `(student)/student`, `(student)/level` and `(student)/settings` in Reading, and `(student)/student` and `(student)/settings` in Primary. The check also covers the root of these chains. The named exceptions apply only where the spec names them. |
| R-1 to R-7 | R-1 FR-3 and FR-4 titles; R-2 dynamic rows; R-3 server rows; R-4 merge rows; R-5 partition, fallback and gap titles; R-6 the walk; R-7 stop for Daniel |

## 15. Phase base SHA

Commit this strategy first. Directly after that commit, the orchestrator runs `git rev-parse HEAD` and records the result as `phase_base_sha` for Phase 1. Task 1.1 marks `[~]` only after that capture. Each later phase captures its own `phase_base_sha` after the closeout commit of the phase before it. This document holds no SHA for that purpose.

## 16. Known limits

- jsdom renders the provider tree on the client side. It does not prove server-rendered HTML, hydration or the size of the RSC payload. The walk and `measure.mjs` cover parts of this, and neither measures memory.
- The scan proves the sites that it can parse. A translator that reaches a component through a path the scanner does not model fails `rejects unknown scopes` only if the scanner sees the call. A call that it never sees is outside this proof. The walk is the last check.
- The measurement counts the JSON of the captured boundary objects. It is not the transport size.
- Redirects in the walk. A Reading student without a level (`level > 0`) is sent from each `(student)/student` route to `/level` (`walk-fixtures.md`). The agent completes the level test first. A redirect to `/level` in the walk is a fixture error, not a split failure. jsdom renders do not run this guard.
- Unreachable sites. `inventory.md` classifies the `lesson` sites of `components/lesson/lesson-vocabulary-collection.tsx` and `lesson-vocabulary-preview.tsx` as `unreachable`. The spec names them as the `cn` gap example. No probe covers them, and no entry needs `lesson`. If a later change makes them reachable, `rejects unknown scopes` and the exact entry checks fail until the map holds `lesson`.

## 17. Gaps

The orchestrator accepted item 1 and applied items 2 through 7. Sections 5 through 7 specify the agreed titles and hooks.

1. **Tasks 2.3 and 3.3 come after their Green tasks.** Tasks 2.2 and 3.2 already deliver the selection, so most 2.3 and 3.3 titles pass at Red. Fix text for plan Tasks 2.3 and 3.3: "Only the diagnostic title must fail at Red. The other titles of this task may pass at Red. Their failure evidence is their mutation row in Task 2.4 (3.4)."
2. **No mutation row for `matches the control on recorded locale gaps`.** Fix text for the plan mutation table: `| 2.3 | Gap parity | Fill the cn lesson gap with English in the split context | node "$T/mutations.mjs" --run reading gap | matches the control on recorded locale gaps |`. Also add the same title to Task 3.3 for Primary. If Primary has no recorded gap after the overlay, the test first asserts that `inventory.md` records none (A4).
3. **The time-zone assertion has no title.** Task 3.1 says "Expect the missing prop assertion to fail" but names no title. Fix text for Task 3.1: "Add `passes explicit root messages with the time zone` to `time-zone.test.ts`."
4. **No test for FR-1 "Never infer the active route from a pathname."** Fix text for Tasks 2.1 and 3.1: "Add `selects by layout id, not by pathname` to `source.test.ts`. It fails when `i18n/namespaces.ts`, `namespace-messages.tsx` or `locale-provider.tsx` has a value edge to `usePathname`, `next/headers` or `headers()`." Add a mutation row `pathname` that adds such an edge to a fixture copy.
5. **No test for FR-1 "Reject conflicting leaves."** Fix text for Tasks 2.3 and 3.3: "Add `rejects conflicting leaves` to `providers.test.tsx`. A child addition with a different value at a parent leaf must throw." Add a mutation row `conflict` that makes the merge overwrite silently.
6. **No title checks the exact entry of each non-student layout.** `covers student prefixes` and the exclusion titles cover the student chain only. FR-3 requires no omission and no unused group in every entry. Fix text for Tasks 2.1 and 3.1: "Add `matches every layout entry exactly` to `source.test.ts`." Add a mutation row `entry` that adds an unused group to the `(teacher)/teacher` (Reading) or `teacher` (Primary) entry.
7. **No title checks that nested wrappers keep locale and time zone.** FR-2 requires it. Fix text for Tasks 2.3 and 3.3: "In `matches the exact route subset`, also compare `useLocale()` and `useTimeZone()` of the deepest context with the control." No new row is needed if the `chain` hook also changes the time zone of a copy.

Open after Phase 1 (from the provider findings at `21b722a70`):

8. **The replaced Phase 1 case has no plan title.** Tasks 2.1 and 3.1 must replace `keeps the provider at the root layout in the original chain` (sections 5 and 6). The plan names no replacement. Fix text for plan Tasks 2.1 and 3.1: "Replace `keeps the provider at the root layout in the original chain` with `puts a provider in each nested layout of the plan table`. It requires `nestedProviderLayouts(routes)` to equal the nested layouts of the production file table."
9. **The gap wording of the plan does not match the inventory.** Plan Task 2.3 and mutation row 2.3 name the Reading `cn` `lesson` gap. `inventory.md` classifies those `lesson` sites as `unreachable`, so no route probe reads them. Plan Task 3.3 expects that Primary can have no gap. `inventory.md` records Primary gaps in every locale. Fix text for plan Task 2.3: "Compare the recorded reachable Reading `cn` gaps from `inventory.md` under FR-4." Fix text for mutation row 2.3: "Fill one recorded reachable `cn` gap with English in the split context." Fix text for Task 3.3: replace the "If Primary has no gap" lines with "Compare the recorded Primary gaps from `inventory.md`." The titles stay the same.
