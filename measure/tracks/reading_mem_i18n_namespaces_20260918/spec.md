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

At `55c76882d`, `rg -n 'LocaleProvider|NextIntlClientProvider|getMessages' apps/{reading,primary}-advantage -g '*.tsx'` identifies both `app/[locale]/layout.tsx` roots.

- Reading: `i18n.ts` imports `locales/{en,th,cn,tw,vi}.ts`. `components/providers/locale-provider.tsx` passes the entire `getMessages({ locale })` result.
- Primary: `i18n/request.ts` imports `messages/{en,th,cn,tw,vi}.json`. `i18n/public-fallback.ts` overlays English public namespaces for `vi`.
  The root omits `messages`. `node_modules/next-intl/dist/esm/development/react-server/NextIntlClientProviderServer.js` calls `getMessages()` for `undefined`.

Scan: `rg -n '(use|get)(ScopedI18n|I18n|Translations)\(' apps/{reading,primary}-advantage/{app,components,hooks}`.
The initial scan groups direct calls by nearest layout. Phase 1 traces imported components before it fixes the maps.

- Reading: `(index)` requests `pages.indexPage`; student settings requests `pages.settingsUserProfile` on the server.
  `components/lesson/lesson-progress-bar.tsx` uses `pages.student.lessonPage`. `locales/client.ts` wraps both scoped and unscoped hooks.
  `components/user-signin-form.tsx` uses unscoped `pages.signInForm.*`. `components/rating-popup.tsx` selects a scope conditionally.
- Primary: the root covers `Error` and `NotFound`. Student read uses unscoped `getTranslations()` on the server.
  `components/games/game-host.tsx` uses unscoped `useTranslations()`.
  `components/lesson/games/lesson-flashcard-game.tsx` selects `SentenceFlashcards` or `Lesson.VocabularyFlashcards` through `config.namespace`.

Reading `cn` lacks `lesson` and `genreEngagement`. Primary `vi` lacks the public groups before the overlay.
The following source inventory excludes request fallbacks and outer keys. Phase 1 owns the effective payload figures in `baseline.md`.

Measured on 2026-12-14 with this command (UTF-8 bytes per serialized value; — means absent):

```bash
node -e 'for(const l of ["en","th","cn","tw","vi"]){const s=require("fs").readFileSync("apps/reading-advantage/locales/"+l+".ts","utf8");for(const o of [Function("return "+s.slice(s.indexOf("export default ")+15,s.lastIndexOf("}")+1))(),require("./apps/primary-advantage/messages/"+l+".json")])console.log(l,Object.entries(o).map(([k,v])=>k+":"+Buffer.byteLength(JSON.stringify(v))).join(" "))}'
```

| Reading namespace | en | th | cn | tw | vi |
|---|---:|---:|---:|---:|---:|
| pages | 70080 | 134895 | 65819 | 65861 | 85626 |
| components | 35420 | 66807 | 40948 | 33723 | 42659 |
| lesson | 5191 | 8897 | — | 4871 | 5855 |
| selectType | 23310 | 43499 | 21400 | 21520 | 28678 |
| genreEngagement | 2133 | 3696 | — | 2276 | 2935 |

| Primary namespace | en | th | cn | tw | vi |
|---|---:|---:|---:|---:|---:|
| ChibiIntro | 123 | 123 | 123 | 123 | 123 |
| LocaleSwitcher | 201 | 219 | 198 | 198 | 204 |
| common | 24 | 48 | 27 | 27 | 26 |
| NotFound | 152 | 279 | 143 | 143 | 194 |
| Error | 142 | 309 | 127 | 133 | 171 |
| MainNav | 374 | 714 | 375 | 375 | 529 |
| Sidebar | 1310 | 2457 | 1263 | 1254 | 1635 |
| Leaderboard | 140 | 241 | 136 | 136 | 160 |
| Question | 1532 | 2477 | 1305 | 1305 | 1733 |
| Student | 537 | 1126 | 543 | 543 | 692 |
| Admin | 2651 | 4652 | 2409 | 2406 | 3023 |
| ImportData | 3479 | 6659 | 3280 | 3277 | 4197 |
| AdminDashboard | 2776 | 5276 | 2755 | 2740 | 3333 |
| SystemDashboard | 1683 | 3187 | 1654 | 1639 | 2035 |
| Components | 1319 | 2315 | 1243 | 1243 | 1493 |
| WordList | 182 | 418 | 181 | 181 | 206 |
| Article | 5126 | 9724 | 4772 | 4766 | 6447 |
| Reports | 6547 | 14993 | 6079 | 6058 | 8527 |
| Overall | 973 | 1838 | 979 | 979 | 1217 |
| Assignment | 1160 | 2208 | 1098 | 1098 | 1367 |
| SentencesPage | 14788 | 26233 | 13981 | 13983 | 17214 |
| VocabularyPage | 209 | 350 | 164 | 164 | 263 |
| AuthPage | 1470 | 3058 | 1439 | 1457 | 1930 |
| Settings | 4934 | 9780 | 4720 | 4714 | 6158 |
| Lesson | 9244 | 16030 | 8451 | 8420 | 10573 |
| LessonGames | 4566 | 8410 | 4182 | 4212 | 5134 |
| LessonLanguageQuestion | 756 | 1384 | 767 | 761 | 890 |
| LessonMCQ | 443 | 757 | 446 | 446 | 503 |
| LessonSAQ | 463 | 714 | 440 | 440 | 545 |
| LessonCloze | 2002 | 3733 | 1905 | 1908 | 2405 |
| SentenceFlashcards | 1336 | 2330 | 1268 | 1253 | 1538 |
| TaskLanguageQuestions | 209 | 351 | 180 | 180 | 240 |
| TeacherMyClasses | 1067 | 1950 | 1039 | 1036 | 1177 |
| TeacherCreateClass | 526 | 929 | 518 | 518 | 557 |
| teacher | 1300 | 2395 | 1284 | 1296 | 1550 |
| Teacher | 7455 | 14199 | 7024 | 7047 | 8632 |
| AdminTeachers | 4076 | 7298 | 3794 | 3842 | 4786 |
| AdminStudents | 2321 | 4234 | 2273 | 2279 | 2733 |
| ApkHost | 610 | 1101 | 594 | 594 | 735 |
| StudentGames | 1255 | 2256 | 1212 | 1212 | 1485 |
| StoryGames | 846 | 1436 | 757 | 778 | 902 |
| Footer | 210 | 430 | 202 | 202 | 274 |
| LicenseForm | 1515 | 2628 | 1451 | 1406 | 1775 |
| SchoolForm | 717 | 1247 | 655 | 670 | 810 |
| ClassLogin | 4337 | 9019 | 4320 | 4309 | 5081 |
| StudentPictures | 339 | 689 | 350 | 359 | 421 |
| StudentSignIn | 1661 | 3391 | 1710 | 1719 | 2021 |
| AppShell | 564 | 917 | 554 | 551 | 662 |
| Quest | 2585 | 4762 | 2482 | 2485 | 3126 |
| ClassAvatars | 317 | 653 | 303 | 303 | 391 |
| Avatar | 2861 | 4990 | 2956 | 2962 | 3434 |
| Reedy | 1966 | 3311 | 1916 | 1922 | 2279 |
| ReedyUsage | 1274 | 2571 | 1251 | 1251 | 1532 |
| StudentHome | 1232 | 2213 | 1294 | 1288 | 1491 |
| ReadList | 1024 | 2134 | 1061 | 1010 | 1317 |
| StudentAssignments | 1083 | 1919 | 1134 | 1113 | 1273 |
| Flashcards | 614 | 1230 | 642 | 630 | 775 |
| StudentHistory | 1130 | 2399 | 1248 | 1238 | 1466 |
| TeacherHome | 2326 | 4454 | 2259 | 2265 | 2718 |
| TeacherUi | 7122 | 14135 | 7220 | 7295 | 8482 |
| TeacherClass | 2174 | 4293 | 2048 | 2054 | 2537 |
| TeacherAssignments | 616 | 1160 | 632 | 623 | 735 |
| TeacherStudents | 866 | 1698 | 887 | 866 | 1085 |
| BookLink | 1572 | 3228 | 1641 | 1645 | 2002 |
| StudentView | 1070 | 2442 | 1166 | 1166 | 1417 |
| Stories | 2111 | 3370 | 2112 | 2112 | 2488 |
| PwaInstall | 258 | 480 | 292 | 292 | 304 |
| PublicSite | 134 | 263 | 134 | 134 | — |
| PublicHome | 3969 | 3980 | 3980 | 3980 | — |
| PublicAbout | 1518 | 1518 | 1518 | 1518 | — |
| PublicContact | 545 | 545 | 545 | 545 | — |
| PublicBooks | 1738 | 1738 | 1738 | 1738 | — |
| TeacherManual | 11200 | 20593 | 11200 | 11200 | 11200 |
| RpgRewards | 858 | 1608 | 789 | 789 | 1028 |
| Help | 826 | 1734 | 802 | 796 | 1004 |
| SystemHelp | 648 | 1313 | 682 | 682 | 790 |

## Functional requirements

- FR-1. A namespace is a case-sensitive top-level key. Keep nested objects intact. Maintain one typed map per app across all locales.
  Index entries by layout path, including route groups. Include pages without a deeper layout in the nearest entry.
  Each entry contains exactly the union of client needs below it until the next provider, including shared shells and exceptional states.
  Assign common needs to the highest shared boundary. Pass only additional groups to nested client wrappers.
  Merge inherited and additional groups inside the client before providing context. Never assume that next-intl merges messages.
  Count each serialized group once per route. Do not use pathname inference in a persistent layout.
- FR-2. Reading selects keys server-side from the existing locale result before `LocaleProvider` crosses the client boundary.
  Primary selects from the effective request result after fallback. Give each server-rendered provider an explicit `messages` object, including `{}` for empty selections.
  Keep the full request result server-side. Preserve catalogue order. Never import a catalogue into client code.
  Partition each source into selected and remaining groups. Reassemble in original order and require identical JSON for each locale.
  Apply the same partition check after fallback. Select only existing keys. Record source gaps separately from omissions.
- FR-3. Add an independent TypeScript source check to each app's normal test command. Start at every localized page and ancestor layout.
  Include templates, errors, loading, not-found, parallel slots and dynamic imports. Resolve value edges through aliases, re-exports and workspace components.
  Track client reachability from client boundaries, including shared modules in each context. Exclude type edges and server-only `getTranslations` calls.
  Follow aliases, wrappers, props, configuration and translator methods to their uses. For unscoped translators, take the first segment of each key.
  For dynamic inputs, take the union of all possible prefixes. Require a finite, source-backed allowlist for unresolved expressions.
  Fail on unbounded inputs, unknown edges, absent map entries, uncovered prefixes or unused selections. Report the route, file and expression.
  Block release on a required missing namespace. Escalate pre-existing source gaps instead of silently inserting translations.
- FR-4. In jsdom, resolve the real layout provider chain with real messages for every route and locale.
  Render probes from the independent call inventory, including each dynamic branch, under the actual client providers.
  Exercise real hooks and translation calls with valid ICU arguments. Compare output with a full-catalogue control.
  Fail on missing messages, raw fallback keys, throws, missing probes or unequal output. Mock request infrastructure only.
  Also render representative shared and unscoped consumers. Verify transitions between sibling layouts.
- FR-5. CI runs the browser walk on the candidate revision. Never build Primary locally.
  Enumerate every `app/[locale]/(student)/**/page.tsx` in both apps, including level, settings, dynamic and optional routes.
  Use isolated seeded student accounts and valid fixture IDs. Record expected redirects and destination-specific visible text before implementation.
  Visit each case directly and through navigation where links exist, in every locale. Capture browser and server translation errors.
  Require the expected final URL and localized content. Reject login pages, unexpected redirects, raw keys, errors, skips or incomplete matrices.
  Record the CI link, revision, route, fixture, locale and outcome in `walk.md`. Missing CI evidence blocks acceptance.

## Measurement and targets

Use test-time provider props, not source file sizes. Import real catalogues and production maps. Capture every server-to-client messages object before client merging.
For implicit inheritance resolve the actual request messages. Compare captured props with independent expected selections.
Compute `Buffer.byteLength(JSON.stringify(messages), "utf8")` and `gzipSync(JSON.stringify(messages), {level: 9}).length` with `node:zlib`.
Report each boundary and sum all transmitted objects per route, including duplicates and empty objects. Measure the original single root the same way.
Pin Node and zlib versions across runs. Reject missing, duplicate or unexpected rows and empty inventories. No Next build supplies these figures.

- T-1. Reading `student/dashboard` and `student/lesson/[articleId]` must each decrease in raw and gzip bytes for `en` and `th`.
- T-2. Primary `student/home` and `student/lesson/[id]` must each decrease in both metrics for every locale.
- T-3. No localized route may exceed its own baseline in either metric. No student route may retain the full effective catalogue without demonstrated need.

## Acceptance criteria

Run commands from the repository root. Set `T=measure/tracks/reading_mem_i18n_namespaces_20260918`. Phase 1 creates the measurement and inventory commands.

- AC-1. `node "$T/inventory.mjs" --check` exits zero only for complete FR-3 coverage in both apps after integration.
- AC-2. `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces` passes FR-2 through FR-4 and Reading mutations.
- AC-3. `pnpm --dir apps/primary-advantage exec vitest run i18n-namespaces` passes FR-2 through FR-4 and Primary mutations.
- AC-4. `node "$T/measure.mjs" --compare "$T/baseline.md"` exits zero only when T-1 through T-3 hold. Save results in `after.md`.
- AC-5. `node "$T/walk.mjs" --ci` exits zero only for the complete FR-5 matrix at the candidate SHA.
- AC-6. `git diff --name-only "$START"..HEAD` lists only allowed files. `START` is the implementation start in `baseline.md`.
  `git diff --exit-code "$START"..HEAD -- apps/reading-advantage/locales apps/primary-advantage/messages '**/package.json' pnpm-lock.yaml` exits zero.
  Compare each app's `pnpm test` and `pnpm check-types` results with Phase 1. Accept no new failure.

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

Pending independent review by another model family.
