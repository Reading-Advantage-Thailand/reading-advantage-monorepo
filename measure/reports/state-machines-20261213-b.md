# Implicit state machines: audit B, 2026-12-13

## Summary and method

A monthly close can lose its audit event, and accounting intake can skip unfinished work on retry. I screened 443 candidate files in 2,795 JavaScript and TypeScript files and kept 19 findings across six classes. I recommend S-1, S-8 and S-10 for Phase 2. Each has a small test that needs no database. The other accounting findings need recovery rules, a policy decision or confirmation of the active write path.

I reviewed `master` at `346a8e433` for task 1.1 of `explicit_state_machines_20261129`. I searched `apps/*/{src,app}`, `packages/*/src` and `services/*`. I excluded tests, fixtures, generated code, dependencies, build outputs, seeds, declarations, Measure and documentation from the count. I also searched `scripts` for deployment and release logic. I found no deployment finding there.

I used `rg` and a case-insensitive regex count. The five screens overlapped:

| File screen | Matches |
|---|---:|
| `status`, `state`, `phase`, `stage` or `step` fields with `z.enum` | 31 |
| `if` or `switch` with status, state, phase or stage on the same line | 368 |
| `.set({` with status, state, phase or stage first | 8 |
| At least two distinct loading, error, success, submission, open, data, pending, done, failure or retry flags | 8 |
| At least two `useState` calls | 89 |

I supplemented those screens with searches for text columns, `pgEnum`, SQL updates, conflicts, dates, membership rows, reducers, transition tables and XState. I traced writes through their guards and reads. I read the full close, intake, assignment, progress and room implementations, including the storage code for the top risks. The references below identify the files and lines. A match alone did not qualify.

This report describes paths that the source permits. Runtime incidence, database isolation in production, external writers and financial losses: **not verified**. I did not run tests or a graph scan. A risk score measures potential impact, not frequency. Size estimates count product files: S = 1–2, M = 3–5, L = 6 or more.

## Ranking

Class takes priority over score. Primary Advantage comes last, then follows the same class order. Shared modules count as shared when the proposed fix needs no Primary Advantage change.

| ID | Class | Finding | Risk / 5 | Size | Primary Advantage |
|---|---:|---|---:|:---:|:---:|
| S-1 | 1 | A close can lack its audit event | 5 | S | No |
| S-2 | 1 | Intake treats an unfinished file as a replay | 5 | M | No |
| S-3 | 1 | A locked report can omit an approved submission | 4 | L | No |
| S-4 | 1 | Creation and seat totals use different expiry dates | 4 | M | No |
| S-5 | 1 | An inactive license can take a new user | 3 | M | No |
| S-6 | 2 | Science accepts enrollment that cannot open the class | 5 | M | No |
| S-7 | 2 | A school move can leave a teacher on the old roster | 4 | M | No |
| S-8 | 3 | Submission leaves the assignment at `NOT_STARTED` | 4 | S | No |
| S-9 | 3 | A completed lesson can still show zero progress | 4 | M | No |
| S-10 | 3 | Round commands can erase or mix answers | 4 | S | No |
| S-11 | 3 | A paused tutorial can lose its next frame | 3 | S | No |
| S-12 | 4 | A late failure can reopen a completed mastery run | 4 | S | No |
| S-13 | 4 | One socket can join two rooms | 3 | S | No |
| S-14 | 5 | A late save can bind a script to the wrong project | 4 | S | No |
| S-15 | 5 | Review submission can discard unsaved lesson edits | 4 | S | No |
| S-16 | 6 | Settings retain success after the input changes | 2 | S | No |
| S-17 | 1 | Voice usage can count twice or disappear | 5 | M | Yes |
| S-18 | 1 | A future license can supply seats today | 4 | M | Yes |
| S-19 | 3 | The last lesson step cannot finish through the recorder | 4 | M | Yes |

## Findings

Each table specifies a proposed discriminated union and its single transition function. The function rejects events outside the listed states unless the table specifies a replay. Each switch should check exhaustiveness with `never`. For stored state, the write must also check the expected state inside the transaction. A prior read alone cannot enforce that rule.

### S-1 · Class 1 · A close can lack its audit event

**Risk 5 · S · Primary Advantage: no.** A financial record can reach its final state without the event that identifies the signer or locker.

`packages/backend/src/modules/accounting/monthly-close.ts:251-259,301-322,354-368` inserts or updates the close, then records each event separately. `packages/backend/src/modules/accounting/postgres-monthly-close-repository.ts:244-268,286-302` guards the old status but runs the audit insert separately. `apps/accounting/app/lib/monthly-close.ts:40-53,181-193` passes the runtime client without a surrounding transaction.

If the sign event insert fails after the save, the row stays `signed`. A retry locks it without writing the sign event. A failed lock event also stays missing because a retry returns `locked` immediately (`packages/backend/src/modules/accounting/monthly-close.ts:283-299,343-352`). Keep the existing recovery from `signed`. Commit each transition and its event together.

| `transitionClose` input | Result |
|---|---|
| Absent + open | `open(report)` and open event |
| `open` + sign | `signed(signer, time)` and sign event |
| `signed` + lock | `locked(signature, time)` and lock event |
| Event insert fails / `locked` + retry | Roll back that transition / return existing close |

### S-2 · Class 1 · Intake treats an unfinished file as a replay

**Risk 5 · M · Primary Advantage: no.** A retry can skip a financial document without recording its facts.

`packages/db/src/accounting/schema/index.ts:163-174,220-223,263-265` defaults documents to `pending` and limits each company and file to one row. `packages/backend/src/modules/accounting/intake.ts:1574-1608` inserts that row, inserts the facts and then sets `parsed`. `apps/accounting/app/lib/accounting-intake-document-repository.ts:126-153,371-416` issues separate statements.

If the facts insert fails after the first insert, the next history run finds the row. It counts identical bytes as `replayed` without reading `status` or checking facts (`packages/backend/src/modules/accounting/intake.ts:992-1032,1430-1441,1494-1509`). The normal poll also takes this shortcut before processing (`packages/backend/src/modules/accounting/intake.ts:1049-1064,1193-1225`). The row can remain `pending` indefinitely. Preserve the existing conflict for changed evidence.

| `transitionIntake` input | Result |
|---|---|
| New file + reserve | `pending(file, evidence)` |
| `pending` + retry | Resume the missing write or report incomplete work |
| `pending` + finish | Commit `parsed(facts or submission)`, `duplicate(target)` or `failed(reason)` |
| Terminal + identical evidence | Replay the recorded outcome |

### S-3 · Class 1 · A locked report can omit an approved submission

**Risk 4 · L · Primary Advantage: no.** Two reports for the same month can disagree about an approved expense.

`packages/backend/src/modules/accounting/monthly-close.ts:187-196,228-256` captures approved submissions when the close opens. `packages/backend/src/modules/accounting/postgres-monthly-close-repository.ts:167-182` selects by submission month. The sign and lock paths retain the original report reference (`packages/backend/src/modules/accounting/monthly-close.ts:301-310,354-361`).

Open the month while a mid-month expense is pending. Approve it before signing. `packages/backend/src/modules/accounting/postgres-submission-repository.ts:266-300` checks company and `pending`, but no close state. `apps/accounting/app/api/submissions/export/route.ts:55-63` includes the approved expense. The locked snapshot omits it. Whether finance intends an opening cutoff: **not verified**.

| `transitionPeriod` input | Result |
|---|---|
| `open(snapshot)` + approval in period | `changed` |
| `changed` + refresh | `open(new snapshot)` |
| Current snapshot + sign | `locked(snapshot)` via S-1 |
| `locked` + late approval | Record a separate adjustment |

### S-4 · Class 1 · Creation and seat totals use different expiry dates

**Risk 4 · M · Primary Advantage: no.** A school can retain the reported capacity of an expired license.

`packages/domain/src/licenses/mutations.ts:24-38` writes only `expiresAt`. `packages/db/src/schema/licenses.ts:13-28` stores `expires_at` and `expiry_date` separately and defaults `status` to `active`. `packages/domain/src/licenses/usage.ts:39,50-60,107-115` treats a null `expiry_date` as unlimited. `packages/domain/src/licenses/license-view.ts:68-83` uses the same end day.

Create a school license with yesterday's `expiresAt`. Its null `expiryDate` keeps it active in both reads. The domain exports the writer at `packages/domain/src/licenses/index.ts:3`. A live route that calls this writer and any date reconciliation outside this path: **not verified**.

| `transitionLicense` input | Result |
|---|---|
| Issue with an end date / without one | `active(endDay)` / `perpetual` |
| Day after end / deactivate | `ended` / `inactive` |
| Legacy dates disagree | Resolve once before deriving seats |

### S-5 · Class 1 · An inactive license can take a new user

**Risk 3 · M · Primary Advantage: no.** The usage report can count new associations above the stated capacity. Actual access or billing effects: **not verified**.

`packages/domain/src/licenses/mutations.ts:53-75` checks management permission, then inserts the pair without reading status, dates or capacity. `packages/db/src/schema/licenses.ts:33-43` gives each pair an activation time and a unique key. Two different users can attach to the same inactive, one-seat license.

`packages/domain/src/licenses/queries.ts:27-35` returns both users' respective links. `packages/domain/src/reading/get-school-segments.ts:222-244,283-302` sums links and capacity without filtering status. This differs from the student count in `packages/domain/src/licenses/usage.ts:55-58`. Whether links reserve seats or only record history: **not verified**.

| `transitionSeat` input | Result |
|---|---|
| Eligible license + new user | `assigned` if a seat remains |
| Same user + attach | Return existing assignment |
| Inactive, ended or full + new user | Reject the new allocation |

### S-6 · Class 2 · Science accepts enrollment that cannot open the class

**Risk 5 · M · Primary Advantage: no.** A student can receive success, fail to open the curriculum and then fail to join again.

`apps/science-advantage/app/api/classes/join/route.ts:39-51` passes the session school. `packages/domain/src/classes/join-class.ts:43-64,72-80` explicitly allows a code from another school. It stores the class school and reports success. A second join finds the membership and returns a conflict.

`apps/science-advantage/app/api/classes/[classId]/curriculum/route.ts:24-35` still passes the session school. `packages/domain/src/classes/get-class-curriculum.ts:30-46` looks up the class before membership. `packages/domain/src/tenant-registry.ts:108,121` and `packages/domain/src/db-contract.ts:143-166` enforce the school filter. With different schools, that lookup returns no class. The route maps this to 404.

| `transitionEnrollment` input | Result |
|---|---|
| `outside` + valid code | `checking(class, school, student)` |
| Verified membership and usable scope | `enrolled(class, school)` |
| Unavailable scope | Refuse before insertion |
| `enrolled` + open | Verify membership before using class scope |

### S-7 · Class 2 · A school move can leave a teacher on the old roster

**Risk 4 · M · Primary Advantage: no.** A roster can retain a teacher from another school. Access to student records through that row: **not verified**.

`packages/domain/src/classes/set-classroom-teachers.ts:78-114,117-132` locks the classroom. It checks only new teachers, reads their school without locking them and inserts missing rows. `packages/domain/src/teachers/move-teacher-school.ts:57-65,79-109` locks the teacher, removes old memberships and changes the school. `packages/db/src/schema/classrooms.ts:40-50` links two IDs without comparing schools.

An assignment can validate a non-owner in school A. A move to B can finish before the assignment inserts the A membership. The next roster update can retain that row without checking its school. This sequence assumes ordinary read-committed transactions. Production isolation: **not verified**.

| `transitionTeacher` input | Result |
|---|---|
| `atSchool(A)` + assign class A | Lock teacher, verify school, add membership |
| Non-owner + move to B | `moving` → `atSchool(B)` with B memberships |
| `atSchool(B)` + stale assignment for A | Reject |

### S-8 · Class 3 · Submission leaves the assignment at `NOT_STARTED`

**Risk 4 · S · Primary Advantage: no.** Consumers can disagree about completion. A repeat submission can also replace the score and completion time.

`packages/domain/src/assignments/mutations.ts:91-99` initializes `status` to `NOT_STARTED`. `packages/db/src/schema/content.ts:78-95` stores `completed`, `status`, `score` and `completedAt` independently. `packages/domain/src/assignments/mutations.ts:250-270` sets the flag, score and time but leaves `status` unchanged. Its predicate checks only the assignment and student.

After the first submission, the row can contain `NOT_STARTED`, `completed=true` and a completion time. `packages/api/src/routers/assignments.ts:69-87` returns the flag and time without the status. `packages/domain/src/primary-home/teacher-home.ts:31` illustrates a consumer that accepts either completion signal. The fix belongs in the shared writer.

| `transitionStudentAssignment` input | Result |
|---|---|
| Assign / begin | `NOT_STARTED` / `IN_PROGRESS` |
| Either unfinished state + submit | `COMPLETED(score, at)`; derive both stored indicators |
| Completed + repeat | Return the result unless a new attempt starts |

### S-9 · Class 3 · A completed lesson can still show zero progress

**Risk 4 · M · Primary Advantage: no.** A saved result can contradict itself, and a late update can erase completion.

`packages/api/src/routers/progress.ts:44-54` and `packages/domain/src/progress/schemas.ts:31-37` validate the enum and percentage independently. `packages/domain/src/progress/mutations.ts:93-117` writes both, derives `completedAt` and ignores `isCompleted`. `packages/db/src/schema/progress.ts:84-106` defaults that flag to false.

A fresh `completed` update with zero progress passes validation and writes a time with `isCompleted=false`. A later `in_progress` update clears the time without checking the old status. `packages/domain/src/progress/queries.ts:120-133` returns the row. `packages/domain/src/primary-lesson-attempts/attempts.ts:120-121` reads the flag and time independently.

| `transitionLesson` input | Result |
|---|---|
| Begin / progress | `not_started(0)` → `in_progress(percent)` |
| Finish | `completed(100, at)`; derive the flag |
| Completed + stale progress / explicit restart | Ignore / start a new attempt |

### S-10 · Class 3 · Round commands can erase or mix answers

**Risk 4 · S · Primary Advantage: no.** A repeated command can erase every answer in a live round. An old answer can enter the next round.

`services/session-service/src/server.ts:583-608` rejects only `game_over`. Starting again during `playing` increments `currentRound`, replaces `round` and clears `submissions`. `services/session-service/src/server.ts:627-645` checks `playing` only when ending a round. The room lock at `services/session-service/src/server.ts:243-265` serializes both starts but permits the second one.

`packages/game-contracts/src/multiplayer.ts:20-26,88-94` gives answers a `roundId`. `services/session-service/src/server.ts:441-473` checks the phase but never compares that ID with the active round. `services/session-service/src/room-store.ts:30-43,135-143` accepts this mixed state. A delayed answer for A can enter B after a normal round change.

| `transitionRound` input | Result |
|---|---|
| Lobby, countdown or round end + start B | `playing(B, answers=[])` |
| `playing(B)` + start | Ignore identical retry; reject replacement |
| `playing(B)` + answer | Append only for B |
| `playing(B)` + finish | `round_end(B, ranking)` |

### S-11 · Class 3 · A paused tutorial can lose its next frame

**Risk 3 · S · Primary Advantage: no.** A student can resume a tutorial that says `running` but never advances.

`packages/advantage-play-kit/src/presentation/game-tutorial-contract.ts:283-289` allows asynchronous frames. In `packages/advantage-play-kit/src/presentation/game-tutorial-runtime.ts:190-199,220-232,251-258`, the timer clears its continuation before execution. The runtime clears `activeAction` before it awaits a frame.

Pause during a nonfinal frame. `packages/advantage-play-kit/src/presentation/game-tutorial-runtime.ts:274-292` saves neither a timer nor an action. If the frame resolves while paused, it schedules another timer. That timer exits at line 197 while paused. Resume sets `running` without scheduling anything. `advance` still requires a demonstration at line 296.

| `transitionTutorial` input | Result |
|---|---|
| Running + frame start | `framing(step, position, generation)` |
| Framing + pause | `paused(resumePoint)`; invalidate old frame |
| Paused + resume | Schedule exactly one continuation |

### S-12 · Class 4 · A late failure can reopen a completed mastery run

**Risk 4 · S · Primary Advantage: no.** A retry can apply the same quiz evidence again.

`packages/domain/src/mastery/record-run.ts:190-206,216-237` treats `COMPLETED` as a replay and commits the evidence with that status. Metrics and logging run after commit at lines 247-252. `apps/science-advantage/app/api/ai/update-mastery/route.ts:41-63` records unhandled errors against the attempt.

`packages/domain/src/mastery/record-run.ts:261-266` overwrites any conflicting attempt with `FAILED`, preserving its prior `updatedCount`. A late failure after success can therefore move `COMPLETED` to `FAILED`. A retry skips the completed branch and processes the run again. The actual change to mastery scores: **not verified**.

| `transitionRun` input | Result |
|---|---|
| Pending or failed + claim | `PROCESSING` |
| Current run + success / failure | `COMPLETED(count)` / `FAILED(reason)` |
| Completed + late error / retry | Preserve result / replay |

### S-13 · Class 4 · One socket can join two rooms

**Risk 3 · S · Primary Advantage: no.** A room can show a connected player after the player disconnects.

`services/session-service/src/server.ts:65-71,335-358,380-399` separates `stage` and `roomCode`. The join handler checks `welcomed` before awaiting a room lock. Lines 409-432 write the player, set `joined` and join the socket. Lines 548-559 launch each handler independently.

Two join events for different rooms can both pass before the first write finishes. Both rooms gain a connected player, but the socket stores only the last code. Disconnect updates only that room at `services/session-service/src/server.ts:503-517`. The other roster remains connected.

| `transitionSocket` input | Result |
|---|---|
| Hello accepted | `welcomed` |
| Welcomed + join A | Enter `joining(A)` before awaiting storage |
| Joining + second join / success / failure | Reject / `joined(A)` / `welcomed` |
| Disconnect | `closed`; reconcile any pending join |

### S-14 · Class 5 · A late save can bind a script to the wrong project

**Risk 4 · S · Primary Advantage: no.** The next save can send one project's content to another project's update endpoint.

`apps/marketing/app/campaigns/[id]/video/page.tsx:86-102,233-260` manages the topic, script, selected project, saved project and dirty flag separately. Lines 466-485 send a snapshot. Lines 512-524 restore the returned project ID and clear the dirty flag. The selector at lines 575-579 checks `projectsLoading`, not `saving`.

Save A, then select B before A returns. The reply selects A but leaves B's script and topic in place. `apps/marketing/app/campaigns/[id]/video/script-step.tsx:73-93` permits another save when `saving` clears. The next PATCH names A and sends B's content. Server acceptance of that PATCH: **not verified**.

| `transitionVideo` input | Result |
|---|---|
| Select project / edit script | `loaded(id)` / `dirty(id, revision)` |
| Save | `saving(id, revision, snapshot)` |
| Select another project / stale reply | Switch context / ignore stale reply |
| Matching reply | `saved(id, revision)` |

### S-15 · Class 5 · Review submission can discard unsaved lesson edits

**Risk 4 · S · Primary Advantage: no.** An author can lose work and send an older lesson for review.

`apps/workbooks/app/drafts/[draftId]/use-draft-lesson-editor.ts:101-119,144-149,164-174,218-224` keeps `saveSuccess` separately from `lesson`. An edit changes only the lesson. `apps/workbooks/app/drafts/[draftId]/draft-editor-view.tsx:190-200,271-278,305-324` permits review while edits remain local.

Save, edit the title, then submit for review. `apps/workbooks/app/drafts/[draftId]/actions.ts:102-135,167-175` changes status using the stored revision without receiving the edited lesson. The refresh replaces local content with that revision. The old success flag can still be true.

| `transitionEditor` input | Result |
|---|---|
| Saved + edit | `dirty(local, baseRevision)` |
| Dirty + submit | Require save before review |
| Save succeeds / conflicts | `saved(revision)` / `conflict(local, remote)` |
| Saved + submit | `submitting(revision)` → `in_review(revision)` |

### S-16 · Class 6 · Settings retain success after the input changes

**Risk 2 · S · Primary Advantage: no.** An administrator can mistake untested settings for a working configuration.

`apps/marketing/app/settings/page.tsx:29-41,115-162` stores `testing` and `testResult` independently from the provider, model and key. Lines 165-199 also set `saveMessage`. The field handlers at lines 293-302,323-328,356-361 change inputs without invalidating those results.

Test provider A, then select B. The page can still show success for A beside B at lines 434-448. The same issue affects the saved message at lines 268-272. A late reply can also restore success after an edit.

| `transitionSettings` input | Result |
|---|---|
| Edit | `dirty(newRevision)`; clear old messages |
| Test or save | `pending(operation, revision)` |
| Matching reply / stale reply | `success` or `error` for that revision / ignore |

## Primary Advantage findings

### S-17 · Class 1 · Voice usage can count twice or disappear

**Risk 5 · M · Primary Advantage: yes.** The monthly quota and recorded cost can differ from actual use. Provider billing: **not verified**.

`packages/domain/src/primary-voice/sessions.ts:288-310` checks `ENDED` and `PROVIDER_FAILED` before asynchronous work. Lines 318-359 update by ID alone, then increment seconds, session count and cost. Two finalizers can read `ACTIVE` before either writes. If both finish, the second transaction increments the totals again.

The expiry path at lines 105-120 writes `ENDED` and removes the lock without updating monthly usage. A later finalizer returns at line 292. Lines 137-150 compute the available quota from monthly usage and the remaining lock. Expiry can therefore release a reservation without counting consumed seconds.

| `transitionVoice` input | Result |
|---|---|
| Reserve / connect | `PENDING` → `ACTIVE(start, lease)` |
| Hangup, recovery or expiry | Claim `finalizing` once |
| Successful settlement | `ENDED(usage)`; post usage and remove lock atomically |
| Terminal + retry | Return the stored settlement |

### S-18 · Class 1 · A future license can supply seats today

**Risk 4 · M · Primary Advantage: yes.** The displayed capacity can include seats before the contract starts.

`apps/primary-advantage/app/api/licenses/[id]/route.ts:16-25,117-159` accepts `active`, `inactive` or `expired` independently of `startDate` and `expiryDays`. Lines 172-181 return the supplied status. A system user can set `active` with a future start and no end.

`packages/domain/src/licenses/usage.ts:55-58,112-114` counts that row immediately. `packages/domain/src/licenses/license-view.ts:68-83` displays the future date and the active state together. Whether early access is intentional: **not verified**.

| `transitionTerm` input | Result |
|---|---|
| Enable before start | `scheduled(start, end)` |
| Start day / day after end | `active` / `ended` |
| Disable | `inactive`; only active terms contribute seats |

### S-19 · Class 3 · The last lesson step cannot finish through the recorder

**Risk 4 · M · Primary Advantage: yes.** The teacher's grid can keep a finished lesson in progress.

`packages/domain/src/primary-books/progress-contracts.ts:12-19` caps `reachedStep` at 14. `packages/domain/src/primary-books/step-map.ts:45` sets `APP_STEP_COUNT` to 14. `packages/domain/src/primary-books/progress.ts:71-104` marks only earlier steps `done`. Step 14 therefore stays `in_progress` with no `doneAt` after every valid call from a fresh start.

`packages/domain/src/primary-books/progress.ts:119-139,235-250` requires 14 completed steps or a completed last step. The recorder alone can supply neither. Another writer outside this path that supplies the final event: **not verified**. Reaching the last step does not prove the student finished it.

| `transitionStep` input | Result |
|---|---|
| Reach N | Earlier steps `done`; N `in_progress` |
| Verified finish of step 14 | `done(at)` for the final step |
| Done + older update | Preserve completion until explicit restart |

## Good examples to copy

- `packages/domain/src/workbooks/edition-state.ts:4-37,116-131` defines a complete transition table and rejects illegal changes. `apps/workbooks/app/drafts/[draftId]/actions.ts:102-136` commits the status and event together. Copy both parts for S-1.
- `packages/backend/src/modules/accounting/postgres-submission-repository.ts:266-300` updates only a pending submission in the same company. It writes the audit event only when the update wins. Copy that guard for settlement.
- `packages/types/src/assignment-status.ts:23-55,98-110` declares a terminal state and accepts identical retries. Copy the pattern for S-8. Its vocabulary differs from the student row's `NOT_STARTED`.
- `apps/marketing/app/lib/campaign-status.ts:1-21` supplies next options and validation from one table. `apps/marketing/app/api/campaigns/[id]/route.ts:128-147` checks the requested edge. Copy that shared rule for forms.

## Phase 2: three independent Red/Green rounds

1. **S-1: monthly close.** Use a transaction fake that fails the sign event insert. Assert that the close remains open. Retry and require one sign event and one lock event. Two product files contain the write boundary. This protects financial evidence without a cutoff decision.
2. **S-8: student assignment.** Use a fake tenant database with one `NOT_STARTED` row. Submit once and assert the returned status, flag, score and time agree. Drive all four fields from one transition. The shared writer can fix this contradiction without a schema change.
3. **S-10: multiplayer round.** Use `InMemoryRoomStore` and the room commands. Seed a playing room with an answer, repeat start and check the answer survives. Reject an old round's answer after the next start. The command and submission handlers share one file and need no Redis instance.

## PM questions and defaults

1. What should intake do with a pending replay? **Default:** Resume only the missing write after checking evidence. Report a conflict when recovery is ambiguous.
2. When does finance freeze the month? **Default:** Refresh changed reports before signing. Record later approvals as separate adjustments.
3. Which license data governs capacity? **Default:** Use one Bangkok calendar interval. Read `expiry_date` first and fall back to `expires_at`. Keep assignment history separate from active capacity.
4. Should Science accept cross-school codes? **Default:** Preserve the documented join model only with a verified membership scope. Refuse unusable joins before insertion.
5. What counts as a repeat submission? **Default:** Replay the first result for the same attempt. Require an explicit restart to replace a completed result.
