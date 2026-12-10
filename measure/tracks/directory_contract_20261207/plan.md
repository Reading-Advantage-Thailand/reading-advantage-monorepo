# Plan — Directory contract and gates

Plan: /home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md (sources: the -astra and -fable files in the same folder).

Defaults until Daniel answers: the plan section 7 (four subjects, with Primary and Reading both English; the 2026-10-09 decisions hold; one database for each subject program; one console app; staff see totals only). Username and password only. No Google.

Gates: spec review on a family other than the author. Documents and new files only, so no code gates.

## Phase 1

- [x] 1.1 Spec that replaces the spec of shared_accounts_20261009. spec.md, Author model claude-agent/sonnet#xhigh; revised after review round 1 (commits 72887be, a4cb583, 449b076, cee5136, 899dbd7); `899dbd7`
- [x] 1.2 Drizzle schema files and Zod contracts for the directory on a branch, no migration run. schema in packages/db/src/directory, contracts in packages/types/src/directory, no migration run, directory tests and the types suite pass; revised: constraints, program_id_map, directory_outbox, request contracts; types and db directory tests, check-types and lint pass; the connection of the exclusion constraints REL-3, REL-5, REL-6 is SQL text for track 3; `89537eb`
- [x] 1.3 The program-to-subject map. subject-map.md; revised (program keys, Tutor, Math, Zhongwen rows); `2031408`
- [x] 1.4 The connection count with a pass or fail result and numbers. connection-count.md; RESULT: FAIL, steady worst case 1,315 and rollout worst case 2,617 against a budget of 42; only the shared pooler (39) fits with no spend; the gate waits for a revised count that passes; `a55ff0c`
- [x] 1.5 The DNS record list of reading-advantage.com. dns-records.md; finding: the apex is a Squarespace site and receives the parent-domain cookie; revised (purpose, cookie receipt and advice per record; the apex is a precondition of the cookie track, owner the PM); `d5ed490`
- [x] 1.6 A two-school synthetic test set. fixtures/two-school-set.json and README.md; fixture aligned to the contracts: labels fx- and fixed UUIDs, expected.json, usernames that pass isStudentUsername, scenario-only conflict rows; `eae2d1f`
- [x] 1.7 The failing tests for track 2 (the auth adapter). six test files in packages/auth/src/__tests__/account-adapter, red-tests.md; the new suite fails for the missing adapter module, the existing auth suites pass; draft tests only (module not found today; track 2 supplies the stub and records each Red failure); auth tests in packages/auth, port and writer tests in packages/domain/src/directory/__tests__; `fb733d4`
- [~] 1.8 Spec review on a family other than the author. Round 1: fail (13 Blockers), result spec-review-1f1ac1f.json; fixes committed; round 2 runs on the new HEAD. After a second fail the owner accepts the remaining findings as risks or stops.
