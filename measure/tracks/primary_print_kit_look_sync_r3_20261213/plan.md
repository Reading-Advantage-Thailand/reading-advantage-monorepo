# Plan — Primary print kit look sync, round 3

Status: active since 2026-12-13 (PM 2026-12-13 16:30).

Light card. One registry line in `measure/tracks.md`. No spec, no review, no gates.
Follow-up of the archived card `primary_print_kit_look_sync_20261127` (round 2). The method is the same: port, then comparison.
The port carries two Workbooks changes: rule B-4 (the tall step 3 group stays on one page, `chibi-quest-styles.ts`) and N11 (the score box reads the number of questions of the lesson: "/ 4", Excellent (4/4), Good (3/4), Review needed (2 or less); chibi look only).
Pin: the Workbooks commit 508a40e1 (the Green role resolves the full sha and checks that it holds the kit files; the kit sync pin of round 2 was d9a83b24e981c754364b7fe919456b1e0abad243).
The Workbooks repository is read only. Never write there.
Note: rule A-1 (keep step 4 with step 5) closes 13 lone boxes in 5 books and moves every page of 11 books. Workbooks does not run it. The strategy with the numbers is Workbooks `measure/runs/primary_v2_look_20261020/strategy-s9-f3.md` (5b34a772). This note is not a task.

## Phase 1

- [~] 1.1 Scope and tests: read the Workbooks diff of 508a40e1 (read only) and write measure/tracks/primary_print_kit_look_sync_r3_20261213/scope.md (the file list of the port, the design, the risks, whether the sync pin moves); then write the Red tests that fail today for B-4 and N11, and the controls that pass (the classic golden body stays byte-identical; N11 is chibi look only: a classic lesson keeps its score box), and commit them alone. Evidence: commit SHA.
- [ ] 1.2 Port: make the print kit carry B-4 and N11, regenerate kit.generated.ts with the sync script, all kit tests pass, the classic golden body is byte-identical. Evidence: commit SHA.

## Phase 2: Compare and report

- [ ] 2.1 Compare: print one Primary lesson with a score box with the kit and compare it with the Workbooks print at the pin; include a lesson with 4 questions and one with another count if one exists; record the comparison path under this task: measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/comparison.md. No push, no deploy. Evidence: the comparison path.
- [ ] 2.2 Classic print sweep: the same 8 lessons as in round 2 (Origins 1 l01 and l14, Origins 2 l01 and l11, Origins 3.1 l01 and l03, Quest 4 l01 and l09), kit against Workbooks at the new pin; record the result in measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/classic-sweep.md. A difference that is not allowed goes to Green. Evidence: the record path.
- [ ] 2.3 Closeout: archive the card. Push master. Report the facts changed. Send the commit SHA of the port to the PM. Evidence: the port SHA.
