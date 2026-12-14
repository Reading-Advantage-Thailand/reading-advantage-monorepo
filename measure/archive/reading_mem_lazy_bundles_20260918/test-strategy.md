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
- No dev server in a Red or Green loop. Task 3.8 and Task 4.4 each start one `next start` of a build. Task 3.8 stops its server in the same task. Task 4.5 stops the server of Task 4.4.
- No push. No deploy. No container change in the repository.

## 2. Test files

All paths are under `apps/reading-advantage/`. The first eleven rows are in `__tests__/lazy-bundles/`.

| File | Item | What it proves |
|------|------|----------------|
| `lb1-static-imports.test.ts` | LB-1, LB-2 | Three groups. Group `lazy-phases` (Task 2.1): `lazy-phases.tsx` has 14 `dynamic(` calls and no static `phaseN-` import. Group `lesson-progress-bar` (Task 2.2): the bar has no `from "./phases"` and no `phaseN-` import, and it imports `./phases/lazy-phases`. Group `phase10` (Task 2.5): `phase10-vocabulary-matching.tsx` has no static import of the four game files. |
| `lb1-loader-identity.test.ts` | LB-1 | With the 14 phase modules stubbed, each loader of `PHASE_LOADERS` resolves to the stub of its own phase file. A swap of two loaders fails. `prefetchPhase(0)` and `prefetchPhase(15)` resolve and call no loader. `tryPrefetchPhase` resolves `false` and logs when a loader rejects. It never rejects. |
| `lb1-lazy-phases.test.tsx` | LB-1 | Real `next/dynamic`. Only the 14 phase modules are stubs, and each renders `data-testid="phase-N"`. Each `LazyPhaseN` shows `phase-skeleton` first, with `animate-pulse` content, and `phase-N` after `findByTestId`. The skeleton check runs before the first `await`. |
| `lb1-lesson-progress-bar.test.tsx` | LB-1 | `LessonProgressBar` renders with `fetch`, the timer context, and the locale hooks mocked. The module `lazy-phases` is mocked, and the test controls the prefetch promise. Cases: the phase area has `data-testid="lesson-phase-area"`; mount; resume, with the stub of phase N shown for each saved phase N from 1 to 14 (a swapped `switch` branch fails); start; next; back; lookahead; skip shows its destination before its `PUT` and keeps it when the `PUT` fails; a prefetch that rejects before the save settles, with a successful save and with a failed save; a prefetch that rejects at mount or at lookahead; a prefetch result of `false` after a successful save. See section 3. |
| `lb1-phase-load-boundary.test.tsx` | LB-1, R-7 | `PhaseLoadBoundary` with a throwing child shows "Something went wrong" and "Reload lesson". The button calls `onReload`. The bar, with a `React.lazy` phase stub that rejects, shows the boundary and not the old phase. |
| `lb-closure-scan.test.ts` | LB-1 to LB-3 | The importer rules S1 to S5 of section 7. The test grows by task: S1 and S3 in Task 2.1, S2 in Task 2.2, S4 in Task 2.5, S5 in Task 3.1. |
| `lb2-phase10-games.test.tsx` | LB-2 | Real `next/dynamic`, four game stubs with distinct `data-testid` values. The `fetch` mock returns five article words, an empty activity history, and a successful completion. After a click on a game card, `game-loading` shows (checked before the first `await`), then the stub of that game and no other. `onComplete` of the stub reaches `handleGameComplete`. |
| `lb2-dynamic-options.test.tsx` | LB-1 to LB-3 | The recording mock of `next/dynamic` shows `ssr: false` and a `loading` function with visible content for the 14 phases, the four games, and the chart. |
| `lb3-xp-velocity-chart.test.tsx` | LB-3 | The real `XPVelocityWidget` in three states: empty, loading, data. The chart module is a stub. In the data state, `xp-chart-fallback` shows first. It has a height of 200 px and holds an element with `animate-pulse`. After load, the chart stub shows. |
| `lb4-lb6-static-imports.test.ts` | LB-4 to LB-6 | No bare `from "@mui/material"` in the four Rating files. `rating-popup.tsx` imports `@mui/material/Stack`. No `from "lodash"` in the four lodash files. |
| `lb5-lodash-parity.test.ts` | LB-5 | The three source files use `(x ?? []).filter(`. `phase4-vocabulary-collection.tsx` uses `(x ?? []).includes(`. The native forms match lodash for `undefined`, `[]`, and a list. |
| `__tests__/scripts/measure-route-js.test.ts` | measurement | `entryChunks`, `routeChunks`, `lazyReport`, `markerChunks`, and `diffRows` on a fixture dist folder. Negative fixtures: a missing manifest, a manifest without `entryJSFiles`, an empty `rootMainFiles`, and a missing chunk file each throw. `--assert-lazy` exits 1 on a fixture where a marker is in the initial set. It proves the sums on the fixture. It proves nothing about a real build. |
| `__test__/rating-popup-local-state.test.tsx` (edited) | LB-4 | Mocks `@mui/material/Rating` and `@mui/material/Stack`. Every assertion stays. The test is green before and after the source change. |

## 3. Mocks and helpers

- `test-support/lazy-bundles/source-helpers.ts`: read a source file, strip comments, resolve a specifier to a file, and list the value and dynamic edges of a file under `app` and `components`. A fixture with a commented-out import proves the comment strip.
- `test-support/lazy-bundles/mock-next-dynamic.tsx`: a mock of `next/dynamic` for `lb2-dynamic-options.test.tsx` only. It records each `options` object. It renders `options.loading()` until the test calls `resolveAll()`. `resolveAll()` calls each recorded loader and renders the result. It accepts a component or a module with `default`, because the four game loaders return components and the 14 phase loaders return modules. The existing mock in `components/apk/StudentCartridgeHost.test.tsx:48` returns a fixed stub and ignores `loading` and `ssr`, so it is not the model.
- The render tests in `lb1-lazy-phases.test.tsx`, `lb2-phase10-games.test.tsx`, and `lb3-xp-velocity-chart.test.tsx` do not mock `next/dynamic`. A swapped loader, a wrong path, or a wrong export fails them. The fallback assertion runs synchronously after the render or the click, before the first `await`, because a stub import can finish in a microtask.
- Collection safety. A test file never reads a module that does not exist yet at the top level. A missing module at collection stops the suite and gives no failing case name. Each test reads such a module inside its test body (`require` or `await import`). A mock of a missing module uses `jest.mock(path, factory, { virtual: true })`. So each Red run lists failing case names.
- Prefetch control in `lb1-lesson-progress-bar.test.tsx`.
  - The mock of `lazy-phases` exports `LazyPhase1` to `LazyPhase14` (stubs or `React.lazy` stubs). It exports the raw `prefetchPhase` as a `jest.fn`. It exports `tryPrefetchPhase` as a safe wrapper over that raw function (`prefetchPhase(n).then(() => true, () => false)`).
  - The test holds each returned promise as a deferred value. It resolves or rejects the promise when it chooses, also before the save request settles.
  - A call site that uses the raw function gets a rejection, so m12 fails. A missing `await` on the safe wrapper lets the new phase render early, so m8 fails.
  - The test uses fake timers (`advanceTimersByTimeAsync`) for the 100 ms, 200 ms, 50 ms, and 500 ms waits. It checks that no `unhandledRejection` event fires.
- The boundary test does not use `next/dynamic`. In Jest, `next/dynamic` is the Pages Router version (`next/dist/shared/lib/dynamic`). A rejected loader keeps the loading component there. The App Router version throws to the boundary. A `React.lazy` stub that rejects throws in both. `window.location.reload` cannot be replaced in `jsdom`, so the test uses the `onReload` prop. The runtime script tests the real reload.
- Task 1.6 holds a spike with three results: a real `next/dynamic` component renders under this Jest config; a rejected `next/dynamic` loader keeps the loading component; a rejected `React.lazy` reaches an error boundary. If the first result fails, the recording mock replaces the real component, and the test files and assertions stay. Task 1.6 records the reason.
  - Task 1.6 result (2026-12-14, throwaway test, deleted). (1) true: the real `next/dynamic` component renders under `jest.config.ts`; `loading` shows first, then the resolved component. (2) true: a rejected `next/dynamic` loader keeps the loading component, and no error reaches a boundary. (3) true: a rejected `React.lazy` reaches an error boundary. The fallback of R-4 does not apply.
  - Do not call `jest.resetModules()` with the recording mock. It loads a second copy of React, and the hooks of the mock fail. Use `resetDynamic()` in `beforeEach`.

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
| Runtime script | A real browser loads the lazy chunks on a build, shows the right heading or ready element, and recovers from a failed load. Tasks 3.8 and 4.4. | NFR-2, R-7 |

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
| m8 | Remove the await of `tryPrefetchPhase(validPhase)` before `setCurrentPhase` on resume, or the await before `setCurrentPhase` in `nextPhase` | `lb1-lesson-progress-bar` (the new phase must not render while the held promise is pending) |
| m9 | Add a static import of `phase3-first-reading` in another file under `components` | `lb-closure-scan` (S1) |
| m10 | Remove the `PhaseLoadBoundary` wrap in `lesson-progress-bar.tsx` | `lb1-phase-load-boundary` |
| m11 | Re-add `from "recharts"` in `student-xp-velocity.tsx` (an unused import does not change the DOM) | `lb-closure-scan` (S5) alone |
| m12 | Call the raw `prefetchPhase` instead of `tryPrefetchPhase` at the `nextPhase` call site | `lb1-lesson-progress-bar` (the case where the prefetch rejects before the save settles) |

Task 2.9 runs m1 to m4, m8 to m10, and m12. Task 3.7 runs m5 to m7 and m11. A mutation that no test catches is a defect of the tests. Fix the test and run the mutation again.

## 7. Closure scan rules (`lb-closure-scan.test.ts`)

The scan reads every non-test `.ts` and `.tsx` file under `app` and `components`. It strips comments. A value edge is an `import` or `export ... from` that is not `import type`, not `export type`, and not a list of only `type` specifiers. A dynamic edge is `import("...")`. Type-only edges are ignored: `RankingDialog.tsx:14` imports a type from `DragonFlightGame.tsx` and must not count. The scan resolves `@/` aliases and relative paths, with `.ts`, `.tsx`, and `/index` forms.

- S1 (Task 2.1): the only value edges to a `phases/phaseN-*` file come from `phases/index.ts` (the barrel re-exports stay). S1 holds before Green and keeps holding.
- S2 (Task 2.2): no edge, static or dynamic, reaches `phases/index.ts` or the folder `components/lesson/phases` from any file.
- S3 (Task 2.1): the only dynamic edges to the 14 phase files come from `lazy-phases.tsx`, one for each file.
- S4 (Task 2.5): no file has a value edge to `WizardZombieGame.tsx`, `RuneMatchGame.tsx`, `DragonFlightGame.tsx`, or `games/game/GameContainer.tsx`. The only dynamic edges come from `phase10-vocabulary-matching.tsx`, one for each file.
- S5 (Task 3.1): no file has a value edge to `student-xp-velocity-chart.tsx`. The only dynamic edge comes from `student-xp-velocity.tsx`. `student-xp-velocity.tsx` and `student-dashboard-content.tsx` have no value edge to `recharts`. S5 alone catches m11.

Known edges (A4). The scan asserts edges that stay true before and after Green.
- `phases/index.ts` reaches each phase file.
- `phase10-vocabulary-matching.tsx` reaches each game file by a static or a dynamic edge.
- At least one file under `components/dashboard` has a value edge to `recharts`.

The scan never asserts the original static game imports, because that contradicts S4. A fixture tree inside the test proves that the scan sees a static edge, a dynamic edge, and a type-only edge.

Each rule fails before its own Green task for one reason:
- S2 fails because `lesson-progress-bar.tsx` imports the barrel. Task 2.4 removes that import.
- S3 fails because `lazy-phases.tsx` does not exist. Task 2.3 creates it.
- S4 fails because `phase10-vocabulary-matching.tsx` has value edges to the games. Task 2.6 removes them.
- S5 fails because the widget imports `recharts`. Task 3.2 removes that import.

## 8. Measurement protocol

- One command of record (see `spec.md`, `## Measurement method`). Same command in `baseline.md` and `after.md`.
- The build output folder is set with `NEXT_DIST_DIR`. A label is a full folder name such as `bundle-after`. A command does not add a prefix. The `--diff` mode is called on the baseline folder with the candidate folder as the argument.
- The noise floor is one gzip byte per route (two builds of one tree, `baseline.md`). It is the acceptance limit of T-3 and of the growth limit at every gate. Task 4.2 reports the second diff of the final tree (T-4) apart from the limit.
- A failed build is a failed task. The task records the exact error and stays open. The track has no fallback measure, because a count from the source cannot prove gzip savings.

## 9. Gates

- Phase gate: new tests green. The full app Jest suite and `check-types` show no new failure (section 1). A new failure is a failing suite, a failing test, or a diagnostic that the baseline lists do not hold.
- Phase 2 gate: Task 2.8 meets T-1 and the growth limit (also for `dashboard` and `reports`). Phase 3 gate: Task 3.6 meets T-2, T-3, and the growth limit.
- Final gate: after the last code change, Tasks 3.5, 4.2, 4.3, and 4.4 run again on the final tree. Task 4.1 (review) comes first, and it reads the script of Task 3.8. If Task 4.1 changes code, repeat those tasks. A stale build or an old scope check is not evidence. AC-7 needs a successful final build and a runtime script exit 0.

## 10. Anti-pattern defence (`measure/anti-patterns.md`)

- A4 vacuous pass: every static test first asserts that the source file exists and holds a non-empty import list, then asserts the absence. A missing file fails the test. The closure scan first asserts the known edges (section 7).
- A5 false claim: a test name states only what the test proves ("has no static import of X"), never "is lazy".
- A7 over-broad filter: the import regex matches `import ... from "<module>"`, `export ... from "<module>"`, and `import("<module>")`. The helper strips comments first, and a fixture with a commented-out import proves it.
- Red must be real. Before each Green task, run the new test files and record the failing test names.
  - Each Red group has one named failing assertion for the change (section 13).
  - A case that guards unchanged behavior may pass before Green. The allowed cases are: rule S1, the known edges, the empty and loading states of the widget, the unchanged phase on a failed save, and the edited popup test.
  - Any other new case that passes before Green is wrong and gets fixed.

## 11. Runtime check (AC-7, Tasks 3.8 and 4.4)

A reader cannot open the lesson, the games, or a real chunk load with an account alone. The host-proof seed (`scripts/seed-host-proof-session.ts`) creates a student and no article. So the runtime check uses a throwaway database with the demo seed. Decision: the check is automated with a script. The lesson page reads the article and the user on the server, and a network mock cannot replace that.

Task 3.8 (Green) writes the script and runs it once on the build `bundle-phase3`, so Task 4.1 can review it. Task 4.4 only runs it on the final build and writes no code. The human look under a throttled network stays in the Phase 4 manual verification task, which runs before Task 4.5 deletes the build.

I ran steps 1 to 9 on this machine on 2026-12-14 against the build `bundle-baseline-2`. The demo login, the lesson `POST`, `PUT`, and `GET`, and the lesson page (status 200, skeleton in the HTML) worked. Chromium 149 started from `@playwright/test`. The `docker` command here is `podman` with a docker-compatible front end and prints a notice.

Fixture steps. Run steps 1 to 9 from the repository root. `<label>` is `bundle-phase3` in Task 3.8 and `bundle-after` in Task 4.4. The ids come from step 8.

1. `docker run -d --name ra-lazy-demo-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=reading_advantage -p 5544:5432 docker.io/library/postgres:16`
2. `docker exec ra-lazy-demo-db pg_isready -U postgres` (repeat until it accepts connections).
3. Bind both database URLs to the disposable instance and clear the migration override, in the shell of steps 4 to 9: `export DATABASE_URL=postgresql://postgres:postgres@localhost:5544/reading_advantage; export DIRECT_DATABASE_URL=$DATABASE_URL; unset MIGRATION_CEILING_TAG`. The migrate script prefers `DIRECT_DATABASE_URL` (`packages/db/scripts/migrate.ts:5`), so an inherited value would migrate another database. The demo seed accepts a `localhost` host (`scripts/seed/demo-seed-guard.ts`). Unset DATABASE_URL, DIRECT_DATABASE_URL and every PG* variable before you start lazy-bundles-runtime-check.mjs: the script refuses to run when one is set. The script takes no database URL: its target is the fixed container on port 5544.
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
8. Read the ids: `SELECT id FROM articles ORDER BY title, id LIMIT 1` (the article) and `SELECT id FROM users WHERE username = 'demo-student-a1'` (the user). The scoped reset of one lesson is `DELETE FROM lesson_records WHERE user_id = '<USER>' AND article_id = '<ARTICLE>'`. The script runs it before R1, R3, R4, and R5. The lesson API has no reset.
9. Start the server as a background shell command: `cd apps/reading-advantage && NEXT_DIST_DIR=.next/<label> PORT=3111 pnpm exec next start -p 3111`. The shell of step 3 passes both database URLs. The warning "next start does not work with output: standalone" is expected.
   - Task 3.8 stops the server by its shell id at its end. Task 4.5 stops the server of Task 4.4.
   - Do not stop it with `pkill -f`, because that pattern also matches the stopping command.
10. Run from `apps/reading-advantage`: `node scripts/lazy-bundles-runtime-check.mjs --base http://localhost:3111 --dist .next/<label> --article <ARTICLE> --user <USER> --username demo-student-a1 --password demo123 --psql "docker exec -i ra-lazy-demo-db psql -U postgres -d reading_advantage -v ON_ERROR_STOP=1"`. The script is a plain Node script. It imports `chromium` from `@playwright/test`, and the markers and `wholeBuildChunks` from `scripts/measure-route-js.mjs`. It adds no dependency and no Jest test.

Script rules.
- Each case uses a new browser context with the saved login cookie, so the HTTP cache is empty.
- A chunk is a response of a URL under `/_next/static/chunks/` with a `.js` file. The script reads its body.
- `resetLesson()` runs the scoped `DELETE` of step 8. It sends no request to the lesson API. With no row, `GET` returns phase 1 without a write (`lesson-controller.ts:43-45`).
- `positionLesson(N)` runs `resetLesson()`, then one setup `POST`. Then it calls `PUT` with `{ phase: k, status: 2, elapsedTime: 0 }` for k from 1 to N-1, and checks that `GET` returns N. It never skips a phase, because `GET` returns the first phase with status 1 (`lesson-controller.ts:50-54`).
- The `POST` rule. A `POST` on a lesson with no row inserts it with phase 2 at status 0, so `GET` returns 1 (`lesson-controller.ts:121-143`). A `POST` on a lesson with a row sets phase 2 to status 1, so `GET` returns 2 (`lesson-controller.ts:98-110`). The Start button sends a `POST` (`lesson-progress-bar.tsx:229-237`). So a case that clicks Start must not run a setup `POST` first. The script counts the lesson `POST` requests of each context. A case fails with the text `unexpected POST count` when the count differs from the number that the case lists.

Selectors. Each one exists in the code today, except the ones that Tasks 2.3, 2.4, and 2.6 add.

| Use | Selector | File and line |
|---|---|---|
| Phase area | `getByTestId("lesson-phase-area")` | added by Task 2.4 on `lesson-progress-bar.tsx:617` (the bar test of Task 2.2 asserts it) |
| Phase heading | a level 1 heading with the exact English title, inside the phase area | `locales/en.ts` keys `pages.student.lessonPage.phaseNTitle`: 1 `Introduction` (`:1312`), 2 `Preview Vocabulary` (`:1315`), 3 `First Reading with Audio` (`:1318`), 4 `Collect Vocabulary` (`:1321`), 5 `In-depth Reading` (`:1324`), 6 `Collect Sentences` (`:1326`), 7 `Multiple Choice Questions` (`:1329`), 8 `Short Answer Questions` (`:1331`), 9 `Vocabulary Practice - Flashcards` (`:1333`), 10 `Vocabulary Practice - Game Practice` (`:1336`), 11 `Sentence Practice - Flashcards` (`:1391`), 12 `Sentence Practice - Activity Selection` (`:1394`), 13 `Language Questions` (`:1397`), 14 `Lesson Summary` (`:1404`). Each phase renders its title as `<h1>{t("phaseNTitle")}</h1>`, for example `phase7-multiple-choice.tsx:37`. |
| Outside the area (does not count) | `h1` "Lesson" and `h2` article title; `h3` "Progress" | `lesson-card.tsx:52,70`; `lesson-progress-bar.tsx:743` |
| Loading fallback of a phase | `getByTestId("phase-skeleton")` | added by Task 2.3 (`phase-skeleton.tsx`) |
| Game card | `getByRole("heading", { level: 3, name: <title>, exact: true })` inside the phase area. The `h3` sits in the `CardContent` of the card. The click reaches the card handler. Do not click the image, because an absolute overlay sits above it. | `phase10-vocabulary-matching.tsx:494-495` (`<h3>{game.title}</h3>`), `:463` (`onClick` of the card), `:472-474` (the overlay above the image), `:468` (`alt`); titles `Wizard vs Zombie` `:55`, `Rune Match` `:65`, `Dragon Flight` `:75`, `Magic Defense` `:85` |
| Game loading fallback | `getByTestId("game-loading")` | added by Task 2.6 |
| Ready element, Wizard vs Zombie | the text `Ready to Cast` | `WizardZombieGame.tsx:366` |
| Ready element, Rune Match | a `canvas` inside `getByTestId("rune-match-container")`. The loading branch has the same test id and no canvas. | `RuneMatchGame.tsx:437` (loading), `:511` (ready) |
| Ready element, Dragon Flight | the exact text `Ready` inside `getByTestId("dragon-flight")`. The loading text is `Loading Assets`. | `DragonFlightGame.tsx:1013`, `:1360` |
| Ready element, Magic Defense | a level 2 heading `Defense Briefing` | `game/StartScreen.tsx:80-82`, `locales/en.ts:934` |
| Boundary | the text `Something went wrong` and the button `Reload lesson` | `phase-load-boundary.tsx` (Task 2.4) |

The portal title of phase 10 (`phase10-vocabulary-matching.tsx:271`) shows the game title when the game is still loading. It proves nothing, so no ready element uses it.

Script cases. A case fails on the boundary, on a blank view, and on a timeout of 20 seconds. A failure names the case and the missing selector.

- R1 (14 phases): for N from 1 to 14, run `positionLesson(N)` (one setup `POST`). Then open a new context and open the lesson page. The page sends no lesson `POST` (count 0 per context).
  - Pass when the heading of phase N is visible inside the phase area.
  - Pass only when `phase-skeleton` has count 0 and the boundary text is absent.
  - Pass only when a received chunk body holds `PHASE_MARKERS[phaseN]`.
  - Prefetched bytes do not pass the case alone. The heading must show.
- R2 (four games): run `positionLesson(10)` once (one setup `POST`). For each game, open a new context, open the page, and click the card heading of that game. The case sends no other lesson `POST` (count 0 per context).
  - Pass when the ready element of that game is visible.
  - Pass only when `game-loading` has count 0 and the boundary text is absent.
  - Pass only when a received chunk body holds the marker of that game.
  - A game that stays in its loading panel fails on the timeout.
- Isolation check (before R3, R4, and R5). Read the build in `--dist` with `wholeBuildChunks`.
  - List the chunk files that hold the target marker (set T).
  - List the chunk files of each marker that the case needs on screen before the failure (set P).
  - T and P must have no common file. Otherwise the case fails with the text `isolation failed: <case>`. It never passes with a shared chunk.
- Route rule (R3, R4, and R5). Install the route before the first navigation of the context.
  - The route fetches each chunk request with `route.fetch()`. It aborts a response whose body holds the target marker, and it counts each abort. It passes other requests on.
  - A case with zero recorded aborts fails with `isolation failed: no request aborted`.
  - The case removes the route (`page.unroute`) before it clicks "Reload lesson".
- R3 (saved lesson, failed load). The page never clicks Start, so the setup `POST` is the only `POST`. Pick the first phase K from 3 to 14 that passes the isolation check, with P = the phase before K. Sequence:
  1. `positionLesson(K)`: scoped `DELETE`, one `POST`, `PUT` for phases 1 to K-1. `GET` returns K.
  2. Open a new context. Install the route for `PHASE_MARKERS[phaseK]`. Then open the lesson page.
  3. The bar calls `GET` (K, no write) and prefetches the chunk of phase K. The route aborts that chunk request (abort count 1 or more). The prefetch result is `false`.
  4. The bar sets phase K, and the lazy phase rejects. Pass when `Something went wrong` and `Reload lesson` show and the heading of phase K is not visible. The lesson `POST` count of the context is 0.
  5. `GET` through the API returns K.
  6. `page.unroute`. Click `Reload lesson`. `GET` returns K. Pass when the heading of phase K shows.
- R4 (fresh lesson, failed load). The lesson has no row until Start sends the first `POST`. Check isolation with T = the chunks of phase 2 and P = the chunks of phase 1. Sequence:
  1. `resetLesson()`: the scoped `DELETE` only. No setup `POST`. `GET` through the API returns 1, and the row count is 0.
  2. Open a new context. Install the route for `PHASE_MARKERS[phase2]` before navigation. Open the lesson page.
  3. The bar calls `GET` (1, no write). The prefetch of phase 1 passes. The lookahead prefetch of phase 2 is aborted (abort count 1 or more). Pass when the heading of phase 1 shows.
  4. Click the start button of the bar (the button inside the `currentPhase === 1` block, `lesson-progress-bar.tsx:648-653`). `startLesson` starts the prefetch of phase 2 (aborted again) and sends the first `POST` (`lesson-progress-bar.tsx:229-237`). The controller inserts the row with phase 2 at status 0 and returns 200.
  5. The bar sets phase 2, and the lazy phase rejects. Pass when the boundary shows and the heading of phase 1 is not visible. The lesson `POST` count of the context is exactly 1.
  6. `GET` through the API returns 1, and the row count is 1.
  7. `page.unroute`. Click `Reload lesson`. `GET` returns 1. Pass when the heading of phase 1 shows.
- R5 (game failure). The page never clicks Start, so the setup `POST` is the only `POST`. Check isolation with T = the chunks of one game and P = the chunks of phase 10. Sequence:
  1. `positionLesson(10)`: scoped `DELETE`, one `POST`, `PUT` for phases 1 to 9. `GET` returns 10.
  2. Open a new context. Install the route for the game marker before navigation. Open the lesson page.
  3. The bar calls `GET` (10, no write). The chunk of phase 10 loads, because T and P share no file. Pass when the heading of phase 10 shows.
  4. Click the card heading of that game. The phase sets `activeGame`, the portal opens, and the game loader requests its chunk. The route aborts it (abort count 1 or more).
  5. The game loader rejects during render. The portal is in the React tree of the phase. Pass when the boundary shows. The lesson `POST` count of the context is 0.
  6. `GET` through the API returns 10.

The script prints one line for each case and exits 0 only when every case passes. It exits 1 and names the case otherwise.

## 12. Known limits

- Static tests do not prove that Turbopack emits a separate chunk. The build marker check and the measurement prove that a unit left the initial set (R-5).
- All 18 markers share one chunk in the baseline build. After the change, the marker check does not prove one chunk for each unit. The loader and runtime tests supply the separate evidence.
- The render tests run in `jsdom`. They do not prove real network chunk loading or the real page reload. The runtime script covers both on the after build.
- The `ssr: false` option cannot be seen in `jsdom`. `lb2-dynamic-options.test.tsx` reads it from the recorded options.
- The noise floor of one gzip byte is the largest value seen on two builds of one tree. It is not a guarantee for changed code, so the growth limit of the spec makes each failure name a chunk-level cause.

## 13. Task dependency check

Rules of this check. A Green task makes pass only the tests of its own Red group. It needs no work from a later task. A Red task writes tests that fail for one named reason before its Green task. A case that guards unchanged behavior may pass before Green (section 10). "Earlier only" means that the task needs the work of earlier tasks and no later task.

| Task | Tests that must pass after it | Earlier only | Failing assertion before its Green task (Red tasks) |
|---|---|---|---|
| 1.2 | none (writes `baseline-failures.md`) | yes | none |
| 1.3 | `measure-route-js.test.ts`, all cases. It tests a script that already exists, so it passes at once. It is a setup task, not a Red task. | yes | none |
| 1.6 | none new. The full suite shows no new failure. The spike records three results. | yes | none |
| 2.1 Red | `lb1-loader-identity`, `lb1-lazy-phases`, group `lazy-phases` of `lb1-static-imports`, phase rows of `lb2-dynamic-options`, rules S1 and S3 (S1 passes before Green) | yes | `lazy-phases.tsx` does not exist: the loader test, the render test, and the options test cannot load `LazyPhase1`; the static group finds no file; S3 finds no dynamic edge |
| 2.2 Red | `lb1-lesson-progress-bar`, `lb1-phase-load-boundary`, group `lesson-progress-bar` of `lb1-static-imports`, rule S2 | yes | the phase area has no `lesson-phase-area` test id; the bar does not call `tryPrefetchPhase(1)` at mount; `phase-load-boundary.tsx` does not exist; the bar imports `./phases`, so S2 finds an edge to the barrel |
| 2.3 Green | the tests of Task 2.1. No bar edit and no game edit is needed. | yes (needs 1.6 helpers) | none |
| 2.4 Green | the tests of Task 2.2, and the existing lesson suites | yes (needs 2.3 for `PhaseSkeleton` and `lazy-phases`) | none |
| 2.5 Red | `lb2-phase10-games`, game rows of `lb2-dynamic-options`, group `phase10` of `lb1-static-imports`, rule S4 and the known edges (the known edges pass before Green) | yes | the phase renders the game at once, so `game-loading` never shows; no `dynamic(` call is recorded for a game; the phase 10 file has four static game imports; S4 finds four value edges |
| 2.6 Green | the tests of Task 2.5, the existing game suites, `host-proof-game-client.test.tsx` | yes (the phase 10 file needs no bar edit) | none |
| 2.7 | none (a grep) | yes | none |
| 2.8 | `--assert-lazy` exit 0 on `bundle-phase2`; T-1; growth limit | yes (needs 2.3, 2.4, 2.6) | none |
| 2.9 | m1 to m4, m8 to m10, and m12 each fail their named test | yes (needs 2.1 to 2.6) | none |
| 3.1 Red | `lb3-xp-velocity-chart` (empty and loading states may pass before Green), rule S5, chart row of `lb2-dynamic-options` | yes | the data state has no `xp-chart-fallback`, because the chart is a static import; the widget has a value edge to `recharts`; no dynamic edge to the chart file exists |
| 3.2 Green | the tests of Task 3.1 | yes | none |
| 3.3 Red | `lb4-lb6-static-imports`, `lb5-lodash-parity`, and the edited `rating-popup-local-state` (green before and after) | yes | four files import the bare `@mui/material` barrel; four files import `lodash`; the three sources do not use `(x ?? []).filter(` |
| 3.4 Green | the tests of Task 3.3 | yes | none |
| 3.5 | full suite and `check-types` show no new failure against `baseline-failures.md` | yes (needs all Green tasks) | none |
| 3.6 | T-2, T-1 again, growth limit on `bundle-phase3` | yes | none |
| 3.7 | m5, m6, m7, and m11 each fail their named test (m11 by S5 alone) | yes (needs 3.2 and 3.4) | none |
| 3.8 Green | the runtime script exits 0 on `bundle-phase3` | yes (needs the test ids of 2.3, 2.4, 2.6 and the build of 3.6) | none |
| 4.1 | review findings fixed | yes (reads the script of 3.8) | none |
| 4.2 | `after.md` numbers, T-1 to T-3, `--assert-lazy` exit 0 | yes | none |
| 4.3 | scope diff clean | yes | none |
| 4.4 | the runtime script exits 0 on `bundle-after`; `after.md` verified | yes (writes no code) | none |
| 4.5 | build folders, container, and server removed | yes (after the manual verification) | none |
| 4.6 | board card closed | yes (after 4.5) | none |
