# Plan — Primary print kit look sync, round 3

Status: active since 2026-12-13 (PM 2026-12-13 16:30).

Light card. One registry line in `measure/tracks.md`. No spec, no review, no gates.
Follow-up of the archived card `primary_print_kit_look_sync_20261127` (round 2). The method is the same: port, then comparison.
The port carries two Workbooks changes: rule B-4 (the tall step 3 group stays on one page, `chibi-quest-styles.ts`) and N11 (the score box reads the number of questions of the lesson: "/ 4", Excellent (4/4), Good (3/4), Review needed (2 or less); chibi look only).
Pin: the Workbooks commit 508a40e1 (the Green role resolves the full sha and checks that it holds the kit files; the kit sync pin of round 2 was d9a83b24e981c754364b7fe919456b1e0abad243).
The Workbooks repository is read only. Never write there.
Note: rule A-1 (keep step 4 with step 5) closes 13 lone boxes in 5 books and moves every page of 11 books. Workbooks does not run it. The strategy with the numbers is Workbooks `measure/runs/primary_v2_look_20261020/strategy-s9-f3.md` (5b34a772). This note is not a task.
Note: PM 2026-12-13 18:20: the card ports two Workbooks commits: 508a40e1 (rules B-4 and N11) and f2018d52 (dashboard/lib/template-renderer.ts, 1 line: the score total reads a lesson with no questions as zero; not a kit path, so the kit sync pin stays at 508a40e1f47e43bab2cda8c29310ae5488e0e3ec; the line lands in render.ts); the closeout sends the PM one port SHA that holds all three Workbooks commits: 4e2d3403b19c9439111134ee650d72b447f59bd1. The SHA 743bd3f21 was the port SHA before f32514b1 (the first kit commit from which both earlier commits stay held up to HEAD; 4432b443c held both but 118bc0fad removed the f2018d52 read, and 743bd3f21 restored it).
Note: PM 2026-12-13 19:30: a third Workbooks commit belongs to round 3: f32514b1 (task S9.F4, the score box for few items: dashboard/lib/template-renderer.ts +6, templates/partials/primary/comprehension-check.html +4); the partial is a kit path, so the kit pin moves from 508a40e1 to f32514b1b99f189c485403440a0f8e8c6d7c3d6e; the template-renderer lines land in render.ts; the Red row came first; if Workbooks Review A of S9.F4 changes it again, the PM sends that id; the closeout sends the PM one port SHA that holds all three commits (the Green commit of the f32514b1 port, which is later than 743bd3f21: the closeout resolves it).

## Phase 1 [checkpoint: 4e2d340]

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
  - Evidence: not proved by unit tests: that the step 3 group stays on one page (task 2.1 comparison covers it). An absent or empty list is pinned by the f2018d52 rows; since f32514b1 the chibi look prints no score box for it.
  - Evidence: Red route claude-agent/sonnet#high. Files: red-tests.md, scope.md, the log measure/runs/primary_print_kit_look_sync_r3_20261213/mid-red-a08f88b.log.
  - Evidence: Addendum Red row for f2018d52 (route claude-agent/sonnet#high, run_id 10902, commits 23da50324 and log 9abb01317, test file packages/domain/src/primary-books/print/__tests__/chibi-look-f2018d52.test.ts, rows R-f2018d52-1 to R-f2018d52-6, note in red-tests.md "Addendum: f2018d52").
  - Evidence: At HEAD the six rows pass (the fix is present). At 118bc0fad (the crash `!.length`) four fail (R-f2018d52-1, 3, 5, 6) with TypeError: Cannot read properties of undefined (reading 'length') at render.ts:157. R-f2018d52-2 and 4 (empty list) pass as controls.
  - Evidence: Five mutations each fail a named row: m1 absent list throws: rows 1, 3, 5, 6; m2 absent list counts as 5: 1, 5, 6; m3 empty list counts as 5: 1, 2, 5, 6; m4 classic score fields set: 6; m5 empty total shown as "/ 1": 1, 2, 5, 6.
  - Evidence: lint and tsc exit 0. Expected values come from the f2018d52 diff, the 508a40e1 partial and the 4432b443c^ classic partial.
  - Evidence: History: the behavior was already in the kit; 118bc0fad removed it by mistake (the orchestrator instruction was wrong) and 743bd3f21 restored it. Review A round 2 found it as A-6 and round 3 closed it.
  - Evidence: Addendum 2 Red row for f32514b1 (route claude-agent/sonnet#high, run_id 10908, commits e4782d767 and log 0c0478998, new test file packages/domain/src/primary-books/print/__tests__/chibi-look-f32514b1.test.ts, rows R-f32514b1-1 to R-f32514b1-12, scope.md section 9, red-tests.md "Addendum 2: f32514b1").
  - Evidence: Red command `pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/print` exits 1 with 15 failed and 77 passed (92 tests).
  - Evidence: The chibi look prints no score box for 0 items or no list, and no Good row for 1 item. 2 or more items and the classic look are unchanged. Classic output is equal in 46 of 46 Workbooks documents before and after f32514b1. No real lesson has a few-item count (all 154 chibi lessons have 4 items).
  - Evidence: The pin moves to f32514b1b99f189c485403440a0f8e8c6d7c3d6e (the only one of 62 later Workbooks commits on a kit path; the sync changes 4 generated lines).
  - Evidence: The simulated port passed 92 of 92 and 26 mutations each failed a named test. The mid-red gate printed PASS: mid-red gate passed.
  - Evidence: DEVIATION: Red updated five existing rows (the N11 chibi 0 and 1 rows in chibi-look-r3.test.ts, R-f2018d52-1, -2 and -5, the absent-list test in green-r3-remediation.test.ts) and the pin constants and the render.test.ts field list to the f32514b1 text, because the old text cannot hold for 0 and 1 items. The review checks that no assertion was weakened.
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
  - Evidence: Round 4 f32514b1 port commit: `4e2d3403b19c9439111134ee650d72b447f59bd1` (kit pin and score visibility flags).

## Phase 2: Compare and report [checkpoint: 06021af]

- [x] 2.1 Compare: print one Primary lesson with a score box with the kit and compare it with the Workbooks print at the pin; include a lesson with 4 questions and one with another count if one exists; record the comparison path under this task: measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/comparison.md. No push, no deploy. Evidence: the comparison path. `a2acda8`
  - Evidence: Lessons q6-2/5, q5/1 and a9-3/14 (4 questions each; all 154 chibi lessons have 4 questions, so no lesson with another count exists) plus two synthetic variants of q6-2/5 with 3 and 6 questions.
  - Evidence: The kit body equals the Workbooks body at the pin 508a40e1f47e43bab2cda8c29310ae5488e0e3ec in all 5 documents. Allowed differences only: QR masks, font src URL, head script. The look CSS is equal.
  - Evidence: B-4: `.chibi-hero-row` and `.chibi-hero-row .paragraph` hold `break-inside: auto` in both.
  - Evidence: The score box text is equal. 4 questions: "/ 4", Excellent (4/4), Good (3/4), Review needed (2 or less). 3 questions: (3/3) (2/3) (1 or less). 6 questions: (6/6) (5/6) (4 or less).
  - Evidence: PDFs (Chrome A4 plain print): page counts 15, 14, 16, 14, 15 are equal for kit and Workbooks, and the text is equal on every page. 2 pages per lesson differ at 50 dpi, only in the QR boxes.
  - Evidence: The step 3 group (header, QR box, legend, hero row) is on one page in kit and Workbooks for all 5.
  - Evidence: Not verified: the browser print page, Paged.js printing, the other 151 lessons, a lesson with no question list, bucket pictures. Workbooks node_modules is the head install.
  - Evidence: Record path measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/comparison.md.
- [x] 2.2 Classic print sweep: the same 8 lessons as in round 2 (Origins 1 l01 and l14, Origins 2 l01 and l11, Origins 3.1 l01 and l03, Quest 4 l01 and l09), kit against Workbooks at the new pin; record the result in measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/classic-sweep.md. A difference that is not allowed goes to Green. Evidence: the record path. `06021af`
  - Evidence: 8 lessons (Origins 1 l01 and l14, Origins 2 l01 and l11, Origins 3.1 l01 and l03, Quest 4 l01 and l09): the kit body equals the Workbooks body at the pin in all 8. The classic print CSS blocks are equal (2037 and 12909 characters). No difference outside the allowed list.
  - Evidence: Control Origins 3.2 l05: the Workbooks render is byte-equal to lesson-05-no-key.html (836716 characters), and the kit body equals the golden body.
  - Evidence: Not verified: PDFs, a real browser print page, the other 48 lessons, Origins 3.1 e12, pictures, the answer-key page. Workbooks node_modules is the head install.
  - Evidence: Record path measure/tracks/primary_print_kit_look_sync_r3_20261213/print-check/classic-sweep.md.

## Phase 3: Review and closeout [checkpoint: f2c7232]

- [x] 3.1 One review pass of the Phase 1 and Phase 2 work (port diff 4432b443c against the Red tests and the spec). `f2c7232`
  - Evidence: Review A round 3 (claude-agent/opus#high, run_id 10900, head dba9c9b7e): pass, 0 new findings; A-6, A-7 and A-8 closed; classic output byte-identical in 170 of 170 documents; 24 of 24 chibi documents differ only in the chibi CSS block and the score box; 19 of 19 mutations caught; print tests 64 pass, domain suite 2640 pass and 19 skipped, print page tests 8 pass.
  - Evidence: Independence limit: the reviewer is the same family as the Red author (only claude and openai had quota; Green is openai). The PM order for f2018d52 arrived after this review started, so a fresh Review A runs on the full range including the f2018d52 row.
  - Evidence: Run files review-a-9dd8237, review-a-5cde75a and review-a-dba9c9b (json and log) in measure/runs/primary_print_kit_look_sync_r3_20261213/.
  - Evidence: Review A rounds 4 and 5 (claude-agent/opus#high, run_ids 10904 and 10912). Round 4 (head 66829b3a7): PASS, 0 Blockers, 1 Minor (A-9: a stale plan line, fixed in 26294e49a).
  - Evidence: Round 5 (head f2c7232647642d510ec0491e2bc592b751481a5d) covers all three Workbooks commits 508a40e1, f2018d52 and f32514b1: PASS, 0 Blockers, 0 Majors, 3 Minors.
  - Evidence: A-10: a test comment in chibi-look-f32514b1.test.ts line 11 says f32514b1 changes two files. It changes three. The third is a Workbooks test fixture that is not a kit path.
  - Evidence: A-11: the plan lacked these lines (fixed by this record). A-12: comparison.md and classic-sweep.md still name the 508a40e1 pin (a note is added to both files).
  - Evidence: The gate printed PASS: review-a gate passed. 38 of 38 mutations were caught. Classic output is byte-identical in 210 of 210 documents.
  - Evidence: 84 of 84 chibi documents follow the f32514b1 rules: no box for 0 items or no list, no Good row for 1 item, unchanged for 2 or more.
  - Evidence: kit.generated.ts and the 38 fonts are byte-identical to a fresh sync at f32514b1b99f189c485403440a0f8e8c6d7c3d6e, the only kit-path commit of 62 later Workbooks commits.
  - Evidence: The records hold: 156 of 156 documents (all 154 real chibi lessons and the 3- and 6-item variants) are byte-identical to the 508a40e1 port.
  - Evidence: Print tests 92 pass. Domain suite 2668 pass and 19 skipped. Print page tests 8 pass. tsc and lint pass.
  - Evidence: Independence limit: Review A rounds 2 to 5 ran on claude-agent/opus#high because only claude and openai had quota (Red claude sonnet, Green openai; minimax was blocked by its provider on round 1). The reviewer wrote none of the code.
  - Evidence: Port SHA for the PM: 4e2d3403b19c9439111134ee650d72b447f59bd1 (the Green commit that holds 508a40e1, f2018d52 and f32514b1; no later commit changes render.ts, kit.generated.ts or the fonts).
  - Evidence: Result files review-a-9dd8237, review-a-5cde75a, review-a-dba9c9b, review-a-66829b3 and review-a-f2c7232 (json and log) in measure/runs/primary_print_kit_look_sync_r3_20261213/.
- [x] 3.2 Closeout: phase acceptance (Phase 1, 2 and 3), final acceptance, archive the card, push master together with the state machine card, report the facts changed, send the PM one port SHA 4e2d3403b19c9439111134ee650d72b447f59bd1 that holds all three Workbooks commits (508a40e1, f2018d52, f32514b1). Evidence below.
  - Evidence: final acceptance PASS at a5fe5a7d0 (route claude-agent/sonnet#xhigh, run_id 10923): 0 Blockers, 2 Minors, 7 Nits. Result files `measure/runs/primary_print_kit_look_sync_r3_20261213/final-acceptance-a5fe5a7.json` and `measure/runs/primary_print_kit_look_sync_r3_20261213/final-acceptance-a5fe5a7.log`.
  - Evidence: FA-2: the f2018d52 fix came before the PM order, and the Red row passes at HEAD. Its failing-first proof is the failure at 118bc0fad.
  - Evidence: phase acceptances pass at a5fe5a7d0: `phase-acceptance-p1-a5fe5a7`, `phase-acceptance-p2-a5fe5a7` and `phase-acceptance-p3-a5fe5a7` (json and log). Review A rounds 1 to 5 are done (task 3.1).
  - Evidence: the three Workbooks commits (508a40e1, f2018d52, f32514b1) are ported. The port SHA for the PM is 4e2d3403b19c9439111134ee650d72b447f59bd1. The kit pin is f32514b1b99f189c485403440a0f8e8c6d7c3d6e.
  - Evidence: facts changed for the PM, company-facing: none.
  - Evidence: facts changed for the PM, internal: the Primary print kit now carries rules B-4 and N11. The score total of a lesson with no questions is 0. The chibi look prints no score box for 0 items or no list, and no Good row for 1 item.
  - Evidence: classic output is unchanged: 210 of 210 documents are byte-identical. All 154 chibi lessons have 4 items, so no printed book changes.
  - Evidence: rule A-1 (keep step 4 with step 5) is not ported, because Workbooks does not run it.
  - Evidence: the kit is not live. The push builds no-traffic candidates and the PM promotes them.
