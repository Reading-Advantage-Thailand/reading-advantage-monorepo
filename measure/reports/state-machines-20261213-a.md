# Implicit state machine audit — side A

Track: `explicit_state_machines_20261129`, task 1.1. Date: 2026-12-13. Auditor role: one of two independent auditors. This report changes no product code and no test.

## (a) Summary and method

The repository carries eighteen implicit state machines in product code. Each one spreads one lifecycle across free-text status columns, parallel boolean flags, or nested conditionals, and each one lets the code reach a state the business forbids. The worst cases sit in money (licence expiry and seat counts), in lesson progress (one completion state stored twice and read from one column), and in job requeue (a claimed job requeued while a worker still holds it). Eight examples in the repository already do the right thing, so the repo holds the pattern this audit asks for. The report ranks the findings by class in the order the PM set, then by risk inside each class. Primary Advantage findings sit last inside their class, and the list ends with a Primary Advantage finding.

Method:

- Screened the schema layer first. 24 text columns named `status`, `state`, `phase`, or `step` exist in `packages/db/src`, and 54 `pgEnum` declarations exist there.
- Screened the write paths. A repo-wide grep for `status`, `state`, `phase`, and `step` text columns found 24 matching columns. A scan of every `.set(`, `.values(`, `.update(`, and `.insert(` call found 127 files that write a state value. The writers listed in each finding came from that scan.
- Screened the UI layer. 282 files hold four or more `useState` calls; 159 hold six or more; 104 hold eight or more; 65 hold ten or more; 46 hold twelve or more. The multi-step form and loading findings come from the top of that list.
- Screened the switch sites. A grep for `switch` on a state, status, or phase value found nine sites. Each site was checked for an exhaustive branch and a `never` guard.
- Opened 69 files and confirmed every line reference in this report. Each file was read in full or in the part that holds the state logic. Two items that the greps could not settle are marked "not verified".
- Candidates screened: 230 (24 schema columns, 24 repo-wide state columns, 46 heavy-flag UI files, 9 switch sites, 127 write-path files). Findings kept: 18.

## (b) Ranked findings

| id | class | title | risk | size | Primary Advantage |
|----|-------|-------|------|------|-------------------|
| S-1 | 1 money | Accounting intake document status moves with no prior-state guard | 4 | S | no |
| S-2 | 1 money | Licence seat count and licence expiry live in three columns that no code reconciles | 4 | M | no |
| S-3 | 1 money | Licence update accepts any status and clears the expiry date | 5 | M | yes |
| S-4 | 2 enrollment | Classroom lifecycle is one boolean plus two loose columns | 3 | M | no |
| S-5 | 2 enrollment | Classroom teacher role is free text in two spellings | 3 | S | no |
| S-6 | 2 enrollment | Class code expiry is display-only | 4 | S | yes |
| S-7 | 3 lesson | Lesson progress stores completion twice | 4 | M | no |
| S-8 | 3 lesson | Student assignment completion is stored twice and the status vocabulary has three spellings | 5 | M | no |
| S-9 | 3 lesson | The review scheduler maps an unknown card state to "new" | 3 | S | no |
| S-10 | 3 lesson | Goal status is a client-supplied field with no transition guard | 3 | S | no |
| S-11 | 3 lesson | The matching game keeps three "done" flags | 3 | M | yes |
| S-12 | 4 jobs | A review job can be requeued from any state | 4 | S | no |
| S-13 | 4 jobs | Curriculum publish state is free text and a seed script is the publisher | 3 | M | no |
| S-14 | 4 jobs | The durable job state has no transition table and keeps a legacy state | 3 | M | no |
| S-15 | 5 forms | The video wizard keeps twenty flags for one flow | 4 | M | no |
| S-16 | 5 forms | The draft lesson editor keeps five flags for one operation | 4 | M | no |
| S-17 | 6 loading | The article creation screen keeps thirty-one flags | 3 | L | no |
| S-18 | 6 loading | The lesson progress bar runs ten flags for one step | 3 | S | yes |

## (c) Findings

### Class 1 — Money and payments

#### S-1 — Accounting intake document status moves with no prior-state guard

- Class: 1 money and payments. Risk 4. Size S.
- Files: `apps/accounting/app/lib/accounting-intake-document-repository.ts:254` (set `duplicate`), `:280` (set `parsed`), `:304` (set `failed`), `:354` and `:378` (set `duplicate` and `parsed`); `packages/db/src/accounting/schema/index.ts:167` (the `status` column), `:193` (the check constraint); `packages/backend/src/modules/accounting/intake.ts:1433` (the outcome branch), `:1628` (the row check).
- Flags and status strings: `accounting_intake_documents.status` is a text column with the default `pending`. The check constraint at `:193` allows `pending`, `parsed`, `failed`, and `duplicate`. The column `failure_count` grows with every failure.
- Where the state is set: the four `update` statements named above. Each one names the company scope and the row id in its `where` clause and names no prior state.
- Where the state is read: `packages/backend/src/modules/accounting/intake.ts:1433` reads `outcome.status` and `:1628` reads `row.status`.
- Impossible combinations the code allows today: a row that already reads `parsed` can move to `failed` while `failure_count` rises; a row that reads `failed` can move to `parsed`; a row that reads `duplicate` can move to `parsed` and lose the duplicate pointer; one row can hold two different `submission_id` values after two parses.
- Impact: the intake ledger can report a file as parsed after it failed, and a failed parse can be re-marked as parsed without a new read. The duplicate pointer and the parse pointer are both set by unguarded writes.
- Explicit form: one transition table and one transition function, with the prior state in the `where` clause.

  | from | to | allowed |
  |------|----|---------|
  | pending | parsed | yes |
  | pending | failed | yes |
  | pending | duplicate | yes |
  | parsed | failed | no |
  | failed | parsed | yes, after a new read |
  | duplicate | parsed | no |

  ```ts
  export const INTAKE_DOCUMENT_TRANSITIONS: Readonly<
    Record<AccountingIntakeStatus, readonly AccountingIntakeStatus[]>
  > = { pending: ["parsed", "failed", "duplicate"], parsed: ["failed"], failed: ["parsed"], duplicate: [] };

  export function assertIntakeDocumentTransition(from: AccountingIntakeStatus, to: AccountingIntakeStatus): void {
    if (!INTAKE_DOCUMENT_TRANSITIONS[from].includes(to)) {
      throw new AccountingSubmissionError("conflict");
    }
  }
  ```
- Why the risk score is 4: money rows are the affected rows, and a wrong status feeds the month close. The fix is one module plus four `where` clauses.

#### S-2 — Licence seat count and licence expiry live in three columns that no code reconciles

- Class: 1 money and payments. Risk 4. Size M.
- Files: `packages/db/src/schema/licenses.ts:11` (`usedLicenses`), `:18` (`expiresAt`), `:26` (the `startDate`), `:27` (the `expiryDate`), `:28` (`status`); `apps/reading-advantage/server/controllers/license-controller.ts:213` (seat count up), `:318` (seat count down), `:395` (seat count down on the old licence), `:407` (seat count up on the new licence); `apps/reading-advantage/server/controllers/license-controller.ts:209` and `:403` (the user expiry date); `apps/reading-advantage/lib/session.ts:134` (the expiry read).
- Flags and status strings: `licenses.usedLicenses` is an integer counter. `licenses.expiresAt` and `licenses.expiryDate` are two end dates on one row. `users.expiredDate` is a third copy of the end date, stored on the user.
- Where the state is set: `license-controller.ts:213` adds one seat, `:318` removes one seat with `Math.max(0, …)`, `:395` and `:407` move a seat between licences. `:209` and `:403` copy `license.expiresAt` into `users.expiredDate`.
- Where the state is read: `apps/reading-advantage/lib/session.ts:134` reads `licenses.expiresAt` for the expiry decision. `apps/reading-advantage/server/controllers/admin-controller.ts:463` reads `license.expiresAt` for the licence alert.
- Impossible combinations the code allows today: the counter can exceed the number of `license_on_users` rows when a row is removed outside the deactivate path; the counter can fall below the row count when `Math.max(0, …)` clamps it; `users.expiredDate` keeps an old end date after a licence end date changes; `licenses.expiresAt` and `licenses.expiryDate` can both exist and disagree, and each app reads a different one.
- Impact: seat limits and expiry checks do not agree across the apps. A school can pass the seat limit or keep access past its end date.
- Explicit form: one licence entitlement union, one transition function that owns the counter, and one end date column.

  | from | to | allowed |
  |------|----|---------|
  | active | inactive | yes, with a reason |
  | active | expired | yes, when the end date has passed |
  | inactive | active | yes, with a new end date |
  | expired | active | yes, with a paid renewal |
  | expired | inactive | no |

  ```ts
  export type LicenseEntitlement =
    | { kind: "active"; expiresAt: Date }
    | { kind: "inactive"; reason: string }
    | { kind: "expired"; expiredAt: Date };

  export function transitionLicense(from: LicenseEntitlement, event: LicenseEvent): LicenseEntitlement { /* one table */ }
  ```
- Why the risk score is 4: the seat count and the expiry decide whether a school pays and a teacher teaches. The fix touches one schema and one controller.

#### S-3 — Licence update accepts any status and clears the expiry date (Primary Advantage)

- Class: 1 money and payments. Risk 5. Size M. Primary Advantage: yes.
- Files: `apps/primary-advantage/app/api/licenses/[id]/route.ts:16` (the update schema), `:22` (the status enum), `:132` (the expiry date computation), `:145` (the update call), `:152` (the status write), `:151` (the expiry date write); `apps/primary-advantage/app/api/licenses/route.ts:18` (the create schema), `:84` (the status write at create time).
- Flags and status strings: `licenses.status` is a text column with the default `active` (`packages/db/src/schema/licenses.ts:28`). The update schema accepts `active`, `inactive`, and `expired`. The column `licenses.expiryDate` holds the end date.
- Where the state is set: `[id]/route.ts:152` writes `status: validatedData.status` and `:151` writes `expiryDate: expiryDate`. `route.ts:84` writes the status at create time.
- Where the state is read: `apps/primary-advantage/server/models/schoolModel.ts:153` and `:203` read `licenses.expiryDate`; `apps/primary-advantage/app/api/users/me/school/route.ts:190` and `:357` read it again.
- Impossible combinations the code allows today: a licence reads `active` while its `expiryDate` sits in the past; a licence reads `expired` while its `expiryDate` sits in the future; a licence reads `inactive` while seats are in use; a licence reads `active` with no end date at all; a request without `expiryDays` moves `startDate` and sets `expiryDate` to null, because `:132` starts the end date at null and only fills it when the day count is present.
- Impact: an ended licence can read as active. The end date of a licence depends on which field the request happened to send.
- Explicit form: one licence state union, one transition table, and one end date field.

  | from | to | allowed |
  |------|----|---------|
  | active | active | yes, when a new end date is sent |
  | active | inactive | yes, with a reason |
  | active | expired | yes, when the end date has passed |
  | inactive | active | yes, with a paid renewal |
  | expired | active | yes, with a paid renewal |
  | expired | inactive | no |

  ```ts
  export type LicenseState =
    | { kind: "active"; expiryDate: Date }
    | { kind: "inactive"; reason: string }
    | { kind: "expired"; expiredAt: Date };

  export function transitionLicenseState(from: LicenseState, to: LicenseKind): LicenseState { /* one table */ }
  ```
- Why the risk score is 5: money decides access, and the update path accepts every status without a table. The fix touches one route and one schema.

### Class 2 — Enrollment and class status

#### S-4 — Classroom lifecycle is one boolean plus two loose columns

- Class: 2 enrollment and class status. Risk 3. Size M.
- Files: `packages/db/src/schema/classrooms.ts:14` (`archived`), `:15` (`classCode`), `:16` (`codeExpiresAt`); `apps/reading-advantage/server/controllers/classroom-controller.ts:875` (the request body), `:881` (the write); the same file at `:323`, `:388`, `:411`, `:611`, `:681`, `:1280`, `:1290`, `:1296` (the reads); `apps/reading-advantage/server/controllers/ai-insight-refresh-controller.ts:292` and `:351` (the reads); `apps/reading-advantage/server/controllers/teacher-dashboard-controller.ts:260` and `:261` (the reads).
- Flags and status strings: `classrooms.archived` is a boolean with the default false. `classrooms.classCode` and `classrooms.codeExpiresAt` are two more fields with no link to the boolean.
- Where the state is set: `classroom-controller.ts:881` writes `archived` from a raw JSON body. No code writes `archived` with a reason or an actor.
- Where the state is read: eleven read sites filter with `ne(classrooms.archived, true)`, and the dashboards count archived classes from the same column.
- Impossible combinations the code allows today: a class reads archived while students, assignments, and unread work remain; a class reads archived while its `classCode` still admits students, because the archive write leaves the code untouched; a class reads active with a `classCode` and no `codeExpiresAt`, which never expires; the archive write records no actor and no time, so an un-archive leaves no trace.
- Impact: archive is a flag, not a state. Students keep their access, and the class still takes new joins.
- Explicit form: one classroom state union with one archive transition function that also expires the class code.

  | from | to | allowed |
  |------|----|---------|
  | active | archived | yes, when no student has pending work |
  | archived | active | yes, with a reason |
  | archived | archived | no |

  ```ts
  export type ClassroomState =
    | { kind: "active"; classCode: { code: string; expiresAt: Date } | null }
    | { kind: "archived"; archivedAt: Date; archivedBy: string; reason: string };

  export function archiveClassroom(from: ClassroomState, actor: Actor): ClassroomState { /* one table */ }
  ```
- Why the risk score is 3: the impact reaches enrollment, but the blast radius is one app and one table.

#### S-5 — Classroom teacher role is free text in two spellings

- Class: 2 enrollment and class status. Risk 3. Size S.
- Files: `packages/db/src/schema/classrooms.ts:48` (the `role` column with the default `member`); `apps/reading-advantage/server/controllers/classroom-controller.ts:1512` (the owner sort); `apps/reading-advantage/server/controllers/classroom-controller.ts:1471` and `:1508` (the reads); `packages/db/src/migrations-data/primary-legacy-import.ts:622` (the import write); `apps/reading-advantage/scripts/check-classroom-teachers.ts:24` (the read).
- Flags and status strings: `classroomTeachers.role` is a text column. The values seen in the repository are `member` (the schema default and the import write) and `OWNER` (the value the sort compares against).
- Where the state is set: `primary-legacy-import.ts:622` writes `role: "member"` in lower case. The schema default at `classrooms.ts:48` writes `member` in lower case.
- Where the state is read: `classroom-controller.ts:1512` sorts with `CASE WHEN role = 'OWNER' THEN 0 ELSE 1 END`, which is case-sensitive. `:1471` and `:1508` return the raw string.
- Impossible combinations the code allows today: a row with `OWNER` and a row with `owner` can sit in the same table; the owner sort never picks a lower-case `owner` row, so the owner of a class can sit behind the other teachers; the default `member` is not one of the values that the owner sort treats specially; the role drives no permission check at all.
- Impact: the owner of a class is not identified reliably. The sort that puts the owner first is a no-op for imported rows.
- Explicit form: one shared enum, one migration that maps the existing values, and one permission check that reads the enum.

  | value | meaning |
  |-------|---------|
  | `owner` | may manage the class |
  | `teacher` | may teach the class |
  | `member` | may view the class |

  ```ts
  export const classroomTeacherRoleEnum = pgEnum("classroom_teacher_role", ["owner", "teacher", "member"]);
  ```
- Why the risk score is 3: the value is not a money state, but it decides who may change a class.

#### S-6 — Class code expiry is display-only (Primary Advantage)

- Class: 2 enrollment and class status. Risk 4. Size S. Primary Advantage: yes.
- Files: `apps/primary-advantage/server/models/classroomModel.ts:1063` (the function), `:1093` (the stored code), `:1101` (the lookup); `apps/primary-advantage/components/teacher/class-code-generator.tsx:116` (the browser check), `:47` (the copied end date); `apps/primary-advantage/components/admin/classrooms-table.tsx:291` (the browser check), `:449` (the badge).
- Flags and status strings: `classrooms.classCode`, `classrooms.passwordStudents`, and `classrooms.codeExpiresAt` describe one state. The state is `active` or `expired`.
- Where the state is set: `classroomModel.ts:1137` writes `passwordStudents` and `:1138` writes `codeExpiresAt` together, with the end date seven days out.
- Where the state is read: `classroomModel.ts:1101` looks a classroom up by `passwordStudents` alone. `class-code-generator.tsx:116` and `classrooms-table.tsx:291` compute the expired state in the browser from a copy of the end date.
- Impossible combinations the code allows today: an expired code still resolves a classroom, because the lookup names no end-date test; a regenerated code leaves the browser copy of the end date stale until the dialog reopens; a code with no end date never expires.
- Impact: an expired class code still admits a student. The expiry decision lives in the browser.
- Explicit form: one class code state, with the server as the only judge of expiry.

  | from | to | allowed |
  |------|----|---------|
  | active | expired | yes, when the end date has passed |
  | active | active | yes, when a new code and end date are sent |
  | expired | active | yes, when a new code and end date are sent |

  ```ts
  export type ClassCodeState =
    | { kind: "active"; code: string; expiresAt: Date }
    | { kind: "expired"; expiredAt: Date };

  export function readClassCodeState(codeExpiresAt: Date | null, now: Date): ClassCodeState { /* one function */ }
  ```
- Why the risk score is 4: a code with no server check admits any student who holds it, and the state moves on a date the server never tests.

### Class 3 — Lesson and game flow

#### S-7 — Lesson progress stores completion twice

- Class: 3 lesson and game flow. Risk 4. Size M.
- Files: `packages/db/src/schema/progress.ts:92` (the `status` column), `:94` (`completedAt`), `:101` (the `isCompleted` boolean); `packages/domain/src/progress/mutations.ts:98` (the insert), `:108` (the conflict update); `packages/domain/src/progress/schemas.ts:34` (the three status values); `packages/domain/src/sales/queries.ts:242` (the read); `packages/domain/src/primary-lesson-attempts/attempts.ts:143` (the reset).
- Flags and status strings: `lessonProgress.status` is a text column with the default `not_started`. `lessonProgress.isCompleted` is a boolean with the default false. `lessonProgress.completedAt` is a third field for the same state.
- Where the state is set: `progress/mutations.ts:98` writes `status` and `completedAt` and writes no `isCompleted`. `attempts.ts:143` writes `status`, `isCompleted`, and `completedAt` together.
- Where the state is read: `sales/queries.ts:242` derives the completion from `status` alone. `packages/api/src/routers/progress.ts:48` accepts any of the three status values and any progress number.
- Impossible combinations the code allows today: `status` reads `completed` while `isCompleted` reads false; `status` reads `not_started` while `isCompleted` reads true; `progress` reads 100 while `status` reads `in_progress`, because the router accepts both without a rule; `completedAt` holds a date while `status` reads `in_progress`.
- Impact: two readers disagree on whether a lesson is done. A progress write that goes through the domain module leaves the boolean behind.
- Explicit form: one lesson progress union with one transition function, and the boolean becomes derived.

  | from | to | allowed |
  |------|----|---------|
  | not_started | in_progress | yes |
  | in_progress | completed | yes, when the progress reaches 100 |
  | in_progress | not_started | yes, on a restart |
  | completed | not_started | yes, on a restart |
  | completed | in_progress | no |

  ```ts
  export type LessonProgressState =
    | { kind: "not_started" }
    | { kind: "in_progress"; progress: number }
    | { kind: "completed"; completedAt: Date };

  export function advanceLessonProgress(from: LessonProgressState, input: ProgressInput): LessonProgressState { /* one table */ }
  ```
- Why the risk score is 4: the completion state drives the learning path and the sales report, and the two readers use different columns.

#### S-8 — Student assignment completion is stored twice and the status vocabulary has three spellings

- Class: 3 lesson and game flow. Risk 5. Size M.
- Files: `packages/db/src/schema/content.ts:86` (the `completed` boolean), `:87` (the `status` column), `:90` (`completedAt`); `packages/domain/src/assignments/mutations.ts:250` (the update), `:253` (the write), `:255` (the write); `apps/reading-advantage/server/controllers/assignment-controller.ts:118` (the normalizer), `:125` (the literal), `:645` (the read), `:659` (the guard); `apps/reading-advantage/server/controllers/lesson-controller.ts:175` (the write), `:276` (the write); `packages/domain/src/primary-lesson-attempts/attempts.ts:148` (the write); `packages/domain/src/assignments/mutations.ts:92` (the insert).
- Flags and status strings: `studentAssignments.status` is a nullable text column. `studentAssignments.completed` is a boolean. `studentAssignments.completedAt` is a date. The status values in the repository are `NOT_STARTED`, `IN_PROGRESS`, and `COMPLETED` in upper case, and the lesson vocabulary in the same product area is `not_started`, `in_progress`, and `completed` in lower case.
- Where the state is set: `assignments/mutations.ts:253` writes `completed: true` and `:255` writes `completedAt`, and writes no `status`. `lesson-controller.ts:175` writes `status: "IN_PROGRESS"` and `:276` writes `status: "COMPLETED"`. `attempts.ts:149` writes `status: "IN_PROGRESS"`.
- Where the state is read: `assignment-controller.ts:645` reads `status` alone and `:659` calls `assertLegalAssignmentTransition` with that value. The normalizer at `:118` accepts a number, the literal `NOT_STARTED`, and any upper-case string.
- Impossible combinations the code allows today: `completed` reads true while `status` still reads `CREATED`; the submit path leaves the status at its old value, so the legal-transition guard never sees the finished state; `status` holds `NOT_STARTED` in one table and `not_started` in the other; the normalizer maps an unknown value to null and the caller treats null as the current state.
- Impact: the one guard that exists in this area is bypassed by the submit path. A finished assignment can still read as created, and the assignment list shows a wrong state.
- Explicit form: one student assignment union with one transition function that every write path calls.

  | from | to | allowed |
  |------|----|---------|
  | created | in_progress | yes |
  | in_progress | completed | yes, on a submit |
  | completed | in_progress | no |
  | completed | created | no |

  ```ts
  export type StudentAssignmentState =
    | { kind: "created" }
    | { kind: "in_progress"; startedAt: Date }
    | { kind: "completed"; completedAt: Date; score: number };

  export function transitionStudentAssignment(from: StudentAssignmentState, event: AssignmentEvent): StudentAssignmentState { /* one table */ }
  ```
- Why the risk score is 5: the guard that the repository already wrote is not on the path that matters. The fix touches one schema, one domain module, and one controller.

#### S-9 — The review scheduler maps an unknown card state to "new"

- Class: 3 lesson and game flow. Risk 3. Size S.
- Files: `packages/srs-engine/src/srs/scheduler.ts:185` (the state map), `:195` (the default branch), `:370` (the reverse map); `packages/db/src/schema/mastery.ts:46` (the `state` column).
- Flags and status strings: `masteryCards.state` is a text column with no default and no check. The mapped values are `new`, `learning`, `review`, and `relearning`.
- Where the state is set: `scheduler.ts:186` maps a library number to a string and writes the string into the card.
- Where the state is read: `scheduler.ts:370` maps a string back to a library number.
- Impossible combinations the code allows today: a library number the map does not know becomes `new`, so a card in review loses its stability and its history; the reverse map has no default branch, so an unknown string returns undefined; the column accepts any text, so a card can hold a value the map cannot read back.
- Impact: a learned card can restart as a new card after a library update. The state machine is open on both sides.
- Explicit form: one enum for the card state and one exhaustive map with a `never` guard on the library side.

  | library number | card state |
  |----------------|------------|
  | 0 | new |
  | 1 | learning |
  | 2 | review |
  | 3 | relearning |
  | any other | throw |

  ```ts
  function mapCardState(state: number): SrsCardState["state"] {
    switch (state) {
      case 0: return "new";
      case 1: return "learning";
      case 2: return "review";
      case 3: return "relearning";
      default: { const exhaustive: never = state; throw new Error(`Unknown card state ${String(exhaustive)}`); }
    }
  }
  ```
- Why the risk score is 3: the loss is one card's history, and the trigger is a library update rather than a daily path.

#### S-10 — Goal status is a client-supplied field with no transition guard

- Class: 3 lesson and game flow. Risk 3. Size S.
- Files: `apps/reading-advantage/server/services/goals-service.ts:190` (the update), `:192` (the write), `:239` (the completion test), `:248` (the completion write), `:534` and `:568` and `:599` (the sync writes); `apps/reading-advantage/types/learning-goals.ts:75` (the input field); `apps/reading-advantage/lib/enums.ts:94` (the five values); `packages/db/src/schema/analytics.ts:190` (the `status` column).
- Flags and status strings: `learningGoals.status` is a text column with the default `ACTIVE`. The values are `ACTIVE`, `COMPLETED`, `PAUSED`, `CANCELLED`, and `EXPIRED`.
- Where the state is set: `goals-service.ts:192` writes the request body straight into the row, so the client chooses the status. `:248`, `:539`, `:573`, and `:604` write `COMPLETED` from a progress update.
- Where the state is read: `goals-service.ts:365` to `:367` counts the goals by status, and `:504` selects the goals with status `ACTIVE`.
- Impossible combinations the code allows today: a goal reads `COMPLETED` with no `completedAt`; a goal reads `CANCELLED` and a later progress write moves it to `COMPLETED`; a goal reads `EXPIRED` while its progress still moves; a goal reads `PAUSED` and the progress path writes `COMPLETED` because the progress test only checks for `ACTIVE`.
- Impact: a goal can be reopened by any request that carries a status field. The goal list counts a status that no rule produced.
- Explicit form: one goal state union with one transition table.

  | from | to | allowed |
  |------|----|---------|
  | active | paused | yes |
  | active | completed | yes, when the target value is met |
  | active | cancelled | yes |
  | active | expired | yes, when the target date has passed |
  | paused | active | yes |
  | completed | active | no |
  | cancelled | any | no |
  | expired | active | no |

  ```ts
  export function transitionGoal(from: GoalState, event: GoalEvent): GoalState { /* one table */ }
  ```
- Why the risk score is 3: the state is a personal goal, and the write is a single spread of the request body.

#### S-11 — The matching game keeps three "done" flags (Primary Advantage)

- Class: 3 lesson and game flow. Risk 3. Size M. Primary Advantage: yes.
- Files: `apps/primary-advantage/components/practice/matching-game.tsx:114` (`isCompleted`), `:116` (`showResult`), `:117` (`gameComplete`), `:119` (`isPlaying`), `:120` (`isLoading`), `:130` (`loadError`); `apps/primary-advantage/components/lesson/lesson-progress-bar.tsx:118` (`currentTask`), `:122` (`lockedStep`), `:124` (`attemptNumber`), `:125` (`isTransitioning`), `:144` (`phaseLoading`), `:145` (`initialLoadComplete`).
- Flags and status strings: one game phase is spread over six flags in the matching game and over six more in the lesson progress bar.
- Where the state is set: the matching game sets `isCompleted`, `showResult`, and `gameComplete` at three separate moments; the progress bar sets `currentTask`, `lockedStep`, `isTransitioning`, `fadeOut`, `nextPhaseContent`, `phaseLoading`, and `initialLoadComplete` independently.
- Where the state is read: the matching game renders the result from `showResult` and `gameComplete`; the progress bar renders the lock from `lockedStep` and the phase from `phaseLoading`.
- Impossible combinations the code allows today: `showResult` reads true while `gameComplete` reads false; `isPlaying` reads true while `loadError` reads true; `isCompleted` reads true while `showResult` reads false; in the progress bar, `lockedStep` holds a step while `currentTask` moves past it, and `initialLoadComplete` reads true while `phaseLoading` reads true.
- Impact: the screen can report a wrong result for a finished game, and the bar can show a locked step and a loading phase at the same time.
- Explicit form: one phase union and one transition function for the game, and one for the lesson step.

  | from | to | allowed |
  |------|----|---------|
  | loading | ready | yes |
  | loading | failed | yes |
  | ready | playing | yes |
  | playing | result | yes, when the last pair matches |
  | result | ready | yes, on a restart |
  | any | playing | no, when the load failed |

  ```ts
  export type GamePhase =
    | { kind: "loading" }
    | { kind: "ready" }
    | { kind: "playing"; hintsUsed: number }
    | { kind: "result"; score: number; complete: boolean }
    | { kind: "failed"; reason: string };
  ```
- Why the risk score is 3: the machine is local to one screen, and the wrong state is visible rather than durable.

### Class 4 — Jobs and sync

#### S-12 — A review job can be requeued from any state

- Class: 4 jobs and sync. Risk 4. Size S.
- Files: `packages/domain/src/codecamp/review-jobs.ts:147` (the update), `:149` (the status write), `:157` (the where clause); `packages/webhooks/src/review-worker.ts:1174` (the guard), `:648` and `:932` (the reads); `packages/db/src/schema/codecamp.ts:23` (the enum), `:28` (the last value).
- Flags and status strings: `codecampReviewJobStatusEnum` holds `pending`, `claimed`, `succeeded`, `failed`, and `dead`. The comment at `codecamp.ts:20` states that `failed` means retry and `dead` means give up.
- Where the state is set: `review-jobs.ts:149` writes `status: "pending"`. The worker writes its own states at `review-worker.ts:1179` and `:261`.
- Where the state is read: `review-worker.ts:1174` reads the status in its `where` clause and matches only `claimed`. `review-jobs.ts:86` filters by a status that the caller supplies.
- Impossible combinations the code allows today: a job that reads `claimed` is requeued while its worker still holds it; a job that reads `succeeded` is requeued and runs again; a job that reads `failed` is requeued with the attempt count reset, so the retry budget restarts; two workers can hold one job.
- Impact: one review can run twice, and a finished review can run again. The retry budget resets on every requeue.
- Explicit form: one review job union with one transition table, and the guard in the `where` clause.

  | from | to | allowed |
  |------|----|---------|
  | pending | claimed | yes |
  | claimed | succeeded | yes |
  | claimed | failed | yes |
  | failed | pending | yes, with a new attempt budget |
  | failed | claimed | no |
  | succeeded | pending | no |
  | claimed | pending | no, while a worker holds the job |
  | dead | pending | yes, after an admin requeue |

  ```ts
  export function transitionReviewJob(from: ReviewJobStatus, to: ReviewJobStatus): ReviewJobStatus { /* one table */ }
  ```
- Why the risk score is 4: two workers can write the same job, and the guard for that case already exists in the worker but not in the domain module.

#### S-13 — Curriculum publish state is free text and a seed script is the publisher

- Class: 4 jobs and sync. Risk 3. Size M.
- Files: `packages/db/src/schema/codecamp.ts:40` (the `status` column); `packages/db/src/seed/codecamp-seed.ts:499` (the unpublish update), `:500` (the status write), `:288` (the insert); the readers `packages/domain/src/codecamp/modules.ts:58`, `:93`, `:167`, `packages/domain/src/codecamp/chat.ts:97`, `:105`, `packages/domain/src/codecamp/intern-accounts.ts:228`, `:336`.
- Flags and status strings: `codecampModules.status` is a text column with the default `draft`. Seven readers compare it with the literal `published`.
- Where the state is set: `codecamp-seed.ts:500` writes `status: "draft"` to unpublish a module that no longer sits in the canonical curriculum. The seed script also inserts modules at `:288`.
- Where the state is read: the seven reader sites above compare with the exact string `published`.
- Impossible combinations the code allows today: any status other than `published` hides the module, so a spelling change removes the curriculum from every learner; a seed run can unpublish a module that a live cohort uses; no row records who published or when; the column accepts any text, so the state has no closed vocabulary.
- Impact: curriculum visibility rests on one exact string, and the only publisher is a script that a person runs by hand.
- Explicit form: one enum for the module status and one publish command with a transition table.

  | from | to | allowed |
  |------|----|---------|
  | draft | published | yes, when every lesson is present |
  | published | draft | yes, with a reason |
  | published | published | no |
  | draft | draft | no |

  ```ts
  export const codecampModuleStatusEnum = pgEnum("codecamp_module_status", ["draft", "published"]);
  export function publishModule(from: ModuleState, actor: Actor): ModuleState { /* one table */ }
  ```
- Why the risk score is 3: the blast radius is one program, and the guard belongs to a new enum plus one command.

#### S-14 — The durable job state has no transition table and keeps a legacy state

- Class: 4 jobs and sync. Risk 3. Size M.
- Files: `packages/backend/src/jobs/contracts.ts:42` (the state schema), `:47` (the last value), `:283` and `:505` (the prior-state schemas); `packages/db/src/schema/jobs.ts:27` (the enum), `:32` (the last value); `packages/backend/src/jobs/adapters/postgres/index.ts:368` (the enqueue write), `:410` (the claim select), `:431` (the claim update), `:754` (the reclaim write), `:857` (the rerun write).
- Flags and status strings: `durableJobStateEnum` holds `pending`, `running`, `succeeded`, `dead`, and `legacy-failed`. The value `legacy-failed` exists only to carry rows written by the old worker.
- Where the state is set: `index.ts:368` writes `pending` at enqueue, `:431` writes `running` at claim, `:754` writes `pending` at reclaim, and `:857` writes `pending` at rerun.
- Where the state is read: `index.ts:410` selects the jobs with `state = 'pending'` before a claim. `contracts.ts:283` and `:505` name the prior states that a caller may report.
- Impossible combinations the code allows today: `dead` and `legacy-failed` both mean a failure that no worker will retry; the rerun at `:857` moves a `succeeded` job back to `pending` and resets the attempt count to zero, so the retry budget of a healthy job restarts; the claim update at `:431` names only the row id, so the prior state guard lives in the select and not in the write; no table names the legal moves.
- Impact: one failure state has two names, and a rerun erases the attempt history of a job that succeeded.
- Explicit form: one job state union with one transition table, and a separate field for the legacy marker.

  | from | to | allowed |
  |------|----|---------|
  | pending | running | yes, at claim |
  | running | succeeded | yes |
  | running | pending | yes, at reclaim |
  | running | dead | yes, when the attempt budget ends |
  | dead | pending | yes, after an admin rerun |
  | succeeded | pending | no |

  ```ts
  export type JobState =
    | { kind: "pending"; attempt: number }
    | { kind: "running"; leaseToken: string }
    | { kind: "succeeded"; completedAt: string }
    | { kind: "dead"; lastErrorCode: string };
  ```
- Why the risk score is 3: the durable store has a lease and a compare-and-set, so the machine is mostly sound. The gaps are the missing table and the legacy value.

### Class 5 — Multi-step forms

#### S-15 — The video wizard keeps twenty flags for one flow

- Class: 5 multi-step forms. Risk 4. Size M.
- Files: `apps/marketing/app/campaigns/[id]/video/page.tsx:81` (the flags), `:88` (`hasUnsavedScript`), `:93` (`savedProjectId`), `:96` (`selectedProjectId`), `:257` (the save), `:385` (the clear), `:417` and `:427` and `:434` and `:440` and `:447` (the edit handlers), `:471` (the save method), `:513` (the write), `:629` (the props); `apps/marketing/app/campaigns/[id]/video/script-step.tsx:96` (the banner).
- Flags and status strings: one wizard holds `loading`, `generating`, `saving`, `savingTopics`, `projectsLoading`, `hasUnsavedScript`, `savedProjectId`, `selectedProjectId`, `projectMessage`, and `projectError` beside the topic and script data.
- Where the state is set: `:385` clears `savedProjectId` and `:386` clears `selectedProjectId`, and both run only inside the generate handler. `:513` sets `savedProjectId` after a save. The edit handlers at `:417` to `:447` set `hasUnsavedScript` and clear nothing else.
- Where the state is read: `script-step.tsx:96` shows the saved-project banner from `savedProjectId`. `:471` chooses the save method from `selectedProjectId`.
- Impossible combinations the code allows today: the saved-project banner shows for a script with unsaved edits, because `savedProjectId` survives an edit; a later save patches the earlier project, because `selectedProjectId` survives the same edit; `generating` and `saving` can both read true; `hasUnsavedScript` reads false after an edit when the flag is reset by an unrelated save.
- Impact: the user edits a script and saves it into the old project, and the screen says the project is ready.
- Explicit form: one wizard phase union with one transition function.

  | from | to | allowed |
  |------|----|---------|
  | idle | generating | yes |
  | generating | editing | yes, when the script arrives |
  | editing | saving | yes |
  | editing | generating | yes, on a regenerate |
  | saving | idle | yes, when the project is stored |
  | saving | error | yes |
  | any | saving | no, while generating |

  ```ts
  export type WizardPhase =
    | { kind: "idle" }
    | { kind: "generating" }
    | { kind: "editing"; dirty: boolean; projectId: string | null }
    | { kind: "saving"; projectId: string | null }
    | { kind: "error"; message: string };
  ```
- Why the risk score is 4: the wizard writes to a stored project, and the wrong target destroys a saved script.

#### S-16 — The draft lesson editor keeps five flags for one operation

- Class: 5 multi-step forms. Risk 4. Size M.
- Files: `apps/workbooks/app/drafts/[draftId]/use-draft-lesson-editor.ts:101` (`loading`), `:102` (`saving`), `:103` (`errors`), `:104` (`saveSuccess`), `:105` (`revisionConflict`), `:110` (`serverLesson`); the same file at `:195` (the reset of `saveSuccess`), `:196` (the reset of `revisionConflict`), `:213` (the save call), `:220` (the success write), `:224` (the snapshot fetch), `:231` (the end of the save); `apps/workbooks/app/drafts/[draftId]/draft-editor-view.tsx:114` (the view flags), `:116` to `:133` (the seven dialog and busy flags).
- Flags and status strings: the hook holds `loading`, `saving`, `errors`, `saveSuccess`, `revisionConflict`, `revisionConflictMessage`, and `serverLesson` for one save operation. The view holds `previewOpen`, `previewing`, `settingsOpen`, `settingsSaving`, `submitting`, `returning`, `publishOpen`, and `publishing` on top.
- Where the state is set: `:195` clears `saveSuccess`, `:196` clears `revisionConflict`, and `:220` sets `saveSuccess` on a good save. `:224` awaits the server snapshot while the save is still running, and `:231` clears `saving` after that await ends.
- Where the state is read: the view reads `saving` and `saveSuccess` for the banners and reads `revisionConflict` for the conflict panel.
- Impossible combinations the code allows today: `loading` and `saving` read true together while the conflict refresh runs, because the snapshot fetch at `:224` sits inside the save and the `saving` flag clears only at `:231`; `saveSuccess` reads true until the next save attempt; the view holds eight more flags that no rule ties to the hook, so a publish can run while a preview is open.
- Impact: the editor shows "saved" and "loading" at the same time, and a publish can run over an open preview.
- Explicit form: one editor state union with one transition function, and the view reads it.

  | from | to | allowed |
  |------|----|---------|
  | idle | dirty | yes |
  | dirty | saving | yes |
  | saving | saved | yes |
  | saving | conflict | yes, when the revision moved |
  | saving | error | yes |
  | conflict | idle | yes, when the server copy is taken |
  | saved | dirty | yes, on the next edit |
  | any | saving | no, while a conflict refresh runs |

  ```ts
  export type EditorState =
    | { kind: "idle" }
    | { kind: "dirty" }
    | { kind: "saving" }
    | { kind: "saved" }
    | { kind: "conflict"; message: string }
    | { kind: "error"; message: string };
  ```
- Why the risk score is 4: a lost edit is the worst outcome of this editor, and the flags allow a save over a conflict refresh.

### Class 6 — Loading, error, and success

#### S-17 — The article creation screen keeps thirty-one flags

- Class: 6 loading, error, and success. Risk 3. Size L.
- Files: `apps/reading-advantage/components/admin/article-creation.tsx:143` to `:206` (the flags), `:149` (`isGenerating`), `:166` (`isLoadingGenres`), `:175` (`isLoadingArticles`), `:176` (`isApproving`), `:177` (`loadingProgress`), `:178` (`currentMessage`), `:179` (`showLoadingDialog`), `:180` (`loadingType`), `:186` (`isPreviewMode`), `:187` (`showApprovalDialog`), `:188` (`pendingApprovalId`), `:191` (`originalContent`), `:199` (`hasContentChanged`); the same file at `:252` and `:265` and `:278` (the switch on `loadingType`), `:332` (the generation guard), `:413` (the dialog guard), `:994` (the dialog), `:1122` (the tab).
- Flags and status strings: one screen holds two tabs, two dialogs, three loading flags, one progress number, one message, and one error field, with no rule between them.
- Where the state is set: `:332` guards the generation on `isGenerating`. `:413` guards the dialogs on `showLoadingDialog` and `showApprovalDialog`. The three switches at `:252`, `:265`, and `:278` branch on `loadingType`, whose value is `generate` or `save`.
- Where the state is read: `:994` opens the loading dialog on `showLoadingDialog`, and `:1012` to `:1085` branch on `loadingType`. `:1122` reads the tab.
- Impossible combinations the code allows today: the loading dialog shows while `loadingType` reads `save` and `isGenerating` reads true; `isPreviewMode` and `showApprovalDialog` both read true; `hasContentChanged` reads true while `originalContent` reads null; `isLoadingArticles` and `isLoadingGenres` both read true, and each one blocks a different control; `isApproving` names one article id while `pendingApprovalId` names another.
- Impact: the screen can show a save dialog during a generation, and the approval panel can sit on top of the preview.
- Explicit form: one screen phase union and one dialog field.

  | from | to | allowed |
  |------|----|---------|
  | idle | generating | yes |
  | generating | ready | yes, when the text arrives |
  | generating | error | yes |
  | ready | previewing | yes |
  | ready | approving | yes, for one article |
  | previewing | approving | no |
  | any | generating | no, while generating |

  ```ts
  export type ScreenPhase =
    | { kind: "idle" }
    | { kind: "generating"; progress: number; message: string }
    | { kind: "ready" }
    | { kind: "previewing" }
    | { kind: "approving"; articleId: string }
    | { kind: "error"; message: string };

  export type DialogState = { kind: "preview" } | { kind: "publish" } | { kind: "settings" } | null;
  ```
- Why the risk score is 3: the screen is an admin tool, and the wrong state is visible for one click.

#### S-18 — The lesson progress bar runs ten flags for one step (Primary Advantage)

- Class: 6 loading, error, and success. Risk 3. Size S. Primary Advantage: yes.
- Files: `apps/primary-advantage/components/lesson/lesson-progress-bar.tsx:118` (`currentTask`), `:120` (`saveError`), `:122` (`lockedStep`), `:124` (`attemptNumber`), `:125` (`isTransitioning`), `:126` (`fadeOut`), `:127` (`nextPhaseContent`), `:143` (`shakeButton`), `:144` (`phaseLoading`), `:145` (`initialLoadComplete`).
- Flags and status strings: one lesson step holds ten flags, of which four describe the same moment: `isTransitioning`, `fadeOut`, `nextPhaseContent`, and `phaseLoading`.
- Where the state is set: `:125` starts a transition, `:126` starts the fade, `:127` holds the next phase content, and `:144` marks the phase as loading. `:145` marks the first load as complete.
- Where the state is read: the bar renders the lock from `lockedStep`, the fade from `fadeOut`, and the spinner from `phaseLoading`.
- Impossible combinations the code allows today: `isTransitioning` reads true while `phaseLoading` reads true; `lockedStep` holds a step while `currentTask` moves past it; `initialLoadComplete` reads true while `phaseLoading` reads true; `fadeOut` reads true while `nextPhaseContent` reads null.
- Impact: the bar can show a locked step and a loading phase together. The lesson step has no rule that says which flag wins.
- Explicit form: one lesson step phase union with one transition function.

  | from | to | allowed |
  |------|----|---------|
  | loading | ready | yes |
  | ready | transitioning | yes, on a step change |
  | transitioning | ready | yes, when the next phase arrives |
  | ready | locked | yes, when the step is closed |
  | locked | ready | no, until the attempt is spent |
  | any | transitioning | no, while a transition runs |

  ```ts
  export type LessonStepPhase =
    | { kind: "loading" }
    | { kind: "ready"; task: number }
    | { kind: "transitioning"; from: number; to: number }
    | { kind: "locked"; task: number; attempt: number }
    | { kind: "error"; message: string };
  ```
- Why the risk score is 3: the screen shows the phase, and the learner sees a wrong lock or a spinner.

## (d) Good examples already in the repository

The repository already holds the pattern this audit asks for. A reviewer should copy these, not invent a new shape.

1. **Workbook draft lifecycle** — `packages/domain/src/workbooks/edition-state.ts:4` (the Zod enum with five states), `:16` (the transition table), `:32` (`canTransitionWorkbookDraft`), `:116` (`assertWorkbookDraftTransition`). The two call sites are `apps/workbooks/app/drafts/[draftId]/actions.ts:116` and `packages/domain/src/workbooks/publish-edition.ts:77`. This is the model for every fix in this report.
2. **Marketing campaign status** — `apps/marketing/app/lib/campaign-status.ts:3` (the transition table), `:10` (`nextCampaignStatuses`), `:14` (`isValidCampaignStatusTransition`). The server enforces it at `apps/marketing/app/api/campaigns/[id]/route.ts:142`, and the page only offers the legal moves at `apps/marketing/app/campaigns/[id]/page.tsx:122`. The table, the server check, and the UI all agree.
3. **Student assignment status** — `packages/types/src/assignment-status.ts:23` (the value set), `:34` (the Zod schema), `:46` (`ALLOWED_ASSIGNMENT_TRANSITIONS`), `:98` (`assertLegalAssignmentTransition`). The guard runs at `apps/reading-advantage/server/controllers/assignment-controller.ts:659`. The table is right; one write path misses it (see S-8).
4. **Accounting monthly close** — `packages/backend/src/modules/accounting/monthly-close.ts:287` and `:290` (one function over `open`, `signed`, and `locked`), `:304` and `:357` (the two writes). The store writes with a compare-and-set at `packages/backend/src/modules/accounting/postgres-monthly-close-repository.ts:261`. The submissions store guards the prior state at `packages/backend/src/modules/accounting/postgres-submission-repository.ts:278`. The schema carries check constraints at `packages/db/src/accounting/schema/index.ts:96`, `:193`, `:294`, and `:302`. The contracts check the impossible case at `packages/backend/src/modules/accounting/intake-contracts.ts:378`. This module is the model for the money class.
5. **Review worker claim** — `packages/webhooks/src/review-worker.ts:1174` names the expected status in the `where` clause of the update. One line closes the gap that S-12 finds in the domain module.
6. **Tutorial report claim** — `packages/domain/src/activity/tutorial-reporting.ts:96` and `:111` use a claim token and a status compare-and-set, so a stale worker cannot settle a report. The lease and the token together act as the transition guard.
7. **Room phase** — `packages/game-contracts/src/multiplayer.ts:20` names the five room phases. The session service checks the phase at `services/session-service/src/server.ts:466`, `:593`, and `:638`, and answers with the `bad_phase` error at `:120`. The client side of this machine is not in the ranked list.
8. **Counterexample matrix** — `packages/backend/src/kernel/contracts/invalid-combinations.ts:21` lists the impossible combinations that the registry, the executor, and the generator must all reject. The list fails closed.

## (e) Top three for Phase 2 (Red and Green)

The three findings below fit one Red and Green round each. Each one is small, carries high risk, stays out of Primary Advantage, and can be tested without a real database. Each test is a pure table test plus a domain test that uses the mock database helper at `packages/domain/src/__tests__/mock-db.ts`.

1. **S-8 — Student assignment completion and status vocabulary.** Risk 5, size M. The repository already holds the transition table (`packages/types/src/assignment-status.ts:46`), so the fix is a call to that table on the submit path, one shared vocabulary module, and one write of `status` beside `completed`. A Red test asserts that the submit path cannot leave a finished assignment reading `created`, and that no table holds a second spelling of a state.
2. **S-1 — Accounting intake document status.** Risk 4, size S. The fix is one transition table in the accounting module and the expected prior state in the `where` clause of the four writes. A Red test asserts that a `parsed` row cannot move to `failed` without a new read, and that a `duplicate` row cannot move to `parsed`. The month close depends on these rows, so the risk is money.
3. **S-12 — Review job requeue.** Risk 4, size S. The fix is one transition table and the expected prior state in the `where` clause of the requeue update. A Red test asserts that a `claimed` job cannot be requeued while a worker holds it, and that a `succeeded` job cannot be requeued at all.

Two findings were rejected for this phase. S-7 and S-8 overlap on the same tables, so only S-8 goes first. S-3 and S-6 carry higher risk than S-1 and S-12, but both sit in Primary Advantage, and Daniel's rule keeps Primary Advantage last.

## (f) Open questions for the PM

Each question carries a default. The default applies unless the PM answers otherwise.

1. **Should the progress tables keep their boolean columns?** The lesson and assignment tables hold a status text column and a boolean column for one state. Default: keep the boolean column for one release, derive it from the state union on every write, then drop it in a later migration.
2. **Should the licence seat count stay a column?** The count can drift from the rows it counts. Default: keep the column, but let one licence transition function write it, and let no other path change it.
3. **Which licence status vocabulary wins?** The primary-advantage route uses `active`, `inactive`, and `expired`. The directory module uses `active`, `expired`, and `cancelled`. Default: one shared enum with `active`, `inactive`, `expired`, and `cancelled`, and a migration that maps the current values.
4. **Should curriculum publication leave the seed script?** The seed script is the only publisher of the module status. Default: move the publish step into a backend command with a transition table, and let the seed script call that command.
5. **Should the multi-step forms use one shared shape?** The plan names the Vercel UI SDK `definePrimitive` shape as a reference only. Default: plain discriminated unions in each app package, no new dependency, because the repository already holds several good examples in that shape.

## Not verified

- `packages/db/src/schema/analytics.ts:106` gives the host proof attempt table a free-text `status` column. No writer for that table exists in the repository, so the audit could not confirm which values the column holds. The finding was left out of the ranking.
- The number of files that hold a state column but no reader or writer cannot be counted from a grep alone. The counts in the method section cover the greps that were run, not every file in the repository.
