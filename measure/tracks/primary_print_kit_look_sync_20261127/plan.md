# Plan — Primary print kit look sync

Status: active since 2026-12-13 (PM 2026-12-13 08:10: funded, outcome primary-levels-5-9-monorepo, rank 2).

Light card. One registry line in `measure/tracks.md`. No spec, no review, no gates.
The PM named the done condition: the four changes in the repository, evidence on the three tasks, the SHA sent to the PM.
The archived print kit track is `primary_parity_print_lesson_20261011`.

## Phase 1

- [~] 1.1 Scope and tests: read the Workbooks files at 160dc453, d9a83b24, 714893dc and d83c57fe (read only) and write measure/tracks/primary_print_kit_look_sync_20261127/scope.md (the file list of the port, the design, the risks); then write the tests that fail today (the three CSS rule groups, the keep container, the series-matched preface, the classic golden byte-identical) and commit them alone. Evidence: commit SHA.
- [ ] 1.2 Port: make the print kit carry the four changes (extend PRINT_KIT_PATHS and the sync only as the scope note says), regenerate kit.generated.ts with the sync script, all kit tests pass, the classic golden is byte-identical. Evidence: commit SHA.
- [ ] 1.3 Compare and report: print one Primary lesson with the kit and compare it with the Workbooks print of the same lesson at the pinned commit; record the comparison path under this task; push to master as the repository allows (no deploy); send the commit SHA to the PM. Evidence: the comparison path and the SHA.
