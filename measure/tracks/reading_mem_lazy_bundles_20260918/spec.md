# Specification: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Type: chore (classic). App: `apps/reading-advantage` only.

## Overview

Source: the 2026-09-18 "Read + Primary Advantage Student Routes" memory audit, item 5 (client bundles; findings C1, C5, C6, C17-C22). The audit is not in the repository and it is three months old. The PM board check of 2026-12-13 started this card. The author re-derived every item below from the current code on 2026-12-13. The C-numbers cannot be mapped one by one, because the audit text is not available.

The board line is the anchor. It asks for four things. First, next/dynamic for each lesson phase and the four phase-10 games. Second, lazy recharts on the dashboard. Third, a swap of MUI Rating and lodash imports on student paths. Fourth, a bundle analyzer baseline.

The goal: a student who opens a lesson or the dashboard downloads less JavaScript up front. Behavior does not change. Containers, deploy files, and runtime limits do not change.

Success is a smaller initial JavaScript bundle per route, measured in gzip bytes. Success is not a smaller heap. The title says "Memory" because the audit item has that name. A heap check needs a browser and is outside this track.

The commits of record are in `baseline.md`. The spec does not repeat them.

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

- `phaseLoading` starts `true` (`lesson-progress-bar.tsx:76`). The server render and the first client render show only the skeleton (`:618-628`). The skeleton replaces the phase area only. The header and the sidebar still render. No phase renders on the server.
- A 100 ms timer starts the state fetch (`:128-130`). The fetch calls `setCurrentPhase(validPhase)` (`:102`). `validPhase` is any value from 1 to 14, so a student can resume at any phase.
- Each phase therefore mounts after the state fetch. A lazy chunk fetch that starts at mount adds a second wait after the fetch. This is a waterfall.
- `phaseLoading` becomes `false` in the same batch as `setCurrentPhase` (`:244-247`, `:342-345`). So `phaseLoading` does not hide a `next/dynamic` fallback.
- The `ssr` option of `next/dynamic` has no effect on the 14 phases, because no phase renders on the server.
- The saved phase: `GET /api/v1/lesson/<user>` returns the first phase whose status is 1 (`server/controllers/lesson-controller.ts:50-54`). The first `POST` for a new lesson inserts phase 1 as done and phase 2 with status 0 (`:121-143`). So `GET` then returns phase 1, not phase 2. A `PUT` for phase N sets phase N+1 to status 1 (`:231-233`), and then `GET` returns N+1.

## Measurement method (decided 2026-12-13)

- `next` is 16.5.1 (`node_modules/next/package.json`). Its `next build` route table has no "First Load JS" column. The text `First Load JS` appears 0 times in `node_modules/next/dist/build`. So the measure of record is a small script, not the route table.
- The script is `measure-route-js.mjs`. Until Task 1.3 it lives in this track folder. Task 1.3 runs `git mv` to `apps/reading-advantage/scripts/measure-route-js.mjs`.
- The script evaluates the manifest `.next/<label>/server/app/[locale]/(student)/<route>/page_client-reference-manifest.js` in an empty `vm` context. Production manifests build `entryJSFiles` with helper calls, so the text is not JSON. The script reads `rootMainFiles` of `build-manifest.json`. For each route it prints the chunk count, the raw bytes, the gzip bytes (level 9), and a marker hit count per chunk set. The script adds no dependency.
- Incomplete input is an error. The script exits 1 for any of these errors:
  - a missing manifest;
  - a manifest without `entryJSFiles`;
  - an empty `rootMainFiles` list;
  - a chunk file that cannot be read.

  All nine routes must be present. The script never prints an empty result for a missing input.
- Route markers: `Konva`, `MuiRating`, `__lodash_hash_undefined__`, `recharts-wrapper`.
- Per-unit markers: the script holds one unique string for each of the 14 phases and each of the four games (`PHASE_MARKERS`, `GAME_MARKERS`). Each string is unique in the app source and occurs in one chunk of the baseline build. Phases 7, 8, 9, and 11 are thin wrappers, so their marker comes from the component that the phase renders. All 18 markers sit in one chunk in the baseline build. So the markers prove that a unit left the initial set. They do not prove one chunk for each unit.
- Script modes: `--lazy` prints, for each unit marker, the chunk count in the lesson initial set and in the whole build. `--assert-lazy` does the same and exits 1 when a marker is in the initial set or in no chunk. `--marker-chunks` prints the bytes of each chunk that holds a route marker. `--diff <dist>` prints the byte difference per route. The difference is `<dist>` minus the first folder, so a positive number means growth.
- Labels: a label is a full folder name, for example `bundle-baseline`, `bundle-baseline-2`, `bundle-phase2`, `bundle-phase3`, `bundle-after`, and `bundle-after-2`. The build folder is `.next/<label>`. A command never adds a `bundle-` prefix to a label.
- Command of record, plain form (run from the repository root):

  ```bash
  cd apps/reading-advantage && export NEXT_DIST_DIR=.next/<label> && pnpm build
  node scripts/measure-route-js.mjs .next/<label>
  node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/<label>
  ```

  Command of record, heavy-lock form of the PM host: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/<label> && pnpm build'`. Before Task 1.3 the measure step is `node ../../measure/tracks/reading_mem_lazy_bundles_20260918/measure-route-js.mjs .next/<label>`. The folder `.next/` is git-ignored. The exact strings go into `baseline.md` and `after.md`.
- A failed build is a failed task. The task stays open and records the exact error. A count from the source cannot prove gzip savings, so the track has no fallback measure.
- Build output size: each build folder holds about 1.9 GB. Each build with `NEXT_DIST_DIR` rewrites the git-ignored `next-env.d.ts` of the app to import `./.next/<label>/types/*.d.ts`. The `check-types` result depends on that folder. So Task 1.2 and Task 3.5 run `check-types` before any build folder is deleted. Task 4.5 deletes `.next/bundle-*`, and then regenerates the default types with `pnpm exec next typegen`.
- Routes measured: `student/lesson/[articleId]` (the only page that imports the four games), `student/dashboard`, and `student/reports` (it shares the dashboard widget). Also measured: `student/read/[articleId]`, `student/read`, `student/stories`, `student/stories/[storyId]/[chapterNumber]`, `student/sentences`, and `student/vocabulary`.
- Noise floor (measured 2026-12-13): two builds of the same tree differ by 0 raw bytes on every route. They differ by 0 or 1 gzip byte per route. The whole build holds 214 chunks with equal raw sizes. Three chunks differ by 1 or 2 gzip bytes. See `baseline.md` for the table. The noise floor is 1 gzip byte per route. Task 4.2 measures the noise floor of the after build again, with a second build (T-4).
- Bundle analyzer: the track adds no dependency. `next analyze` is built into Next 16.5.1 and works with Turbopack. Task 1.4 runs `next analyze --output --snapshot baseline` and records the output folder in `baseline.md`. The analyzer is a visual aid. The numbers of record come from the script. If the analyzer fails, Task 1.4 records the error and the track continues on the script alone.

## Functional Requirements

### FR-1: Lazy lesson phases (LB-1)

1. Add `components/lesson/phases/phase-skeleton.tsx`. It exports `PhaseSkeleton`, the skeleton markup of `lesson-progress-bar.tsx:619-628`, with `data-testid="phase-skeleton"`. `lesson-progress-bar.tsx` renders `PhaseSkeleton` in that place, so the output does not change.
2. Add `components/lesson/phases/lazy-phases.tsx`. It exports:
   - `PHASE_LOADERS`: a map from phase number (1 to 14) to a loader function. Each loader is `() => import("./phaseN-<name>")`.
   - `LazyPhase1` to `LazyPhase14`: `next/dynamic(PHASE_LOADERS[n], { loading: PhaseSkeleton, ssr: false })`. All 14 share one `PhaseSkeleton`. The skeleton does not claim the height of a phase card, because the 14 phases differ in height.
   - `prefetchPhase(n)`: calls `PHASE_LOADERS[n]()` and returns its promise. The promise rejects when the chunk fails. An `n` outside 1 to 14 resolves at once and loads nothing.
   - `tryPrefetchPhase(n)`: calls `prefetchPhase(n)` and returns a promise that never rejects. It logs a failure with `console.error` and resolves `false`. It resolves `true` on success.
3. Every new export has a JSDoc comment (AGENTS.md).
4. `lesson-progress-bar.tsx` replaces the 14 static imports with `LazyPhaseN` and keeps the `switch`. It renders `PhaseSkeleton` in the place of the old skeleton. It adds `data-testid="lesson-phase-area"` to the phase area (`<div className="xl:col-span-3">`, `:617`). `phases/index.ts` stays as it is, and no file imports it (AC-2).
5. Phase 1 decision: Phase 1 is lazy. It is not a static import. Reason: no phase renders before the state fetch ends, so Phase 1 is not part of the first paint. The bar calls `tryPrefetchPhase(1)` at mount, in parallel with the 100 ms timer and the state fetch. This hides the chunk fetch.
6. Rejection policy. Every call site uses `tryPrefetchPhase`. No call site uses `prefetchPhase` directly, so no prefetch promise can reject. A prefetch that fails early cannot reach an `await`. The rules:
   - A background call ignores the result: `void tryPrefetchPhase(n)`. A failure here has no visible effect.
   - `startLesson`, `nextPhase`, and `previousPhase` start `tryPrefetchPhase(target)` at their start, in parallel with the fade and the save request. They await it only after the save request returns `ok`. They then call `setCurrentPhase(target)` whether the prefetch result is `true` or `false`.
   - A save request that fails in `startLesson`, `nextPhase`, or `previousPhase` keeps today's behavior: the phase does not change.
   - `skipPhase` keeps today's behavior: it calls `setCurrentPhase(Phase + 1)` before its `PUT`, and the destination stays if the `PUT` fails. It calls `void tryPrefetchPhase(Phase + 1)` and does not await it.
   - A successful save is never undone. The old phase never stays visible after a successful save.
   - If the prefetch failed, the lazy component loads again at render and rejects. The render failure reaches `PhaseLoadBoundary` (item 9).
7. Resume decision: after the state fetch returns `validPhase`, the bar awaits `tryPrefetchPhase(validPhase)` before `setCurrentPhase`. The existing skeleton stays the only loading state. The `PhaseSkeleton` fallback of `next/dynamic` is a safety net.
8. Transition decision: `startLesson`, `nextPhase`, `previousPhase`, and `skipPhase` follow the rules of item 6. After a phase mounts, an effect calls `void tryPrefetchPhase(currentPhase + 1)`. At phase 14 the call resolves at once. So the next chunk is in memory before the student finishes the phase.
9. Chunk-load failure (R-7): add `components/lesson/phases/phase-load-boundary.tsx`, a React error boundary around the phase content of the bar.
   - When a child throws, it shows the text "Something went wrong" and a button "Reload lesson". The text follows `lesson/[articleId]/error.tsx`, which is English only.
   - The button calls the prop `onReload`. The default `onReload` is `() => window.location.reload()`.
   - A reload resumes at the phase that `GET /api/v1/lesson` returns (see `## Current lesson render path`). After a first `POST` that phase is phase 1.

### FR-2: Lazy phase-10 games (LB-2)

In `phase10-vocabulary-matching.tsx`, replace the four static game imports with `next/dynamic` and `ssr: false`. The four games are `WizardZombieGame`, `RuneMatchGame`, `DragonFlightGame`, and `GameContainer`. Each loader selects the named export, for example `import("...").then((m) => m.WizardZombieGame)`. A loader returns a component, not a module with `default`.

The code already uses `document.body` through `createPortal`, and the games render only after a click. So `ssr: false` changes no output. The portal stays in the React tree of the phase, so a game that fails to load reaches `PhaseLoadBoundary`.

Each game has a `loading` fallback: a local `GameLoadingPanel` with `data-testid="game-loading"`. It shows the dark game panel (`bg-slate-950`) and a spinner element with the class `animate-spin`. The `GameId` flow, `useGameStore`, and `handleGameComplete` stay as they are.

### FR-3: Lazy dashboard chart (LB-3)

Move the `recharts` chart body (`student-xp-velocity.tsx:111-161`) into a new file, `components/dashboard/student-xp-velocity-chart.tsx`. It exports `XpVelocityChart` as a default export. Props: `data: { period: string; value: number; label: string }[]` and `unitLabel: string`. The widget passes `chartData` and `t("units.xpPerDay")`. The chart file holds the `ResponsiveContainer` and the tooltip. The `Card` and `CardContent` stay in the widget. The widget loads the chart with `next/dynamic` and `ssr: false`, because `ResponsiveContainer` needs the browser.

The fallback is a block with `data-testid="xp-chart-fallback"` and a height of 200 px (the `height` style). It holds one `Skeleton` (`components/ui/skeleton.tsx`, class `animate-pulse`) that fills the block. So the card does not jump, and the block is not blank. The widget shell, the KPI cards, the empty branch (`:59-72`), the loading branch (`:79`), and the trend text stay in `student-xp-velocity.tsx`. Add a JSDoc comment to the new export.

### FR-4: MUI Rating subpath imports (LB-4, hygiene)

Replace `import { Rating } from "@mui/material"` with `import Rating from "@mui/material/Rating"` in `lesson-saq.tsx`, `rating-popup.tsx`, `article-showcase-card.tsx`, and `stories-showcase-card.tsx`. In `rating-popup.tsx`, import `Stack` from `@mui/material/Stack`. The `Rating` props and the `sx` styles do not change. `Rating` stays eager: it is a small control, and a lazy load would add a visible flash.

The existing test `__test__/rating-popup-local-state.test.tsx` mocks the `@mui/material` barrel (lines 25-38). Task 3.3 edits that mock to `@mui/material/Rating` and `@mui/material/Stack` with `__esModule: true` and `default`. Every assertion stays. Jest resolves the subpath and the internal import of the barrel to one module ID. So the edited test is green before and after the source change. It is not a Red test. The Red test for LB-4 is the static test `lb4-lb6-static-imports.test.ts`.

### FR-5: Remove lodash from student paths (LB-5, LB-6, hygiene)

Replace `filter(list, fn)` with `(list ?? []).filter(fn)` in `phase4-vocabulary-collection.tsx`, `manage-tab.tsx`, and `tab-manage.tsx`. Replace `includes(list, x)` with `(list ?? []).includes(x)` in `phase4-vocabulary-collection.tsx`, the only file that uses `includes`. Lodash returns `[]` for `filter(undefined, fn)` and `false` for `includes(undefined, x)`. The optional form `list?.includes(x)` returns `undefined`, so the track does not use it.

Type the `item` parameter of the native callbacks with a local type that adds the field the predicate reads: `Sentence & { update_score?: boolean }` in `manage-tab.tsx` (`:110`) and `Vocabulary & { update_score?: boolean }` in `tab-manage.tsx` (`:108`). The data comes from `res.json()` and has type `any`, so an untyped native callback fails under strict mode. The type `Sentence` or `Vocabulary` alone fails too, because both predicates read `item.update_score` (`manage-tab.tsx:115`, `tab-manage.tsx:113`).

Type probe, run on 2026-12-14 with the app `tsc` through heavy-run on scratch copies of the two files under `/tmp/opencode/lb-probe/`. The probe compiled four variants of the two files: the original lodash code (`orig`), an untyped callback (`A`), the plain type (`B`), and the local type above (`C`). It also compiled `phase4-vocabulary-collection.tsx` with the native forms (`P1`) and without them (`P0`).

| Variant | Diagnostics |
|---|---|
| `orig` (lodash) | 0 |
| `A` untyped callback | 2: `TS7006` in each file |
| `B` plain `Sentence` and `Vocabulary` | 2: `TS2339` (`update_score` does not exist) in each file |
| `C` local type with `update_score?: boolean` | 0 in both files, so zero new diagnostics |
| `P0` phase 4 with lodash | 0 |
| `P1` phase 4 with `(wordList ?? []).filter(...)` and `(data?.items ?? []).includes(...)` | 0, so zero new diagnostics |

Delete the unused `lodash` import in `locales/en.ts`. The `lodash` entry stays in `package.json`, because the dropped items still use it. The type check must show no new diagnostic (AC-4).

### FR-6: Measurement record

Task 1.1 writes `baseline.md` before any code change. Task 4.2 writes `after.md` with the same command. Both files hold the command, the commit, the date, the table of bytes per route, and the noise floor.

## Non-Functional Requirements

- NFR-1: One program, one app. This track changes `apps/reading-advantage` and `measure/` only. It changes no shared package and no other app.
- NFR-2: No behavior change. The lazy components keep a `loading` fallback. A phase or game that fails to load shows the error boundary of FR-1 and does not stay blank.
- NFR-3: No new dependency, no `package.json` change, and no `pnpm-lock.yaml` change.
- NFR-4: No change to `Dockerfile`, `cloudbuild*.yaml`, `next.config.ts`, or runtime limits.
- NFR-5: Hashing policy of `AGENTS.md`: no new hash or checksum field in any artifact. `baseline.md` and `after.md` record marker names, not chunk file names.

## Acceptance Criteria

- AC-1 (baseline): `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md` exists before the first code change of Phase 2. It holds the command of record, the commits, the raw and gzip initial JS bytes for each route in `## Measurement method`, and the noise floor.
- AC-2 (per item, Red then Green): Each of LB-1 to LB-6 has a Jest test under `apps/reading-advantage/__tests__/lazy-bundles/` that fails before the change and passes after it. The eleven test files are named in `test-strategy.md`. The tests are:
  - (a) Static tests over the source text of named files. For example, `lesson-progress-bar.tsx` has no static import of `./phases` and of any `phaseN-*` file.
  - (b) One closure scan test.
    - It reads every `.ts` and `.tsx` file under `app` and `components`, without comments and without test files.
    - It follows value imports only. It ignores `import type` and type-only specifiers. It resolves `@/` aliases and relative paths.
    - No static value edge reaches a phase file, a game file, or the chart file from any file other than the allowed owner. Each owner has the dynamic edges that the design requires. The widget file has no `recharts` edge.
    - The rules S1 to S5 are in `test-strategy.md`. The test grows by task: S1 and S3 in Task 2.1, S2 in Task 2.2, S4 in Task 2.5, and S5 in Task 3.1.
  - (c) Render tests with the real `next/dynamic`. Only the phase, game, and chart modules are stubs. Each test proves the fallback first and the right component after load. Each game stub and the chart stub has its own marker, so a swap fails.
  - (d) A loader identity test. Each of the 14 loaders resolves to the module of its own phase file.
  - (e) Render tests of `LessonProgressBar` with `fetch` mocked and the prefetch promise under test control. They prove the prefetch order for mount, resume, start, next, back, skip, and lookahead. They prove that a rejected prefetch does not leave the old phase visible after a successful save. This holds when the prefetch rejects before the save settles and when it rejects after. They prove that `skipPhase` shows its destination before its `PUT` and keeps it when the `PUT` fails. They prove that the phase area has `data-testid="lesson-phase-area"`.
  - (f) A boundary test. A phase that rejects (a `React.lazy` stub in the bar) shows the boundary text and the reload button. The button calls `onReload`.
  - (g) A render test of the real `XPVelocityWidget` in three states: empty, loading, and data.
- AC-3 (after): `after.md` holds the same command, the new commit, and the new bytes. The target below holds. `node scripts/measure-route-js.mjs .next/bundle-after --assert-lazy` exits 0. The script test proves that incomplete input fails (Task 1.3).
- AC-4 (no behavior change): the full `apps/reading-advantage` Jest suite shows no suite and no test that fails now and did not fail at the baseline. `pnpm --filter reading-advantage check-types` shows no diagnostic that the baseline did not show. The comparison uses the failing suite paths, the failing test names, and the diagnostic identities (file, code, and message without line numbers), not only counts. Each command's exit status is recorded before any count. The new tests pass. The measure script test is the only new test outside `__tests__/lazy-bundles/`.
- AC-5 (no empty hole): a render test proves that each lazy component shows a fallback with visible content in the loading state. The `PhaseSkeleton` holds `animate-pulse` blocks. The `GameLoadingPanel` holds an `animate-spin` spinner. The chart fallback has a height of 200 px and holds a `Skeleton`. A fallback that is an empty element fails.
- AC-6 (scope): `git diff --stat <start>..HEAD` lists files only under `apps/reading-advantage/` and `measure/`. `<start>` is the commit that Task 1.2 records as the implementation start.
- AC-7 (runtime):
  - Task 3.8 writes `scripts/lazy-bundles-runtime-check.mjs` and runs it once on the build `bundle-phase3`.
  - Task 4.4 runs it again against `next start` of the after build, with the demo database of `test-strategy.md` section 11. Task 4.4 writes no code.
  - The script exits 0. Each of the 14 phases shows its own heading inside the phase area. Each of the four games shows its own ready element. In both cases the loading fallback is gone. The boundary and a blank view fail the check.
  - The script proves the recovery of a failed chunk load in a saved lesson and in a fresh lesson. A fresh lesson has no progress row. The Start button sends the first `POST`, and `GET` then returns phase 1.
  - The Phase 4 manual verification adds a visual look under a throttled network. That look is not a gate.

### AC to test index

| AC | Test files and measurements (all under `apps/reading-advantage/` unless noted) |
|---|---|
| AC-1 | `baseline.md` (Tasks 1.1 and 1.3) |
| AC-2 | the eleven files in `__tests__/lazy-bundles/` (`test-strategy.md` section 2) |
| AC-3 | `scripts/measure-route-js.mjs --assert-lazy`, `__tests__/scripts/measure-route-js.test.ts`, `after.md` |
| AC-4 | full Jest suite, `check-types`, `baseline-failures.md`; existing suites `__test__/audio-highlight-correctness.test.tsx`, `__tests__/host-proof-game-client.test.tsx`, `__tests__/qa-lesson-page/*`, `components/games/**/*.test.tsx` |
| AC-5 | `lb1-lazy-phases.test.tsx`, `lb2-phase10-games.test.tsx`, `lb2-dynamic-options.test.tsx`, `lb3-xp-velocity-chart.test.tsx` |
| AC-6 | `git diff --stat <start>..HEAD` (Task 4.3) |
| AC-7 | `scripts/lazy-bundles-runtime-check.mjs` (Tasks 3.8 and 4.4) |

## Target (set by Task 1.5 from the baseline; Green must meet it)

Set on 2026-12-13 from `baseline.md` (initial gzip JS bytes; baseline lesson 615,730 and dashboard 446,409). Task 1.5 may adjust it only with a written reason.

- T-1 Lesson route `student/lesson/[articleId]`: the `Konva` count in the initial chunk set is 0 (baseline 1). The `__lodash_hash_undefined__` count is 0 (baseline 1). This count reaches 0 through LB-1 alone. The 14 phase markers and the four game markers have initial count 0 and whole-build count 1 or more. `--assert-lazy` exits 0. The baseline initial count is 1 for each. The initial gzip bytes fall by at least 80,000 (13%). Basis: the baseline chunk that holds `Konva` and `react-konva` is 146,158 gzip bytes. The lesson needs about 55% of that chunk. The phases 2 to 14 leave the initial set too.
- T-2 Dashboard `student/dashboard` and `student/reports`: the `recharts-wrapper` count is 0 (baseline 1). The initial gzip bytes fall by at least 60,000 (13%). Basis: the baseline chunk that holds `recharts` is 73,558 gzip bytes. The target needs about 82% of that chunk, so this target has less margin.
- T-3 Six routes: `read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`, `sentences`, and `vocabulary`. Each route has an initial gzip increase of at most 1 byte, the noise floor of `baseline.md`. LB-4 to LB-6 earn no credit here. This target only guards against a regression.
- Growth limit: one gzip byte is the only acceptance limit. It holds at every gate (Tasks 2.8, 3.6, and 4.2).
  - At Task 2.8 it also holds for `dashboard` and `reports`, because T-2 is not due yet.
  - A route that grows by more than 1 byte fails, and no cause makes it pass.
  - `after.md` records the chunk-level cause of each failure. The PM decides to accept or extend.
- T-4 Second diff (report only): Task 4.2 builds the final tree twice (`bundle-after` and `bundle-after-2`). `after.md` records the `--diff` between the two builds and the cause of any difference above 1 byte. This record is information for the PM. It does not change the growth limit.
- Informational, no pass or fail: the number of chunks that hold the `__lodash_hash_undefined__` marker (baseline 4) and the chunk list of `MuiRating` (baseline 3). `after.md` records both.
- If T-1, T-2, or T-3 fails, `after.md` records the measured bytes and the cause. The PM decides to accept or extend. The Phase 4 review checks `after.md` against T-1 to T-4.

## Risks

- R-1 SSR and hydration: no phase renders on the server (see `## Current lesson render path`). So `ssr: false` changes no server output for the phases. The games and the chart use `ssr: false` too. The render tests cover the fallback state and the loaded state.
- R-2 Flash of fallback: the prefetch of FR-1 (mount, resume, transition, next phase) makes the `PhaseSkeleton` fallback rare. The fallback can still show after a `skipPhase` call or a slow network. The Phase 4 manual verification looks at this on a throttled network.
- R-3 Game asset preloading: the games load sprite sheets and audio at mount. A lazy chunk delays that start by one chunk fetch. The game start screens already wait for assets, so the first frame is not affected. Task 2.7 confirms that no game reads an asset at module scope.
- R-4 Test environment: Jest runs under `jsdom` with `next/jest`. In Jest, `next/dynamic` loads `shared/lib/dynamic`, the Pages Router version. A rejected loader keeps the loading component there. It does not throw to an error boundary. The App Router version does throw.
  - So the boundary test does not use `next/dynamic`. It uses a `React.lazy` stub (AC-2 f). Task 1.6 proves this with a spike.
  - If a real `next/dynamic` component does not render in Jest, the test files keep their names and assertions. The recording mock of `next/dynamic` then replaces the real component. The mock calls each loader in `resolveAll()` and accepts a component or a module with `default`. Task 1.6 records the reason.
- R-5 Turbopack chunking: Turbopack may merge a lazy chunk into a shared chunk. The measure of record, not the code diff, decides success.
- R-6 Dirty tree: other streams have uncommitted files (`next-env.d.ts`, `packages/advantage-play-kit-3d`). Stage exact paths only.
- R-7 Chunk-load failure and deploy skew. Today all 14 phases are in the tab. After this track, a phase change can fetch a chunk. A deploy during a lesson removes old chunk files, and a network drop rejects the loader. A lesson lasts many minutes, so both can happen.
  - Effect: React caches a rejected lazy result. The "Try again" button of `lesson/[articleId]/error.tsx` throws the same error until a full reload.
  - Mitigation: the next chunk is prefetched while the student works (FR-1 item 8). A boundary around the phase content shows a reload button (FR-1 item 9).
  - Recovery: it is the phase that `GET` returns. That phase can be the phase before the one that failed. After the first `POST` of a new lesson it is phase 1.
  - Accepted behavior: the student can lose input that the phase has not saved yet.
  - Tests: AC-2 (e) and (f) test the rejection policy and the boundary. A reload cannot run in `jsdom` (`location.reload` is not writable), so the runtime script tests the real reload.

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

Three reviews ran. Round 1 of 2026-12-13 used `measure/runs/reading_mem_lazy_bundles_20260918/spec-review-2457c90.json`, with finding ids F1 to F17. Round 2 used `spec-review-820459e.json`, with ids SR2-1 to SR2-17. Round 3 used `spec-review-6e03b1f.json`, with ids SR3-1 to SR3-11. The F numbers of round 1 stay, and F18 to F31 are new. File and line numbers below are for `spec.md`, `plan.md` (plan), and `test-strategy.md` (strategy) at the commit of this revision.

### Round 4

| Finding | Status | Where |
|---|---|---|
| SR4-1 / F32 (Blocker) | applied | strategy section 11: `resetLesson()` and the `POST` rule (`:219-222`), cases R3, R4, R5 with one request sequence per step (`:261-282`). R4 sends no setup `POST`: it deletes the row, checks `GET` = 1, and lets Start send the first `POST`. R3 and R5 click no Start, so each has one setup `POST` only. The script counts lesson `POST` requests per context. Also spec:188-194 (AC-7) and plan:104 (Task 3.8) |
| SR4-2 / F33 | applied | strategy section 11 selector table, game card row: `getByRole("heading", { level: 3, name: <title>, exact: true })` (`phase10-vocabulary-matching.tsx:494-495` for the `h3`, `:463` for the card `onClick`, `:472-474` for the overlay above the image); used in R2 and R5 |
| SR4-3 / F17 (Nit) | applied | spec:65-72 (the four errors listed separately) |

### Round 3

| Finding | Status | Where |
|---|---|---|
| SR3-1 / F29 (Blocker) | applied | plan:41-69 (Tasks 2.1 to 2.6 re-split so that each Red group has exactly one following Green task); strategy section 7 (rules S1 to S5 with their tasks, `:131-152`); strategy section 13 (task dependency check, `:280`); spec:174-179 (AC-2 b) |
| SR3-2 / F22 (Blocker) | applied | spec:138-154 (FR-5 types `Sentence & { update_score?: boolean }` and `Vocabulary & { update_score?: boolean }`, with the type probe table: variants `orig` 0, `A` 2 TS7006, `B` 2 TS2339, `C` 0, phase 4 `P1` 0); plan:92-95 (Task 3.4) |
| SR3-3 / F1 (Blocker) | applied | spec:188-194 (AC-7); strategy section 11 selector table (`:223`) and cases R1, R2 (`:243-252`); the new test id `lesson-phase-area` is added in plan:56-59 (Task 2.4) and asserted in plan:47-51 (Task 2.2) |
| SR3-4 / F10 | applied | strategy section 11: isolation check (`:253`), route rule (`:257`), cases R3 to R5 (`:261-282`) |
| SR3-5 / F18 | applied | spec:104-111 (FR-1 item 6, unchanged-phase rule limited to start, next, back; skip rule); strategy section 3 (raw `prefetchPhase` and safe wrapper in the mock) and section 2 (bar cases, early rejection with a good and a failed save); strategy section 6 (m8, m12) |
| SR3-6 / F6 | applied | strategy section 6 (m11 caught by S5 alone); strategy section 7 (known edges, no assertion of the original game imports); strategy section 10 (Red rule with allowed passing cases) and section 13 (one failing assertion for each Red group) |
| SR3-7 / F24 | applied | spec:213-219 (T-3, growth limit of one gzip byte, T-4 as a report only); plan:70-75 (Task 2.8 includes `dashboard` and `reports`); plan:115-122 (Task 4.2) |
| SR3-8 / F25 | applied | plan:103-110 (Task 3.8 writes and runs the script before Task 4.1); plan:123-128 (Task 4.4 is execution only and ends with the check of `after.md`); plan:129-135 (Task 4.5 cleanup, Task 4.6 closeout after cleanup); spec:188 (AC-7) |
| SR3-9 / F30 | applied | strategy section 11 steps 3, 8, 9, and 10 (`:189-214`): both database URLs bound, `MIGRATION_CEILING_TAG` cleared, step 10 run from `apps/reading-advantage`, scoped SQL for R1 and R4 |
| SR3-10 / F31 (Nit) | applied | spec:195-205 (AC to test index); plan:56-59 (Task 2.4 names `__test__/audio-highlight-correctness.test.tsx`) and plan:65-68 (Task 2.6 names `__tests__/host-proof-game-client.test.tsx`) |
| SR3-11 / F17 (Nit) | applied | spec:65 and spec:214 (list form), FR-2 split into three paragraphs (spec:118-126), R-4 and R-7 split into lists (spec:227-238). Paragraphs that no finding named were not rewritten. |

### Rounds 1 and 2

| Finding | Status | Where |
|---|---|---|
| F1 (Blocker, round 1) | applied | AC-2 (c) to (f), FR-1 items 6 and 9, AC-7, `measure-route-js.mjs` `--assert-lazy`, strategy section 11 |
| F2 | applied, closed in round 1 | `## Current lesson render path`, FR-1 items 5 and 7 |
| F3 | applied, closed in round 1 | NFR-3, NFR-4, Task 1.4 |
| F4 | applied, closed in round 1 | Task 1.6, `test-support/lazy-bundles/` |
| F5 | applied, closed by SR2-3 | FR-4, Task 3.3 |
| F6 | applied, finished by SR2-4, SR2-5, SR2-7, SR2-8, SR3-6 | strategy sections 2, 3, 6 |
| F7 | applied, finished by SR2-5 and SR3-1 | AC-2 (b), strategy section 7 |
| F8 | applied, closed in round 1 | `### Kept` note, T-1, T-3 |
| F9 | applied, closed in round 1 | FR-1 items 1 to 3, FR-3 |
| F10 | applied, finished by SR2-2, SR2-6, SR2-7, SR3-4 | R-7, FR-1 items 6 and 9, AC-7 |
| F11 | applied, closed in round 1 | `baseline.md` `## Noise floor`, T-3, T-4 |
| F12 | applied, closed in round 1 | Task 3.1, AC-2 (g) |
| F13 | applied, closed in round 1 | Tasks 2.8 and 3.6 |
| F14 | applied, closed in round 1 | AC-2 (b), the Dropped table |
| F15 | applied, closed in round 1 | Task 4.3, `<start>` in AC-6 |
| F16 | applied, closed in round 1 | `## Measurement method` (git mv, plain form, typegen), Task 4.5 |
| F17 (Nit) | applied, finished by SR2-16 and SR3-11 | Overview, `## Current lesson render path`, `baseline.md` `## Conditions` |
| SR2-1 / F1 (Blocker) | applied, finished by SR3-3, SR3-8, SR3-9 | AC-7, strategy section 11, Tasks 3.8, 4.4, 4.5 |
| SR2-2 / F18 (Blocker) | applied, finished by SR3-5 | FR-1 items 2 and 6 to 8, AC-2 (e), mutations m8 and m12 |
| SR2-3 / F5 | applied | FR-4, Task 3.3, mutation m5 |
| SR2-4 / F6 | applied | R-4, AC-2 (c) and (d), strategy section 3 (`resolveAll` rule) |
| SR2-5 / F7 | applied | AC-2 (b), strategy section 7 |
| SR2-6 / F10 | applied, finished by SR3-4 | FR-1 item 9, `## Current lesson render path`, R-7, runtime cases R3 and R4 |
| SR2-7 / F19 | applied | R-4, AC-2 (f), Task 1.6, `onReload` prop, runtime reload check |
| SR2-8 / F20 | applied, finished by SR3-1 | Tasks 2.1 and 2.2, strategy section 3, Task 2.5 extends the options suite |
| SR2-9 / F21 | applied | strategy section 2 (`lb2-phase10-games`), Task 2.5 |
| SR2-10 / F22 | applied, finished by SR3-2 | FR-5, `lb5-lodash-parity`, Task 3.3 |
| SR2-11 / F23 | applied | `## Measurement method`, `measure-route-js.mjs`, Task 1.3 |
| SR2-12 / F24 | applied, finished by SR3-7 | `## Measurement method` (labels, diff direction), T-3, T-4, growth limit, Tasks 2.8, 3.6, 4.2 |
| SR2-13 / F25 | applied, finished by SR3-8 | Phase 4 order, strategy sections 8 and 9 |
| SR2-14 / F26 | applied | AC-4, Task 1.2, strategy section 1 |
| SR2-15 / F27 | applied | FR-3, AC-5, strategy section 2 (`lb3-xp-velocity-chart`) |
| SR2-16 / F17 | applied | Overview, `## Current lesson render path`, `baseline.md` `## Conditions` |
| SR2-17 / F28 | applied | AC-2 (eleven files), Task 2.5 says "extend" |
