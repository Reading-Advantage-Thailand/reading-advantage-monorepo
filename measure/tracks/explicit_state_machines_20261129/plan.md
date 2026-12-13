# Plan — Explicit state machines

PM order 2026-11-29, from Daniel (Task dUprWVhyOUhSVk1XTFRjXw), his words: "Implicit state machines are the hidden, ad-hoc state logic scattered through your code instead of being written down as an actual state machine ... When they're implicit, the same logic is smeared across boolean flags (isLoading + isError + hasData), nested ifs, and status string checks in different files ... invalid combinations (both loading and errored, submitted and idle, refunded and still shipping, etc.) can slip through".
Started 2026-12-13: no card is in progress; vitest_5_1_upgrade_20261129 is archived (2026-12-13). Light gates: one review pass. Primary Advantage code stays last in every order (Daniel's rule for platform changes). Every role model comes from `ra-quota pick <role> --json`.

## Phase 1: Audit (report only) [checkpoint: 16f788458]

Reference for UI-level machines (PM 2026-11-29): the Vercel UI SDK definePrimitive shape — one state object, an api that changes it, slots that only read it (https://github.com/vercel-labs/ui). Reference only; no dependency.
- [x] 1.1 One audit role (model from `ra-quota pick review-a --json`) finds the implicit state machines in product code, ranked by risk: money and payments; enrollment and class status; lesson and game flow; jobs and sync; multi-step forms; loading, error, and success. For each: the files, the flags or status strings, the impossible combinations the code allows today, and the explicit form (a discriminated union with one transition function or table, an exhaustive switch with `never`, or XState only where the machine is large). Primary Advantage findings are listed last. Report: measure/reports/state-machines-<date>.md. `16f788458`
  - Evidence: report A `measure/reports/state-machines-20261213-a.md` (commit `cb4e426ac`), 18 findings from 230 candidates.
  - Evidence: report B `measure/reports/state-machines-20261213-b.md` (commit `42247e821`), 19 findings from 443 files.
  - Evidence: the review duel d-10853 was void for delivery. Both reports are kept as two audits.
  - Evidence: merged report `measure/reports/state-machines-20261213.md` (30 merged machines, section d names the top 3), commit `16f788458`.
- [x] 1.2 Report the top 3 to the PM. `16f788458`
  - Evidence: The orchestrator reported the top 3 to the PM on 2026-12-13: P2-1 student assignment completion (A-S8, B-S8); P2-2 accounting intake document status (A-S1, B-S2); P2-3 monthly close sign and lock with its audit event (B-S1).

## Phase 2: Fix the top 3 (Red/Green) [checkpoint: 1d583c2]

- [x] 2.1 Red: for each of P2-1, P2-2 and P2-3 a failing test that shows an illegal combination or transition (merged report section d). `9559f95`
  - Evidence: Red command exit 1 with 29 failing tests and 20 passing controls. Red route claude-agent/sonnet#high. Files: `measure/tracks/explicit_state_machines_20261129/red-tests.md` and log `measure/runs/explicit_state_machines_20261129/mid-red-9559f95.log`.
  - Evidence: P2-1 assignment completion: 8 fail, 4 pass in `packages/domain/src/__tests__/assignment-completion-state-machine.test.ts`.
  - Evidence: P2-2 accounting intake document status: 10 fail, 8 pass in `packages/backend/src/modules/accounting/__tests__/intake-document-state-machine.test.ts` and `apps/accounting/app/lib/__tests__/accounting-intake-document-repository.state-machine.test.ts`.
  - Evidence: P2-3 monthly close: 11 fail (S-1 to S-6 and adapter R-1 to R-5), 8 pass in `packages/backend/src/modules/accounting/__tests__/monthly-close.state-machine.test.ts` and `postgres-monthly-close-repository.state-machine.test.ts`.
  - Evidence: a simulated implementation passed all tests. 9 + 23 + 11 mutations each failed a named test. Lint exit 0. tsc exit 0 in domain, backend and accounting.
  - Evidence: expected exports for Green: `studentAssignmentTransition` in `packages/domain/src/assignments/mutations.ts`, `accountingIntakeDocumentTransition` in `packages/backend/src/modules/accounting/intake.ts`, and `saveWithAuditEvent` on the monthly close port and its Postgres adapter.
  - Evidence: 13 existing tests break under a correct implementation and Green updates them: assignments.test.ts 1, monthly-close.test.ts 5, monthly-close.adversarial.test.ts 7.
  - Evidence: not covered: openMonthlyClose and the year-file history path. Unit tests do not prove Postgres rollback.
- [x] 2.2 Green: the explicit machine, one transition function per machine; no behaviour change other than the illegal states becoming impossible; no stored value renamed; no migration. `1d583c2`
  - Evidence: the Red command now passes (49 tests).
  - Evidence: domain 2603 passed and 19 skipped; backend 1190 passed and 52 skipped (with a throwaway PostgreSQL 16 container); accounting 582 passed.
  - Evidence: without the container, five company-identity integration tests fail for the missing COMPANY_IDENTITY_TEST_ADMIN_DATABASE_URL. They pass at cf441cfbb with the container and import none of the changed files.
  - Evidence: lint and tsc pass in domain, backend and accounting.
  - Evidence: exports: `studentAssignmentTransition` (`packages/domain/src/assignments/mutations.ts`), `accountingIntakeDocumentTransition` (`packages/backend/src/modules/accounting/intake.ts`), and `saveWithAuditEvent` on the monthly close port and the Postgres adapter (one sql.begin transaction: the unit tests prove the call shape, not Postgres rollback).
  - Evidence: 13 existing tests updated for the new status read or the atomic repository method (names and reasons in the log).
  - Evidence: doctor fails on the V2 pin hash as expected. The pin is refreshed in the closeout handoff.
  - Evidence: Green route openai/gpt-6-luna#high, Red claude-agent/sonnet#high. Log: `measure/runs/explicit_state_machines_20261129/jr-green-cf441cf.log`.

## Phase 3: Review [checkpoint: dba9c9b]

- [x] 3.1 One review pass of the Phase 2 diff. `dba9c9b`
  - Review A round 1 (kimi-code-plan-cn/kimi-for-coding, run_id 10866, head 474bd630f): verdict fail, 2 Blockers, 1 Major, 4 Minors. Result file: `measure/runs/explicit_state_machines_20261129/review-a-474bd63.json`; log: `measure/runs/explicit_state_machines_20261129/review-a-474bd63.log`.
  - Green round 3 (openai/gpt-6-luna#high) fixed in 88adbc9a1 (log cb82399e3): A-1 and A-2 fixed with failing-first tests; A-3 reverted to the baseline replay behavior; A-4 12 test gaps closed (12 of 12 mutations caught); A-5 and A-6 fixed; A-7 contested (openMonthlyClose is outside the Red contract: tech debt).
  - Checks after round 3: Red command 49 tests pass; new review tests 17 pass; backend suite 1,202 passed and 52 skipped with a throwaway PostgreSQL 16 container; accounting 583 passed; domain 2,607 passed and 19 skipped (the print kit Red file of another card was uncommitted then); lint and tsc pass.
  - Tech debt to record at closeout: A-3 year-file retries still replay pending rows and the year-file mark calls ignore zero-row results.
  - Tech debt to record at closeout: A-6 other writers bypass studentAssignmentTransition (`apps/reading-advantage/server/controllers/lesson-controller.ts:173-178` and `:274-279`, `packages/domain/src/primary-lesson-attempts/attempts.ts:148-150`, `apps/primary-advantage/server/models/assignmentModel.ts:441-446` and `:467-476`).
  - Tech debt to record at closeout: A-7 openMonthlyClose writes the close row and its open event in two calls (`packages/backend/src/modules/accounting/monthly-close.ts:264-272`).
  - Review A round 2 (claude-agent/opus#high, run_id 10889, head 5cde75a94): fail, 1 Blocker B-2 (tests only: guard-widening mutations M-P2-a, M-P2-b, M-P3-a survived), 3 Minors. Result file: `measure/runs/explicit_state_machines_20261129/review-a-5cde75a.json`; log: `measure/runs/explicit_state_machines_20261129/review-a-5cde75a.log`.
  - Green round 4 (openai/gpt-6-luna#high) fixed B-2 in b0cf3b3bf with tests only: exact where clause tests for the five intake writers and for saveWithAuditEvent, behavior tests, and an in-memory Postgres (PGlite, already a dependency) test of a stale sign against a locked close; 7 widening mutations caught.
  - Review A round 3 (claude-agent/opus#high, run_id 10899, head dba9c9b7e): PASS, 0 Blockers, 4 Minors (B-1, B-3, A-3 and B-4: tests named "against a locked close" use a fake that holds no locked row). The gate printed PASS: review-a gate passed. Result file: `measure/runs/explicit_state_machines_20261129/review-a-dba9c9b.json`; log: `measure/runs/explicit_state_machines_20261129/review-a-dba9c9b.log`.
  - Evidence: 23 reviewer mutations: 22 caught, 1 equivalent (signMonthlyClose returns a locked close early at monthly-close.ts:300-302).
  - Evidence: checks at round 3: Red command exit 0 (49 tests), round 3 and 4 tests 30 pass, domain assignment tests 47, backend accounting folder 688, accounting app 590, tsc and eslint exit 0. The company-identity integration tests were skipped (they need Postgres); Green ran them: 1,202 passed.
  - Evidence: independence limit: Review A rounds 2 and 3 ran on claude-agent/opus#high because only claude and openai had quota (Red claude sonnet, Green openai). The reviewer wrote none of the code.
  - Tech debt to record at closeout: B-1 two crashes plus a change of the configured poll actor can mark a submitted row duplicate of its own submission (no money record duplicated).
  - Tech debt to record at closeout: B-3 two resumes at the same time under two actors write two submissions (the first-time path has the same race; the poll lease serializes runs).
  - Tech debt to record at closeout: B-4 two fake-SQL tests are titled "against a locked close" but hold no locked row (the PGlite test proves the locked case).

- [x] 3.2 Closeout: phase acceptance (Phase 2 and Phase 3), final acceptance, tech debt rows, V2 pin refresh, archive the card, push master together with the print kit round 3 card, report the facts changed. Evidence below.
  - Evidence: final acceptance PASS at a5fe5a7d0 (route claude-agent/sonnet#xhigh, run_id 10922): 0 Blockers, 2 Minors (FA-1 and FA-2), 8 Nits. Result files `measure/runs/explicit_state_machines_20261129/final-acceptance-a5fe5a7.json` and `measure/runs/explicit_state_machines_20261129/final-acceptance-a5fe5a7.log`.
  - Evidence: phase acceptances at a5fe5a7d0 pass: `phase-acceptance-p1-a5fe5a7`, `phase-acceptance-p2-a5fe5a7` and `phase-acceptance-p3-a5fe5a7` (json and log) in `measure/runs/explicit_state_machines_20261129/`. Round 1 (at 66829b3) failed Phase 3 on a lost tech-debt row. The row was restored in a8bb04ecc.
  - Evidence: the tech debt row of this card is in `measure/tech-debt.md` (76f0ca16e; the restored housekeeping row is a8bb04ecc). V2 pin refreshed in 66829b3a7.
  - Evidence: what the card fixed: 3 of 30 machines. P2-1 student assignment completion (`studentAssignmentTransition` in `packages/domain/src/assignments/mutations.ts`). P2-2 accounting intake document status (`accountingIntakeDocumentTransition` and prior-state guards). P2-3 monthly close sign and lock (`saveWithAuditEvent` in one transaction).
  - Evidence: open after the card: 27 machines and 6 findings (A-3, A-6, A-7, B-1, B-3, B-4), all in the tech-debt row. The report is `measure/reports/state-machines-20261213.md`.
  - Evidence: independence limit: the reviewers and the acceptance roles shared a family with the Red author, because only claude and openai had quota.
  - Evidence: facts changed: none that a customer sees.
