# Mutation check: Phase 2 (Task 2.9)

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14. Tree: `HEAD` `d81df667e` (code at `23c6a20a6`). Plan: `test-strategy.md` section 6 (m1 to m4, m8 to m10, m12).

## Method

- Each mutation was one text edit of one real file in the working tree. The edit ran in a script outside the repository.
- After each edit, the command ran through heavy-run: `pnpm --filter reading-advantage exec jest __tests__/lazy-bundles --json --outputFile=<scratch>`. It ran all 8 suites (110 tests). Jest exit was 1 in every run.
- After each run, `git checkout -- <file>` restored the file. `git status --short -- <file>` printed nothing after each restore.
- No test and no code was edited. No mutation was committed. The `--assert-lazy` script run is not part of any Phase 2 mutation in the strategy, so it did not run.
- m8 has two variants in the strategy ("or"). Both ran: m8a (resume) and m8b (`nextPhase`).
- Files: `lesson-progress-bar.tsx` (m1, m8a, m8b, m10, m12), `phases/lazy-phases.tsx` (m2, m3), `phases/phase10-vocabulary-matching.tsx` (m4), `lesson-card.tsx` (m9). `phase-skeleton.tsx` and `phase-load-boundary.tsx` are not edited by any Phase 2 mutation of the strategy; `phase-load-boundary.tsx` is covered through m10 (the wrap removed from the bar).

## Result

Caught 8 of 8 mutations (9 runs, because m8 ran in two variants). Survived 0.

| ID | Mutation (applied edit) | Failed tests (test file :: test name) | Totals (failed / passed) | Verdict |
|---|---|---|---|---|
| m1 | Add a static `import Phase7MultipleChoice from "./phases/phase7-multiple-choice"` to `lesson-progress-bar.tsx` | `lb1-static-imports` :: group lesson-progress-bar `lesson-progress-bar.tsx has no static import of a phaseN- file`; `lb-closure-scan` :: S1 `the only value edges to a phaseN- file come from phases/index.ts` | 2 / 108 | CAUGHT (named test `lb1-static-imports`) |
| m2 | Swap the loaders 7 and 8 in `lazy-phases.tsx` | `lb1-loader-identity` :: `PHASE_LOADERS[7]` and `PHASE_LOADERS[8] resolves to the stub of its own phase file`, and four `prefetchPhase(7)` and `tryPrefetchPhase(7)` cases (6 in all); `lb1-lazy-phases` :: `LazyPhase7` and `LazyPhase8 shows phase-skeleton first, then phase-N` | 8 / 102 | CAUGHT (both named files) |
| m3 | `LazyPhase7` `loading: () => null` in `lazy-phases.tsx` | `lb2-dynamic-options` :: `each of the 14 dynamic() calls has a loading function that renders content`; `lb2-dynamic-options` :: `LazyPhase7 renders content while it loads`; `lb1-lazy-phases` :: `LazyPhase7 shows phase-skeleton first, then phase-7` | 3 / 107 | CAUGHT (both named files) |
| m4 | Drop `ssr: false` of the first game loader (Wizard vs Zombie) in `phase10-vocabulary-matching.tsx` | `lb2-dynamic-options` :: `each game dynamic() call has ssr: false` | 1 / 109 | CAUGHT (named file) |
| m8a | Replace `await tryPrefetchPhase(validPhase)` with `void tryPrefetchPhase(validPhase)` before `setCurrentPhase` on resume | `lb1-lesson-progress-bar` :: `keeps phase-skeleton visible while saved phase prefetch is pending` and `prefetches saved phase 1 ... 14 before showing it` (15 in all) | 15 / 95 | CAUGHT (named file) |
| m8b | Replace `await prefetch` with `void prefetch` before `setCurrentPhase` in `nextPhase` | `lb1-lesson-progress-bar` :: `keeps the old phase until a successful save and its phase prefetch settle` | 1 / 109 | CAUGHT (named file) |
| m9 | Add `import "./phases/phase3-first-reading"` to `lesson-card.tsx` | `lb-closure-scan` :: S1 `the only value edges to a phaseN- file come from phases/index.ts` | 1 / 109 | CAUGHT (named test S1) |
| m10 | Remove the `PhaseLoadBoundary` wrap in `lesson-progress-bar.tsx` (a `React.Fragment` keeps the key) | `lb1-phase-load-boundary` :: `PhaseLoadBoundary catches a rejected React.lazy phase in the lesson bar` | 1 / 109 | CAUGHT (named file) |
| m12 | Call the raw `prefetchPhase` instead of `tryPrefetchPhase` at the `nextPhase` call site (import added) | `lb1-lesson-progress-bar` :: `keeps the old phase until a successful save and its phase prefetch settle` | 1 / 109 | CAUGHT (named file) |

## Findings

- No mutation survived, so no assertion is missing for these nine edits.
- Observation (not a survivor): m4 drops `ssr: false` of one game only (Wizard vs Zombie). The test `each game dynamic() call has ssr: false` loops over the four games, so it should catch the other three the same way. This run did not prove that. The Red record (`red-tests-2-5.md`) shows a mutation of "one game's `ssr` option" on the temporary implementation, and it failed the same test.
- Observation: m8b and m12 fail the same single test. That test covers both the missing `await` and the raw call, which the strategy lists as two separate mutations for the same test file. Each fails it alone, so both are caught.
- Observation: m1 fails two tests (the static group and S1). The strategy names `lb1-static-imports`; S1 also catches it. This does not weaken the check.
