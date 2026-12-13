# Plan — Primary print kit look sync, round 3

Status: active since 2026-12-13 (PM 2026-12-13 16:30).

Light card. One registry line in `measure/tracks.md`. No spec, no review, no gates.
Follow-up of the archived card `primary_print_kit_look_sync_20261127` (round 2). The method is the same: port, then comparison.
The port carries two Workbooks changes: rule B-4 (the tall step 3 group stays on one page, `chibi-quest-styles.ts`) and N11 (the score box reads the number of questions of the lesson: "/ 4", Excellent (4/4), Good (3/4), Review needed (2 or less); chibi look only).
Pin: the Workbooks commit 508a40e1 (the Green role resolves the full sha and checks that it holds the kit files; the kit sync pin of round 2 was d9a83b24e981c754364b7fe919456b1e0abad243).
The Workbooks repository is read only. Never write there.
Note: rule A-1 (keep step 4 with step 5) closes 13 lone boxes in 5 books and moves every page of 11 books. Workbooks does not run it. The strategy with the numbers is Workbooks `measure/runs/primary_v2_look_20261020/strategy-s9-f3.md` (5b34a772). This note is not a task.

## Phase 1

- [x] 1.1 Scope and tests: read the Workbooks diff of 508a40e1 (read only) and write measure/tracks/primary_print_kit_look_sync_r3_20261213/scope.md (the file list of the port, the design, the risks, whether the sync pin moves); then write the Red tests that fail today for B-4 and N11, and the controls that pass (the classic golden body stays byte-identical; N11 is chibi look only: a classic lesson keeps its score box), and commit them alone. Evidence: commit SHA. `a08f88b`
  - Evidence: Red command `pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print` exit 1, 16 failed and 42 passed (58 tests).
  - Evidence: the 16 failing tests by group. Pin (2): chibi-look-r3 and chibi-look, the kit is still at d9a83b24.
  - Evidence: B-4 rules, comments, and render: the `.chibi-hero-row` and `.chibi-hero-row .paragraph` rules still hold `break-inside: avoid`, expected `auto`.
  - Evidence: N11: the comprehension-check partial holds "/ 5" and fixed labels. The chibi score box prints "/ 5" for 4 questions, for the fixture lesson, for counts 0, 1, 2, 3 and 6, for the 11 chibi series, for an explicit look, and with no state between renders.
  - Evidence: controls that pass today: the rest of the step 3 group keeps its rules, one keep container, N11 chibi with 5 items, the classic score box (6 count tests, 5 series, no score_total in the classic document), the classic golden body test.
  - Evidence: 30 mutations (12 for B-4, 18 for N11) each failed a named test after a simulated implementation passed all 58 tests. One survivor (no clamp at 0 on the Good band) was closed with a 0-question test.
  - Evidence: lint exit 0 and tsc exit 0 in packages/domain.
  - Evidence: Workbooks 508a40e1 resolves to 508a40e1f47e43bab2cda8c29310ae5488e0e3ec. The pin moves from d9a83b24 to 508a40e1, the only one of 132 commits in that range that touches a kit path.
  - Evidence: for Green: score_total, score_good = max(total-1,0), score_review = max(total-2,0) in render.ts for chibi only. Regenerate kit.generated.ts with the sync script at the new pin.
  - Evidence: not proved by unit tests: that the step 3 group stays on one page (task 2.1 comparison covers it). An absent comprehension_questions list is not pinned (an empty list pins /0).
  - Evidence: Red route claude-agent/sonnet#high. Files: red-tests.md, scope.md, the log measure/runs/primary_print_kit_look_sync_r3_20261213/mid-red-a08f88b.log.
- [x] 1.2 Port: make the print kit carry B-4 and N11, regenerate kit.generated.ts with the sync script, all kit tests pass, the classic golden body is byte-identical. Evidence: commit SHA. `4432b44`
  - Evidence: Green command `pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print` exit 0, 4 files, 58 tests pass (before: exit 1, 16 failed, 42 passed).
  - Evidence: The classic golden body test passes unchanged.
  - Evidence: The full domain suite exit 0: 203 files passed, 4 skipped; 2633 tests passed, 19 skipped.
  - Evidence: Domain lint exit 0 (0 errors, 38 warnings). Domain tsc exit 0.
  - Evidence: The primary-advantage print page test passes (8 tests). The primary-advantage tsc exit 0.
  - Evidence: The sync ran at the pin 508a40e1f47e43bab2cda8c29310ae5488e0e3ec: 5 generated lines changed in kit.generated.ts, 38 font files reported, no font-file diffs.
  - Evidence: Files: packages/domain/src/primary-books/print/render.ts and kit.generated.ts. No test was edited.
  - Evidence: Doctor fails on the V2 pin hash as expected. The pin is refreshed in the closeout handoff.
  - Evidence: Green route openai/gpt-6-luna#high (Red claude-agent/sonnet#high). Log: measure/runs/primary_print_kit_look_sync_r3_20261213/jr-green-bce44c1cc.log.

## Phase 2: Compare and report

- [~] 2.1 Compare: print one Primary lesson with a score box with the kit and compare it with the Workbooks print at the pin; include a lesson with 4 questions and one with another count if one exists; record the comparison path under this task: measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/comparison.md. No push, no deploy. Evidence: the comparison path.
- [ ] 2.2 Classic print sweep: the same 8 lessons as in round 2 (Origins 1 l01 and l14, Origins 2 l01 and l11, Origins 3.1 l01 and l03, Quest 4 l01 and l09), kit against Workbooks at the new pin; record the result in measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/classic-sweep.md. A difference that is not allowed goes to Green. Evidence: the record path.
- [ ] 2.3 Closeout: archive the card. Push master. Report the facts changed. Send the commit SHA of the port to the PM. Evidence: the port SHA.
