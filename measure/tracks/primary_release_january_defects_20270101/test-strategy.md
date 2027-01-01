# Test strategy — Primary January release defects

Track: `primary_release_january_defects_20270101`. Lane: standard (Review A and final acceptance run).
Basis: role base `ff1e6d56c` on released master `2c4a316d6`. [Spec](./spec.md), [plan](./plan.md).
Spec review `spec-review-ff1e6d56c.json` passed after log repair.
This file covers Phase 1 only. It changes no product code, no test, and no award rule.

## Phase 1

Risk: **high**. An authenticated read returns 500 before the first save, and a quiz result label
misreports a payment result. The phase keeps the schema, the award constants, and the payment
branches unchanged (spec R-1, R-2).

### Review applicability marks (count in lane full only)

| Review | Applicable | Reason |
|---|---|---|
| Security review (Review B) | yes | A session-scoped read and the XP award transaction return values. |
| UX/API review (Review C) | yes | The progress response body and the result label are user-facing contracts. |
| Adversarial testing | yes | Cross-student isolation and refusal of client-supplied XP. |
| Browser review (UX) | yes, on the tower | The label renders in a browser. This host cannot run a Primary Next browser gate. Record `[b] deferred:pm` with the tower result. |

The standard lane runs Review A and final acceptance. These marks record applicability for a
lane change to full.

### Capture point of the immutable `phase_base_sha`

1. The orchestrator commits this strategy file as one `chore(measure)` commit.
2. Immediately after that commit, and before the first Red file, run `git rev-parse HEAD` in
   `/var/tmp/ra-primary-defects-4077`.
3. That value is the immutable `phase_base_sha` of Phase 1.
4. Never use `ff1e6d56c` or `2c4a316d6` as `phase_base_sha`. Both predate this strategy.

### Laptop rules

```sh
J="$HOME/Desktop/advantage-pr/scripts/jobs"
HR="$J/heavy-run.sh"
"$HR" pnpm install --frozen-lockfile     # once, this worktree has no node_modules
```

- Run every gate command through `heavy-run.sh -c '<command>'`.
- Exit code 75 is a load hold. Run the command again. It is not a test result.
- Run at most 5 named test files in one call, with `--maxWorkers=1`.
- `git status` before every commit. Leave the unrelated `.opencode/goals/` deletions unstaged.

### Red command (Phase 1)

The four new files fail at base. The command exits non-zero until Green lands.

```sh
CI=true pnpm --filter primary-advantage exec vitest run --maxWorkers=1 server/models/__tests__/assignmentModel.lesson-progress.test.ts server/controllers/__tests__/assignmentController.progress.test.ts actions/__tests__/finish-quiz-xp-delta.test.ts components/articles/questions/__tests__/mc-question-xp-label.test.tsx
```

Red changes test files only. Red runs this command and records the failing test names in
`measure/runs/primary_release_january_defects_20270101/red-<head>.log`.

### FR-1 cases (AC-1 to AC-6): first assignment progress read

Files: `server/models/__tests__/assignmentModel.lesson-progress.test.ts` (new),
`server/controllers/__tests__/assignmentController.progress.test.ts` (new).

Fixtures: a chainable fake of `db.select` that reads the bound `where` params, a fixture table of
`lesson_progress` rows, a mocked `currentUser`, and a mocked `@/lib/observability/logger`.
No database server runs.

| # | Case | Assert | Fails when |
|---|---|---|---|
| F1-1 | First read, no row | The model returns `{ progress: 0, timeSpent: 0, isCompleted: false }`. The controller answers 200 with that body. `logger.error` is not called. `db.insert` and `db.update` are not called. | The model throws, the controller answers 500, a row is written, or an error line is logged. |
| F1-2 | Read with a saved row | The controller answers 200 with the row, field for field. | A field is replaced by a default value. |
| F1-3 | Other student, same assignment | The fixture holds a caller row and a second student row for the same assignment. The response holds the caller row only. The bound params equal `[callerId, assignmentId]`. | The query drops `userId`, or the params differ. |
| F1-4 | No session | The controller answers 401. `db.select` is not called. | A query runs without a session, or the answer is 200 or 500. |
| F1-5 | Real database failure | `db.select` rejects. The controller answers 500 and calls `logger.error` once with the first argument `assignment_progress_fetch_failed`. | The error becomes a 200, or the log key changes. |
| F1-6 | Consumer step | `getLessonTaskFromProgress(0)` returns 1, in `lib/__tests__/lesson-progress.test.ts`. | The value is not 1. |

F1-3 is the isolation proof. The fake returns a row only when the bound params match the caller,
so a query without `userId` returns the second student row and the assertion fails.

### FR-2 cases (AC-7 to AC-13): quiz result label and `xpDelta`

Files: `actions/__tests__/finish-quiz-xp-delta.test.ts` (new),
`components/articles/questions/__tests__/mc-question-xp-label.test.tsx` (new).

Fixtures: the existing fake `db` of `xp-minting.test.ts` (chainable select, recording insert and
update), a mocked `isQuizXpPaid`, a mocked `currentUser`, and jsdom with `finishQuiz` mocked for
the component. The action cases drive the real `finishQuiz` and the real `awardQuestionXp`.

| # | Case | Assert | Fails when |
|---|---|---|---|
| F2-1 | First finish, 5 correct | `xp_logs` receives `xpEarned: 5`. `users.xp` keeps the SQL increment. `finishQuiz` returns `{ success: true, xpDelta: 5 }`. | `xpDelta` is absent, 10, or not equal to the written `xpEarned`. |
| F2-2 | Duplicate finish, row already complete | `finishQuiz` returns `{ success: true, xpDelta: 0 }`. No XP log and no XP update run. | `xpDelta` is not 0, or a write runs. |
| F2-3 | Retake then resubmit | The reopened row finds its moved XP log. The insert conflicts. `finishQuiz` returns `{ success: true, xpDelta: 0 }`. | `xpDelta` is not 0, or a second XP log row appears. |
| F2-4 | Start again then resubmit | `isQuizXpPaid` returns true. `finishQuiz` returns `{ success: true, xpDelta: 0 }`. | `xpDelta` is not 0, or an XP update runs. |
| F2-5 | Teacher Teach again then finish | `isQuizXpPaid` returns false after the teach-again attempt. `finishQuiz` returns the fresh award as `xpDelta`. | `xpDelta` is 0, or it differs from the written `xpEarned`. |
| F2-6 | Preview finish | The preview refusal returns `{ status: "preview" }` with no `xpDelta`. The label shows `+0`. No write runs. | A number other than 0 shows, or a write runs. |
| F2-7 | Award rules unchanged | `resolveQuestionXpAward(MC_QUESTION, 5 correct)` returns 5. `XP_PER_CORRECT_MC_ANSWER` stays 1. The XP update stays `xp + n`. | A constant, a formula, or the SQL form changes. |
| F2-8 | Label equals the returned delta | With 5 correct and `xpDelta: 5`, the label reads `+5`. With 5 correct and `xpDelta: 0`, it reads `+0`. | The label reads `correct * 2`, or reads any other source. |
| F2-9 | No client XP | The component calls `finishQuiz` with a payload that holds no XP field. A result without `xpDelta` shows `+0`. | The payload gains an XP field, or a missing `xpDelta` shows a number. |
| F2-10 | `awardQuestionXp` branch delta | The paying branch returns the `xpEarned` it wrote. The three no-pay branches return 0. | A branch returns a constant, or the paying branch returns 0. |

F2-8 is the refutation of the double count. F2-1 with F2-2 together refute a constant `xpDelta`.
F2-7 refutes an award-rule change. The label test renders the real component, so a local
recompute fails the assertion.

### Green gate (Phase 1)

```sh
CI=true pnpm --filter primary-advantage exec vitest run --maxWorkers=1 server/models/__tests__/assignmentModel.lesson-progress.test.ts server/controllers/__tests__/assignmentController.progress.test.ts actions/__tests__/finish-quiz-xp-delta.test.ts components/articles/questions/__tests__/mc-question-xp-label.test.tsx actions/__tests__/xp-minting.test.ts actions/__tests__/finish-quiz-existing-row.test.ts actions/__tests__/finish-quiz-evidence.test.ts server/xp/__tests__/award-question-xp.test.ts lib/__tests__/lesson-progress.test.ts lib/__tests__/authorization.xp-award.test.ts server/controllers/__tests__/assignmentController.forbidden.test.ts server/controllers/__tests__/assignmentController.validation.test.ts components/articles/questions/__tests__/preview-quiz.test.tsx actions/__tests__/preview-write-guard.test.ts
```

Green changes the named product files only:
`server/models/assignmentModel.ts`, `actions/question.ts`, `server/xp/award-question-xp.ts`,
`components/articles/questions/mc-question-content.tsx`.

### Affected strict `toEqual` paths (verified at `ff1e6d56c` by read-only grep)

| File and line | Subject | Effect of the new field |
|---|---|---|
| `actions/__tests__/xp-minting.test.ts:121` | `finishQuiz` success | Breaks. Names `xpDelta` after Green. |
| `actions/__tests__/finish-quiz-existing-row.test.ts:97` and `:117` | `finishQuiz` success | Breaks. Not named in plan line 28. |
| `actions/__tests__/finish-quiz-evidence.test.ts:81` | `finishQuiz` success | Breaks. Not named in plan line 28. |
| `server/xp/__tests__/award-question-xp.test.ts:57` | `awardQuestionXp` saved branch | Breaks. Names the delta after Green. |
| `actions/__tests__/xp-minting.test.ts:73` | `retakeQuiz` success | Unchanged while `retakeQuiz` returns no new field. |
| `actions/__tests__/user-activity-xp.test.ts:113` and `:130` | `updateUserActivity` | Out of scope. It must stay unchanged. |

Red records which of these lines fail in the Red log. Green may edit only the failing lines, and
only to name the returned field. Any other assertion edit is a finding for Review A.

### Closeout gate (Phase 1)

1. `RED_TEST_COMMAND` failed at `phase_base_sha`, and the failing test names are in the Red log.
2. `GREEN_TEST_COMMAND` exits 0 at the Green commit.
3. `PROJECT_LINT`, `PROJECT_CHECKS`, and `PROJECT_TESTS` each pass at the Green commit.
4. The base results of the three project gates are recorded before Red, with their failing names
   and owners when any fails.
5. Review A passes with no open Critical or High finding.
6. Review B, Review C, adversarial testing, and the browser review pass, or each carries a
   `[b] deferred:pm` line with its reason.
7. Phase acceptance passes after `PREREQ PASS`.
8. The plan records the Red and Green evidence on each task line, with the commit sha.
9. No award constant, no payment branch, and no schema file appears in the track diff.
10. `git diff --cached --check` is clean on every track commit.

### Project gate commands

Set each value to the whole block. Run it from the worktree root through `heavy-run.sh -c`.

#### `PROJECT_LINT`

```sh
pnpm --filter primary-advantage lint
```

#### `PROJECT_CHECKS`

```sh
pnpm --filter primary-advantage check-types
```

#### `PROJECT_TESTS` (full app Vitest suite)

```sh
CI=true pnpm --filter primary-advantage test
```

Run all three once at base, before Red, and record the results in the Red log. A base failure
keeps its test name and its owner. It never becomes a pass by claim.

### Intentionally red aggregate suites

- The four new files fail between Red and Green. A full run in that window is not a gate.
- The base run of `PROJECT_TESTS` may hold pre-existing failures. Record each failing test name
  at base. At head, the failing set must equal the base set. A new name fails the gate. A fixed
  base name is reported, not hidden.
- Never write "all tests pass" in `plan.md` or `tracks.md` without the log file that proves it.
- A load hold of exit 75 repeats the command. It is not a failure and not a pass.

### Fixtures, mocks, and live-behavior proof

- Behavior tests: fake Drizzle chains, a mocked session, a mocked logger, and jsdom renders.
  They prove the code paths of the two fixes.
- The action cases run the real `finishQuiz` and the real `awardQuestionXp`. A stub that returns
  a fixed `xpDelta` cannot satisfy F2-1 and F2-2 together.
- No database server, no network call, and no live route runs in this phase.
- Live proof: none for Phase 1. The tests are not live proof. Any live claim needs a deployed
  route and a real student session, and stays out of this track until an owner records it.
- Artifact tests: none in this phase. This strategy and the plan are documents, not tests.

### Architecture guardrails and changed-contract risks

- `getUserLessonProgress` is the only changed read. Its caller `fetchUserLessonProgress`, the
  route, and `lesson-progress-bar.tsx` stay unchanged.
- The default value matches `getStandaloneLessonProgress`: `progress: 0`, `timeSpent: 0`,
  `isCompleted: false`.
- The response keeps the shape `{ userLessonProgress }`. A consumer reads `.progress` and
  `.timeSpent` only.
- `awardQuestionXp` gains a returned number. Its three no-pay branches and its SQL increment
  stay as they are. `story-question.ts` reads `saved.status` only, so the added field is safe.
- `finishQuiz` returns `{ success: true, xpDelta }`. The label reads that value of the current
  call only. It reads no snapshot of `users.xp` and no client field.
- `mc-question-content.tsx` keeps its state flow. Only the rendered number changes.
- Strict `toEqual` assertions are the changed-contract risk. The table above names them.
- The plan path list omits two strict assertion files. Red records the real failing set, and
  Green edits only that set.

### Anti-pattern coverage (Phase 1)

| Anti-pattern | Defense in this phase | Falsification |
|---|---|---|
| A1 substring as signal | The log assertion checks `logger.error` called with the exact key `assignment_progress_fetch_failed`, not a text match. | A test that greps log text instead of the call argument fails Review A. |
| A3 digit only as count | XP cases assert exact integers: `xpEarned: 5`, `xpDelta: 5`, `xpDelta: 0`, label `+5`, label `+0`. No `/\d+/` match. | A regex that accepts any digit passes Review A as a finding. |
| A4 vacuous pass | Each refusal case has a passing control first: F1-2 before F1-1, F2-1 before F2-2. The Red log must show failing tests. | A run with zero executed tests, or a Red log with no failing name, fails the Red gate. |
| A5 false claim vs test | Every claim in `plan.md` cites the log file that holds the result. | A claim without a matching log line fails Review A. |
| A6 registry note overstatement | The `tracks.md` note updates only after a gate result exists. | A "fixed" note without a green log fails Review A. |
| A7 over-broad filter | Test commands name exact file paths, no folder and no glob. The isolation case binds exact ids. | A command that names a folder fails when the gate applies `--exclude`. |
| A9 archived path | No test reads a file under `measure/`. | A test that opens a track document fails Review A. |
| A10 generated facts drift | This phase generates no facts file. `measure/generated/` stays untouched. | A diff outside `measure/tracks/<track>/` and `measure/runs/<track>/` fails the scope check. |
| A11 review left blocked | The plan task markers move with evidence: `[~]` now, `[x]` with the commit sha. | A task marked `[x]` with no sha fails the Jr Green gate. |
| A14 invalid ripgrep option | No detector command runs in this phase. | A detector added later must use plain `rg`, exit 2 is a failure. |
| A15 stale role receipt hashes | The Red and Green logs name their own HEAD. A later fix publishes a new log. | A log that cites a superseded sha fails the receipt check. |
| A16 one shared tree | The plan places work in this worktree on `fix/primary-january-defects-4077`. This strategy follows the plan. | A second worktree added by a role fails the plan scope check. |
