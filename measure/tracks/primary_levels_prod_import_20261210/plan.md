# Plan — Primary levels 5-9 production import (light card)

Why: Workbooks writes the Primary level 5-9 lessons to production primary_v2. Each level then needs an import and a tag backfill. PM order 2026-12-10 10:40. Daniel approved these lessons into the app (Google Task Rl9uUWJfNk5randUOUlFMw).

Outcome: primary-levels-5-9-monorepo.

Rules: Light card. No spec, no review, no gates. The orchestrator runs the production steps on the PM's order of 2026-12-10 10:40; the secret never leaves the command. The importer is a CLI script.

## Access

- `DIRECT_DATABASE_URL` comes from Secret Manager `PRIMARY_V2_DATABASE_URL` (project `primary-advantage`).
- Read the URL inside the command only, through `dashboard/scripts/db/proxy-url.js` in the Workbooks repository.
- The Cloud SQL proxy listens on `127.0.0.1:5433`.
- Never print the URL. Never put it in a file, plan, log or commit.

## Phase 0a: parser fix, Red and Green

- [x] 0.1 Red: tests in packages/domain/src/primary-books/ that fail today: splitVocabularyNode and toTagRows accept english.vocabulary.skill.<word>.<pos>[.<n>] with n a positive integer; both ids english.vocabulary.skill.stomach-ache.noun and english.vocabulary.skill.stomach-ache.noun.2 give two word-node rows with the FULL node id kept in nodeId; no-one.pronoun.2 parses; rejects: n = 0, n not an integer, a seventh segment, wrong prefix. Branch fix/primary-vocab-sense-id, created from master. New tests in packages/domain/src/primary-books/__tests__/mapping.test.ts. Test commit `310c17a`
  Red command: pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/__tests__/mapping.test.ts. Exit 1. Result: 3 failed, 20 passed, 23 total.
  Fails today: "reads the word and the part of speech from an id with a sense number"; "reads a hyphenated word with a sense number"; "keeps two senses of one word as two nodes with their own full ids".
  Failure reason: toTagRows throws `vocabulary node id "english.vocabulary.skill.stomach-ache.noun.2" is not english.vocabulary.skill.<word>.<pos>`.
  Passes today: the three reject tests. They cover n = 0, n = -1, n = "x", a seventh segment, a wrong prefix, and too few segments.
  The reject tests throw today because the segment count is wrong, not because of the sense rule.
  Lint on the test file: exit 0. Types for packages/domain: exit 0.
  No production file changed. The private function splitVocabularyNode stays private. The tests reach it through toTagRows.
- [x] 0.2 Green: the smallest change in splitVocabularyNode so the Red tests pass; keep the full node id wherever the link rows store the node (two senses stay two nodes; check the unique keys of primary_article_word_nodes and the dedupe in toTagRows, which already keys on the node id); packages/domain tests and lint pass. `ee3fd46`
  Red target: the three failing tests above. The rule is a positive integer sense number, matched by /^[1-9][0-9]*$/.
  The word and the part of speech stay the third and fourth segments. The full node id stays in nodeId.
  Change: splitVocabularyNode now matches `english.vocabulary.skill.<word>.<pos>[.<n>]`, with n = /^[1-9][0-9]*$/. No migration: the unique key of primary_article_word_nodes is (article_id, node_id). The backfill dedupes on the full nodeId and takes word and pos from the export.
  Targeted: `pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/__tests__/mapping.test.ts`. Exit 0. Result: 23 passed.
  Package test: exit 0. Result: 2395 passed, 19 skipped (186 files passed, 4 skipped). check-types: exit 0. lint: exit 0, 0 errors, 38 pre-existing warnings.

## Phase 0b: parser fix, pull request

- [x] 0.3 Open one pull request for fix/primary-vocab-sense-id, wait for CI green, merge on green, record the merge sha here. PR #27 merged 2026-12-10 (CI run 48475302257 green). `7af0029`

## Phase 0c: parser fix for a vocabulary id without a part of speech, Red and Green

- [x] 0.4 Red: tests in packages/domain/src/primary-books/__tests__/mapping.test.ts (new describe block) that fail today: english.vocabulary.skill.a-m-for-time and english.vocabulary.skill.p-m-for-time parse, word and pos both equal the segment ("a-m-for-time"), the full node id stays in nodeId; they still give two distinct rows from a package that also holds english.vocabulary.skill.a-m.adverb; rejects stay: three segments (english.vocabulary.skill), a seventh segment, a wrong prefix, an empty word, a sense number without a pos. Branch fix/primary-vocab-no-pos in the worktree /home/daniebo/Desktop/rama-worktrees/primary-vocab-no-pos. `8818c9a`
  Red command: pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/__tests__/mapping.test.ts. Exit 1. Result: 3 failed, 26 passed, 29 total.
  Fails today: "reads a four-segment id as a word whose part of speech is the same segment"; "reads the p.m. node the same way"; "keeps the no-pos node and a pos node of the same word as two rows".
  Failure reason: toTagRows throws `q6-1/1: vocabulary node id "english.vocabulary.skill.a-m-for-time" is not english.vocabulary.skill.<word>.<pos>[.<n>]`.
  Passes today: the three new reject tests and the 23 existing tests. The reject tests cover three segments, a seventh segment, a wrong prefix, an empty word, an empty pos, and the sense numbers 0, 01, and x.
  No production file changed. splitVocabularyNode stays private. The tests reach it through toTagRows.
- [x] 0.5 Green: the smallest change in splitVocabularyNode; packages/domain tests, check-types and lint pass; the V2 architecture pin is refreshed (mapping.ts is an analyzer input). `66b7fe1`
  Green: mapping.ts regex now takes english.vocabulary.skill.<word> (pos = the same segment). Pin refresh commit 1313261. mapping.test.ts 29 passed; domain test 2467 passed, 19 skipped; check-types and lint exit 0 (0 errors); architecture check v2 exit 0, parseErrors=0.
  One old test fixed: the sense-number block listed the four-segment id english.vocabulary.skill.noun as a reject; it now lists the three-segment id english.vocabulary.skill.

## Phase 0d: parser fix, pull request

- [x] 0.6 Open one pull request for fix/primary-vocab-no-pos, wait for CI green, merge on green (PM order 2026-12-10 for the same class: PR #27), record the merge sha here. PR #29 merged 2026-12-11, merge commit `16c949458`. In master by merge commit `314f2a4a1`.

## Phase 1

- [x] 1.1 Level 5 (book q5 and bank-5): linked 50/50 on production on 2026-12-10 (backfill from tags.json 48494fbc, quest-5 import, three-link count 50 of 50 in each set; evidence below). `86837aa`
  Dry run 2026-12-10 (read-only, production primary_v2, folder ~/Desktop/Workbooks/content/primary/quest-5, 14 packages, meta key q5): 13 linked (q5/1 to q5/11, q5/13, q5/14), 0 linked-new, 0 unmapped, 0 skipped, 1 failed.
  STOP: quest-5/l12.json (q5/12) fails to parse: vocabulary node id english.vocabulary.skill.stomach-ache.noun.2 does not match english.vocabulary.skill.<word>.<pos> (the hyphen in stomach-ache). The step stays open until Workbooks fixes that package; the PM routes it. The real import also waits for the Workbooks line "level 5 written".
  Dry run 2, 2026-12-10, after the parser fix (PR #27, 7af0029): quest-5, 14 packages, 14 linked-new, 0 linked, 0 unmapped, 0 skipped, 0 failed; q5/12 now parses. All 14 package files were regenerated by Workbooks today (modification times 11:01 to 11:46); the packages now name their db.new article. The real import waits for the Workbooks line "level 5 written".
  Bank check 2026-12-10 13:35 (read-only, PM order): bank-5 holds 36 packages (role bank); the importer skips every bank package by design (import.ts:69, role not workbook), so the 36 bank articles need no import: all 36 already exist in production with their questions (360 mcq, 180 saq, 180 laq, 36 flashcards). Today none of the 50 level 5 articles (14 quest-5 + 36 bank-5) has a row in primary_article_objectives, primary_article_word_nodes or primary_question_objectives.
  Gap: backfill-primary-tags matches a bank article only by the package db.new (backfill.ts:151-164); the export file Workbooks/content/primary/tags.json dates from 2026-11-26 and no package in it has a new block, so a backfill today finds 250 of 800 packages and misses all 36 bank-5 and all 14 quest-5. Smallest fix, no repository change: Workbooks re-runs the tag export (dashboard/lib/lesson-package/tag-export.ts) after the injection, then backfill-primary-tags --dry-run on the fresh file must report the 50 articles matched. The importer writes question objectives for neither linked nor linked-new packages (import.ts:89, :196); the backfill writes them. So the order for level 5 is: import the 14 quest-5 packages, then the backfill from the fresh export for all 50, then the count. Starts on the PM line 'level 5 verified'.
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
  Level 5 run 2026-12-10 (PM line 16:35, tags.json 48494fbc): all steps on production primary_v2, in the PM order, no stop. Step 1 backfill dry run: 800 packages, 300 matched, 0 questions unmatched, 0 key drift, 500 not found (all levels 6-9: a7, a8, a9, bank-6 to bank-9, q6-1, q6-2); 0 of the 50 level 5 keys not found (14 q5/*, 36 bank-5/*).
  Step 2 real backfill: same counts; wrote 5508 primary_article_objectives, 6743 primary_question_objectives, 4132 primary_article_word_nodes rows across the 300 matched packages (the 250 legacy packages of levels 1-4 were rewritten too; the backfill is idempotent). Step 3 real quest-5 import: 14 lessons, 14 linked-new, 0 new articles, 0 unmapped, 0 failed; the import replaced the article-objective and word-node rows of the 14 quest-5 articles and left their question rows from the backfill (checked in the code: import.ts:193-198, deleteLinks withQuestions false).
  Step 4 read-only count, all 50 articles have rows in all three sets: quest-5 14/14 (148 article objectives, 227 word nodes, 376 question objectives); bank-5 36/36 (237, 479, 901); total 50/50 (385 article objectives, 706 word nodes, 1277 question objectives). primary_book_lessons: 14 rows for q5/1 to q5/14 (was 0). The 36 bank-5 articles were written by the backfill only; no import is needed for them.
- [x] 1.2 Level 6 (books q6-1, q6-2, bank-6): running since 2026-12-11 on the PM line 'level 6 verified 100/100, tags.json b59f8250'. Order: tags.json check, backfill-primary-tags dry run (must find all 100 level 6 keys), real backfill, quest-6 import dry run and real import, then the read-only three-link count for the 100 articles and the book lesson rows of the quest-6 keys. Any 0 or a miss stops the run. `314f2a4`
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
  Level 6 run 2026-12-11 (PM order 01:35, after PR #29 `16c949458`): all steps on production primary_v2, no stop.
  Step 0 (read-only check before the import): the proxy listened on 127.0.0.1:5433; no import or backfill process was alive. The count script /tmp/opencode/step6-count.ts reported the backfill state: 100 of 100 level 6 articles with rows in all three sets (769 article objectives, 1400 word nodes, 2741 question objectives); primary_book_lessons 0 of 28 for the quest-6 keys.
  Step 1 dry run quest-6.1: 14 packages, 14 linked-new, 0 linked, 0 new articles, 0 unmapped, 0 skipped, 0 failed. Exit 0.
  Step 2 dry run quest-6.2: 14 packages, 14 linked-new, 0 linked, 0 new articles, 0 unmapped, 0 skipped, 0 failed. Exit 0.
  Step 3 real import quest-6.1 (background, log /tmp/opencode/step6-import-61.log): 14 lessons, 14 linked-new, 0 new articles, 0 unmapped, 0 skipped, 0 failed. Exit 0.
  Step 4 real import quest-6.2 (background, log /tmp/opencode/step6-import-62.log): 14 lessons, 14 linked-new, 0 new articles, 0 unmapped, 0 skipped, 0 failed. Exit 0.
  Step 5 read-only count after the import: quest-6 28/28 articles with rows in all three sets (333 article objectives, 475 word nodes, 879 question objectives); bank-6 72/72 (436, 925, 1862); total 100/100 (769, 1400, 2741). The quest-6 article objectives (333) and word nodes (475) are the counts after the import, and they are the same numbers as the backfill counts before it: the import replaced those rows with the same rows from the package tags. The question objectives stayed 879 for quest-6, because the import does not write question rows.
  primary_book_lessons: 28 of 28 keys with rows, 28 rows (was 0). The broad scan of q6-% and bank-6/% returned 28 rows.
  q6-1/1 (article db42e331-4126-41b9-bc72-a1ef3967e2a5): 16 word nodes, with english.vocabulary.skill.a-m-for-time and english.vocabulary.skill.p-m-for-time among them (word and pos both the segment). It also has 12 article objectives, 34 question objectives and 1 book lesson row.
  Merge: master took origin/master (16c949458, PR #29) in merge commit 314f2a4a1. The fix is in packages/domain/src/primary-books/mapping.ts (line 220) and packages/domain/src/primary-books/__tests__/mapping.test.ts (line 219 onward). Targeted test: 29 passed, exit 0.
  - Follow-up (report line only, not a key): coverage.ts matches a glossary entry to a node by word and splits the node pos on '-'; a no-pos node has pos equal to its word, so a glossary entry with its own pos can show as wordPosMismatch in the coverage report. Not changed.
- [b] 1.3 Level 7 (books a7-1, a7-2): same steps as levels 5 and 6: tags.json check (unmodified at the sha of the PM line), backfill-primary-tags dry run (must find every level 7 key: a7-1/*, a7-2/*, bank-7/*), real backfill (for the keys of the level, from a subset file when the full file would pass the 60 minute tool limit), import dry run and real import of the workbook packages (every package linked or linked-new, 0 unmapped, 0 failed), then the read-only three-link count for all level 7 articles and the book lesson rows of its keys. Starts on the PM line 'level 7 verified N/N, tags.json <sha>' (Workbooks writes and verifies, then re-exports tags.json; the PM forwards it). deferred:workbooks Task 1.3
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
- [b] 1.4 Level 8 (books a8-1, a8-2, a8-3): same steps as levels 5 and 6: tags.json check (unmodified at the sha of the PM line), backfill-primary-tags dry run (must find every level 8 key: a8-1/*, a8-2/*, a8-3/*, bank-8/*), real backfill (for the keys of the level, from a subset file when the full file would pass the 60 minute tool limit), import dry run and real import of the workbook packages (every package linked or linked-new, 0 unmapped, 0 failed), then the read-only three-link count for all level 8 articles and the book lesson rows of its keys. Starts on the PM line 'level 8 written' plus a fresh tags.json export that carries db.new for a8-1, a8-2, a8-3 and bank-8 (Workbooks writes and verifies, then re-exports tags.json; the PM forwards it). deferred:workbooks Task 1.4
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
  Readiness check 2026-12-11 (local only, no production read and no production write): the 150 level 8 packages (42 adventure-8.x workbook + 108 bank-8) parse clean, 150 tagged, 0 failed. All 880 level 8 and level 9 objective short ids resolve in the code key (300 key entries, 0 missing, 0 key drift against the export). Every level 8 vocabulary node id matches english.vocabulary.skill.<word>[.<pos>[.<n>]]. The domain suite passes on the merged master (2575 passed, 19 skipped) and check-types exits 0.
  Gate reason: 0 of the 150 level 8 packages carry db.new. Workbooks has not written level 8 to production primary_v2 (its last commits are the level 6 publish 5f4108c6 and the level 7 pass B a7b5fa26). The current export (tags.json, generatedAt 2026-12-10T18:08:18Z, 800 packages) carries db.new for 150 packages only (q5, q6-1, q6-2, bank-5, bank-6) and no level 8 block.
  Risk if the run starts early: without db.new the importer cannot link the level 8 articles. The 38 packages with meta.replaces would look up the legacy map, and an unmapped one stops the step. The 4 adventure-8.3 lessons l11 to l14 carry no legacy id, so the importer would create their articles and the Workbooks write would duplicate them.
- [b] 1.5 Level 9 (books a9-1, a9-2, a9-3): same steps as levels 5 and 6. Starts on the PM line 'level 9 written' plus a fresh tags.json export that carries db.new for a9-1, a9-2, a9-3 and bank-9 (Workbooks writes and verifies, then re-exports tags.json; the PM forwards it). deferred:workbooks Task 1.5
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
  Readiness check 2026-12-11 (local only): the 150 level 9 packages (42 adventure-9.x workbook + 108 bank-9) parse clean, 150 tagged, 0 failed. 0 of the 150 carry db.new, and all 150 are approved. The level 9 run waits behind the level 8 run.

Wait: Task 1.1b real import and later levels wait for the Workbooks line "level N written", forwarded by the PM. Level 7 waits on the Workbooks level 7 tags.json export. Level 8 waits on the Workbooks level 8 write and a fresh export. Level 9 waits on the Workbooks level 9 write and a fresh export. The local readiness checks for levels 8 and 9 pass on 2026-12-11, so the runs need no code change in this repository.
