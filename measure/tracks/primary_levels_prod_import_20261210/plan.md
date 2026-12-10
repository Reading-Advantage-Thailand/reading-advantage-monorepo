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

- [~] 0.3 Open one pull request for fix/primary-vocab-sense-id, wait for CI green, merge on green, record the merge sha here.

## Phase 1

- [b] 1.1 Level 5 (book q5): dry run done 2026-12-10 (13 of 14 linked; q5/12 fails to parse on the hyphen of stomach-ache). Waits for Workbooks: fix quest-5/l12.json and write "level 5 written"; then re-run the dry run (must show 14 of 14 linked or linked-new), do the real import, backfill the tags, count, report. deferred:workbooks Task 1.1
  Dry run 2026-12-10 (read-only, production primary_v2, folder ~/Desktop/Workbooks/content/primary/quest-5, 14 packages, meta key q5): 13 linked (q5/1 to q5/11, q5/13, q5/14), 0 linked-new, 0 unmapped, 0 skipped, 1 failed.
  STOP: quest-5/l12.json (q5/12) fails to parse: vocabulary node id english.vocabulary.skill.stomach-ache.noun.2 does not match english.vocabulary.skill.<word>.<pos> (the hyphen in stomach-ache). The step stays open until Workbooks fixes that package; the PM routes it. The real import also waits for the Workbooks line "level 5 written".
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
- [ ] 1.2 Level 6 (books q6-1, q6-2)
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
- [ ] 1.3 Level 7 (books a7-1, a7-2)
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
- [ ] 1.4 Level 8 (books a8-1, a8-2, a8-3)
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.
- [ ] 1.5 Level 9 (books a9-1, a9-2, a9-3)
  (1) In `packages/domain` run: `pnpm import-lesson-packages <the Workbooks folders of the level's books under ~/Desktop/Workbooks/content/primary/> --dry-run` on production; every package must be `linked` or `linked-new`; any `unmapped` stops the step.
  (2) The same without `--dry-run`, then `pnpm backfill-primary-tags` for those articles, so `primary_article_objectives`, `primary_article_word_nodes` and `primary_question_objectives` exist for each.
  (3) Count read-only that each of the level's articles has all three link sets; report counts and the commit sha to the PM.

Wait: Task 1.1b real import and later levels wait for the Workbooks line "level N written", forwarded by the PM.
