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

Reading `cn` lacks `lesson` and `genreEngagement`. Primary `vi` lacks public groups before the overlay.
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

Each app uses one typed layout map for `en`, `th`, `cn`, `tw` and `vi`.
The nearest layout owns its shell and descendants until another layout takes over.
Include exceptional states and pages without deeper layouts. Assign shared clients to every context that renders them.
Only root consumers and their uncovered descendants justify root groups. Remove inherited groups from child entries.
The child client wrapper reads `useMessages()` and merges missing siblings by path before rendering `NextIntlClientProvider`.
Reject conflicting leaves. Never infer the active route from a pathname in a persistent layout.

### FR-2: Server selection and integrity

Reading selects from `getMessages({ locale })`. Primary selects from `getMessages()` after the request overlay.
Keep full messages on the server. Pass explicit root `messages`, including `{}` for empty selections.
Pass only selected additions to each nested client wrapper. Preserve locale and time zone.
Partition each catalogue into selected and remaining paths. Reassemble both partitions in source order without replacing values.
Require identical `JSON.stringify` output before and after reconstruction. Repeat for effective messages after fallback.
Record absent source paths per locale. Block a required missing path instead of inventing a translation.

### FR-3: Permanent source guards

Each app owns `__tests__/i18n-namespaces/source.test.ts`. Its scanner computes expected paths without calling the selector or reading map entries.
Compare the result with the production map only after extraction. App tests never import track files.
Scan every production JS and TS module in the app, including JSX, TSX and `lib`.
Exclude tests, dependencies and generated output. Follow reachable workspace code read-only.
Start from all localized pages, layouts, templates, parallel slots, loading states, errors and not-found handlers.
Resolve value imports, aliases, re-exports, dynamic imports and shared components per client boundary. Ignore type edges.
Classify all translation sites, including wrappers and translator values passed through props. Record unreachable sites separately.
Exclude server-only calls from client needs. Resolve finite alternatives for every nonliteral expression at namespace depth.
Require source-backed alternatives for indirect cases. Fail on any unclassified site, unbounded prefix, unresolved edge or unmatched map entry.
Report the route, file, expression and prefix. Reject both omissions and unused groups.

### FR-4: Route renders and captures

Both apps own `__tests__/i18n-namespaces/providers.test.tsx`. Reading uses Jest jsdom. Primary uses `// @vitest-environment jsdom` because Vitest defaults to Node.
Resolve the async layout chain for each localized route and locale. Render its real provider tree in jsdom.
Exercise inventory-derived hook probes with valid ICU arguments for each client use and finite branch.
Include actual shared and unscoped consumers, exceptional states, sibling transitions and Primary preview mode.
Compare results with a full effective catalogue control. Reject missing probes, translation errors, raw fallback keys, exceptions and output differences.
Cover sign-in, not-found, Primary `b/[book]` descendants and `unauthorized` even outside the student group.

Allow test doubles for `next/font/*`, `next/headers`, navigation, session, auth, subscriptions and external data access.
Use `@/lib/auth-guard` in Reading and `@/lib/layout-guard` and `@/lib/session` in Primary for guard fixtures.
Adapt server request APIs to the real locale loaders. Never mock catalogues, fallback logic, client hooks, maps, selectors or provider merging.
Capture each messages prop before client merging. Resolve the original implicit Primary prop from the real request result.
Write captures only when `I18N_CAPTURE_DIR` names an explicit output directory. Normal suites require no track folder.

### FR-5: Human walk

The automated gate covers provider behavior, not browser rendering. No workflow changes or local Primary builds enter this track.
After CI deploys a no-traffic candidate, the human verifier uses its revision URL for each app.
Task 4.3 stays blocked until both candidates and valid student fixtures exist. This track does not trigger deployment.
Enumerate `app/[locale]/(student)/**/page.tsx` for each app and locale. Include settings, level, dynamic and optional paths where present.
Add `/{locale}/auth/signin` and an unknown localized URL as distinct cases. Include Primary book links and unauthorized cases.
Use the fixture IDs, role, expected redirects and visible labels from `walk-fixtures.md`.
Verify direct visits and available navigation links. Reject unexpected redirects, blank labels, raw keys, error overlays and translation errors.
Record the candidate SHA, revision URL, route, locale, fixture and outcome in `walk.md`. Missing cases block closeout.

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

- T-1. Reading excludes `pages.teacher`, `pages.admin`, `pages.system`, `pages.systemLicense` and role-only `components.*` identified by the scan.
- T-2. Primary excludes `Teacher*`, `teacher`, `Admin*`, `System*` and `Public*`, including descendants.
- T-3. No localized route grows in raw or gzip bytes relative to its original full provider. Report decreases without a minimum threshold.

## Acceptance criteria

- AC-1. `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/source` and `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces/source` both exit zero.
- AC-2. `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces` passes FR-2 through FR-4. `node "$T/mutations.mjs" --check reading` exits zero.
- AC-3. `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` passes FR-2 through FR-4. `node "$T/mutations.mjs" --check primary` exits zero.
- AC-4. `node "$T/measure.mjs" --assert-groups` exits zero only for exact allowed sets and no forbidden paths. `node "$T/measure.mjs" --compare` exits zero only for T-3.
- AC-5. `node "$T/inventory.mjs" --check-walk` compares the human record with the fixture matrix. Require matching revisions and a pass for every case.
- AC-6. `git diff --name-only "$START"..HEAD` lists only allowed paths. `START` comes from `baseline.md`.
  `git diff --exit-code "$START"..HEAD -- apps/reading-advantage/locales apps/primary-advantage/messages ':(glob)**/package.json' package.json pnpm-workspace.yaml pnpm-lock.yaml` exits zero.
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
