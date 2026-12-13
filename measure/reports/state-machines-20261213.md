# Implicit state machine audit: merged report

Track: `explicit_state_machines_20261129`, task 1.1. Date: 2026-12-13. This report changes no product code and no test.
Sources: `measure/reports/state-machines-20261213-a.md` (commit `cb4e426ac`) and `measure/reports/state-machines-20261213-b.md` (commit `42247e821`). In this report, the prefix "A-" marks a finding of audit A, and the prefix "B-" marks a finding of audit B.

## (a) Method and result

Two auditors worked independently on the same code (`master`, base `346a8e433`). Audit A screened 230 candidates and kept 18 findings (A-S1 to A-S18). Audit B screened 443 files and kept 19 findings (B-S1 to B-S19). The review duel d-10853 was void for delivery, so both reports stand as two audits.

Both audits found the same pattern. One lifecycle sits in free-text status columns, parallel flags, or nested conditions, and no transition table guards the write. Both audits found the same four machines: the assignment completion, the accounting intake status, the lesson progress, and the licence term. They also agreed on two screens: the video wizard and the draft lesson editor. The 37 findings merge into 30 machines. Seven machines have two sources (both). Twenty-three machines have one source.

The check of the cited code: all cited files exist and all cited lines are in range. For the findings in this merge, the cited content matched. The small differences are in the section "Differences between the audits".

## (b) Merged ranking

Order: class (1 money, 2 enrollment, 3 lesson and game, 4 jobs, 5 forms, 6 loading). Inside a class: findings with both sources first, then by maximum risk. Primary Advantage findings are last overall, in class order. Size is the larger of the two sizes when two audits disagree.

| Merged id | Class | Title | A id | B id | Consensus | Max risk | Size | Primary Advantage |
|-----------|-------|-------|------|------|-----------|----------|------|-------------------|
| M-1 | 1 money | Accounting intake document status: no prior-state guard, and an unfinished file counts as a replay | A-S1 | B-S2 | both | 5 | M | no |
| M-2 | 1 money | Licence end date lives in two columns (`expires_at`, `expiry_date`); seat count and user copy drift | A-S2 | B-S4 | both | 4 | M | no |
| M-3 | 1 money | A monthly close can reach `signed` or `locked` without its audit event | - | B-S1 | B only | 5 | S | no |
| M-4 | 1 money | A locked report can omit an approved submission | - | B-S3 | B only | 4 | L | no |
| M-5 | 1 money | An inactive licence can take a new user | - | B-S5 | B only | 3 | M | no |
| M-6 | 2 enrollment | Science accepts an enrollment that cannot open the class | - | B-S6 | B only | 5 | M | no |
| M-7 | 2 enrollment | A school move can leave a teacher on the old roster | - | B-S7 | B only | 4 | M | no |
| M-8 | 2 enrollment | Classroom lifecycle is one boolean plus two loose columns | A-S4 | - | A only | 3 | M | no |
| M-9 | 2 enrollment | Classroom teacher role is free text in two spellings | A-S5 | - | A only | 3 | S | no |
| M-10 | 3 lesson and game | Student assignment completion stored twice; the submit path bypasses the transition table | A-S8 | B-S8 | both | 5 | M | no |
| M-11 | 3 lesson and game | Lesson progress stores completion twice (`status`, `is_completed`) | A-S7 | B-S9 | both | 4 | M | no |
| M-12 | 3 lesson and game | Round commands can erase or mix answers in the session service | - | B-S10 | B only | 4 | S | no |
| M-13 | 3 lesson and game | Goal status is a client-supplied field with no transition guard | A-S10 | - | A only | 3 | S | no |
| M-14 | 3 lesson and game | The review scheduler maps an unknown card state to "new" | A-S9 | - | A only | 3 | S | no |
| M-15 | 3 lesson and game | A paused tutorial can lose its next frame | - | B-S11 | B only | 3 | S | no |
| M-16 | 4 jobs | A late failure can reopen a completed mastery run | - | B-S12 | B only | 4 | S | no |
| M-17 | 4 jobs | A review job can be requeued from any state | A-S12 | - | A only | 4 | S | no |
| M-18 | 4 jobs | Durable job state has no transition table and keeps a legacy state | A-S14 | - | A only | 3 | M | no |
| M-19 | 4 jobs | Curriculum publish state is free text and a seed script is the publisher | A-S13 | - | A only | 3 | M | no |
| M-20 | 4 jobs | One socket can join two rooms | - | B-S13 | B only | 3 | S | no |
| M-21 | 5 forms | Video wizard: saved-project state survives an edit and a late save | A-S15 | B-S14 | both | 4 | M | no |
| M-22 | 5 forms | Draft lesson editor: save flags overlap, and review submission drops unsaved edits | A-S16 | B-S15 | both | 4 | M | no |
| M-23 | 6 loading | The article creation screen keeps thirty-one flags | A-S17 | - | A only | 3 | L | no |
| M-24 | 6 loading | Settings keep a success result after the input changes | - | B-S16 | B only | 2 | S | no |
| M-25 | 1 money | Licence term (Primary Advantage route): status, start, and end date accepted independently | A-S3 | B-S18 | both | 5 | M | yes |
| M-26 | 1 money | Voice usage can count twice or disappear | - | B-S17 | B only | 5 | M | yes |
| M-27 | 2 enrollment | Class code expiry is display-only | A-S6 | - | A only | 4 | S | yes |
| M-28 | 3 lesson and game | The last lesson step cannot finish through the recorder | - | B-S19 | B only | 4 | M | yes |
| M-29 | 3 lesson and game | The matching game keeps three "done" flags | A-S11 | - | A only | 3 | M | yes |
| M-30 | 6 loading | The lesson progress bar runs ten flags for one step | A-S18 | - | A only | 3 | S | yes |

### Merge decisions

I checked each pair by the cited files and lines. Seven pairs are one machine each.

| Merged id | Pair | Reason |
|-----------|------|--------|
| M-1 | A-S1, B-S2 | One table: `accounting_intake_documents`. One writer set: `accounting-intake-document-repository.ts` with the call sites in `intake.ts`. A finds writes without a prior state. B finds the replay of a `pending` row. Two defects, one machine. |
| M-2 | A-S2, B-S4 | Both findings rest on `licenses.expires_at` and `licenses.expiry_date` (`packages/db/src/schema/licenses.ts:18` and `:27`). A adds the seat counter and the user copy of the end date. B adds the domain writer that sets only `expiresAt` (`packages/domain/src/licenses/mutations.ts:24-38`). |
| M-10 | A-S8, B-S8 | Same table (`student_assignments`), same writer (`submitAssignment`, `packages/domain/src/assignments/mutations.ts:250-270`). |
| M-11 | A-S7, B-S9 | Same table (`lesson_progress`), same writer (`packages/domain/src/progress/mutations.ts:93-117`). |
| M-21 | A-S15, B-S14 | Same file: `apps/marketing/app/campaigns/[id]/video/page.tsx`. Same fields: `savedProjectId` and `selectedProjectId`. |
| M-22 | A-S16, B-S15 | Same hook: `apps/workbooks/app/drafts/[draftId]/use-draft-lesson-editor.ts`. A finds overlapping flags. B finds that the review step ignores unsaved edits. |
| M-25 | A-S3, B-S18 | Same route: `apps/primary-advantage/app/api/licenses/[id]/route.ts`. The update schema accepts any status beside the dates. |

These pairs share a file or a table, but they are different machines. I kept each one apart.

| Pairs checked | Result |
|---------------|--------|
| A-S4, A-S5, A-S6 with B-S6, B-S7 (enrollment) | Five machines. A-S4 is the `archived` flag in `classroom-controller.ts:881`. A-S5 is the `role` text of `classroom_teachers`. A-S6 is the Primary Advantage class code lookup in `classroomModel.ts:1101`. B-S6 is the Science join in `packages/domain/src/classes/join-class.ts`. B-S7 is the teacher roster in `set-classroom-teachers.ts`. A-S5 and B-S7 share the table `classroom_teachers` only. No function is shared. |
| A-S12, A-S14 with B-S12, B-S13 (jobs) | Four machines in four tables. A-S12 is `review_jobs` (`codecamp/review-jobs.ts:147`). A-S14 is `durable_jobs` (`packages/backend/src/jobs`). B-S12 is `science_mastery_runs` (`mastery/record-run.ts:261`). B-S13 is the socket stage in `services/session-service`. |
| A-S11 with B-S10 (round and matching game) | Two machines in two layers. A-S11 is React flags in `matching-game.tsx` and `lesson-progress-bar.tsx`. B-S10 is the server room phase in `services/session-service/src/server.ts:583-645`. |
| B-S5 with A-S2 and M-2 | Kept apart. B-S5 is the attach path (`attachUserToLicense`, `mutations.ts:53-75`). It reads no status and writes no seat counter. The controller path of A-S2 writes the counter. The two paths write the same `license_on_users` rows. A later licence card can join them. |
| A-S11 with A-S18 | Both lists name `lesson-progress-bar.tsx:118-145`. A-S11 is the matching game screen. A-S18 is the progress bar. I kept two items, and the fix of M-30 covers the bar flags of M-29. |

### Differences between the audits

- A-S1 holds a table and a code constant that disagree. The table marks `parsed` to `failed` as not allowed, and the constant allows it. The table marks `failed` to `parsed` as allowed after a new read, and no caller does it. The P2-2 table in section (d) follows the call sites.
- A-S8 says a finished assignment can read `CREATED`. The stored value is `NOT_STARTED` (`mutations.ts:92`). The value `CREATED` exists only in the shared type and in the normalizer (`assignment-controller.ts:124-125`). Inside `student_assignments`, the stored spellings are `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, and null. The lower-case spellings belong to `lesson_progress`, a different table.
- A lists the monthly close as a good example for its compare-and-set. B-S1 finds that its audit event is not atomic with the status change. Both statements are true.
- A cites `attempts.ts:148` for a write. The write sits at line 149. The difference is one line.
- A sizes A-S8 as M, and B sizes B-S8 as S. The submit-path fix alone is S. The fix with the lesson controller writers is M.

## (c) Confidence

Higher confidence: the seven machines with both sources (M-1, M-2, M-10, M-11, M-21, M-22, M-25). Two independent auditors found each one through different greps.

Single source: the other 23 machines. One auditor reached each one through one set of searches only. The reader should give the same care to a single-source finding with risk 5 (M-3, M-6, M-26). The code at the cited lines for M-3 matches the report. I checked it for this report.

| Source | Machines |
|--------|----------|
| A only | M-8, M-9, M-13, M-14, M-17, M-18, M-19, M-23, M-27, M-29, M-30 |
| B only | M-3, M-4, M-5, M-6, M-7, M-12, M-15, M-16, M-20, M-24, M-26, M-28 |

## (d) Proposed top 3 for Phase 2

The orchestrator chose these three. Each one is outside Primary Advantage. Phase 2 touches no column and no stored value. Each Red test runs without a real database.

### P2-1: student assignment completion (M-10, A-S8, B-S8)

Risk 5 and 4. Both audits agree. Size S (submit path only). Not Primary Advantage. Class 3.

**Why:** The status is stored twice (`completed` and `status`). The stored status has more than one spelling. The submit path does not use the transition table that the repository already has.

**Files and lines (checked):**
- `packages/domain/src/assignments/mutations.ts:91-99` (insert with `status: "NOT_STARTED"`), `:250-270` (`submitAssignment` update: sets `completed`, `score`, `completedAt`; sets no `status`; the `where` names the assignment and the student only).
- `packages/db/src/schema/content.ts:78-95` (`completed` at 86, nullable `status` at 87, `completedAt` at 90).
- `packages/types/src/assignment-status.ts:46-52` (`ALLOWED_ASSIGNMENT_TRANSITIONS`), `:98-110` (`assertLegalAssignmentTransition`).
- `apps/reading-advantage/server/controllers/assignment-controller.ts:118-129` (normalizer), `:136-138` (`toPersistedAssignmentStatus`: `CREATED` stores as `NOT_STARTED`), `:645-659` (guard), `:670-671` (this path writes `status` and `completed` together).
- Other writers (not in Phase 2): `apps/reading-advantage/server/controllers/lesson-controller.ts:175` (`IN_PROGRESS`) and `:276` (`COMPLETED`, no `completed` flag); `packages/domain/src/primary-lesson-attempts/attempts.ts:149` (reset to `IN_PROGRESS`).
- Router output: `packages/api/src/routers/assignments.ts:69-87` returns no `status`.

**Illegal combination:** After one submit, the row holds `status = NOT_STARTED` with `completed = true`, a score, and a completion time. A reader that uses `status` sees an unfinished assignment. A second submit replaces the score and the time.

**Red test idea (no database):**
1. A pure table test on the new function. Each unfinished input (null, `NOT_STARTED`, `CREATED`, `ASSIGNED`, `IN_PROGRESS`, `OVERDUE`) plus the submit event gives `status = COMPLETED`, `completed = true`, a score, and a time. An unknown stored string throws. A completed input plus submit returns the stored result.
2. A domain test in `packages/domain/src/__tests__/assignments.test.ts` with `createMockDb` (`mock-db.ts`). The test reads the argument of `db.update().set` after `submitAssignment`. It expects `status: "COMPLETED"` beside `completed: true`. The test fails today because the call sets no `status`. The mock needs one more select for the current student row, so the Red author adds that select to the existing mock sequence.

**Explicit form:** One function `transitionStudentAssignment(from, event)`. State is the stored status read through the existing normalizer. The event `submit` has the score. The function composes legal steps of the existing table (an unstarted assignment passes through `IN_PROGRESS` to `COMPLETED`). It returns one patch: `status`, `completed`, `score`, `completedAt`. The write uses the observed status in the `where` clause, as the controller does at `setWhere`.

| From | Event | To | Patch |
|------|-------|----|-------|
| null, `NOT_STARTED`, `ASSIGNED`, `OVERDUE` | submit | `COMPLETED` | status, completed, score, completedAt |
| `IN_PROGRESS` | submit | `COMPLETED` | status, completed, score, completedAt |
| `COMPLETED` | submit | `COMPLETED` | none (return the stored result; B default 5) |
| any other string | submit | error | none |

**Must NOT change:** the stored spellings (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`); the column types; the table `ALLOWED_ASSIGNMENT_TRANSITIONS` (the table forbids `CREATED` to `COMPLETED`, so the function passes through `IN_PROGRESS` and does not edit the table); the router output shape; the lesson controller writers; any migration; any UI. Known residual: `lesson-controller.ts:276` still writes `COMPLETED` without `completed`.

**Testable without a database:** yes. The pure function and the mock database cover the illegal combination.

### P2-2: accounting intake document status (M-1, A-S1, B-S2)

Risk 5 and 4. Both audits touch the lifecycle. Money class. Size M (the resume rule is the larger part). Not Primary Advantage.

**Why:** The status moves with no prior state in the `where` clause. A retry treats an unfinished file as a replay.

**Files and lines (checked):**
- `apps/accounting/app/lib/accounting-intake-document-repository.ts:254` (`markDuplicate`), `:280` (`markParsed`), `:304` (`markFailed`), `:354` (`markDuplicateOfIntakeDocument`), `:378` (`markYearFileParsed`). Each `where` names `scope_company_id` and `id` only.
- `packages/backend/src/modules/accounting/intake.ts:1148`, `:1194`, `:1220`, `:1254`, `:1577`, `:1598` (the six callers; each one follows an `insert` in the same function, so the prior state is always `pending`); `:985-1032` (`replaySeenFile`: no read of `status` and no read of facts), `:1049-1064` and `:1494-1507` (both call sites), `:1574-1608` (facts insert, then `markYearFileParsed`), `:1628` (a `parsed` row check).
- `packages/db/src/accounting/schema/index.ts:167` (`status` default `pending`), `:192-193` (status check), `:220-223` (one row for each company and file).

**Illegal combinations:**
1. A `parsed` row moves to `failed` (and `failure_count` rises). A `duplicate` row moves to `parsed` and keeps a wrong pointer. No caller does it today, and no guard stops it.
2. The facts insert fails after the row insert. The row stays `pending`. The next run finds the row and counts the file as `replayed` with no check of `status`. The file stays unfinished.

**Red test idea (no database):**
1. A pure table test. From `pending`: `parsed`, `failed`, and `duplicate` pass. From `parsed`, `failed`, and `duplicate`: every move throws.
2. A repository test in `apps/accounting/app/lib/__tests__/accounting-intake-document-repository.test.ts`. That file already uses a tagged SQL double that records the statement text. The test expects `status = 'pending'` in the `where` clause of each of the five update statements. The test fails today.
3. A module test with a fake intake repository (the style of `drive-intake.test.ts`). The fake holds a `pending` row with no facts and no submission. The test expects that the run does not count the file as `replayed`. For a terminal row with the same bytes, the test expects `replayed` (unchanged).

The test cannot prove that Postgres returns zero rows on a prior-state mismatch. The `where` text is the proof in the unit test. A real-database or PGlite test is an optional extra.

**Explicit form:** A transition table and one function `assertIntakeDocumentTransition(from, to)` in the accounting module. Every `markX` statement adds `and status = 'pending'`. A statement that matches no row returns `undefined`, and the caller reads that as a conflict.

| From | To | Allowed |
|------|----|---------|
| `pending` | `parsed` | yes |
| `pending` | `failed` | yes |
| `pending` | `duplicate` | yes |
| `parsed`, `failed`, `duplicate` | any | no (terminal; no caller needs a move today) |

The retry rule (B default 1): a `pending` row on a later run is not a replay. The run resumes only the missing write, after it checks the stored evidence. The run reports a conflict when the recovery is not clear. The file with changed evidence keeps its present `conflict`. The Green role may split the resume branch into a second pass if the diff grows.

**Must NOT change:** the four status strings; the check constraint; the column set; the unique index; the `replayed` result for a terminal row with equal bytes; the conflict for changed evidence; any migration; any UI. The A-S1 edge `failed` to `parsed` is out of Phase 2, because no caller uses it.

**Testable without a database:** yes, for the table, the `where` text, and the retry rule. The real Postgres behavior is not proved by these tests.

### P2-3: monthly close sign and lock with its audit event (M-3, B-S1)

Risk 5. Size S. Money class. Single source (B). Not Primary Advantage.

**Why:** The close row and its audit event change in two separate statements. A failure between them leaves a `signed` or `locked` row with no event, and a retry does not repair it.

**Files and lines (checked):**
- `packages/backend/src/modules/accounting/monthly-close.ts:245-260` (open: `insert`, then `recordAuditEvent`), `:283-322` (sign: `save` with the prior state `open`, then `recordAuditEvent`, then the lock call), `:343-368` (lock: `save` with the prior state `signed`, then `recordAuditEvent`).
- `packages/backend/src/modules/accounting/postgres-monthly-close-repository.ts:244-268` (`save`: update with `status = expectedStatus` in the `where`), `:286-302` (`recordAuditEvent`: a separate insert).
- `apps/accounting/app/lib/monthly-close.ts:40-53` (the repository over one runtime client; no transaction), `:181-193` (`signMonthlyClose`).

**Illegal combinations:** A close reads `signed` and has no `monthly-close-sign` event: the event insert failed after `save`. A retry sees `signed`, jumps to the lock call, and never writes the sign event. A close reads `locked` and has no `monthly-close-lock` event: a retry sees `locked` and returns the row at once.

**Red test idea (no database):** The test file `packages/backend/src/modules/accounting/__tests__/monthly-close.test.ts` has `createFakeCloseRepository` (line 211), an in-memory repository.
1. Make `recordAuditEvent` fail once during sign. The test expects `closes[0].status` still `open` and `auditEvents` empty. It fails today, because `save` already committed.
2. Retry. The test expects exactly one sign event and one lock event, and a final status `locked`.
3. A repository test with the SQL double in `postgres-monthly-close-repository.test.ts` expects the status update and the event insert inside one transaction call (or one statement).

The Red role must name the new port method, for example `saveWithAuditEvent(close, expectedStatus, event)`, and add it to the fake with all-or-nothing behavior. That choice fixes the port shape. The unit tests prove the module contract and the call shape. They do not prove the atomicity inside Postgres. A PGlite test (the repository has a pattern, `licenses-view.pglite.test.ts`) can prove it, and it is an optional extra.

**Explicit form:** One transition function that returns the next close and its event together. The port persists both in one step.

| From | Event | To | Event row |
|------|-------|----|-----------|
| (none) | open | `open` | `monthly-close-open` |
| `open` | sign (CEO) | `signed` | `monthly-close-sign` |
| `signed` | lock (CEO) | `locked` | `monthly-close-lock` |
| `locked` | sign or lock | `locked` | none (return the stored close) |

**Must NOT change:** the status strings `open`, `signed`, `locked`; the event action names; the sign-then-lock sequence in one call; the recovery of a `signed` close by a later lock; the actor and role checks; the response shape; the schema and the audit table (no migration); any UI.

**Testable without a database:** yes, for the module contract (fake repository) and the call shape (SQL double). The database atomicity is not proved by unit tests.

If a Phase 2 role finds that P2-3 needs a real database to show the failure, the next candidate in the merged ranking is M-12 (round commands, B-S10, class 3, risk 4, size S, testable with `InMemoryRoomStore`), and then M-17 (review job requeue, A-S12, class 4, risk 4, size S).

## (e) Good examples already in the repository

The union of the two reports. A reviewer should copy these.

1. **Workbook draft lifecycle:** `packages/domain/src/workbooks/edition-state.ts:4-37` (transition table), `:116-131` (`assertWorkbookDraftTransition`). Call sites: `apps/workbooks/app/drafts/[draftId]/actions.ts:102-136` (status and event commit together) and `packages/domain/src/workbooks/publish-edition.ts:77`. This is the model for M-3.
2. **Marketing campaign status:** `apps/marketing/app/lib/campaign-status.ts:1-21` (one table feeds the next options and the check). The server check sits at `apps/marketing/app/api/campaigns/[id]/route.ts:128-147`. The page offers legal moves only (`apps/marketing/app/campaigns/[id]/page.tsx:122`).
3. **Student assignment status:** `packages/types/src/assignment-status.ts:23-55` and `:98-110` (terminal state, identical retry accepted). The controller uses it at `assignment-controller.ts:659`. This is the model for M-10. The submit path does not call it.
4. **Accounting monthly close:** `packages/backend/src/modules/accounting/monthly-close.ts:287-304` and `:357` (compare-and-set on the prior state). The store at `postgres-monthly-close-repository.ts:261` binds the prior state in the `where`. The check constraints sit at `packages/db/src/accounting/schema/index.ts:96`, `:193`, `:294`, and `:302`. The audit event is the gap of M-3.
5. **Submission repository guard:** `packages/backend/src/modules/accounting/postgres-submission-repository.ts:266-300` (update only a `pending` submission of the same company; write the event only when the update wins). A-S1 also names `:278`. This is the model for M-1 and M-3.
6. **Review worker claim:** `packages/webhooks/src/review-worker.ts:1174` names the expected status in the `where` clause. This is the model for M-17.
7. **Tutorial report claim:** `packages/domain/src/activity/tutorial-reporting.ts:96` and `:111` (claim token and status compare-and-set).
8. **Room phase:** `packages/game-contracts/src/multiplayer.ts:20` (five phases). The session service checks the phase at `services/session-service/src/server.ts:466`, `:593`, and `:638`, and returns `bad_phase` (`:120`). M-12 shows that the check lacks the round id.
9. **Counterexample matrix:** `packages/backend/src/kernel/contracts/invalid-combinations.ts:21` lists impossible combinations that fail closed.

## (f) Open questions and defaults

At most eight. The orchestrator accepts every default marked "accepted". Phase 2 touches no column and no stored value, so each default applies without a migration.

| # | Source | Question | Default | Status |
|---|--------|----------|---------|--------|
| 1 | A 1 | Do the progress tables keep their boolean columns? | Keep the column for one release. Derive it from the state on every write. Drop it in a later migration. | accepted |
| 2 | A 2 | Does the licence seat count stay a column? | Keep the column. One licence function writes it. No other path changes it. | accepted |
| 3 | A 3 | Which licence status vocabulary wins? | One shared enum: `active`, `inactive`, `expired`, `cancelled`, with a later migration. Not in Phase 2. | accepted |
| 4 | A 4 | Does curriculum publication leave the seed script? | Move the publish step into a backend command with a transition table. The seed script calls it. Not in Phase 2. | accepted |
| 5 | A 5 | Do the multi-step forms share one shape? | Plain discriminated unions in each app package. No new dependency. | accepted |
| 6 | B 1 | What should intake do with a pending replay? | Resume only the missing write after a check of the evidence. Report a conflict when recovery is not clear. | accepted (used in P2-2) |
| 7 | B 2 and B 4 | When does finance freeze the month (M-4)? Does Science accept cross-school codes (M-6)? | Refresh changed reports before signing, and record later approvals as adjustments. Keep the cross-school join only with a verified membership scope. | accepted (outside Phase 2) |
| 8 | B 3 and B 5 | Which licence data governs capacity (M-2)? What is a repeat submission (M-10)? | Use one Bangkok calendar interval; read `expiry_date` first, then `expires_at`. Replay the first result for the same attempt; replace a completed result only on an explicit restart. | accepted (the second default is used in P2-1) |

The default of question 8 for M-10 changes one behavior: a second submit no longer replaces a completed score. The orchestrator can keep the present overwrite instead. If so, the Red test for the completed input changes, and no other part of P2-1 changes.

## Not verified

- Runtime incidence, production isolation level, external writers, and financial loss. Neither audit ran the code.
- The audit A claim for `durable_jobs` (rerun from `succeeded`, M-18) rests on `packages/backend/src/jobs/adapters/postgres/index.ts:850-860`. I confirmed that the rerun sets `attempt = 0` and `state = 'pending'`. I did not trace which prior states reach it.
- The B-S10 claim that an answer carries a `roundId` (`packages/game-contracts/src/multiplayer.ts:20-26`) rests on the audit text. I read the handler (`server.ts:441-473`) and confirmed that it never compares a round id.
- Which tests currently cover the cited code, outside the files named in section (d).
