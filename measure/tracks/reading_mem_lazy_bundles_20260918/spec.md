# Specification: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Type: chore (classic). App: `apps/reading-advantage` only.

## Overview

Source: the 2026-09-18 "Read + Primary Advantage Student Routes" memory audit, item 5 (client bundles; findings C1, C5, C6, C17-C22). The audit is not in the repository and it is three months old. The PM board check of 2026-12-13 started this card. The author re-derived every item below from the current code on 2026-12-13. The C-numbers cannot be mapped one by one, because the audit text is not available. The board line is the anchor: next/dynamic per lesson phase and the four phase-10 games; lazy recharts on the dashboard; swap MUI Rating and lodash imports on student paths; add a bundle analyzer baseline.

The goal: a student who opens a lesson or the dashboard downloads less JavaScript up front. Behavior does not change. Containers, deploy files, and runtime limits do not change.

Success is a smaller initial JavaScript bundle per route, measured in gzip bytes. Success is not a smaller heap. The title says "Memory" because the audit item has that name. A heap check needs a browser and is outside this track.

The commit of record for the code is in `baseline.md`. The spec does not repeat it.

## Verified items (2026-12-13)

Method: a grep for each import, then a static import closure from every `page.tsx` and `layout.tsx` under `app/[locale]/(student)`. The closure follows static and `import()` imports. A file counts as "on a student path" only when a closure reaches it.

### Kept (6 items)

| ID | Finding | Evidence (file:line) |
|----|---------|----------------------|
| LB-1 | All 14 lesson phases load in one client bundle. `LessonProgressBar` imports the whole `phases` barrel and renders one phase at a time through a `switch`. No phase uses `next/dynamic`. | `components/lesson/lesson-progress-bar.tsx:13-28` (imports), `:435-569` (`getPhaseComponent` switch); barrel `components/lesson/phases/index.ts:2-15`; entry `components/lesson/lesson-card.tsx:5,82`; route `app/[locale]/(student)/student/lesson/[articleId]/page.tsx` |
| LB-2 | Phase 10 imports four games statically: `WizardZombieGame`, `RuneMatchGame`, `DragonFlightGame`, and `GameContainer` (Magic Defense). `DragonFlightGame` pulls `konva` and `react-konva`. `RuneMatchGame` and `WizardZombieGame` pull `react-konva`. Three of the four pull `framer-motion`. A game renders only after a click. | `components/lesson/phases/phase10-vocabulary-matching.tsx:24-27` (imports), `:277-312` (render); `components/games/vocabulary/dragon-flight/DragonFlightGame.tsx:10-11`; `components/games/vocabulary/rune-match/RuneMatchGame.tsx:18`; `components/games/vocabulary/wizard-vs-zombie/WizardZombieGame.tsx:17`; `components/games/game/GameContainer.tsx` (imports `GameEngine`). Only the lesson route reaches these files among the student routes. |
| LB-3 | `recharts` loads with the student dashboard and the reports page. One widget uses it. | `components/dashboard/student-xp-velocity.tsx:8-15` (import), `:111-161` (chart); imported at `components/dashboard/student-dashboard-content.tsx:5`, rendered at `:82`; routes `student/dashboard` and `student/reports` (both through `components/dashboard/student-dashboard-view.tsx`) |
| LB-4 | Hygiene item. MUI `Rating` imports use the barrel form `@mui/material` in four files, and the subpath form in one file. `rating-popup.tsx` also imports `Stack` from the barrel. | barrel: `components/lesson/practics/lesson-saq.tsx:25` (use `:506`), `components/rating-popup.tsx:4` (use `:283,:295,:323`), `components/article-showcase-card.tsx:4` (use `:124`), `components/stories-showcase-card.tsx:4` (use `:94`); subpath already: `components/questions/sa-question-card.tsx:36` (use `:684,:753`). Student routes: `lesson`, `read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`. |
| LB-5 | Hygiene item. `lodash` is imported for two native one-liners on student paths. | `components/lesson/phases/phase4-vocabulary-collection.tsx:25` (use `:176-177`: `filter`, `includes`); `components/manage-tab.tsx:44` (use `:110`: `filter`; route `student/sentences`); `components/vocabulary/tab-manage.tsx:35` (use `:108`: `filter`; route `student/vocabulary`) |
| LB-6 | Hygiene item. An unused `lodash` import sits in the English catalogue. The `assign` binding has no use in the file. | `locales/en.ts:2` |

LB-4 to LB-6 are owner-requested hygiene. Next 16.5.1 already rewrites these imports: `@mui/material` is in its default `optimizePackageImports` list, and `lodash` is in `modularizeImports` (`node_modules/next/dist/server/config.js:1036-1062`). So the initial-JS metric of this track cannot show an effect for them. Their acceptance is a static test (AC-2). No byte target counts them. After LB-1, `phase4-vocabulary-collection.tsx` sits in a lazy chunk, so the lodash marker count of the lesson initial set reaches 0 through LB-1 alone. `manage-tab.tsx` and `tab-manage.tsx` are already loaded with `next/dynamic`. `locales/en.ts` is reached only from the server closure.

### Dropped (code no longer has the item, or the item is off a student path)

| Item | Reason |
|------|--------|
| lodash in `components/lesson/lesson-vocabulary-flash-card.tsx:14`, `components/lesson/lesson-sentense-flash-card.tsx:13`, `components/flash-card.tsx:14` | No student `page.tsx` or `layout.tsx` closure reaches these files. Other files import only a type from them. |
| lodash in `components/lesson/lesson-vocabulary-collection.tsx:22` | No file imports this component. It is dead code, and dead code is out of scope. |
| lodash in `components/teacher/create-new-student.tsx:16` | Teacher route, not a student path. |
| lodash in `app/api/v1/licenses/[id]/route.ts:10` | Server API route, not a student path. |
| recharts in `components/dashboard/{activity-charts,user-xpoverall-chart,user-reading-chart,user-activity-chart,classroom-xp-chart,modern-active-users,teacher-effectiveness}.tsx`, `components/system/*`, `components/admin/*`, `components/pie-chart.tsx`, `components/line-chart.tsx` | Teacher, admin, and system routes. No student closure reaches them. |
| recharts in `components/ui/chart.tsx` and `components/classroom-xp-chart-per-students.tsx` | The closure of the student routes does not reach them. Only teacher and admin chart files import `components/ui/chart.tsx`. |
| `react-gauge-chart` on the dashboard | Already lazy: `components/dashboard/user-level-indicator.tsx:13` uses `next/dynamic` with `ssr: false`. |
| lodash in `components/word-list.tsx` | Already removed. `__test__/component-dedup-part-b.test.ts:175` guards it. |

### Observed, handed to other tracks (not changed here)

- `locales/en.ts:1` and `locales/th.ts:1` import the teacher assignments page (`@/app/[locale]/(teacher)/teacher/assignments/page`). `locales/en.ts:3` imports `next`. None of the three is used. This belongs to the catalogue work of `reading_mem_i18n_namespaces_20260918`. The PM can route it. This track removes only the unused `lodash` line (LB-6).

## Current lesson render path (facts for FR-1)

- `phaseLoading` starts `true` (`lesson-progress-bar.tsx:76`). The server render and the first client render show only the skeleton (`:618-628`). No phase renders on the server.
- A 100 ms timer starts the state fetch (`:128-130`). The fetch calls `setCurrentPhase(validPhase)` (`:102`). `validPhase` is any value from 1 to 14, so a student can resume at any phase.
- Each phase therefore mounts after the state fetch. A lazy chunk fetch that starts at mount adds a second wait after the fetch. This is a waterfall.
- `phaseLoading` becomes `false` in the same batch as `setCurrentPhase` (`:244-247`, `:342-345`). So `phaseLoading` does not hide a `next/dynamic` fallback.
- The `ssr` option of `next/dynamic` has no effect on the 14 phases, because no phase renders on the server.

## Measurement method (decided 2026-12-13)

- `next` is 16.5.1 (`node_modules/next/package.json`). Its `next build` route table has no "First Load JS" column. The text `First Load JS` appears 0 times in `node_modules/next/dist/build`. So the measure of record is a small script, not the route table.
- The script is `measure-route-js.mjs`. Until Task 1.3 it lives in this track folder. Task 1.3 runs `git mv` to `apps/reading-advantage/scripts/measure-route-js.mjs`. The script evaluates `.next/<label>/server/app/[locale]/(student)/<route>/page_client-reference-manifest.js` in an empty `vm` context. Production manifests build `entryJSFiles` with helper calls, so the text is not JSON. The script reads `rootMainFiles` of `build-manifest.json`. For each named route it prints the chunk count, the raw bytes, the gzip bytes (level 9), and a marker hit count per chunk set. The script adds no dependency.
- Route markers: `Konva`, `MuiRating`, `__lodash_hash_undefined__`, `recharts-wrapper`.
- Per-unit markers: the script holds one unique string for each of the 14 phases and each of the four games (`PHASE_MARKERS`, `GAME_MARKERS`). Each string is unique in the app source and occurs in one chunk of the baseline build. Phases 7, 8, 9, and 11 are thin wrappers, so their marker comes from the component that the phase renders.
- Script modes: `--lazy` prints, for each unit marker, the chunk count in the lesson initial set and in the whole build. `--assert-lazy` does the same and exits 1 when a marker is in the initial set or in no chunk. `--marker-chunks` prints the bytes of each chunk that holds a route marker. `--diff <dist>` prints the byte difference per route between two builds.
- Command of record, plain form (run from the repository root):

  ```bash
  cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-<label> && pnpm build
  node scripts/measure-route-js.mjs .next/bundle-<label>
  ```

  Command of record, heavy-lock form of the PM host: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-<label> && pnpm build'`. Before Task 1.3 the measure step is `node ../../measure/tracks/reading_mem_lazy_bundles_20260918/measure-route-js.mjs .next/bundle-<label>`. The folder `.next/` is git-ignored. The exact strings go into `baseline.md` and `after.md`.
- Build output size: each build folder holds about 1.9 GB. Each build with `NEXT_DIST_DIR` rewrites the git-ignored `next-env.d.ts` of the app to import `./.next/<label>/types/*.d.ts`. The `check-types` count depends on that folder. So Task 1.2 and Task 3.5 run `check-types` before any build folder is deleted. Task 4.5 deletes `.next/bundle-*`.
- Routes measured: `student/lesson/[articleId]` (the only page that imports the four games), `student/dashboard`, and `student/reports` (it shares the dashboard widget). Also measured: `student/read/[articleId]`, `student/read`, `student/stories`, `student/sentences`, `student/vocabulary`. These carry the `Rating` and `lodash` swaps.
- Noise floor (measured 2026-12-13): two builds of the same tree differ by 0 raw bytes on every route. They differ by 0 or 1 gzip byte per route. The whole build holds 214 chunks with equal raw sizes. Three chunks differ by 1 or 2 gzip bytes. See `baseline.md` for the table. The noise floor is 1 gzip byte per route.
- Bundle analyzer: the track adds no dependency. `next analyze` is built into Next 16.5.1 and works with Turbopack. Task 1.4 runs `next analyze --output --snapshot baseline` and records the output folder in `baseline.md`. The analyzer is a visual aid. The numbers of record come from the script. If the analyzer fails, Task 1.4 records the error and the track continues on the script alone.

## Functional Requirements

### FR-1: Lazy lesson phases (LB-1)

1. Add `components/lesson/phases/phase-skeleton.tsx`. It exports `PhaseSkeleton`, the skeleton markup of `lesson-progress-bar.tsx:619-628`, with `data-testid="phase-skeleton"`. `lesson-progress-bar.tsx` renders `PhaseSkeleton` in that place, so the output does not change.
2. Add `components/lesson/phases/lazy-phases.tsx`. It exports:
   - `PHASE_LOADERS`: a map from phase number (1 to 14) to a loader function. Each loader is `() => import("./phaseN-<name>")`.
   - `LazyPhase1` to `LazyPhase14`: `next/dynamic(PHASE_LOADERS[n], { loading: PhaseSkeleton, ssr: false })`. All 14 share one `PhaseSkeleton`. The skeleton does not claim the height of a phase card, because the 14 phases differ in height.
   - `prefetchPhase(n)`: calls `PHASE_LOADERS[n]()` and returns its promise. The promise rejects when the chunk fails. An `n` outside 1 to 14 resolves at once.
3. Every new export has a JSDoc comment (AGENTS.md).
4. `lesson-progress-bar.tsx` replaces the 14 static imports with `LazyPhaseN` and keeps the `switch`. `phases/index.ts` stays as it is, and no file imports it (AC-2).
5. Phase 1 decision: Phase 1 is lazy. It is not a static import. Reason: no phase renders before the state fetch ends, so Phase 1 is not part of the first paint. The bar calls `prefetchPhase(1)` at mount, in parallel with the 100 ms timer and the state fetch. This hides the chunk fetch.
6. Resume decision: after the state fetch returns `validPhase`, the bar awaits `prefetchPhase(validPhase)` before `setCurrentPhase`. A failed prefetch is logged and does not stop the lesson. The existing skeleton stays the only loading state. The `PhaseSkeleton` fallback of `next/dynamic` is a safety net.
7. Transition decision: `startLesson`, `nextPhase`, `previousPhase`, and `skipPhase` call `prefetchPhase(target)` at the start of the transition. `startLesson`, `nextPhase`, and `previousPhase` await it before `setCurrentPhase`. After a phase mounts, an effect calls `prefetchPhase(currentPhase + 1)` and ignores its result. So the next chunk is in memory before the student finishes the phase.
8. Chunk-load failure (R-7): add `components/lesson/phases/phase-load-boundary.tsx`, a React error boundary around the phase content of the bar. When a child throws, it shows the text "Something went wrong" and a button "Reload lesson". The button calls `window.location.reload()`. The text copy follows `lesson/[articleId]/error.tsx`, which is English only. The server stores the phase, so a reload resumes at the saved phase.

### FR-2: Lazy phase-10 games (LB-2)

In `phase10-vocabulary-matching.tsx`, replace the four static game imports with `next/dynamic` and `ssr: false`. The four games are `WizardZombieGame`, `RuneMatchGame`, `DragonFlightGame`, and `GameContainer`. Each loader selects the named export, for example `import("...").then((m) => m.WizardZombieGame)`. The code already uses `document.body` through `createPortal`, and the games render only after a click, so `ssr: false` changes no output. Each game has a `loading` fallback: a local `GameLoadingPanel` with `data-testid="game-loading"`. It shows the dark game panel (`bg-slate-950`) and a spinner. The `GameId` flow, `useGameStore`, and `handleGameComplete` stay as they are.

### FR-3: Lazy dashboard chart (LB-3)

Move the `recharts` chart body (`student-xp-velocity.tsx:111-161`) into a new file, `components/dashboard/student-xp-velocity-chart.tsx`. It exports `XpVelocityChart` as a default export. Props: `data: { period: string; value: number; label: string }[]` and `unitLabel: string`. The widget passes `chartData` and `t("units.xpPerDay")`. The chart file holds the `ResponsiveContainer` and the tooltip. The `Card` and `CardContent` stay in the widget. The widget loads the chart with `next/dynamic` and `ssr: false`, because `ResponsiveContainer` needs the browser. The fallback is a 200 px box with `data-testid="xp-chart-fallback"`, so the card does not jump. The widget shell, the KPI cards, the empty branch (`:59-72`), the loading branch (`:79`), and the trend text stay in `student-xp-velocity.tsx`. Add a JSDoc comment to the new export.

### FR-4: MUI Rating subpath imports (LB-4, hygiene)

Replace `import { Rating } from "@mui/material"` with `import Rating from "@mui/material/Rating"` in `lesson-saq.tsx`, `rating-popup.tsx`, `article-showcase-card.tsx`, and `stories-showcase-card.tsx`. In `rating-popup.tsx`, import `Stack` from `@mui/material/Stack`. The `Rating` props and the `sx` styles do not change. `Rating` stays eager: it is a small control, and a lazy load would add a visible flash. The existing test `__test__/rating-popup-local-state.test.tsx` mocks the `@mui/material` barrel (lines 25-38). That mock stops applying after this change. Task 3.3 edits the mock to `@mui/material/Rating` and `@mui/material/Stack` with `__esModule: true` and `default`. Every assertion of the test stays.

### FR-5: Remove lodash from student paths (LB-5, LB-6, hygiene)

Replace `filter(list, fn)` with `(list ?? []).filter(fn)` and `includes(list, x)` with `list?.includes(x)` in `phase4-vocabulary-collection.tsx`, `manage-tab.tsx`, and `tab-manage.tsx`. Lodash `filter(undefined, fn)` returns `[]`, so the native form keeps that result. Delete the unused `lodash` import in `locales/en.ts`. The `lodash` entry stays in `package.json`, because the dropped items still use it.

### FR-6: Measurement record

Task 1.1 writes `baseline.md` before any code change. Task 4.1 writes `after.md` with the same command. Both files hold the command, the commit, the date, the table of bytes per route, and the noise floor.

## Non-Functional Requirements

- NFR-1: One program, one app. This track changes `apps/reading-advantage` and `measure/` only. It changes no shared package and no other app.
- NFR-2: No behavior change. The lazy components keep a `loading` fallback. A phase or game that fails to load shows the error boundary of FR-1 and does not stay blank.
- NFR-3: No new dependency, no `package.json` change, and no `pnpm-lock.yaml` change.
- NFR-4: No change to `Dockerfile`, `cloudbuild*.yaml`, `next.config.ts`, or runtime limits.
- NFR-5: Hashing policy of `AGENTS.md`: no new hash or checksum field in any artifact. `baseline.md` and `after.md` record marker names, not chunk file names.

## Acceptance Criteria

- AC-1 (baseline): `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md` exists before the first code change of Phase 2. It holds the command of record, the commit, the raw and gzip initial JS bytes for each route in `## Measurement method`, and the noise floor.
- AC-2 (per item, Red then Green): Each of LB-1 to LB-6 has a Jest test under `apps/reading-advantage/__tests__/lazy-bundles/` that fails before the change and passes after it. Test files are named in `test-strategy.md`. The tests are:
  - (a) Static tests over the source text of named files. For example, `lesson-progress-bar.tsx` has no static import of `./phases` and of any `phaseN-*` file.
  - (b) One closure scan test. It reads every `.ts` and `.tsx` file under `app` and `components`, without comments and without test files. The only importers of a `phaseN-*` file are `lazy-phases.tsx` and `phases/index.ts`. No file imports `phases/index` or the `phases` folder. The only importer of the four game files is `phase10-vocabulary-matching.tsx`. The only importer of `student-xp-velocity-chart` is `student-xp-velocity.tsx`.
  - (c) Render tests with the real `next/dynamic`. Only the phase, game, and chart modules are stubs. Each test proves the fallback first and the right component after load.
  - (d) A loader identity test. Each of the 14 loaders resolves to the module of its own phase file.
  - (e) A render test of `LessonProgressBar` with `fetch` mocked. It proves the prefetch order of FR-1 and the render of the saved phase.
  - (f) A boundary test. A loader that rejects shows the boundary text and the reload button.
  - (g) A render test of the real `XPVelocityWidget` in three states: empty, loading, and data.
- AC-3 (after): `after.md` holds the same command, the new commit, and the new bytes. The target below holds. `node scripts/measure-route-js.mjs .next/bundle-after --assert-lazy` exits 0.
- AC-4 (no behavior change): the full `apps/reading-advantage` Jest suite shows no new failing suite against the count that Task 1.2 records. The new tests pass. `pnpm --filter reading-advantage check-types` shows no new error against the count that Task 1.2 records. The measure script test is the only new test outside `__tests__/lazy-bundles/`.
- AC-5 (no empty hole): a render test proves that each lazy component shows a fallback with visible content in the loading state.
- AC-6 (scope): `git diff --stat <start>..HEAD` lists files only under `apps/reading-advantage/` and `measure/`.
- AC-7 (runtime): Task 4.4 opens the lesson on the build of record, walks the 14 phases, and opens the four games. The task names its command and its account.

## Target (set by Task 1.5 from the baseline; Green must meet it)

Set on 2026-12-13 from `baseline.md` (initial gzip JS bytes; baseline lesson 615,730 and dashboard 446,409). Task 1.5 may adjust it only with a written reason.

- T-1 Lesson route `student/lesson/[articleId]`: the `Konva` count in the initial chunk set is 0 (baseline 1). The `__lodash_hash_undefined__` count is 0 (baseline 1). This count reaches 0 through LB-1 alone. All 14 phase markers and all four game markers have initial count 0 and whole-build count 1 or more (`--assert-lazy` exits 0; baseline 1 for each). The initial gzip bytes fall by at least 80,000 (13%). Basis: the baseline chunk that holds `Konva` and `react-konva` is 146,158 gzip bytes. It also holds other lesson code, and the phases 2 to 14 leave the initial set too.
- T-2 Dashboard `student/dashboard` and `student/reports`: the `recharts-wrapper` count is 0 (baseline 1). The initial gzip bytes fall by at least 60,000 (13%). Basis: the baseline chunk that holds `recharts` is 73,558 gzip bytes.
- T-3 Rating routes (`read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`), `sentences`, and `vocabulary`: no increase of initial gzip bytes beyond the noise floor (1 byte). LB-4 to LB-6 earn no credit here. This target only guards against a regression.
- T-4 Every other measured route: no increase beyond the noise floor (1 byte).
- Growth rule for T-3 and T-4: growth of 2 to 3,000 gzip bytes passes only when `after.md` names the cause at chunk level (for example, a regrouped shared chunk). Growth above 3,000 gzip bytes fails.
- Informational, no pass or fail: the number of chunks that hold the `__lodash_hash_undefined__` marker (baseline 4) and the chunk list of `MuiRating` (baseline 3). `after.md` records both.
- If T-1 or T-2 fails, `after.md` records the measured bytes and the cause. The PM decides to accept or extend. The Phase 4 review checks `after.md` against T-1 to T-4.

## Risks

- R-1 SSR and hydration: no phase renders on the server (see `## Current lesson render path`). So `ssr: false` changes no server output for the phases. The games and the chart use `ssr: false` too. The render tests cover the fallback state and the loaded state.
- R-2 Flash of fallback: the prefetch of FR-1 (mount, resume, transition, next phase) makes the `PhaseSkeleton` fallback rare. The fallback can still show after a `skipPhase` call or a slow network. Task 4.4 checks this on a throttled network.
- R-3 Game asset preloading: the games load sprite sheets and audio at mount. A lazy chunk delays that start by one chunk fetch. The game start screens already wait for assets, so the first frame is not affected. Task 2.5 confirms that no game reads an asset at module scope.
- R-4 Test environment: Jest runs under `jsdom` with `next/jest`. The real `next/dynamic` must render in that environment. Task 1.6 proves this with a spike before any Red test. If the spike fails, the loader identity test (AC-2 d) and a recording mock of `next/dynamic` replace the render tests, and Task 1.6 records the reason.
- R-5 Turbopack chunking: Turbopack may merge a lazy chunk into a shared chunk. The measure of record, not the code diff, decides success.
- R-6 Dirty tree: other streams have uncommitted files (`next-env.d.ts`, `packages/advantage-play-kit-3d`). Stage exact paths only.
- R-7 Chunk-load failure and deploy skew: today all 14 phases are in the tab. After this track, a phase change can fetch a chunk. A lesson lasts many minutes. A deploy during a lesson removes old chunk files, and a network drop rejects the loader. React caches a rejected lazy result, so the "Try again" button of `lesson/[articleId]/error.tsx` throws the same error until a full reload. Mitigations: the next chunk is prefetched while the student works (FR-1 item 7). A boundary around the phase content shows a reload button (FR-1 item 8). A reload resumes at the saved phase. Accepted behavior: the student can lose input that the phase has not saved yet. AC-2 (f) tests the boundary.

## Out of Scope

- i18n namespace split and the catalogue imports (`reading_mem_i18n_namespaces_20260918`).
- Sprite resize (`reading_mem_sprites_20260918`).
- Query bounds (`reading_mem_query_bounds_20260918`).
- Runtime and container limits, deploy path, `cloudbuild.yaml:63` (`reading_mem_runtime_limits_20260918`).
- Shared package barrels (`reading_mem_shared_barrels_20260918`).
- `primary-advantage` and every shared package.
- Teacher, admin, and system chart code.
- Dead code removal (`lesson-vocabulary-collection.tsx`).
- Prefetch of the game chunks on hover. The games show `GameLoadingPanel` after a click.

## Review response

Review of 2026-12-13 (`measure/runs/reading_mem_lazy_bundles_20260918/spec-review-2457c90.json`). One line for each finding.

- F1 (Blocker) applied: AC-2 (c) to (f) and FR-1 item 8 add mock-free render tests, a loader identity test, a `LessonProgressBar` test, and a boundary test. `measure-route-js.mjs` has `--assert-lazy` with one marker per phase and game. AC-7 and Task 4.4 define the runtime check with a command and an account.
- F2 (Major) applied: `## Current lesson render path` states the real facts. FR-1 items 5 to 7 decide: Phase 1 is lazy, and a prefetch hides the chunk fetch. R-1 and R-2 are rewritten.
- F3 (Major) applied: NFR-3 drops the devDependency and the lockfile change. NFR-4 drops the `next.config.ts` edit. Task 1.4 runs `next analyze --output --snapshot baseline`.
- F4 (Major) applied: helpers live in `test-support/lazy-bundles/` (Task 1.6). Jest does not collect that folder.
- F5 (Major) applied: FR-4 and Task 3.3 edit the barrel mock of `rating-popup-local-state.test.tsx` as a Red step.
- F6 (Major) applied: `test-strategy.md` names the test files, the commands, the mock, and the mutations m1 to m11.
- F7 (Major) applied: AC-2 (b) is the closure scan test.
- F8 (Major) applied: LB-4 to LB-6 are hygiene items with a static test only. T-1 uses LB-1 for the lodash count. T-3 earns no credit from them. The lodash and `MuiRating` chunk counts are informational.
- F9 (Major) applied: the file is `lazy-phases.tsx`. FR-1 item 1 extracts one `PhaseSkeleton`. FR-3 gives the props and keeps the `Card` in the widget. Every new export has JSDoc.
- F10 (Major) applied: R-7 and FR-1 items 7 and 8 add the failure mode, the mitigation, the accepted behavior, and a test.
- F11 (Major) applied: the noise floor is measured (1 gzip byte per route). T-3 and T-4 say "no increase beyond the noise floor". `baseline.md` holds marker-chunk numbers that the script reproduces.
- F12 (Major) applied: Task 3.1 adds render tests of the real widget in three states. The claim about `broken-ux-behavior.test.tsx` is removed.
- F13 (Nit) applied: Task 2.6 checks T-1 and Task 3.6 checks T-2.
- F14 (Nit) applied: the vacuous `student-dashboard-content.tsx` check is replaced by the closure scan. The Dropped table lists the two recharts files.
- F15 (Nit) applied: Task 4.2 is "Scope check" with a command. `baseline.md` records marker names, not chunk file names.
- F16 (Nit) applied: Task 1.3 uses `git mv`. The plain command form is in `## Measurement method`. `check-types` runs before a build folder is deleted. Task 4.5 deletes `.next/bundle-*`.
- F17 (Nit) applied: the code commit is recorded once, in `baseline.md`. Long sentences are split. The Overview says success is bundle size, not heap size.
