# Specification: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Type: chore (classic). App: `apps/reading-advantage` only.

## Overview

Source: the 2026-09-18 "Read + Primary Advantage Student Routes" memory audit, item 5 (client bundles; findings C1, C5, C6, C17-C22). The audit is not in the repository and it is three months old. The PM board check of 2026-12-13 started this card. Every item below was re-derived from the current code on 2026-12-13 (`master` at `73e8dfc68`). The C-numbers cannot be mapped one by one, because the audit text is not available. The board line is the anchor: next/dynamic per lesson phase and the four phase-10 games; lazy recharts on the dashboard; swap MUI Rating and lodash imports on student paths; add a bundle analyzer baseline.

The goal: a student who opens a lesson or the dashboard downloads less JavaScript up front. Behavior does not change. Containers, deploy files, and runtime limits do not change.

## Verified items (2026-12-13)

Method: a grep for each import, then a static import closure from every `page.tsx` and `layout.tsx` under `app/[locale]/(student)`. The closure follows static and `import()` imports. A file counts as "on a student path" only when a closure reaches it.

### Kept (6 items)

| ID | Finding | Evidence (file:line) |
|----|---------|----------------------|
| LB-1 | All 14 lesson phases load in one client bundle. `LessonProgressBar` imports the whole `phases` barrel and renders one phase at a time through a `switch`. No phase uses `next/dynamic`. | `components/lesson/lesson-progress-bar.tsx:13-28` (imports), `:436-565` (`getPhaseComponent` switch); barrel `components/lesson/phases/index.ts:2-15`; entry `components/lesson/lesson-card.tsx:5,82`; route `app/[locale]/(student)/student/lesson/[articleId]/page.tsx` |
| LB-2 | Phase 10 imports four games statically. Three games pull `react-konva`, one pulls `konva`. All four pull `framer-motion`. The games render only after a click. | `components/lesson/phases/phase10-vocabulary-matching.tsx:24-27` (imports), `:280,:290,:299,:309` (render); `components/games/vocabulary/dragon-flight/DragonFlightGame.tsx:10-11` (`konva`, `react-konva`); `components/games/vocabulary/rune-match/RuneMatchGame.tsx:18` and `components/games/vocabulary/wizard-vs-zombie/WizardZombieGame.tsx:17` (`react-konva`). Only the lesson route reaches these files among the student routes. |
| LB-3 | `recharts` loads with the student dashboard and the reports page. One widget uses it. | `components/dashboard/student-xp-velocity.tsx:8-15` (import), `:111-161` (chart); imported at `components/dashboard/student-dashboard-content.tsx:5`, rendered at `:82`; routes `student/dashboard` and `student/reports` (both through `components/dashboard/student-dashboard-view.tsx`) |
| LB-4 | MUI `Rating` imports use the barrel form `@mui/material` in four files, and the subpath form in one file. `rating-popup.tsx` also imports `Stack` from the barrel. | barrel: `components/lesson/practics/lesson-saq.tsx:25` (use `:506`), `components/rating-popup.tsx:4` (use `:283,:295,:323`), `components/article-showcase-card.tsx:4` (use `:124`), `components/stories-showcase-card.tsx:4` (use `:94`); subpath already: `components/questions/sa-question-card.tsx:36` (use `:684,:753`). Student routes: `lesson`, `read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`. |
| LB-5 | `lodash` is imported for two native one-liners on student paths. | `components/lesson/phases/phase4-vocabulary-collection.tsx:25` (use `:176-177`: `filter`, `includes`); `components/manage-tab.tsx:44` (use `:110`: `filter`; route `student/sentences`); `components/vocabulary/tab-manage.tsx:35` (use `:108`: `filter`; route `student/vocabulary`) |
| LB-6 | An unused `lodash` import sits in the English catalogue. The `assign` binding has no use in the file. | `locales/en.ts:2` |

### Dropped (code no longer has the item, or the item is off a student path)

| Item | Reason |
|------|--------|
| lodash in `components/lesson/lesson-vocabulary-flash-card.tsx:14`, `components/lesson/lesson-sentense-flash-card.tsx:13`, `components/flash-card.tsx:14` | No student `page.tsx` or `layout.tsx` closure reaches these files. Other files import only a type from them. |
| lodash in `components/lesson/lesson-vocabulary-collection.tsx:22` | No file imports this component. It is dead code, and dead code is out of scope. |
| lodash in `components/teacher/create-new-student.tsx:16` | Teacher route, not a student path. |
| lodash in `app/api/v1/licenses/[id]/route.ts:10` | Server API route, not a student path. |
| recharts in `components/dashboard/{activity-charts,user-xpoverall-chart,user-reading-chart,user-activity-chart,classroom-xp-chart,modern-active-users,teacher-effectiveness}.tsx`, `components/system/*`, `components/admin/*`, `components/pie-chart.tsx`, `components/line-chart.tsx` | Teacher, admin, and system routes. No student closure reaches them. |
| `react-gauge-chart` on the dashboard | Already lazy: `components/dashboard/user-level-indicator.tsx:13` uses `next/dynamic` with `ssr: false`. |
| lodash in `components/word-list.tsx` | Already removed. `__test__/component-dedup-part-b.test.ts:175` guards it. |

### Observed, handed to other tracks (not changed here)

- `locales/en.ts:1` and `locales/th.ts:1` import the teacher assignments page (`@/app/[locale]/(teacher)/teacher/assignments/page`) and `locales/en.ts:3` imports `next`. None of the three is used. This belongs to the catalogue work of `reading_mem_i18n_namespaces_20260918`. The PM can route it. This track removes only the unused `lodash` line (LB-6).

## Measurement method (decided 2026-12-13)

- `next` is 16.5.1 (`node_modules/next/package.json`). Its `next build` route table has no "First Load JS" column. A grep for `First Load JS` in `node_modules/next/dist/build/utils.js` and `index.js` returns 0 matches. So the measure of record is a small script, not the route table.
- The script is `measure-route-js.mjs`. Until Task 1.3 it lives in this track folder; Task 1.3 copies it to `apps/reading-advantage/scripts/measure-route-js.mjs`. It evaluates `.next/server/app/[locale]/(student)/<route>/page_client-reference-manifest.js` in an empty `vm` context (production manifests build `entryJSFiles` with helper calls, so the text is not JSON) and reads `rootMainFiles` of `build-manifest.json`. For each named route it prints the chunk count, the raw bytes, the gzip bytes (level 9), and a marker hit count per chunk set. Markers: `Konva`, `MuiRating`, `__lodash_hash_undefined__`, `recharts-wrapper`. The script adds no dependency.
- Command of record (two steps, one label): `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-<label> && pnpm build'`, then `node <script> apps/reading-advantage/.next/bundle-<label>`. The folder `.next/` is git-ignored, so the build output stays out of the tree. The exact strings go into `baseline.md` and `after.md`. The baseline folder `.next/bundle-baseline` stays on disk, so the Task 1.3 port can reproduce the baseline numbers byte for byte.
- Routes measured: `student/lesson/[articleId]` (the only page that imports the four games), `student/dashboard`, and `student/reports` (it shares the dashboard widget). Also measured: `student/read/[articleId]`, `student/read`, `student/stories`, `student/sentences`, `student/vocabulary`. These carry the `Rating` and `lodash` swaps.
- Bundle analyzer: `@next/bundle-analyzer` is NOT a dependency of the app today (no match in `apps/reading-advantage/package.json` or `pnpm-lock.yaml`). The board line asks for a bundle analyzer baseline, so Phase 1 adds it as a `devDependency` of `apps/reading-advantage` behind the env flag `ANALYZE=true` in `next.config.ts`. The lockfile `pnpm-lock.yaml` changes. The analyzer supports webpack only, and the production build uses Turbopack. So the analyzer is a visual aid (`ANALYZE=true next build --webpack`), and the numbers of record come from the script. If the webpack build fails, Phase 1 records the error and the track continues on the script alone. `next experimental-analyze` (a built-in Turbopack analyzer, no dependency) is the fallback aid.

## Functional Requirements

### FR-1: Lazy lesson phases (LB-1)

Replace the static phase imports in `lesson-progress-bar.tsx` with `next/dynamic` components. Put the dynamic wrappers in one new file, `components/lesson/phases/lazy-phases.ts`. Keep `phases/index.ts` as it is. Each dynamic component has a `loading` fallback that renders a skeleton of the phase card, never an empty hole. Phase 1 stays server-rendered (default `ssr: true`), because it shows first. Phases 2 to 14 keep `ssr: true`, because they use no browser API at module scope; they render only after a transition. The `phaseLoading` state in `LessonProgressBar` stays as it is.

### FR-2: Lazy phase-10 games (LB-2)

In `phase10-vocabulary-matching.tsx`, replace the four static game imports with `next/dynamic` and `ssr: false`. The code already uses `document.body` through `createPortal`, and the games render only after a click, so `ssr: false` changes no output. Each game has a `loading` fallback that shows the existing dark game panel with a spinner. The `GameId` flow, `useGameStore`, and `handleGameComplete` stay as they are.

### FR-3: Lazy dashboard chart (LB-3)

Move the `recharts` chart body of `student-xp-velocity.tsx` into a new file, `components/dashboard/student-xp-velocity-chart.tsx`. Load it with `next/dynamic` and `ssr: false` (the chart uses `ResponsiveContainer`, which needs the browser). The fallback keeps the 200 px chart height so the card does not jump. The widget shell, the KPI cards, and the trend text stay in `student-xp-velocity.tsx`.

### FR-4: MUI Rating subpath imports (LB-4)

Replace `import { Rating } from "@mui/material"` with `import Rating from "@mui/material/Rating"` in `lesson-saq.tsx`, `rating-popup.tsx`, `article-showcase-card.tsx`, and `stories-showcase-card.tsx`. In `rating-popup.tsx`, import `Stack` from `@mui/material/Stack`. The `Rating` props and the `sx` styles do not change. `Rating` stays eager: it is a small control, and a lazy load would add a visible flash.

### FR-5: Remove lodash from student paths (LB-5, LB-6)

Replace `filter(list, fn)` with `list.filter(fn)` and `includes(list, x)` with `list?.includes(x)` in `phase4-vocabulary-collection.tsx`, `manage-tab.tsx`, and `tab-manage.tsx`. Keep the null behavior: lodash `filter(undefined, fn)` returns `[]`, so the native form uses `(list ?? []).filter(fn)`. Delete the unused `lodash` import in `locales/en.ts`. The `lodash` entry stays in `package.json`, because the dropped items still use it.

### FR-6: Measurement record

Task 1.1 writes `baseline.md` before any code change. Task 4.1 writes `after.md` with the same command. Both files hold the command, the commit, the date, and the table of bytes per route.

## Non-Functional Requirements

- NFR-1: One program, one app. This track changes `apps/reading-advantage` and `measure/` only. It changes no shared package and no other app.
- NFR-2: No behavior change. The lazy components keep a `loading` fallback.
- NFR-3: One new `devDependency` (`@next/bundle-analyzer`), declared in FR-6 scope and in `## Measurement method`. No other new dependency. The lockfile changes in that one task only.
- NFR-4: No change to `Dockerfile`, `cloudbuild*.yaml`, `next.config.ts` output settings, or runtime limits. The `next.config.ts` edit is only the analyzer wrapper behind `ANALYZE=true`.
- NFR-5: Hashing policy of `AGENTS.md`: no new hash or checksum field in any artifact.

## Acceptance Criteria

- AC-1 (baseline): `measure/tracks/reading_mem_lazy_bundles_20260918/baseline.md` exists before the first code change of Phase 2. It holds the command of record, the commit sha, and the raw and gzip initial JS bytes for each route in `## Measurement method`.
- AC-2 (per item, Red then Green): Each of LB-1 to LB-6 has a Jest test under `apps/reading-advantage/__tests__/lazy-bundles/` that fails before the change and passes after it. The tests are: (a) a static import test with a regex over the source: `lesson-progress-bar.tsx` has no static import from `./phases` and no import of a `phaseN-*` file; `phase10-vocabulary-matching.tsx` has no static import of the four game files; `student-dashboard-content.tsx` and `student-xp-velocity.tsx` have no static `recharts` import; no student-path file in LB-4 has `from "@mui/material"` as a bare barrel import; no file in LB-5 and LB-6 has `from "lodash"`; (b) a render test per lazy component with `next/dynamic` mocked, which proves the fallback renders first and the component renders after load.
- AC-3 (after): `after.md` holds the same command, the new commit sha, and the new bytes. The target below holds.
- AC-4 (no behavior change): the full `apps/reading-advantage` Jest suite shows no new failing suite against the count that Task 1.2 records. The new tests pass. `pnpm --filter reading-advantage check-types` shows no new error against the count that Task 1.2 records.
- AC-5 (no empty hole): a render test proves that each lazy component shows a fallback with visible content (text, skeleton, or spinner) in the loading state.
- AC-6 (scope): `git diff --stat <start>..HEAD` lists files only under `apps/reading-advantage/` and `measure/`, plus `pnpm-lock.yaml` for the analyzer devDependency.

## Target (set by Task 1.5 from the baseline; Green must meet it)

Set on 2026-12-13 from `baseline.md` (initial gzip JS bytes; baseline lesson 615,730 and dashboard 446,409). Task 1.5 may adjust it only with a written reason.

- T-1 Lesson route `student/lesson/[articleId]`: the `Konva` marker count in the initial chunk set is 0 (baseline 1), the `__lodash_hash_undefined__` count is 0 (baseline 1), and the initial gzip bytes fall by at least 80,000 (13%). Basis: the baseline chunk that holds `konva` and `react-konva` is 145,417 gzip bytes and also holds other lesson code; the phases 2 to 14 leave the initial set too.
- T-2 Dashboard `student/dashboard` and `student/reports`: the `recharts-wrapper` count is 0 (baseline 1), and the initial gzip bytes fall by at least 60,000 (13%). Basis: the baseline chunk that holds `recharts` is 73,368 gzip bytes.
- T-3 Rating routes (`read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`) and `sentences`, `vocabulary`: no increase of initial gzip bytes. No number is promised, because Next already optimizes `@mui/material` barrel imports and the baseline shows no separate Rating chunk. `read` and `stories` keep a recorded delta only.
- T-4 Every other measured route: no increase.
- If T-1 or T-2 fails, `after.md` records the measured bytes and the cause. The PM decides to accept or extend. The Phase 4 review checks `after.md` against T-1 to T-4.

## Risks

- R-1 SSR and hydration: `ssr: false` only for the four games and the chart. A mismatch between server HTML and the first client render must not occur. Phase 1 of the lesson stays server-rendered. The render tests cover the fallback state.
- R-2 Flash of fallback: a phase chunk loads on the first transition, so the student can see the skeleton for a short time. The existing `phaseLoading` transition hides most of it. The fallback skeleton has the same height class as the phase card. Phase 2 has a manual check on a throttled network.
- R-3 Game asset preloading: the games load sprite sheets and audio at mount. A lazy chunk delays that start by one chunk fetch. The game start screens already wait for assets, so the first frame is not affected. Task 2.5 confirms that no game reads an asset at module scope.
- R-4 Test environment: Jest runs under `jsdom` with `next/jest`. `next/dynamic` needs a mock (the repo already mocks it in `components/apk/StudentCartridgeHost.test.tsx:48`).
- R-5 Turbopack chunking: Turbopack may merge a lazy chunk into a shared chunk. The measure of record, not the code diff, decides success.
- R-6 Dirty tree: other streams have uncommitted files (`next-env.d.ts`, `packages/advantage-play-kit-3d`). Stage exact paths only.

## Out of Scope

- i18n namespace split and the catalogue imports (`reading_mem_i18n_namespaces_20260918`).
- Sprite resize (`reading_mem_sprites_20260918`).
- Query bounds (`reading_mem_query_bounds_20260918`).
- Runtime and container limits, deploy path, `cloudbuild.yaml:63` (`reading_mem_runtime_limits_20260918`).
- Shared package barrels (`reading_mem_shared_barrels_20260918`).
- `primary-advantage` and every shared package.
- Teacher, admin, and system chart code.
- Dead code removal (`lesson-vocabulary-collection.tsx`).
