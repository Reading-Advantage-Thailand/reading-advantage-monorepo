# Red tests: Phase 2, task 2.1 (three machines)

Track `explicit_state_machines_20261129`. Role: Mid Red. `phase_base_sha` = `role_base_sha` = `b2e11225e`.
Source of every expected value: the merged report `measure/reports/state-machines-20261213.md` section (d), the two audit reports, the cited source lines, and the existing status tables. No expected value comes from a run of the code under test.

## Red command

Run from the repository root through `heavy-run.sh -c`:

```
rc=0; (cd packages/domain && npx vitest run src/__tests__/assignment-completion-state-machine.test.ts) || rc=1; (cd packages/backend && npx vitest run src/modules/accounting/__tests__/monthly-close.state-machine.test.ts src/modules/accounting/__tests__/postgres-monthly-close-repository.state-machine.test.ts src/modules/accounting/__tests__/intake-document-state-machine.test.ts) || rc=1; (cd apps/accounting && npx vitest run app/lib/__tests__/accounting-intake-document-repository.state-machine.test.ts) || rc=1; exit $rc
```

Result at HEAD `b2e11225e`: exit code 1. Domain: 8 failed, 4 passed. Backend: 20 failed, 13 passed. App: 1 failed, 3 passed. Total: 29 failed, 20 passed (the controls).
Lint (`eslint` on the five test files): exit 0 in each package. `tsc --noEmit` in `packages/domain`, `packages/backend` (also `-p tsconfig.test.json`), and `apps/accounting`: exit 0 each.

## Tests

A "control" passes today and must keep passing after Green. A failing row fails for the stated reason (read in the run output, not an import or typo error).

### P2-1 student assignment completion: `packages/domain/src/__tests__/assignment-completion-state-machine.test.ts`

| Id | Rule | Today | Expected value from |
|----|------|-------|---------------------|
| R-1 | A submit of a `NOT_STARTED` row writes `status = "COMPLETED"` beside `completed = true`, score 85, a `Date` | fails: the `set()` argument has no `status` | report P2-1 table |
| R-2 | Each of 6 unfinished stored states (null, `NOT_STARTED`, `CREATED`, `ASSIGNED`, `IN_PROGRESS`, `OVERDUE`) completes with status and flag in agreement (list length asserted) | fails: no `status` | report P2-1 table; `assignment-status.ts` |
| R-3 | A row with the two copies in disagreement (`NOT_STARTED` and `completed = true`) is repaired to `COMPLETED` | fails: no `status` | report "illegal combination" |
| R-4 | A repeat submit of a `COMPLETED` row writes `status = "COMPLETED"`, `completed = true`, the new score 90 | fails: no `status` | orchestrator decision: the overwrite stays |
| R-5 | The `where` clause of the update binds the observed stored status (`NOT_STARTED`, `IN_PROGRESS`) (rendered with `PgDialect`) | fails: the `where` names assignment and student only | report "explicit form" (as the controller does) |
| R-6 | An unknown stored status (`BOGUS_STATE`) throws an `Error` that names it and `update` is never called | fails: no error, `update` runs | report P2-1 table, last row |
| R-7 | `studentAssignmentTransition(from, submit)` returns exactly `{status: "COMPLETED", completed: true, score, completedAt: now}` for the 6 states and for `COMPLETED` (7 inputs) | fails: the export is missing | report P2-1 table |
| R-8 | `studentAssignmentTransition("BOGUS_STATE", ...)` throws an error that names the string | fails: the export is missing | report P2-1 table |
| C-1 | Control: a repeat submit overwrites score (90), the flag, and `completedAt` (later than the stored time); the result is the returned row | passes | orchestrator decision |
| C-2 | Control: a student with no row gets `Student not assigned to this assignment` | passes | `mutations.ts:266-268` |
| C-3 | Control: the `where` clause still names assignment id and student id | passes | `mutations.ts:258-263` |
| C-4 | Control: `ALLOWED_ASSIGNMENT_TRANSITIONS` is unchanged (exact object), `CREATED` to `COMPLETED` throws `IllegalAssignmentTransitionError`, `IN_PROGRESS` to `COMPLETED` and `COMPLETED` to `COMPLETED` pass | passes | `assignment-status.ts:46-55`, report "must NOT change" |

### P2-2 accounting intake document status

File `packages/backend/src/modules/accounting/__tests__/intake-document-state-machine.test.ts` (in-memory fakes; the fake repository applies the prior-state guard, so a `mark*` call on a non-pending row returns undefined):

| Id | Rule | Today | Expected value from |
|----|------|-------|---------------------|
| T-1 | `accountingIntakeDocumentTransition(from, to)`: 3 of 16 pairs pass (`pending` to `parsed`, `failed`, `duplicate`), 13 throw `AccountingSubmissionError` reason `conflict` | fails: the export is missing | report P2-2 table |
| R-1 | A row left `pending` by a crash after the submission (mark parsed crashed) ends `parsed` with its submission id and `local-text`, on the SAME row, with no second submission | fails: the row stays `pending` (counted as a replay) | report P2-2 illegal combination 2 and retry rule |
| R-2 | A refused-type file with a crashed mark failed ends `failed`, reason `The file type is not an accepted intake type`, failure count 1 | fails: stays `pending` | `intake.ts:1077`, retry rule |
| R-3 | A retry of a `pending` row does not stay `pending`, keeps `sighting_count` 1, and calls `bumpSighting` zero times | fails: replay bumps the sighting | report P2-2 |
| F-1 | A row left `pending` by a crash at mark failed after a read error ends `failed` with the safe reason `review: the document read failed`, count 1 | fails: stays `pending` | `intake.ts:1182-1224` |
| D-1 | A row left `pending` by a crash at mark duplicate ends `duplicate` with `duplicate_of_submission_id` = the first submission | fails: stays `pending` | `intake.ts:1148-1154` |
| D-2 | Control: a `pending` duplicate row whose file changed its bytes is a `conflict` and stays `pending` | passes | report "must NOT change" (conflict for changed evidence) |
| L-1, L-2, L-3 | A `markParsed`, `markFailed`, or `markDuplicate` that matches no row rejects the poll with `AccountingSubmissionError` reason `conflict` | fail: the result is ignored and the poll resolves | report "explicit form": the caller reads undefined as a conflict |
| C-1 | Control: a terminal `parsed` row with equal bytes is a replay: sighting count 2, status and submission unchanged, `markParsed` not called | passes | report "must NOT change" |
| C-2 | Control: terminal `failed` and `duplicate` rows (3 rows) with equal bytes are replays: count 2, status unchanged, no mark call | passes | same |
| C-3 | Control: a `pending` row whose file changed its bytes is a `conflict` and stays `pending` | passes | same |
| C-4 | Control: a new file writes one row and one submission and calls `markParsed` once with `{scope, id, submissionId, extraction: "local-text"}` | passes | `intake.ts:1194-1199` |

File `apps/accounting/app/lib/__tests__/accounting-intake-document-repository.state-machine.test.ts` (tagged SQL double):

| Id | Rule | Today | Expected value from |
|----|------|-------|---------------------|
| G-1 | The `where` clause of each of the 5 writers (`markDuplicate`, `markParsed`, `markFailed`, `markDuplicateOfIntakeDocument`, `markYearFileParsed`) binds `status = 'pending'` (literal or bound value); the failure lists the unguarded members | fails: all 5 unguarded | report P2-2 explicit form |
| C-1 | Control: each writer still binds `scope_company_id` and `id` and sets its status literal | passes | `repository.ts:254-390` |
| C-2 | Control: `markFailed` still sets `failure_count = failure_count + 1` | passes | `repository.ts:304-312` |
| C-3 | Control: a statement that matches no row returns undefined (5 writers) | passes | repository doc comments |

### P2-3 monthly close sign and lock

File `packages/backend/src/modules/accounting/__tests__/monthly-close.state-machine.test.ts` (in-memory fake with an all-or-nothing `saveWithAuditEvent` and an injected audit failure):

| Id | Rule | Today | Expected value from |
|----|------|-------|---------------------|
| S-1 | A failed sign event leaves the close `open` with no sign fields and no event | fails: status is `signed` | report P2-3 test idea 1 |
| S-2 | A retry after S-1 ends `locked` with exactly `monthly-close-sign` then `monthly-close-lock`, each with the close id, CEO account, role `CEO` | fails: only the lock event exists | report P2-3 test idea 2 |
| S-3 | A failed lock event inside a sign call leaves the close `signed`, `lockedAt` null, and only the sign event | fails: status is `locked` | report P2-3 illegal combination |
| S-4 | A retry after S-3 ends `locked` with the sign event then the lock event once | fails: the lock event is missing | report P2-3 |
| S-5 | A failed lock event in a direct `lockMonthlyClose` leaves a `signed` close `signed`; the retry then locks and writes the lock event | fails: status is `locked` | report P2-3 |
| S-6 | At each of 2 failure points, no row is `signed` or `locked` without its matching event, after the failure and after the retry (list length asserted) | fails: `signed row without a monthly-close-sign event` | report P2-3 illegal combinations |
| C-1 | Control: a CEO sign takes an open close to `locked`, with the sign event then the lock event | passes | `monthly-close.ts:283-322` |
| C-2 | Control: a sign of a `locked` close returns the stored close and writes nothing (no save, no event) | passes | report P2-3 table last row |
| C-3 | Control: a sign of a stranded `signed` close (with its sign event) writes the lock event only | passes | "recovery of a `signed` close" |
| C-4 | Control: a lock of an `open` close is a `conflict` and writes nothing | passes | `monthly-close.ts:350-352` |
| C-5 | Control: a lost compare-and-swap is a `conflict` and writes no event | passes | `monthly-close.ts:299` |
| C-6 | Control: an `ACCOUNTANT` sign is `forbidden`, nothing written | passes | actor checks |

File `packages/backend/src/modules/accounting/__tests__/postgres-monthly-close-repository.state-machine.test.ts` (tagged SQL double with `begin`; handles "outer" and "tx" are told apart):

| Id | Rule | Today | Expected value from |
|----|------|-------|---------------------|
| R-1 | The adapter has the member `saveWithAuditEvent` | fails: `Missing member saveWithAuditEvent(...)` | report P2-3 test idea 3 |
| R-2 | The update and the event insert run in one transaction (`begin` once, both statements on the transaction handle) or in one statement | fails: member missing | `postgres-submission-repository.ts:272` pattern |
| R-3 | The update binds `expectedStatus`, the close id, and the company in its `where`; the event insert binds the 7 event values | fails: member missing | `save` (`:261`) and `recordAuditEvent` (`:286-302`) |
| R-4 | An update that matches no row returns undefined and writes no standalone event insert | fails: member missing | report P2-3 table |
| R-5 | A failed event insert rejects the call with the same error (so the transaction rolls back) | fails: member missing | report P2-3 |
| C-1 | Control: `save` still binds the 9 values with the expected status last | passes | `postgres-monthly-close-repository.ts:244-268` |
| C-2 | Control: `recordAuditEvent` still inserts the 7 values in column order | passes | `:286-302` |

## Simulated implementation

A temporary local patch of 5 production files (`mutations.ts`, `intake.ts`, `accounting-intake-document-repository.ts`, `monthly-close.ts`, `postgres-monthly-close-repository.ts`) made every new test pass: P2-1 12 of 12, P2-2 14 of 14 (backend) and 4 of 4 (app), P2-3 19 of 19. The patch followed the contract below. Every production file was restored with `git checkout --` before the commit: this commit holds test files and this note only. The patch is not kept.

## Mutations (each applied to the correct patch, one at a time)

Every mutation fails at least one named test. No mutation survives. One survivor and two gaps appeared in the first round and are closed: the byte compare of a resumed row (now D-2), the resume of a duplicate row (now D-1), the resume of a read-error row (now F-1).

| Mutation | Failing tests |
|----------|---------------|
| P2-1 m1: `status` dropped from the patch | R-1, R-2, R-3, R-4, R-7 |
| P2-1 m2: `completed` dropped from the patch | R-1, R-2, R-3, R-4, R-7, C-1 |
| P2-1 m3: observed status dropped from the `where` clause | R-5 |
| P2-1 m4: unknown stored status accepted | R-6, R-8 |
| P2-1 m5: repeat submit of a completed row skips the write | R-4, C-1 |
| P2-1 m6: the guard binds the constant `NOT_STARTED` | R-5 |
| P2-1 m7: `completedAt` is not the event time | R-7, C-1 |
| P2-1 m8: a null stored status is rejected | R-2, R-7 |
| P2-1 m9: score dropped | R-1, R-2, R-3, R-4, R-7, C-1 |
| P2-2 m1: table allows `parsed` to `failed` | T-1 |
| P2-2 m2: a `pending` row is replayed again | R-1, R-2, R-3, F-1, D-1 |
| P2-2 m3: result of `markParsed` ignored | L-1 |
| P2-2 m4: result of `markFailed` ignored | L-2 |
| P2-2 m5: result of `markDuplicate` ignored | L-3 |
| P2-2 m6: a resumed row skips the byte compare | D-2 |
| P2-2 m7a: resume of a duplicate row inserts a second row | D-1 |
| P2-2 m7b: resume of a parsed row inserts a second row | R-1 |
| P2-2 m7c: resume of a read-error row inserts a second row | F-1 |
| P2-2 m7d: resume of a refused-type row inserts a second row | R-2 |
| P2-2 m8: a `failed` row is resumed like `pending` | C-2 |
| P2-2 m9: a resume bumps the sighting | R-3 |
| P2-2 m10: table allows `pending` to `pending` | T-1 |
| P2-2 m11: table lets a `duplicate` row move | T-1 |
| P2-2 m12: the duplicate lookup does not exclude the resumed row's own submission | R-1 |
| P2-2 r1 to r5: the `status = 'pending'` guard removed from one writer (`markDuplicate`, `markParsed`, `markFailed`, `markDuplicateOfIntakeDocument`, `markYearFileParsed`) | G-1 (each) |
| P2-2 r6: the guard names `parsed` | G-1 |
| P2-2 r7: the company scope dropped from `markParsed` | C-1 (app) |
| P2-3 m1: the sign event is written after the save again | S-1, S-2, S-6 |
| P2-3 m2: the lock event is written after the save again | S-3, S-4, S-5, S-6 |
| P2-3 m3: the sign expects status `signed` | S-1, S-2, S-3, S-4, S-6, C-1 |
| P2-3 m4: the early return for a `locked` close dropped | C-2 |
| P2-3 m5: the recovery of a `signed` close dropped | S-4, S-6, C-3 |
| P2-3 m6: the sign event has the lock action | S-2, S-3, S-4, S-6, C-1 |
| P2-3 m7: the adapter writes the event outside the transaction | R-2 (adapter) |
| P2-3 m8: the adapter writes the event when the update matched no row | R-4 (adapter) |
| P2-3 m9: the adapter drops the expected status from the `where` clause | R-3 (adapter) |
| P2-3 m10: the adapter swallows the event insert error | R-5 (adapter) |
| P2-3 m11: the lock writes a sign event | S-2, S-4, S-5, S-6, C-1, C-3 |

## Expected exports for the Green role

| Machine | Export or member | File | Signature |
|---------|------------------|------|-----------|
| P2-1 | `studentAssignmentTransition` | `packages/domain/src/assignments/mutations.ts` | `(from: string \| null, event: { type: "submit"; score: number; now: Date }) => { status: "COMPLETED"; completed: true; score: number; completedAt: Date }`. Throws an `Error` that names an unknown string. `submitAssignment` reads the student row (any select shape: the test mock answers by table), calls it, writes the patch (plus `updatedAt`), and binds the observed status in the `where` clause. A null status needs an `is null` form. |
| P2-2 | `accountingIntakeDocumentTransition` | `packages/backend/src/modules/accounting/intake.ts` | `(from: AccountingIntakeStatus, to: AccountingIntakeStatus) => AccountingIntakeStatus`. Throws `AccountingSubmissionError("conflict")` for 13 of 16 pairs. Name rule: an export that matches `/^intake[A-Z]/` or `/walk/i` breaks `year-file-walk.test.ts:932`, so the name starts with `accounting`. |
| P2-2 | prior-state guard | `apps/accounting/app/lib/accounting-intake-document-repository.ts` | `and status = 'pending'` in the `where` of the 5 writers (not `bumpSighting`). |
| P2-2 | resume and conflict | `packages/backend/src/modules/accounting/intake.ts` (`processFile`, `failFile`) | A `pending` row is resumed on the SAME row (no second insert). The resume checks the stored bytes (changed bytes: `conflict`), and skips its own submission in the duplicate lookup. `mark*` returning undefined throws `AccountingSubmissionError("conflict")`. Year-file history (`processYearFile`) is not covered by a Red test. |
| P2-3 | `saveWithAuditEvent` | `packages/backend/src/modules/accounting/monthly-close.ts` (port `AccountingMonthlyCloseRepository`) and `postgres-monthly-close-repository.ts` | `(close: AccountingMonthlyClose, expectedStatus: string, event: AccountingMonthlyCloseAuditEvent) => Promise<AccountingMonthlyClose \| undefined>`. One transaction (`sql.begin`) or one statement. Undefined when no row matches, and then no event. `signMonthlyClose` and `lockMonthlyClose` use it for the sign and the lock. |

## Existing tests that the Green role must update

The simulated implementation broke these existing tests. They encode the old two-step call or an old mock shape. They are not Red tests, and Green updates them with the change:

- `packages/domain/src/__tests__/assignments.test.ts`: `updates score for enrolled student` (the third select now reads the student row; the mock answers `{classroomId}` and has no status).
- `packages/backend/src/modules/accounting/__tests__/monthly-close.test.ts`: 5 tests (`lets a CEO sign and lock the close, with the sign and lock audit rows`, `finishes the lock on a close stranded at status signed`, `refuses a sign that lost the compare-and-swap with conflict and no audit row`, `lets a CEO lock a signed close with one lock audit row`, `writes the three close audit actions across one open and one sign`): their fake has `save` and `recordAuditEvent` and no `saveWithAuditEvent`.
- `packages/backend/src/modules/accounting/__tests__/monthly-close.adversarial.test.ts`: 7 tests (the 300-interleaving rows, `saves twice with the expected statuses open then signed ...`, `rethrows an audit failure of the sign step and writes no lock row`, the stranded-close row, and the two lost compare-and-swap rows): same cause. The row `rethrows an audit failure of the sign step and writes no lock row` states the old two-step contract.
- `apps/accounting/app/lib/__tests__/year-file-walk.test.ts:932`: only if the Green role names an export `intake...` or `...walk...`.

## What the unit tests cannot prove

- Postgres atomicity of `saveWithAuditEvent`: the SQL double shows the call shape only (one `begin`, or one statement). The fake repository shows the module contract. A PGlite test is an optional extra (`licenses-view.pglite.test.ts` has the pattern).
- Postgres returning zero rows on a prior-state mismatch: the `where` text is the proof in the unit test.
- The Red tests do not cover `openMonthlyClose` (insert, then the open event) or `processYearFile` (year-file history). The `pending` resume of year files shares only `replaySeenFile`.

## Corrections to the merged report

- Export names: the report names `transitionStudentAssignment` and `assertIntakeDocumentTransition`. The tests use `studentAssignmentTransition` and `accountingIntakeDocumentTransition` (the `<machine>Transition` form). The name `intakeDocumentTransition` was tried and refused: `year-file-walk.test.ts:932` requires that the only export that matches `/^intake[A-Z]/` is `intakeDriveDocument`.
- P2-1 table: the report row for `COMPLETED` plus submit says "none (return the stored result)". The orchestrator kept the overwrite, so the tests expect the patch for `COMPLETED` too (R-4, R-7, C-1).
- P2-1 test idea 2: the report says the mock needs one more select in the existing sequence. The new test answers each select by table, so the order of the reads does not matter.
- P2-2: the report says a `pending` row on a later run "resumes only the missing write". For a row without a stored submission (a crash at mark duplicate or mark failed) the missing write is the whole pipeline step on the same row. The tests R-2, F-1, and D-1 fix that reading: the same row, the same final status, no second row.
