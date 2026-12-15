# Specification: Memory — i18n Namespace Split

Track ID: `reading_mem_i18n_namespaces_20260918`. Type: chore. Lane: standard.

## Overview

Source: `measure/tracks.md` at `55c76882d`, Student-Route Memory Optimization Program, “Memory — i18n Namespace Split”.
The card cites the 2026-09-18 “Read + Primary Advantage Student Routes” audit, item 2 (C3, C4, S14).
The repository lacks the audit, as `measure/archive/reading_mem_lazy_bundles_20260918/spec.md` also notes.
We cannot verify the codes here. The card requires a walk of every student route after the split.

## Problem and goals

Both locale layouts send the full catalogue to clients. Unused messages increase payload, parsing work and memory demand.
Reduce serialized messages on student routes. Preserve translated output everywhere. The measurements prove payload changes only.

## Non-goals

Keep catalogue files byte-identical. Add no Thai or other wording. Preserve routes, behavior, locale defaults, time zones and server translations.
Change only `apps/reading-advantage/`, `apps/primary-advantage/` and `measure/`. Keep dependencies, build settings and deployment files intact.

## Evidence

At `55c76882d`, `rg -n 'LocaleProvider|NextIntlClientProvider|getMessages' apps/{reading,primary}-advantage -g '*.tsx' -g '!**/__tests__/**' -g '!*.test.tsx'` identifies both `app/[locale]/layout.tsx` roots.

- Reading: `i18n.ts` uses a dynamic import by locale: `./locales/${locale}`. `components/providers/locale-provider.tsx` passes the entire `getMessages({ locale })` result.
- Primary: `i18n/request.ts` imports `messages/{en,th,cn,tw,vi}.json`. `i18n/public-fallback.ts` overlays English public namespaces for `vi`.
  The root omits `messages`. `node_modules/next-intl/dist/esm/development/react-server/NextIntlClientProviderServer.js` calls `getMessages()` for `undefined`.

Reading `cn` lacks `components.activeGoalsWidget.createFirst`. Primary `vi` lacks public groups before the overlay.
Reading `locales/{en,th,tw,vi}.ts` import a page through `@/`. Use the app runners for real modules.
The initial source survey used `rg -n '(use|get)(ScopedI18n|I18n|Translations)\(' apps/{reading,primary}-advantage -g '*.{ts,tsx}'`.
Task 1.2b records the complete reference table in `inventory.md`. These examples define input classes, not an allowlist.

| Class | Evidence relative to each app | Resolution |
|---|---|---|
| Scoped | Reading `components/lesson/lesson-progress-bar.tsx:69`; Primary `lib/utils.ts:99` | `pages.student.lessonPage` → `pages.student`; `Overall.time` → `Overall` |
| Unscoped | Reading `components/user-signin-form.tsx:16` | Follow `useI18n()` to `pages.signInForm.*` |
| Variable or conditional scope | Reading `components/dashboard/class-detail-dashboard.tsx:51`, `components/rating-popup.tsx` | Resolve `scope` to `pages.teacher.dashboardPage.classDetail`; include both conditional arms |
| Configuration or prop | Primary `components/lesson/games/lesson-sentence-cloze-test.tsx:453`, `lesson-flashcard-game.tsx:277` in the same folder | `LessonCloze` or `SentencesPage.clozeTestGame`; `SentenceFlashcards` or `Lesson.VocabularyFlashcards` |
| Raw, rich and other translator methods | Primary `components/games/game-host.tsx:87,234` | Trace `tRoot.raw("RpgRewards")` through the unscoped translator |
| Server | Primary `app/[locale]/(student)/student/read/page.tsx:49`; Reading `locales/server.ts` | Classify `getTranslations()` and scoped wrappers separately |

## Functional requirements

### FR-1: Namespace boundaries

Use case-sensitive paths. Reading splits `pages` and `components` at the second segment.
Primary splits `Article`, `Reports`, `SentencesPage`, `Lesson`, `Teacher`, `TeacherUi` and `TeacherManual` at the second segment.
These fixed groups cover the large English branches identified during review. Other groups use the first segment.
Resolve a short scope against each key before selecting its prefix. A whole-object read covers all child groups under that object.
For the Reading student entry, refine `pages.teacher` to its explicitly permitted child paths under T-1.
Build the parent object from those children only. Reject any sibling outside the exception list.

Each app uses one typed layout map for `en`, `th`, `cn`, `tw` and `vi`.
Each `i18n/namespaces.ts` defines its own `LayoutId` from the plan table.

Reading:

```ts
type LayoutId = "root" | "(admin)/admin" | "(auth)/auth" | "(host-proof)" | "(index)"
  | "(student)/level" | "(student)/settings" | "(student)/student"
  | "(system)/system" | "(teacher)/teacher" | "role-selection";
```

Primary:

```ts
type LayoutId = "root" | "(index)" | "(student)/settings" | "(student)/student"
  | "[...not-found]" | "admin" | "auth" | "system" | "teacher";
```

Both apps expose this contract independently. The selector preserves catalogue key order and skips absent source paths.

```ts
import type { AbstractIntlMessages } from "next-intl";
export declare const layoutNamespaces: Readonly<Record<LayoutId, readonly string[]>>;
export declare function selectMessages(
  messages: AbstractIntlMessages,
  paths: readonly string[],
): AbstractIntlMessages;
```

The nearest layout owns its shell and descendants until another layout takes over.
Include exceptional states and pages without deeper layouts. Assign shared clients to every context that renders them.
Only root consumers and their uncovered descendants justify root groups. Remove inherited groups from child entries.
The child client wrapper reads `useMessages()` and merges missing siblings by path before rendering `NextIntlClientProvider`.
Reject conflicting leaves. Never infer the active route from a pathname in a persistent layout.

### FR-2: Server selection and integrity

Reading selects from `getMessages({ locale })`. Primary selects from `getMessages()` after the request overlay.
Keep full messages on the server. Pass explicit root `messages`, including `{}` for empty selections.
Pass only selected additions to each nested client wrapper. Preserve locale and time zone.
Apply these checks to every locale, including Vietnamese after the public overlay.

1. For each layout entry E, partition the effective catalogue into `select(E)` and its exact complement.
   Reassemble both in catalogue key order. Require `JSON.stringify` equality with the effective catalogue.
   Repeat this partition check on the original source before fallback.
2. For each route, take the union of independently required paths for the root and every layout in its chain.
   Restrict the effective catalogue to that union. Read the actual deep merge from the final client context.
   Compare both trees in catalogue key order with `JSON.stringify`. Reject extra paths before ordering, including unknown keys.
   Require exact equality, including values. Require the full control context to equal the entire effective catalogue.

Record absent source paths per locale in `inventory.md`. A recorded gap does not fail the split.
Use the exact absent paths in each app’s `### Locale gaps` list for reachable probes.
Reading `cn` lacks `components.activeGoalsWidget.createFirst` on `student/dashboard` and `student/reports`.
The inventory marks the vocabulary collection and preview `lesson` calls as unreachable.
Retain required paths in the locale-independent map. Compare selected groups against paths present in the effective catalogue.
Fail if selection drops any required path that exists there. Never insert a translation to fill a gap.

### FR-3: Permanent source guards

Each app owns `__tests__/i18n-namespaces/source.test.ts`. Its scanner computes expected paths without calling the selector or reading map entries.
Compare the result with the production map only after extraction. App tests never import track files.
Reading uses `typescript5.createSourceFile` from its existing TypeScript alias. Jest maps `oxc-parser` to a stub.
Reuse `resolveSpecifier` and `listValueEdges` from `test-support/lazy-bundles/source-helpers.ts` for local static edges.
Resolve dynamic and workspace edges separately from the syntax tree. Do not treat unused catalogue imports as rendered components.
Primary uses `parseSync` from its existing `oxc-parser` dependency. Each app owns its scanner.
Run equivalent fixtures against both parsers. Compare normalized results in Task 1.2b without importing code across apps.
Scan every production JS and TS module in the app, including JSX, TSX and `lib`.
Exclude tests, dependencies and generated output. Follow reachable workspace code read-only.
Start from all localized pages, layouts, templates, parallel slots, loading states, errors and not-found handlers.
Resolve value imports, aliases, re-exports, dynamic imports and shared components per client boundary. Ignore type edges.
Classify all translation sites, including wrappers and translator values passed through props. Record unreachable sites separately.
Count every role-gated and prop-gated branch as required. Never prune a branch by a prop value, default audience or current session.
Exclude server-only calls from client needs. Resolve finite alternatives for every nonliteral expression at namespace depth.
Require source-backed alternatives for indirect cases. Fail on any unclassified site, unbounded prefix, unresolved edge or unmatched map entry.
Report the route, file, expression and prefix. Reject both omissions and unused groups.

### Counted branches

Paths below start under each app. Student page paths start at `app/[locale]/(student)/`.
Count both alternatives even when one branch only changes data. A branch alone does not authorize a forbidden group.

| App | Source | Branches to count |
|---|---|---|
| Reading | `student/read/[articleId]/page.tsx:102-122` | Staff assignment, printing and higher-role export controls. `components/teacher/print-article.tsx:28` reads `components.article`. `export-workbook-button.tsx:18` reads `components.exportWorkbookButton`. |
| Reading | `student/stories/[storyId]/page.tsx:150-158` | Staff link copying and workbook export. `components/teacher/stories-assign-dialog.tsx:13` uses a copy button, not the article assignment dialog. |
| Reading | `components/stories-select.tsx:88,233,359,405,443`, `components/rating-popup.tsx:41` | Staff and student filtering, chapter and article ratings. |
| Reading | `components/shared/app-layout.tsx:106`, `components/user-account-nav.tsx:75,106-122` | Student goals, role labels and staff navigation. |
| Reading | `settings/user-profile/page.tsx:74`, `student/stories/page.tsx:21`, `student/games/page.tsx:15`, `student/games/apk/[cartridgeId]/page.tsx:35` | Role props and student game ownership. |
| Primary | `student/layout.tsx:21-26`, `components/shared/app-layout.tsx:53,74,114`, `components/help/help-panel.tsx:115,129,202` | Preview banner, student introduction, both navigation areas and both help audiences. |
| Primary | `components/nav/user-account-nav.tsx:108-173`, `settings/user-profile/page.tsx:32-73`, `settings/school-profile/page.tsx:21-43` | Student and staff navigation, profiles, license visibility and administrator controls. |
| Primary | `student/read/[articleId]/page.tsx:119,140`, `student/read/page.tsx:101`, `student/read/stories/page.tsx:48` | Student reading state, staff assignment and story windows. `components/teacher/assign-button.tsx:28-29` reads `Assignment` and `Components`. |
| Primary | `student/reports/page.tsx:10,45`, `components/dashboard/report-panels.tsx:42` | Preview notice, report panels and both level-card audiences. |
| Primary | `student/{assignments,home,history,vocabulary,sentences,quest/battle,reedy,books/[classBookId],avatar,avatar/shop}/page.tsx` | Preview data, empty states, student actions and staff book access. |
| Primary | `student/games/{(catalog),story,apk/[cartridgeId]}/page.tsx`, `student/lesson/[id]/page.tsx:34` | Game ownership, preview saves and teacher-led book restrictions. |
| Primary | `components/avatar/avatar-shop.tsx:345-363`, `components/avatar/avatar-picker.tsx:121-124`, `components/lesson/task/task-lesson-summary.tsx:493` | Preview purchase, save and lesson summary branches. |
| Both | `components/shared/change-role.tsx:166` | Current and selected role states. |

### FR-4: Route renders and captures

Both apps own `__tests__/i18n-namespaces/providers.test.tsx`. Reading uses Jest jsdom. Primary uses `// @vitest-environment jsdom` because Vitest defaults to Node.
Resolve the async layout chain for each localized route and locale. Render its real provider tree in jsdom.
Exercise inventory-derived hook probes with valid ICU arguments for each client use and finite branch.
Include actual shared and unscoped consumers, exceptional states, sibling transitions and Primary preview mode.
Compare each probe with a full effective catalogue control. Reject missing probes and output differences.
For each recorded gap, require identical errors in order, including codes, paths, messages and fallback text.
Reject any new error, exception or raw key. A recorded source gap cannot excuse an omitted fallback that the effective catalogue supplies.
Cover sign-in, not-found, Primary `b/[book]` descendants and `unauthorized` even outside the student group.

Allow test doubles for `next/font/*`, `next/headers`, navigation, session, auth, subscriptions and external data access.
Use `@/lib/auth-guard` in Reading and `@/lib/layout-guard` and `@/lib/session` in Primary for guard fixtures.
Adapt server request APIs to the real locale loaders. Never mock catalogues, fallback logic, client hooks, maps, selectors or provider merging.
Capture each messages prop before client merging. Resolve the original implicit Primary prop from the real request result.
Write captures only when `I18N_CAPTURE_DIR` names an explicit output directory. Normal suites require no track folder.

### FR-5: Agent browser walk

The automated gate covers provider behavior, not browser rendering. No workflow changes or local Primary builds enter this track.
`scripts/ci/apps.json` excludes Reading from gated deployment. The agent starts the local database with `pnpm db:start` on the owner's machine.
The agent connects Reading to that database and uses an authorized local administrator session.
The agent creates one student login through `POST /api/auth/register` for the administrator's school.
`apps/reading-advantage/app/api/auth/register/route.ts` uses `packages/api/src/routes/auth/register.ts`. Self-service signup returns 410.
The agent creates or selects local content through the app and records the actual article, story and lesson IDs.
This track adds no seed script.
Use the local production build and `next start` commands in Task 4.3. PM rule 11-10 forbids a local Primary build only.
Primary uses its no-traffic candidate. A qualifying push to `master` triggers `.github/workflows/cd-apps.yml`.
The agent uses IDs from that candidate's QA data where a case needs them. Record identifiers without credentials.
The PM approved the qualifying push for the tagged candidate. `apps/primary-advantage/cloudbuild.yaml:60-61` sets `--no-traffic` and the `pa-` tag.
The agent uses agent-browser or Playwright for both apps. Reading needs a valid student login. Each app needs a matching revision.
The agent reports the Primary revision name to the orchestrator. This track does not promote the revision.
Capture a screenshot per case and locale. Include the Phase 1 control inspection from Task 4.3.
Enumerate `app/[locale]/(student)/**/page.tsx` for each app and locale. Include settings, level, dynamic and optional paths where present.
Add `/{locale}/auth/signin` and an unknown localized URL as distinct cases. Include Primary book links and unauthorized cases.
Use the fixture IDs, role, expected redirects and visible labels from `walk-fixtures.md`.
Verify direct visits and available navigation links. Reject unexpected redirects, blank labels, error overlays and new translation errors or raw keys.
Apply FR-4 to recorded gaps.
Record the candidate SHA, revision URL, route, locale, fixture, screenshot path and outcome in `walk.md`. Missing cases block closeout.

Known limit: Primary authenticated rows are covered by committed jsdom route-chain tests because no QA login exists in the candidate database. A covered row records `covered: jsdom <exact test title>` and keeps its browser signed-out redirect check. A browser result replaces a covered row when the PM supplies a QA login.

## Measurement and targets

Use `T=measure/tracks/reading_mem_i18n_namespaces_20260918` from the repository root.
The app tests write `$T/captured-reading.json` and `$T/captured-primary.json` for the current run.
Include the revision, app, locale, route, ordered boundaries, actual messages and effective source inventory.
`measure.mjs` reads JSON only. It imports no app modules. `inventory.mjs` supplies `groups.json` from the independent scan.
For each group value and boundary object, compute `Buffer.byteLength(JSON.stringify(value), "utf8")` and `gzipSync(JSON.stringify(value), {level: 9}).length`.
Sum transmitted boundary sizes per route, including duplicates and empty objects. Do not count merged client context as transmission.
`--baseline` writes `baseline.json` and prints the report for `baseline.md`. `--compare` reads `baseline.json` and prints the report for `after.md`.
Keep source sizes and effective sizes separate. Match Node and zlib versions. Reject stale captures, missing cases, duplicate rows and empty inventories.

For each layout, `baseline.md` lists required groups from the independent scan and forbidden groups from the remaining effective catalogue.
`groups.json` holds the same lists. Compare exact additions per boundary and the cumulative union per route.
Apply these extra exclusions to the entire student chain, including its root, for every locale:

- T-1. Reading excludes `pages.teacher`, `pages.admin`, `pages.system` and `pages.systemLicense`, except `pages.teacher.AssignmentPage`.
  `components/teacher/assign-dialog.tsx:98` requires this child under `app/[locale]/(student)/student/read/[articleId]/page.tsx:102-122`.
- T-2. Primary excludes `Teacher*`, `teacher`, `Admin*`, `System*` and `Public*`, except `TeacherStudents`.
  `components/dashboard/user-level-indicator.tsx:54,91` requires it through `components/dashboard/report-panels.tsx:42`.
- T-3. No localized route grows in raw or gzip bytes relative to its original full provider. Report decreases without a minimum threshold.

Each `(student)/student` entry must carry its named exception. No exception permits unrelated siblings or additions to the root.
Only exceptions in this specification with a source file and line qualify. Task 1.3 records additional verified conflicts before continuing.

## Named guards

The plan and strategy sections 5 through 7 bind each title to its app command and mutation hook.

- FR-1 and FR-3: `source.test.ts` checks `selects by layout id, not by pathname` (`pathname`) and `matches every layout entry exactly` (`entry`).
  Include every non-student layout. Reject value edges to `usePathname`, `next/headers` or `headers()` in the map and both provider files.
- FR-1: `providers.test.tsx` checks `rejects conflicting leaves` (`conflict`). A different value at an inherited leaf must throw.
- FR-2: `matches the exact route subset` (`chain`) compares the deepest `useLocale()` and `useTimeZone()` with the control in `providers.test.tsx`.
  Run the extra-leaf and time-zone faults separately under the same title. Require each fault to fail independently.
- FR-2: Primary `time-zone.test.ts` checks `passes explicit root messages with the time zone` through the direct Red failure.
- FR-4: Both `providers.test.tsx` suites check `matches the control on recorded locale gaps` (`gap`).
  Compare the exact recorded gaps with a nonempty scan. Primary records absent paths in every locale after fallback.
  Keep the expected gap record in app fixtures. Never import track files into app tests.

## Acceptance criteria

- AC-1. `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/source` and `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/source` both exit zero.
- AC-2. `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces` passes FR-2 through FR-4. `node "$T/mutations.mjs" --check reading` exits zero.
- AC-3. `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` passes FR-2 through FR-4. `node "$T/mutations.mjs" --check primary` exits zero.
- AC-4. `node "$T/measure.mjs" --assert-groups` exits zero only for exact allowed sets and no forbidden paths. `node "$T/measure.mjs" --compare` exits zero only for T-3.
- AC-5. `node "$T/inventory.mjs" --check-walk` compares the agent’s browser record with the fixture matrix. Require matching revisions and a pass for every case. A Primary authenticated row may carry `covered: jsdom <exact test title>` (see Known limit in FR-5).
- AC-6. Set `START` from `baseline.md`. Use the same track paths for all checks.
  Exclude `packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json` only in these two (commit, path) pairs, each with the full commit SHA and the exact path:
  - commit `906e9da3e3c82b53572c2a01239f915c0a322226`: derived V2 analyzer pin refresh required by `measure/doctor.sh` after the track's test files changed the analyzer input; no behavior change.
  - commit `4ab1503871d89499d9f3ec3df1151c82046d8859`: second derived V2 analyzer pin refresh, computed in a clean checkout after CI run 49449518287 failed on an analyzer report hash mismatch; no behavior change.
  `P=$(git log --format=%H --grep='track_id: reading_mem_i18n_namespaces_20260918' "$START"..HEAD | while read -r rev; do git diff-tree --no-commit-id --name-only --no-renames -r "$rev" | awk -v rev="$rev" '!((rev=="906e9da3e3c82b53572c2a01239f915c0a322226" || rev=="4ab1503871d89499d9f3ec3df1151c82046d8859") && $0=="packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json")'; done)`
  - `test -n "$P"` must exit 0.
  - `printf '%s\n' "$P" | grep -Ev '^(apps/reading-advantage/|apps/primary-advantage/|measure/)'` must exit 1 without output.
  - `printf '%s\n' "$P" | grep -E '^(apps/reading-advantage/locales/|apps/primary-advantage/messages/|pnpm-lock\.yaml$|pnpm-workspace\.yaml$)|(^|/)package\.json$'` must exit 1 without output.

  Compare each app's full tests and type checks with Phase 1. Accept no new failure.

## Risks

- R-1. A missing group shows a raw key or throws. FR-3 and FR-4 must detect a removed group independently.
- R-2. Dynamic keys hide branches. Exercise every finite alternative, including indirect props.
- R-3. Server calls inflate maps. Classify each use by render context.
- R-4. Shared clients can lose parent messages. Check every provider chain and client transition.
- R-5. Locale gaps can appear as regressions. Compare effective messages per locale, including Vietnamese fallback.
- R-6. A successful HTTP response can hide a redirect. FR-5 checks the destination and visible content.
- R-7. Daniel controls Thai wording. Stop for his decision if a fix requires Thai text.

## Dependencies and order

The archived lazy-bundles track precedes this work. Include its lazy imports in the scan.
The board places sprite resizing and query bounds afterwards. Neither blocks this work. Container changes require separate deployment evidence.

## Review response

Author model: openai/gpt-6.3-astra#low

Round 1: `claude-agent/sonnet#xhigh`, run 11223, FAIL at `ab33bf583`. See `measure/runs/reading_mem_i18n_namespaces_20260918/spec-review-ab33bf5.{json,log}`.

| Finding | Revision |
|---|---|
| F1 | FR-1 uses nested prefixes. Task 1.3 blocks ineffective splits. |
| F2 | T-1 through T-3 require exact groups and no growth. |
| F3 | FR-4 and FR-5 separate jsdom from the candidate walk. |
| F4 | FR-4 captures real props in app tests. Node reads JSON. |
| F5 | The plan names each production file and error owner. |
| F6 | Baseline evidence owns all sizes. |
| F7 | Tasks 3.1 and 3.2 cover the time-zone test. |
| F8 | The reference table and FR-3 cover all input classes. |
| F9 | In-app source tests survive archive. |
| F10 | Phase 1 assigns tooling and evidence roles separately. |
| F11 | The mutation table names commands and failing assertions. |
| F12 | Each phase names manual checks. |
| F13 | AC-6 covers workspace and root dependencies. |
| F14 | Evidence identifies dynamic imports and excludes tests. |
| F15 | FR-4 and FR-5 include sign-in and not-found. |
| F16 | FR-3 and FR-4 use shorter instructions. |

### Round 2

`claude-agent/sonnet#xhigh`, run 11225, FAIL at `99628e513`. See `measure/runs/reading_mem_i18n_namespaces_20260918/spec-review-99628e5.{json,log}`.

| Finding | Revision |
|---|---|
| F17 | FR-3 counts all branch alternatives. T-1 and T-2 require narrow exceptions with source evidence. |
| F18 | FR-5 uses local production mode for Reading and the tagged candidate for Primary. |
| F19 | FR-3 specifies parsers, helper reuse and equivalent fixtures. |
| F20 | AC-6 filters the scope check by track commit. |
| F21 | Task 1.3 owns the mutation hooks. The Red tasks own exact assertion names. |
| F22 | FR-2 compares each entry, the actual merged route context and the full control. |

### Round 3

`claude-agent/sonnet#xhigh`, run 11226, PASS at `0fc9dadf5`. See `measure/runs/reading_mem_i18n_namespaces_20260918/spec-review-0fc9dad.{json,log}`.

| Finding | Revision |
|---|---|
| F20 | AC-6 applies all scope checks to the same track paths. |
| F23 | FR-1 defines each layout union, map and selector. Task 1.3 uses plain fixtures. |
| F24 | FR-2 and FR-4 require exact control parity for recorded gaps. |
| F25 | FR-5 and Task 1.4 identify the accounts and data sources. |
| F26 | Tasks 1.2 and 1.3 name the scan exports and tooling tests. |
