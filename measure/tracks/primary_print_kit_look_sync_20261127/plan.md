# Plan — Primary print kit look sync

Status: active since 2026-12-13 (PM 2026-12-13 08:10: funded, outcome primary-levels-5-9-monorepo, rank 2).

Light card. One registry line in `measure/tracks.md`. No spec, no review, no gates.
The PM named the done condition: the four changes in the repository, evidence on the three tasks, the SHA sent to the PM.
The archived print kit track is `primary_parity_print_lesson_20261011`.

## Phase 1

- [x] 1.1 Scope and tests: read the Workbooks files at 160dc453, d9a83b24, 714893dc and d83c57fe (read only) and write measure/tracks/primary_print_kit_look_sync_20261127/scope.md (the file list of the port, the design, the risks); then write the tests that fail today (the three CSS rule groups, the keep container, the series-matched preface, the classic golden byte-identical) and commit them alone. Evidence: commit SHA. `c175901`
  - Evidence: Red command `pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print` exit 1, 15 failed and 17 passed. The 11 chibi-look tests and 4 kit-guard tests fail for the right reasons: kit pinned at c58fa54, chibiCss, chibiTheme and partials undefined, printLookOf missing, the look class absent, 20 woff2 files instead of 29.
  - Evidence: controls that pass today: classic render has no chibi trace, lesson print has no preface or table of contents, the classic golden body test.
  - Evidence: 25 mutations (m1 to m25) of a simulated implementation each failed a named test. The simulated implementation passed 20 of 20. Lint exit 0 and tsc exit 0.
  - Evidence: files `packages/domain/src/primary-books/print/__tests__/chibi-look.test.ts`, `packages/domain/src/primary-books/print/__tests__/kit-guard.test.ts`, `measure/tracks/primary_print_kit_look_sync_20261127/red-tests.md`, log `measure/runs/primary_print_kit_look_sync_20261127/mid-red-c175901.log`.
  - Decisions (orchestrator): CSS only (no preface-loader). Pin d9a83b24e981c754364b7fe919456b1e0abad243 with its 21 extra commits (the classic golden is the gate). Look derived from seriesName with an optional look field. section_order and crossword ignored. Task 1.3 builds a Quest 6.2 comparison lesson in scratch.
- [~] 1.2 Port: make the print kit carry the four changes (extend PRINT_KIT_PATHS and the sync only as the scope note says), regenerate kit.generated.ts with the sync script, all kit tests pass, the classic golden is byte-identical. Evidence: commit SHA.
- [ ] 1.3 Compare and report: print one Primary lesson with the kit and compare it with the Workbooks print of the same lesson at the pinned commit; record the comparison path under this task; push to master as the repository allows (no deploy); send the commit SHA to the PM. Evidence: the comparison path and the SHA.
