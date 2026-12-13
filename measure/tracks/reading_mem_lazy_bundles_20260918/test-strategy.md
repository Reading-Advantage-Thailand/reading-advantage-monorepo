# Test strategy: Memory — Lazy Lesson Bundles

> **Track:** `reading_mem_lazy_bundles_20260918` · **Spec:** [spec.md](./spec.md) · **Plan:** [plan.md](./plan.md)
> **Written:** 2026-12-13. Chore track, classic spec. App: `apps/reading-advantage`.
> **No hash, no checksum, no manifest.** The track adds none (AGENTS.md, Hashing and Provenance Policy). Git commit identity is the only provenance. The measure script reads byte sizes only.

## 1. Rules

- Every test and build command runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. A wrapper stop is not a test result.
- The app test runner is Jest (`apps/reading-advantage/jest.config.ts`, `testEnvironment: "jsdom"`, `next/jest`). The board text names Vitest, but this app uses Jest. New tests live in `apps/reading-advantage/__tests__/lazy-bundles/*.test.ts(x)`.
- Inner loops run only the new test files, for example `pnpm --filter reading-advantage exec jest __tests__/lazy-bundles`. Gates run the full app suite.
- No dev server. No push. No deploy. No container change.

## 2. Evidence classes

| Class | What it proves | Item |
|-------|----------------|------|
| Static source test | A named file does not import a named module statically. A regex over the source text. | LB-1 to LB-6 |
| Render test (dynamic mocked) | The fallback shows first and the component shows after load. `next/dynamic` is mocked as in `components/apk/StudentCartridgeHost.test.tsx:48`. | LB-1, LB-2, LB-3 |
| Behavior test | A native replacement returns what lodash returned for `undefined`, `[]`, and normal lists. | LB-5 |
| Measurement | Initial JS bytes per route from the build, by one command, before and after. | all |
| Manual check | What a student sees while a chunk loads, on a throttled network. | R-2 |

A static test proves the import graph of a source file. It does not prove the bytes. The bytes come from the measurement only. A pass note names the evidence class (A5).

## 3. Per item

### LB-1 Lazy lesson phases

- Static (Red before, Green after):
  - `lesson-progress-bar.tsx` has no `from "./phases"` and no `from "./phases/phase`.
  - `lesson-progress-bar.tsx` imports `./phases/lazy-phases`.
  - `lazy-phases.ts` has 14 `dynamic(` calls and no static import of a `phaseN-` file.
- Render (dynamic mocked to a controllable loader): for each of the 14 phases, the `loading` fallback renders non-empty content first (AC-5); after the loader resolves, the phase renders.
- Existing tests that must stay green: `__tests__/qa-lesson-page/*`, `__test__/audio-highlight-correctness.test.tsx`.

### LB-2 Lazy phase-10 games

- Static: `phase10-vocabulary-matching.tsx` has no static import of the four game paths. It has four `dynamic(` calls with `ssr: false`.
- Render: click a game card; the loading panel shows; after load the game stub shows; `handleGameComplete` still fires through the stub's `onComplete`.
- Existing tests that must stay green: `components/games/**/*.test.tsx`, `__tests__/host-proof-game-client.test.tsx`.

### LB-3 Lazy dashboard chart

- Static: `student-dashboard-content.tsx` and `student-xp-velocity.tsx` have no `from "recharts"`. `student-xp-velocity-chart.tsx` has it. `student-xp-velocity.tsx` uses `dynamic(` with `ssr: false`.
- Render: the fallback holds a 200 px box; the empty-data and loading branches render as before.
- Existing test that must stay green: `__test__/broken-ux-behavior.test.tsx`.

### LB-4 MUI Rating subpath

- Static: the four files have `from "@mui/material/Rating"` and no `from "@mui/material"` bare barrel. `rating-popup.tsx` has `from "@mui/material/Stack"`.
- Existing test that must stay green: `__test__/rating-popup-local-state.test.tsx`.

### LB-5 and LB-6 lodash

- Static: no `from "lodash"` in `phase4-vocabulary-collection.tsx`, `manage-tab.tsx`, `vocabulary/tab-manage.tsx`, `locales/en.ts`.
- Behavior: for `undefined`, `[]`, and a list, `(list ?? []).filter(fn)` and `list?.includes(x)` match the lodash result that the code used.

## 4. Anti-pattern defence (`measure/anti-patterns.md`)

- A4 vacuous pass: every static test first asserts that the source file exists and holds a non-empty import list, then asserts the absence. A missing file fails the test.
- A5 false claim: a test name states only what the regex proves ("has no static import of X"), never "is lazy".
- A7 over-broad filter: the import regex matches `import ... from "<module>"` and `export ... from "<module>"` at line start. It ignores comments and strings in a second pass test with a fixture that holds a commented-out import (the helper strips comments first, and the fixture proves it).
- Red must be real: before each Green task, run the new test file and record the failing test names. A test that passes before the change is wrong and gets fixed.

## 5. Measurement protocol

- One command of record (see `spec.md`, `## Measurement method`). Same command in `baseline.md` and `after.md`.
- The measure script has a Jest test over a fixture `page_client-reference-manifest.js` and a fixture `build-manifest.json`. The test proves the chunk union and the byte sums on the fixture. It proves nothing about the real build.
- The build output folder is set with `NEXT_DIST_DIR` so the measurement does not touch the `.next` folder of another stream.
- A build failure for a reason outside this track (missing env, database) is recorded with its exact error, and the track falls back to the route list from a static count, with the fallback named in `baseline.md`.

## 6. Gates

- Phase gate: new tests green, full app Jest suite shows no new failing suite against the Task 1.2 count, `check-types` shows no new error against the Task 1.2 count.
- Final gate: `after.md` meets the target in `spec.md`; the Phase 4 manual check is recorded.

## 7. Known limits

- Static tests do not prove that Turbopack emits a separate chunk. The measurement proves that (R-5).
- The render tests mock `next/dynamic`. They do not prove real chunk loading. The manual check on a throttled network covers that.
