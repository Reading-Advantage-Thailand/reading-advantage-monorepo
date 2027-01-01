# Spec — Primary January defects: first assignment progress read and quiz XP label

Track ID: `primary_release_january_defects_20270101`
Type: bug (Classic FR list)
Source: the approved card `primary_release_january_defects_20270101` (two `urgent:fault` defects found by the 1 January release checks).
Basis: released master `2c4a316d6`. Corrected for spec review 4070 (F1–F5) on 2027-01-01.

## Overview

Two pre-existing defects affect Primary students. The first assignment progress read returns HTTP 500 before the first save. The multiple choice result label shows double the XP that the server awards, and it can show a number when the server adds nothing. Each fix starts with a failing test that shows the defect. No feature is added. No award rule changes.

## Rules for this track

- R-1. No schema change, no migration, and no server XP award rule change. The fixes keep the stored values, the award constants, and the payment branches as they are.
- R-2. Each fix changes only the layer that holds the defect. FR-1 changes the model read only. FR-2 changes returned values only: the delta that the award transaction already made, and the label that shows it.
- R-3. Tests use Vitest and live in `apps/primary-advantage/**/__tests__/`.
- R-4. Existing tests keep their current behavior: `apps/primary-advantage/lib/__tests__/lesson-progress.test.ts`, `apps/primary-advantage/lib/__tests__/authorization.xp-award.test.ts`, and the assignment controller tests. Two strict `toEqual` assertions gain the new returned field only: `apps/primary-advantage/actions/__tests__/xp-minting.test.ts` and `apps/primary-advantage/server/xp/__tests__/award-question-xp.test.ts`.

## Functional Requirements

### FR-1. The first assignment progress read returns an empty first-step progress (first priority)

- Defect: `GET /api/assignments/<id>/progress` returns 500 before the first save. The same read returns 200 after the first save.
- Root cause: `getUserLessonProgress` in `apps/primary-advantage/server/models/assignmentModel.ts:497-522` throws when the query finds no row, and logs `Model Error - getUserLessonProgress`. `fetchUserLessonProgress` in `apps/primary-advantage/server/controllers/assignmentController.ts:444-469` catches the error, logs `assignment_progress_fetch_failed`, and returns 500.
- Reuse: `getStandaloneLessonProgress` in `apps/primary-advantage/server/models/lessonModel.ts:159-193` returns `{ progress: 0, timeSpent: 0, isCompleted: false }` when no row exists. The assignment read follows this pattern.
- Caller contract: the route `apps/primary-advantage/app/api/assignments/[id]/progress/route.ts` wraps the result as `{ userLessonProgress }`. The consumer `apps/primary-advantage/components/lesson/lesson-progress-bar.tsx:156-200` reads `.progress` and `.timeSpent`. `getLessonTaskFromProgress(0)` in `apps/primary-advantage/lib/lesson-progress.ts:24` maps to step 1.
- Scope: the query filters by the session user id and the assignment id. `getUserLessonProgress` has one caller, `fetchUserLessonProgress`. The response can contain only the caller's own row.

Acceptance criteria:

- AC-1. A signed-in first read with no progress row returns 200 with `{ userLessonProgress: { progress: 0, timeSpent: 0, isCompleted: false } }`. No error log line is written. No row is written.
- AC-2. A read with a saved row returns that row unchanged.
- AC-3. A request without a session returns 401. A real database failure still logs an error and returns 500.
- AC-4. The response holds only the caller's own progress. Another student's row never appears, even when that row exists for the same assignment.
- AC-5. The consumer opens step 1 on the first visit, as it does today on a non-ok response.
- AC-6. A test proves AC-1, AC-2, AC-3, and AC-4.

### FR-2. The multiple choice result label shows the XP that the server actually added

- Defect: the result label shows `+10` for five correct answers while the server awards 5. The label shows the same local number when the server adds nothing.
- Root cause: `apps/primary-advantage/components/articles/questions/mc-question-content.tsx:519` computes `correct * 2`. The finish action returns `{ success: true }` for every success branch (`apps/primary-advantage/actions/question.ts:217`), so the label has no truthful value to show.
- XP contract (verified by read-only inspection of released master `2c4a316d6`): `resolveQuestionXpAward` in `apps/primary-advantage/lib/authorization.ts:243-270` awards `correctCount * XP_PER_CORRECT_MC_ANSWER`, and `XP_PER_CORRECT_MC_ANSWER` is 1 (`lib/authorization.ts:206`). `awardQuestionXp` in `apps/primary-advantage/server/xp/award-question-xp.ts:60-125` adds `xpEarned` to `users.xp` in one branch only (`:116`). Three branches add nothing: an already complete row (`:93`), a paid attempt that `isQuizXpPaid` finds (`:97-98`), and an XP log that already exists (`:108-109`).
- Fix: the server returns the increment it made. `awardQuestionXp` reports the amount it added, 0 when it added none. `finishQuiz` returns that amount as `xpDelta` in every success branch, 0 included. The label shows the `xpDelta` of the finish call of the current submission.

The server award delta (`xpDelta`) is defined as the number of XP that this call added to the student's `users.xp`:

| Success branch of the award transaction | `xpDelta` |
| --- | --- |
| New or reopened row, XP log written, `users.xp` updated (`award-question-xp.ts:116`) | the `xpEarned` value written to `xp_logs` in the same transaction |
| Row changed, `isQuizXpPaid` holds a paid attempt (`:97-98`) | 0 |
| Row changed, the XP log already exists (`:108-109`) | 0 |
| Row already complete, no write (`:93`) | 0 |

`finishQuiz` returns `{ success: true, xpDelta }` for all four branches. The value comes from the branch that ran. The label never recomputes the award, never reads a snapshot of `users.xp`, and never accepts XP from the client.

The released payment cases that the label must match:

| Student or teacher action | Server outcome on released master | `xpDelta` | Label |
| --- | --- | --- | --- |
| First finish of the quiz | XP log written, `users.xp` increased | the award | `+award` |
| Double finish, row already complete | no write | 0 | `+0` |
| Retake, then resubmit | `retakeQuiz` reopens the row under a new id and moves its XP log (`actions/question.ts:70-80`); the log insert conflicts | 0 | `+0` |
| Start again, then resubmit | `closeAttemptInTx` deletes the activity rows and keeps the logs in the attempt (`attempts.ts:137`); `isQuizXpPaid` finds the paid log | 0 | `+0` |
| Teacher Teach again, then finish | one new award opens (`packages/domain/src/primary-lesson-attempts/paid-quiz.ts` counts only attempts after the last `teacher_teach_again`) | the award | `+award` |

Acceptance criteria:

- AC-7. On the first attempt `finishQuiz` returns the `xpDelta` that the transaction added, and the label shows it. For five correct answers the label shows `+5`, not `+10`.
- AC-8. Every no-increment success branch returns `xpDelta: 0` and the label shows `+0`: an already complete row, a Retake resubmit, and a Start again resubmit.
- AC-9. After a teacher's Teach again the next finish returns the fresh award, and the label shows that award.
- AC-10. Preview mode saves nothing, so its label shows 0.
- AC-11. The label reads only the `xpDelta` of the current `finishQuiz` response. It holds no client-supplied XP, no local recomputation of `resolveQuestionXpAward`, and no before/after snapshot of `users.xp`.
- AC-12. No award rule change: `resolveQuestionXpAward`, the payment branches of `awardQuestionXp`, and the XP constants keep their current behavior. Only returned values gain the delta.
- AC-13. A test proves AC-7 to AC-12.

## Evidence corrections

- The approved card writes `UserXpEarned.MCQuestion = 5`. The value is 2 (`apps/primary-advantage/types/enum.ts:89`), and the MC award path does not read that enum at all. The enum is out of scope for this track. The operative award is `correctCount * XP_PER_CORRECT_MC_ANSWER`.
- Spec review 4070 F2 states that `retakeQuiz` deletes the `userActivity` row at `actions/question.ts:47-49`, so a retake pays again. That code is the stale base `f4fa8bb3f` of the review branch, not released master `2c4a316d6`. On released master `retakeQuiz` reopens the row under a new id and moves its XP log in one transaction (`actions/question.ts:70-80`) and deletes nothing.
- Corrected retake statement for released master: a Retake resubmit pays 0, a Start again resubmit pays 0, and a teacher's Teach again opens one new award. The label shows the returned `xpDelta`, so the label matches the server in all three cases.
- Row deletion exists only in `closeAttemptInTx` (`packages/domain/src/primary-lesson-attempts/attempts.ts:137`), which serves the student's Start again and the teacher's Teach again.
