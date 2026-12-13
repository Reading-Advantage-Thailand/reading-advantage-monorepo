# Test strategy: Memory — Lazy Lesson Bundles

> **Track:** `reading_mem_lazy_bundles_20260918` · **Spec:** [spec.md](./spec.md) · **Plan:** [plan.md](./plan.md)
> **Written:** 2026-12-13, revised after spec review rounds 1 and 2. Chore track, classic spec. App: `apps/reading-advantage`.
> **No hash, no checksum, no manifest.** The track adds none (AGENTS.md, Hashing and Provenance Policy). Git commit identity is the only provenance. The measure script reads byte sizes and marker strings only.

## 1. Rules

- Every test and build command runs through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. A wrapper stop is not a test result.
- The app test runner is Jest (`apps/reading-advantage/jest.config.ts`, `testEnvironment: "jsdom"`, `next/jest`). The board text names Vitest, but this app uses Jest.
- `jest.config.ts` sets no `testMatch`. The Jest default collects every file under `__tests__/` and every `*.test.*` file. So helpers live in `test-support/lazy-bundles/`, and Jest does not collect them.
- Inner loops run only the new files, for example `pnpm --filter reading-advantage exec jest __tests__/lazy-bundles`. Gates run the full app suite.
- Full suite command. Run each step as its own command, and keep each exit status:

  ```bash
  pnpm --filter reading-advantage exec jest --json --outputFile=<scratch>/jest.json; echo "jest-exit=$?"
  node -e 'const r=require("<scratch>/jest.json");for(const t of r.testResults){if(t.status==="failed")console.log(t.name)}' | sort > <scratch>/failed-suites.txt
  node -e 'const r=require("<scratch>/jest.json");for(const t of r.testResults)for(const a of t.assertionResults)if(a.status==="failed")console.log(t.name+" :: "+a.fullName)' | sort > <scratch>/failed-tests.txt
  ```

- Type check command. Keep the exit status first, then list the diagnostics:

  ```bash
  pnpm --filter reading-advantage check-types > <scratch>/tsc.log 2>&1; echo "tsc-exit=$?"
  grep 'error TS' <scratch>/tsc.log | sed -E 's/\([0-9]+,[0-9]+\)//' | sort > <scratch>/tsc-ids.txt
  ```

  A diagnostic identity is the file, the code, and the message without line and column. A compiler crash (exit not 0 and no `error TS` line) is a failure, not a count of zero.
- Task 1.2 stores the two baseline lists and the exit statuses in `measure/tracks/reading_mem_lazy_bundles_20260918/baseline-failures.md`. A later gate lists the identities that are in its output and not in the baseline file. Any such identity is a new failure. A baseline failure that disappears is recorded, and it does not hide a new one.
- Run `check-types` before any `.next/bundle-*` folder is deleted, because `next-env.d.ts` points to the last build folder.
- No dev server in a Red or Green loop. Task 4.4 starts one `next start` of the after build and stops it in Task 4.6. No push. No deploy. No container change in the repository.

## 2. Test files

All paths are under `apps/reading-advantage/`. The first eleven rows are in `__tests__/lazy-bundles/`.

| File | Item | What it proves |
|------|------|----------------|
| `lb1-static-imports.test.ts` | LB-1, LB-2 | `lesson-progress-bar.tsx` has no `from "./phases"` and no `phaseN-` import. It imports `./phases/lazy-phases`. `lazy-phases.tsx` has 14 `dynamic(` calls and no static `phaseN-` import. `phase10-vocabulary-matching.tsx` has no static import of the four game files. |
| `lb1-loader-identity.test.ts` | LB-1 | With the 14 phase modules stubbed, each loader of `PHASE_LOADERS` resolves to the stub of its own phase file. A swap of two loaders fails. `prefetchPhase(0)` and `prefetchPhase(15)` resolve and call no loader. `tryPrefetchPhase` resolves `false` and logs when a loader rejects. It never rejects. |
| `lb1-lazy-phases.test.tsx` | LB-1 | Real `next/dynamic`. Only the 14 phase modules are stubs, and each renders `data-testid="phase-N"`. Each `LazyPhaseN` shows `phase-skeleton` first, with `animate-pulse` content, and `phase-N` after `findByTestId`. The skeleton check runs before the first `await`. |
| `lb1-lesson-progress-bar.test.tsx` | LB-1 | `LessonProgressBar` renders with `fetch`, the timer context, and the locale hooks mocked. The module `lazy-phases` is mocked, and the test controls the prefetch promise. Cases: mount, resume, start, next, back, skip, lookahead, a prefetch result of `false` after a successful save, and a failed save. See section 3. |
| `lb1-phase-load-boundary.test.tsx` | LB-1, R-7 | `PhaseLoadBoundary` with a throwing child shows "Something went wrong" and "Reload lesson". The button calls `onReload`. The bar, with a `React.lazy` phase stub that rejects, shows the boundary and not the old phase. |
| `lb-closure-scan.test.ts` | LB-1 to LB-3 | The importer rules S1 to S5 of section 7. |
| `lb2-phase10-games.test.tsx` | LB-2 | Real `next/dynamic`, four game stubs with distinct `data-testid` values. The `fetch` mock returns five article words, an empty activity history, and a successful completion. After a click on a game card, `game-loading` shows (checked before the first `await`), then the stub of that game and no other. `onComplete` of the stub reaches `handleGameComplete`. |
| `lb2-dynamic-options.test.tsx` | LB-1 to LB-3 | The recording mock of `next/dynamic` shows `ssr: false` and a `loading` function with visible content for the 14 phases, the four games, and the chart. |
| `lb3-xp-velocity-chart.test.tsx` | LB-3 | The real `XPVelocityWidget` in three states: empty, loading, data. The chart module is a stub. In the data state, `xp-chart-fallback` shows first. It has a height of 200 px and holds an element with `animate-pulse`. After load, the chart stub shows. |
| `lb4-lb6-static-imports.test.ts` | LB-4 to LB-6 | No bare `from "@mui/material"` in the four Rating files. `rating-popup.tsx` imports `@mui/material/Stack`. No `from "lodash"` in the four lodash files. |
| `lb5-lodash-parity.test.ts` | LB-5 | The three source files use `(x ?? []).filter(`. `phase4-vocabulary-collection.tsx` uses `(x ?? []).includes(`. The native forms match lodash for `undefined`, `[]`, and a list. |
| `__tests__/scripts/measure-route-js.test.ts` | measurement | `entryChunks`, `routeChunks`, `lazyReport`, `markerChunks`, and `diffRows` on a fixture dist folder. Negative fixtures: a missing manifest, a manifest without `entryJSFiles`, an empty `rootMainFiles`, and a missing chunk file each throw. `--assert-lazy` exits 1 on a fixture where a marker is in the initial set. It proves the sums on the fixture. It proves nothing about a real build. |
| `__test__/rating-popup-local-state.test.tsx` (edited) | LB-4 | Mocks `@mui/material/Rating` and `@mui/material/Stack`. Every assertion stays. The test is green before and after the source change. |

## 3. Mocks and helpers

- `test-support/lazy-bundles/source-helpers.ts`: read a source file, strip comments, match static imports, resolve a specifier to a file, and list the value edges of a file under `app` and `components`. A fixture with a commented-out import proves the comment strip.
- `test-support/lazy-bundles/mock-next-dynamic.tsx`: a mock of `next/dynamic` for `lb2-dynamic-options.test.tsx` only. It records each `options` object. It renders `options.loading()` until the test calls `resolveAll()`. `resolveAll()` calls each recorded loader and renders the result. It accepts a component or a module with `default`, because the four game loaders return components and the 14 phase loaders return modules. The existing mock in `components/apk/StudentCartridgeHost.test.tsx:48` returns a fixed stub and ignores `loading` and `ssr`, so it is not the model.
- The render tests in `lb1-lazy-phases.test.tsx`, `lb2-phase10-games.test.tsx`, and `lb3-xp-velocity-chart.test.tsx` do not mock `next/dynamic`. A swapped loader, a wrong path, or a wrong export fails them. The fallback assertion runs synchronously after the render or the click, before the first `await`, because a stub import can finish in a microtask.
- Collection safety. A test file never reads a module that does not exist yet at the top level. A missing module at collection stops the suite and gives no failing case name. Each test reads such a module inside its test body (`require` or `await import`). A mock of a missing module uses `jest.mock(path, factory, { virtual: true })`. So each Red run lists failing case names.
- Prefetch control in `lb1-lesson-progress-bar.test.tsx`. The mock of `lazy-phases` exports `LazyPhase1` to `LazyPhase14` (stubs or `React.lazy` stubs) and `tryPrefetchPhase` as a `jest.fn`. The test holds each returned promise as a deferred value and resolves it when it chooses. This keeps the prefetch pending apart from the render, so m8 and m12 can fail. The bar test uses fake timers (`advanceTimersByTimeAsync`) for the 100 ms, 200 ms, 50 ms, and 500 ms waits.
- The boundary test does not use `next/dynamic`. In Jest, `next/dynamic` is the Pages Router version (`next/dist/shared/lib/dynamic`). A rejected loader keeps the loading component there. The App Router version throws to the boundary. A `React.lazy` stub that rejects throws in both. `window.location.reload` cannot be replaced in `jsdom`, so the test uses the `onReload` prop. The runtime script tests the real reload.
- Task 1.6 holds a spike with three results: a real `next/dynamic` component renders under this Jest config; a rejected `next/dynamic` loader keeps the loading component; a rejected `React.lazy` reaches an error boundary. If the first result fails, the recording mock replaces the real component, and the test files and assertions stay. Task 1.6 records the reason.

## 4. Evidence classes

| Class | What it proves | Item |
|-------|----------------|------|
| Static source test | A named file does not import a named module statically. A regex over the source text. | LB-1 to LB-6 |
| Closure scan | No other file imports a lazy module with a value edge. | LB-1 to LB-3 |
| Render test, real `next/dynamic` | The fallback shows first and the right component shows after load. | LB-1 to LB-3 |
| Loader identity | Each loader resolves to its own module. | LB-1 |
| Bar test | The order of prefetch, save, and render, and the rejection policy. | LB-1 |
| Boundary test | A rejected phase shows the reload button. | R-7 |
| Behavior test | A native replacement returns what lodash returned. | LB-5 |
| Build marker check | The lazy unit is in no initial chunk of the lesson route and in at least one chunk of the build. `--assert-lazy`. It does not prove one chunk for each unit. | LB-1, LB-2 |
| Measurement | Initial JS bytes per route from the build, by one command, before and after. | all |
| Runtime script | A real browser loads the lazy chunks on the after build, and a failed load recovers. Task 4.4. | NFR-2, R-7 |

A static test proves the import graph of a source file. It does not prove the bytes. The bytes come from the measurement only. A pass note names the evidence class (A5).

## 5. Per item

### LB-1 Lazy lesson phases

- Tests: `lb1-static-imports`, `lb1-loader-identity`, `lb1-lazy-phases`, `lb1-lesson-progress-bar`, `lb1-phase-load-boundary`, and `lb-closure-scan`.
- Build check: `--assert-lazy` exits 0 and the 14 phase markers show initial 0, whole 1 or more.
- Existing tests that must stay green: `__tests__/qa-lesson-page/*`, `__test__/audio-highlight-correctness.test.tsx`. No existing test renders `LessonProgressBar`. `lb1-lesson-progress-bar.test.tsx` is the first one.

### LB-2 Lazy phase-10 games

- Tests: `lb2-phase10-games`, `lb2-dynamic-options` (also covers the 14 phases), the static test in `lb1-static-imports.test.ts` for the phase 10 file, and `lb-closure-scan`.
- Build check: the four game markers show initial 0, whole 1 or more.
- A game that rejects cannot reach the boundary in Jest (see section 3). The runtime script blocks a game chunk and checks the boundary.
- Existing tests that must stay green: `components/games/**/*.test.tsx`, `__tests__/host-proof-game-client.test.tsx`.

### LB-3 Lazy dashboard chart

- Tests: `lb3-xp-velocity-chart`, the chart rows of `lb2-dynamic-options`, and `lb-closure-scan` (rule S5). No existing test renders `XPVelocityWidget`. `__test__/broken-ux-behavior.test.tsx` mocks the widget, so it guards nothing here.
- Build check: `recharts-wrapper` count 0 in the dashboard and reports initial set.

### LB-4 to LB-6 (hygiene)

- Tests: `lb4-lb6-static-imports`, `lb5-lodash-parity`, and the edited `rating-popup-local-state.test.tsx` (green before and after).
- No byte target counts these items (spec, `## Verified items`). The chunk counts of the `lodash` and `MuiRating` markers are informational in `after.md`.

## 6. Mutation plan

Each mutation is applied by an edit, run against the named test, and reverted by an edit. No mutation is committed. Each mutation must fail the named test.

| ID | Mutation | Test that must fail |
|----|----------|---------------------|
| m1 | Re-add a static `Phase7MultipleChoice` import in `lesson-progress-bar.tsx` | `lb1-static-imports` |
| m2 | Swap the loaders of phases 7 and 8 in `lazy-phases.tsx` | `lb1-loader-identity` and `lb1-lazy-phases` |
| m3 | Set one `loading` to `() => null` in `lazy-phases.tsx` | `lb1-lazy-phases` and `lb2-dynamic-options` |
| m4 | Drop `ssr: false` of one game | `lb2-dynamic-options` |
| m5 | Restore the barrel `Rating` import in `rating-popup.tsx` | `lb4-lb6-static-imports` (the edited popup test stays green) |
| m6 | Restore `from "lodash"` in `locales/en.ts` | `lb4-lb6-static-imports` |
| m7 | Replace `(list ?? []).filter` with `list.filter` in one file, or `(list ?? []).includes` with `list?.includes` in phase 4 | `lb5-lodash-parity` |
| m8 | Remove the await of `tryPrefetchPhase(validPhase)` before `setCurrentPhase` on resume, or the await before `setCurrentPhase` in `nextPhase` | `lb1-lesson-progress-bar` |
| m9 | Add a static import of `phase3-first-reading` in another file under `components` | `lb-closure-scan` (S1) |
| m10 | Remove the `PhaseLoadBoundary` wrap in `lesson-progress-bar.tsx` | `lb1-phase-load-boundary` |
| m11 | Re-add `from "recharts"` in `student-xp-velocity.tsx` | `lb3-xp-velocity-chart` and `lb-closure-scan` (S5) |
| m12 | Call `prefetchPhase` instead of `tryPrefetchPhase` at the `nextPhase` call site | `lb1-lesson-progress-bar` (rejected prefetch case) |

Task 2.9 runs m1 to m4, m8 to m10, and m12. Task 3.7 runs m5 to m7 and m11. A mutation that no test catches is a defect of the tests. Fix the test and run the mutation again.

## 7. Closure scan rules (`lb-closure-scan.test.ts`)

The scan reads every non-test `.ts` and `.tsx` file under `app` and `components`. It strips comments. A value edge is an `import` or `export ... from` that is not `import type`, not `export type`, and not a list of only `type` specifiers. A dynamic edge is `import("...")`. Type-only edges are ignored: `RankingDialog.tsx:14` imports a type from `DragonFlightGame.tsx` and must not count. The scan resolves `@/` aliases and relative paths, with `.ts`, `.tsx`, and `/index` forms.

- S1: the only value edges to a `phases/phaseN-*` file come from `phases/index.ts` (the barrel re-exports stay).
- S2: no edge, static or dynamic, reaches `phases/index.ts` or the folder `components/lesson/phases` from any file.
- S3: the only dynamic edges to the 14 phase files come from `lazy-phases.tsx`, one for each file.
- S4: no file has a value edge to `WizardZombieGame.tsx`, `RuneMatchGame.tsx`, `DragonFlightGame.tsx`, or `games/game/GameContainer.tsx`. The only dynamic edges come from `phase10-vocabulary-matching.tsx`, one for each file.
- S5 (added in Task 3.1): no file has a value edge to `student-xp-velocity-chart.tsx`. The only dynamic edge comes from `student-xp-velocity.tsx`. `student-xp-velocity.tsx` and `student-dashboard-content.tsx` have no value edge to `recharts`.

Before Green, the scan first asserts the known edges (A4): `phases/index.ts` reaches each phase file, and `phase10-vocabulary-matching.tsx` reaches each game file. Rule S1 holds before Green. Rule S2 fails, because `lesson-progress-bar.tsx` imports the barrel. Rules S3 and S4 fail, because the dynamic edges do not exist and `phase10-vocabulary-matching.tsx` has value edges to the games. Rule S5 is added in Task 3.1 and fails before Task 3.2.

## 8. Measurement protocol

- One command of record (see `spec.md`, `## Measurement method`). Same command in `baseline.md` and `after.md`.
- The build output folder is set with `NEXT_DIST_DIR`. A label is a full folder name such as `bundle-after`. A command does not add a prefix. The `--diff` mode is called on the baseline folder with the candidate folder as the argument.
- The noise floor is one gzip byte per route (two builds of one tree, `baseline.md`). T-3 uses it with the growth rule of the spec. Task 4.2 measures it again (T-4).
- A failed build is a failed task. The task records the exact error and stays open. The track has no fallback measure, because a count from the source cannot prove gzip savings.

## 9. Gates

- Phase gate: new tests green. The full app Jest suite and `check-types` show no new failure (section 1). A new failure is a failing suite, a failing test, or a diagnostic that the baseline lists do not hold.
- Phase 2 gate: Task 2.8 meets T-1 and the growth rule. Phase 3 gate: Task 3.6 meets T-2, T-3, and the growth rule.
- Final gate: after the last code change, Tasks 3.5, 4.2, 4.3, and 4.4 run again on the final tree. Task 4.1 (review) comes first. If Task 4.1 changes code, repeat those tasks. A stale build or an old scope check is not evidence. AC-7 needs a successful final build and a runtime script exit 0.

## 10. Anti-pattern defence (`measure/anti-patterns.md`)

- A4 vacuous pass: every static test first asserts that the source file exists and holds a non-empty import list, then asserts the absence. A missing file fails the test. The closure scan first asserts the known edges (section 7).
- A5 false claim: a test name states only what the test proves ("has no static import of X"), never "is lazy".
- A7 over-broad filter: the import regex matches `import ... from "<module>"`, `export ... from "<module>"`, and `import("<module>")`. The helper strips comments first, and a fixture with a commented-out import proves it.
- Red must be real: before each Green task, run the new test files and record the failing test names. A test that passes before the change is wrong and gets fixed. The one exception is the edited popup test, which is green by design.

## 11. Runtime check (AC-7, Task 4.4)

A reader cannot open the lesson, the games, or a real chunk load with an account alone. The host-proof seed (`scripts/seed-host-proof-session.ts`) creates a student and no article. So the runtime check uses a throwaway database with the demo seed. Decision: the check is automated with a script. The lesson page reads the article and the user on the server, and a network mock cannot replace that. The human look under a throttled network stays in the Phase 4 manual verification task, which runs before Task 4.6 deletes the build.

I ran steps 1 to 9 on this machine on 2026-12-14 against the build `bundle-baseline-2`. The demo login, the lesson `POST`, `PUT`, and `GET`, and the lesson page (status 200, skeleton in the HTML) worked. Chromium 149 started from `@playwright/test`. The `docker` command here is `podman` with a docker-compatible front end and prints a notice.

Fixture steps (the shell commands run from the repository root; the ids come from step 8):

1. `docker run -d --name ra-lazy-demo-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=reading_advantage -p 5544:5432 docker.io/library/postgres:16`
2. `docker exec ra-lazy-demo-db pg_isready -U postgres` (repeat until it accepts connections).
3. `export DATABASE_URL=postgresql://postgres:postgres@localhost:5544/reading_advantage`. The demo seed accepts a `localhost` host (`scripts/seed/demo-seed-guard.ts`).
4. Through heavy-run: `pnpm --filter reading-advantage db:migrate`.
5. Through heavy-run: `SEED_SIZE=small pnpm --filter reading-advantage db:seed`. It creates 25 public articles.
6. Through heavy-run: `pnpm --filter reading-advantage db:seed:demo`. It fills the articles with a passage, a summary, words, and questions, and it creates `demo-student-a1` with the password `demo123`.
7. Insert five saved words for the student on the first article, with `docker exec -i ra-lazy-demo-db psql -U postgres -d reading_advantage -v ON_ERROR_STOP=1`:

   ```sql
   WITH a AS (SELECT id FROM articles ORDER BY title, id LIMIT 1),
        u AS (SELECT id FROM users WHERE email = 'demo-student-a1@reading-advantage.com')
   INSERT INTO user_word_records (user_id, article_id, word, save_to_flashcard)
   SELECT u.id, a.id, w.word::jsonb, true
   FROM a, u, (VALUES
     ('{"vocabulary":"harbor","definition":{"en":"a safe place for boats","th":"ท่าเรือ"}}'),
     ('{"vocabulary":"lantern","definition":{"en":"a lamp with a cover","th":"โคมไฟ"}}'),
     ('{"vocabulary":"meadow","definition":{"en":"a field of grass","th":"ทุ่งหญ้า"}}'),
     ('{"vocabulary":"whisper","definition":{"en":"to speak very softly","th":"กระซิบ"}}'),
     ('{"vocabulary":"journey","definition":{"en":"a long trip","th":"การเดินทาง"}}')
   ) AS w(word);
   ```

   The statement prints `INSERT 0 5`. Phase 4 and phase 10 need five saved words for the article (`phase4-vocabulary-collection.tsx:89-92`, `phase10-vocabulary-matching.tsx:153-157`).
8. Read the ids: `SELECT id FROM articles ORDER BY title, id LIMIT 1` (the article) and `SELECT id FROM users WHERE username = 'demo-student-a1'` (the user). Delete the lesson row: `DELETE FROM lesson_records WHERE user_id = '<USER>' AND article_id = '<ARTICLE>'`.
9. Start the server as a background shell command: `cd apps/reading-advantage && DATABASE_URL=$DATABASE_URL NEXT_DIST_DIR=.next/bundle-after PORT=3111 pnpm exec next start -p 3111`. The warning "next start does not work with output: standalone" is expected. Task 4.6 stops it by its shell id. Do not stop it with `pkill -f`, because that pattern also matches the stopping command.
10. Run `node scripts/lazy-bundles-runtime-check.mjs --base http://localhost:3111 --article <ARTICLE> --user <USER> --username demo-student-a1 --password demo123`. Task 4.4 writes this script. It is a plain Node script. It imports `chromium` from `@playwright/test` and `PHASE_MARKERS` and `GAME_MARKERS` from `scripts/measure-route-js.mjs`. It adds no dependency and no Jest test.

Script cases. Each case uses a new browser context with the saved login cookie, so the HTTP cache is empty. A chunk is a response of a URL under `/_next/static/chunks/` with a `.js` file. The script reads its body.

- R1 (14 phases): reset the lesson row, then `POST` the lesson. For N from 1 to 14: for N above 1, call `PUT` with `{ phase: N-1, status: 2, elapsedTime: 0 }`, and check that `GET` returns N. Open the lesson page. Wait until `phase-skeleton` is gone and a visible heading shows. Check that a received chunk body holds `PHASE_MARKERS[phaseN]`.
- R2 (four games): put the lesson at phase 10. For each game id (`wizard-vs-zombie`, `rune-match`, `dragon-flight`, `magic-defense`) open a new context, open the page, and click the card of that game. Check that a received chunk body holds the marker of that game, and that `game-loading` goes away or shows. Task 4.4 reads `phase10-vocabulary-matching.tsx` to set the card selectors.
- R3 (saved lesson, failed load): put the lesson at a phase from 3 upward whose chunk holds no marker of phase 1 or phase 2. The script checks this and picks the first such phase. Open a new context and route every chunk request: fetch it with `route.fetch()`, abort it when its body holds that phase marker, and pass it on otherwise. Check that "Something went wrong" and "Reload lesson" show and the old phase is not visible. Remove the route. Click "Reload lesson". Check that the same phase shows, and that `GET` returned that phase.
- R4 (fresh lesson, failed load): reset the lesson row. Open a new context at phase 1. Block the chunk that holds the marker of phase 2. Click the start button. The save request succeeds and the prefetch fails (the rejection policy). Check that the boundary shows and phase 1 is not visible. Remove the route. Check that `GET` returns phase 1 (a first `POST` leaves phase 2 at status 0). Click "Reload lesson". Check that phase 1 shows.
- R5 (game failure): put the lesson at phase 10. Block the chunk that holds the marker of one game. Click its card. Check that the boundary shows.

The script prints one line for each case and exits 0 only when every case passes. It exits 1 and names the case otherwise.

## 12. Known limits

- Static tests do not prove that Turbopack emits a separate chunk. The build marker check and the measurement prove that a unit left the initial set (R-5).
- All 18 markers share one chunk in the baseline build. After the change, the marker check does not prove one chunk for each unit. The loader and runtime tests supply the separate evidence.
- The render tests run in `jsdom`. They do not prove real network chunk loading or the real page reload. The runtime script covers both on the after build.
- The `ssr: false` option cannot be seen in `jsdom`. `lb2-dynamic-options.test.tsx` reads it from the recorded options.
- The noise floor of one gzip byte is the largest value seen on two builds of one tree. It is not a guarantee for changed code, so the growth rule of the spec adds a chunk-level cause check.
