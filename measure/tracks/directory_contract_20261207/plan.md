# Plan — Directory contract and gates

Plan: /home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md (sources: the -astra and -fable files in the same folder).

Defaults until Daniel answers: the plan section 7 (four subjects, with Primary and Reading both English; the 2026-10-09 decisions hold; one database for each subject program; one console app; staff see totals only). Username and password only. No Google.

Gates: spec review on a family other than the author. Documents and new files only, so no code gates.

## Phase 1

- [x] 1.1 Spec that replaces the spec of shared_accounts_20261009. spec.md, Author model claude-agent/sonnet#xhigh; `5cd441a`
- [x] 1.2 Drizzle schema files and Zod contracts for the directory on a branch, no migration run. schema in packages/db/src/directory, contracts in packages/types/src/directory, no migration run, directory tests and the types suite pass; the fixture of 1.6 does not yet parse with the contracts in six places (see the fixture-parses test), a fix round follows the spec review; `e302678`
- [x] 1.3 The program-to-subject map. subject-map.md; `19dc9b6`
- [x] 1.4 The connection count with a pass or fail result and numbers. connection-count.md; RESULT: FAIL (worst case 1,315 connections against an application budget of 44 on db-g1-small; remedies proposed, none applied; the gate waits for the owner decision); `ae03beb`
- [x] 1.5 The DNS record list of reading-advantage.com. dns-records.md; finding: the apex is a Squarespace site and receives the parent-domain cookie; `cbb76a3`
- [x] 1.6 A two-school synthetic test set. fixtures/two-school-set.json and README.md; `63194d4`
- [x] 1.7 The failing tests for track 2 (the auth adapter). six test files in packages/auth/src/__tests__/account-adapter, red-tests.md; the new suite fails for the missing adapter module, the existing auth suites pass; `3b9e47b`
- [ ] 1.8 Spec review on a family other than the author.
