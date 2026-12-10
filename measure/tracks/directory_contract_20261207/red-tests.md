# Red tests: the auth adapter and the directory port (track 2)

Status: DRAFT. The files are drafts. They are not proof of Red.

Revision round 3. The spec of commit `899dbd771` and the contracts of commit `89537eb3d` are final for this round. The drafts follow them.

## What a draft means

Track 1 adds no production code (PM order of 2026-12-10). So no stub exists. Every test file imports a module that does not exist yet.

The only proof today is "module not found". That error shows that the file loads and that the module is missing. It does not show a failed behaviour.

Track 2 supplies the stub first. The stub throws a typed `NotImplemented` error. Before track 2 implements anything, it runs both commands below. It then records each intended Red failure in the section "Recorded Red failures". A stub may live in a test file only inside track 1 (a `vi.mock` factory that throws). No such factory exists in these files.

Each draft file starts with `// @ts-nocheck`. The line keeps `tsc` of `packages/auth` and `packages/domain` free of errors until the modules exist. Track 2 removes the line from a file when the module of that file exists.

## Commands

Run all commands from the repository root.

```bash
pnpm --filter @reading-advantage/auth exec vitest run src/__tests__/account-adapter
pnpm --filter @reading-advantage/domain exec vitest run src/directory/__tests__
```

Result today: both commands exit with status 1. Every draft file fails to load with `Cannot find module`. The guard file `fixture-rows.test.ts` needs no module of track 2, and it passes.

The domain suite imports `@reading-advantage/types/directory`. That path resolves to the built `dist` of the types package. Run `pnpm --filter @reading-advantage/types build` first in a fresh checkout. The `dist` folder is not tracked.

The guard file reads `packages/db/src/student-usernames.ts` as text. It builds the student username pattern from the lists of that file, because the package builds a database client at import.

Existing suites must still pass. Run these two commands:

```bash
pnpm --filter @reading-advantage/auth test
pnpm --filter @reading-advantage/api exec vitest run src/routes/auth/__tests__
```

The auth command exits with status 1 while the draft files exist. Only the draft files fail. Every other auth file passes. The api command exits with status 0.

## Test files: auth adapter

The folder is `packages/auth/src/__tests__/account-adapter/`. Each test name starts with its rule id.

| File | Rule ids | What the adapter must do | Failing reason today |
|---|---|---|---|
| `mode-selection.test.ts` | SES-1, SES-9, SES-15 | Select `local` or `directory` from `AUTH_ACCOUNT_STORE`. Default `local`. Refuse an unknown value. Hold both cookie names in one constant. Name the cookie `__Secure-ra_session` on `.reading-advantage.com` in production directory mode. Use `ra_session` with no `Domain` outside production. Keep `session_token` in local mode. Return pool size 2 for a learner process and 1 for a job process. In local mode, never call the directory port. Clear the cookie with `Max-Age=0`, the same `Domain` and the same `Path`. | Module `account-adapter/index.js` not found. |
| `session-lifecycle.test.ts` | SES-2, SES-3, SES-4, SES-6, SES-7, SES-15, ACC-5, MOD-6 | Return a 32-byte hex token. Store only its SHA-256 hash. Apply the student rules to every program: 30 minutes idle, end at 17:00 Bangkok, next day from 17:00:00, one device. Give teachers and admins 7 days with no idle limit. Cap live sessions at 10 and end the oldest. Create a session in one transaction under a person lock for every role. Set the cookie `Expires` to `expires_at`. Honour the session end, the idle and the last-seen boundaries. Read once for each request. Fail closed. Take the school from the session and never from a parameter. Ask for a school choice when no live membership remains. | Module `account-adapter/index.js` not found. |
| `code-only-sessions.test.ts` | SES-3, SES-5, SES-10, SES-14, ACC-5 | Make a `code_only` session from a class code and name. Fill `class_id`, `class_login_session_id` and `origin_program`. Keep picture and QR sign-in `full`. End at the first of the student end, the class login `expires_at` and its `closed_at`. Open a page only when the page allows code-only, names the same class and runs in the same program. Never gain strength. Delete the sessions of a class login in the same transaction as its close. Never revive a session after a restart. | Module `account-adapter/index.js` not found. |
| `rate-limit-and-audit.test.ts` | SES-9, SES-10, SES-13, SES-16, MEM-1, ACC-3 | Expose the six calls and `adapter.session`. Check the username bucket and the IP bucket as two buckets before the password. Refuse with 429. Count a failure in both buckets. Return 503 on a database error and count no failure. Hold the bucket rule: 5 and 30 in 15 minutes, refuse at the maximum below the window. Write audit rows with no token, hash or password. Answer 403 `PASSWORD_CHANGE_REQUIRED` for a temporary password. Adopt a legacy hash on the first good sign-in. Verify the current password before a change. Map a refused access decision to 403. | Modules `account-adapter/index.js` and `account-adapter/rate-limit.js` not found. |

Support files `fixtures/load-fixture.ts` and `fixtures/make-adapter.ts` hold the loader and the builders. The second file imports the missing module, so it fails to load too.

## Test files: directory port

The folder is `packages/domain/src/directory/__tests__/`. The tests use `createMockDb` of `packages/domain/src/__tests__/mock-db.ts`.

| File | Rule ids | What the port must do | Failing reason today |
|---|---|---|---|
| `access.test.ts` | ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, ACC-7, ACC-9, SEAT-3, SEAT-5 | Decide the access of a student (membership, seat, licence, term) and of a teacher or admin (membership, licence, no seat) in one read. Return a decision that parses with `directoryAccessDecisionSchema`. Use the Bangkok day D. Apply the date bounds, the revoke instant, the licence status, the person status and the school status. Use one English seat for Primary, Reading, Storytime and Games. Name the reason of the refusal as the fixture expects it. | Module `directory/index.js` not found. |
| `memberships.test.ts` | ACC-5, MEM-1, MEM-2, MEM-5, MOD-6 | Scope the admin role by the membership of the active school. Let a live program row win over an all-programs row. Let a revoked or ended program row never block the all-programs row. Give ADMIN when TEACHER and ADMIN overlap at one specificity. Let a program row of one role win over an all-programs row of another role. | Module `directory/index.js` not found. |
| `seats.test.ts` | SEAT-1, SEAT-2, SEAT-3, SEAT-4, REL-1, REL-2, LCK-1 | Assign a seat in one transaction under the person lock and the licence lock. Check in the order of SEAT-2. Return `already_held` for a repeat request. Leave one winner when two requests take the last seat. Copy school, subject and term from the licence. Refuse a holder that is not an active student of the school. Release with `released_at`, write an audit row, and change nothing on a second release. | Module `directory/index.js` not found. |
| `usernames.test.ts` | USR-1, USR-2, USR-3, USR-4, USR-6, USR-7, USR-8, USR-9 | Compute the canonical form (NFKC, trim, lower case). Refuse a collision with a `people` row or a claim of any program. Write an audit row on a refusal. Merge nothing. Refuse the prefixes in one constant. Skip Storytime. Apply the e-mail rule of USR-7. Store a `local` claim with its local id. | Module `directory/index.js` not found. |
| `licence-writers.test.ts` | REL-3, REL-4, SYN-1 | Refuse a licence whose days overlap a live licence of the same school and subject. Refuse a second licence of one school, subject and term. Refuse a seat count below the live seats. Keep the seats of a cancelled licence. Raise the version of the school and write one audit row in the same transaction. Let only `SYSTEM` write a licence. | Module `directory/licence-writers.js` not found. |
| `membership-writers.test.ts` | REL-5, REL-6, MEM-5, MEM-6, SEAT-4 | Refuse two overlapping rows of one person, school, program and role. Refuse a second live `STUDENT` school. Refuse a `STUDENT` row and an overlapping `TEACHER` row. End an all-programs row at the day before D and add the other programs from D. Release the seat of the last `STUDENT` row of a subject. | Module `directory/membership-writers.js` not found. |
| `transfer.test.ts` | MEM-3, CLS-1, SEAT-2, SEAT-4, SYN-1 | End the old rows at D minus 1, release the old seat and start the new rows at D. Refuse a person who owns a class that is not archived. Fail the whole transfer when one seat request is refused. Raise the version of both schools and write one audit row in one transaction. | Module `directory/transfer.js` not found. |
| `school-area.test.ts` | ACC-8, DSH-6 | Open the school area to a live `ADMIN` or `TEACHER` of that school. Need no licence and no seat. Ignore the program key of the row. Refuse a revoked row, an ended row, a student-only person and an inactive person or school. | Module `directory/index.js` not found. |
| `port.test.ts` | SES-2, SES-3, SES-7, SES-13, SES-14, SES-16 | Implement every member of the auth `DirectoryPort`. Read once in `validateSession` and write nothing. Fail by rejecting. Store `token_hash` and no raw token. Delete the other sessions. Delete the sessions of a class login. Write a bucket row. | Module `directory/port.js` not found. |
| `fixture-rows.test.ts` | CON-1, CON-3, USR-3 | Needs no module of track 2. It parses the fixture rows with the `*Row` contracts. It checks that each cited scenario exists, that its rule ids appear in `spec.md`, and that its labels name rows. It checks the student username rule of every student of the fixture. | None. It passes. |

Support files `fixtures/load-fixture.ts`, `fixtures/directory-db.ts` and `fixtures/student-username.ts` hold the loader and the builders.

## Fixture use

The loaders read `measure/tracks/directory_contract_20261207/fixtures/two-school-set.json` and `expected.json`.

- A row is found by its `fx-` label. The label is never a stored id (CON-3).
- A scenario is found by its id (`sc_20_code_only_session_class`). The loader joins the scenario of `two-school-set.json` with its entry in `expected.json` (`scenario_id`, `result`, `reason`).
- The label of each row that a test uses sits in one object, `LABELS`, in each loader.
- A boundary case changes a copy of a fixture row. The fixture is never edited.
- The rows that break a rule on purpose sit on their own persons. The fixture lists them under `scenario_only_rows`. A test reads only the rows that it names.

## Members of the auth port, as section 18.1 states them

The port is `DirectoryPort`. The adapter defines it in `packages/auth/src/account-adapter/port.ts`. The domain package implements it in `packages/domain/src/directory/port.ts` with `createDirectoryPort({ db })`. All members take one object.

| Member | Input | Output | Rules |
|---|---|---|---|
| `transaction` | `(run)` | the result of `run`; a throw rolls back | SES-3, SES-14, LCK-1 |
| `lockPerson` | `{ personId }` | void; `FOR UPDATE` on the `people` row | SES-3, SES-14, LCK-1 |
| `findLoginSubject` | `{ canonical }` | `{ person, credentials }` or null | SES-10 |
| `adoptLegacyCredential`, `replaceCredential` | `{ personId, passwordHash }` | void | section 6.1 |
| `resolveSignIn` | `{ personId, program, now }` | `{ role, schools, activeSchoolId, access }` | ACC-5, MEM-2 |
| `resolveStudentLogin` | `{ method, program, now, ... }` | `{ person, classLogin }` or null | SES-10, SES-14 |
| `createSession` | `{ token_hash, person_id, expires_at, auth_strength, idle_timeout_seconds, origin_program, active_school_id, class_id, class_login_session_id, ip_address, user_agent }` | `{ id }` | SES-2, SES-14 |
| `countLiveSessions` | `{ personId, now }` | a count | SES-3, SES-4, SES-6, SES-14, SES-15 |
| `deleteOtherSessions` | `{ personId }` | void | SES-3, SES-4 |
| `deleteOldestSessions` | `{ personId, keep }` | void | SES-3, SES-4 |
| `deleteSessionByTokenHash` | `{ tokenHash }` | void | SES-6, SES-14, SES-15 |
| `deleteSessionsByClassLogin` | `{ classLoginSessionId }` | void | SES-14 |
| `deleteExpiredSession` | `{ sessionId }` | void | SES-15 |
| `validateSession` | `{ tokenHash, program, now }` | `{ session, person, role, liveMembershipForActiveSchool, access, schoolVersion, classLogin }` or null | SES-7, SES-15 |
| `touchSession` | `{ sessionId, lastSeenAt }` | void | SES-15 |
| `setActiveSchool` | `{ sessionId, schoolId }` | void | SES-15, ACC-5 |
| `getRateLimit` | `{ kind, identifier }` | the bucket row or null | SES-16 |
| `putRateLimit` | the bucket row | void | SES-16 |

The adapter module also exports `SESSION_COOKIE_NAMES`, `resolveAccountStore`, `resolveSessionCookie`, `directoryPoolMax` and `AccountAdapterError` (with `statusCode` and `code`). A second module, `account-adapter/rate-limit.js`, exports `createLoginRateLimit({ db, now })` with `consume` and `recordFailure`. The drafts use `consume` as the check before the password and `recordFailure` as the count. `adapter.session` also holds `chooseSchool` and `closeClassLogin`.

The port member names come from section 18.1 of the spec. The draft calls follow the shapes of that section.

## Domain operations, as section 18.2 states them

All operations live in `packages/domain/src/directory/` and are exported by `index.ts`. The writers sit in `licence-writers.ts`, `membership-writers.ts` and `transfer.ts`. Every writer takes `{ db, actor, input }` and takes the locks of LCK-1.

| Operation | Who may call | Input contract | Output contract | Refusal reasons | Rules |
|---|---|---|---|---|---|
| `checkAccess` | the adapter | `DirectoryAccessRequest` | `DirectoryAccessDecision` | none; the decision holds the reason | ACC-1 to ACC-7, ACC-9 |
| `checkSchoolArea` | the console | `DirectorySchoolAreaRequest` | `DirectorySchoolAreaDecision` | `person_inactive`, `school_inactive`, `membership_missing`, `membership_ended`, `membership_revoked` | ACC-8 |
| `assignSeat` | school `ADMIN`, `SYSTEM` | `DirectorySeatRequest` | `DirectorySeatResult` or `DirectorySeatRefusal` | `person_not_a_student`, `licence_missing`, `licence_inactive`, `licence_out_of_term`, `seat_held`, `licence_full` | SEAT-1 to SEAT-5, REL-1, REL-2 |
| `releaseSeat` | school `ADMIN`, `SYSTEM` | `DirectorySeatReleaseRequest` | `DirectorySeatReleaseResult` or `DirectorySeatReleaseRefusal` | `seat_not_found` | SEAT-4 |
| `claimUsername` | school `ADMIN`, `SYSTEM`, the move | `DirectoryUsernameClaimRequest` | `DirectoryUsernameClaimResult` or `DirectoryUsernameClaimRefusal` | `username_empty`, `reserved_prefix`, `address_invalid`, `username_taken`, `email_in_use` | USR-1 to USR-9 |
| `createLicence` | `SYSTEM` | `DirectoryLicenceCreateRequest` | `DirectoryLicenceWriteResult` or `DirectoryLicenceRefusal` | `licence_term_exists`, `licence_overlap` | REL-3 |
| `changeLicence` | `SYSTEM` | `DirectoryLicenceChangeRequest` | the same | `licence_not_found`, `licence_overlap`, `seat_count_below_live_seats` | REL-3, REL-4 |
| `addMembership` | school `ADMIN`, `SYSTEM` | `DirectoryMembershipAddRequest` | `DirectoryMembershipAddResult` or `DirectoryMembershipAddRefusal` | `person_inactive`, `school_inactive`, `membership_overlap`, `student_in_two_schools`, `student_and_staff_overlap` | REL-5, REL-6, MEM-5 |
| `removeMembership` | school `ADMIN`, `SYSTEM` | `DirectoryMembershipRemoveRequest` | `DirectoryMembershipRemoveResult` or `DirectoryMembershipRemoveRefusal` | `membership_not_found`, `membership_not_live`, `program_not_in_membership` | MEM-6, SEAT-4 |
| `transferPerson` | `SYSTEM`, or `ADMIN` of both schools | `DirectoryTransferRequest` | `DirectoryTransferResult` or `DirectoryTransferRefusal` | the `addMembership` reasons, `membership_missing`, `owns_open_classes`, `seat_refused` | MEM-3, CLS-1 |

A failed permission check throws `DirectoryPermissionError` with the code `actor_not_allowed`. A refused rule returns a value with a reason from a closed list.

## Scripted reads

The domain drafts script the rows of each read query, in the order that the spec states. `createMockDb` cannot read a SQL predicate. The scripts are therefore a draft assumption. Track 2 confirms or changes each one and records the change in this file.

- `checkAccess`: one read. It returns one row with `person`, `school`, `memberships`, `licences` and `seats`. The function derives the states with the Bangkok day D.
- `checkSchoolArea`: three reads. They are the person, the school, then the memberships of the person in that school.
- `assignSeat`: four reads. They are the person with its memberships and the licences of the school and subject. The other two are the live seats of the person and of the licence. The first two take `FOR UPDATE`.
- `releaseSeat`: one read of the seat, then an update and an audit insert.
- `claimUsername`: two reads. They are the `people` rows with the canonical form, then the `username_claims` rows of every program.
- `createLicence`: one read of the licences of the school.
- `changeLicence`: three reads. They are the licence row, the licences of the school, then the live seats of the licence.
- `addMembership`: three reads. They are the person, the school, then the memberships of the person.
- `removeMembership`: three reads. They are the membership row, the memberships of the person in the school, then the live seats of the person in the school.
- `transferPerson`: five reads. They are the person and the live memberships of the old school. The other three are the live seats of the old school, the classes that the person owns, and the licences of the new school.

## Rule coverage

A rule is listed when a draft test carries its id in a test name or in the title of its group.

| Group | Rules | Files |
|---|---|---|
| Session and cookie | SES-1, SES-2, SES-3, SES-4, SES-5, SES-6, SES-7, SES-9, SES-10, SES-13, SES-14, SES-15, SES-16 | auth folder |
| Access | ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, ACC-7, ACC-8, ACC-9 | `access.test.ts`, `memberships.test.ts`, `school-area.test.ts`, `session-lifecycle.test.ts`, `rate-limit-and-audit.test.ts` |
| Membership | MEM-1, MEM-2, MEM-3, MEM-5, MEM-6 | `memberships.test.ts`, `membership-writers.test.ts`, `transfer.test.ts`, `rate-limit-and-audit.test.ts` |
| Seats and relations | SEAT-1 to SEAT-5, REL-1, REL-2, REL-3, REL-4, REL-5, REL-6, LCK-1 | `seats.test.ts`, `access.test.ts`, `licence-writers.test.ts`, `membership-writers.test.ts`, `transfer.test.ts` |
| Usernames | USR-1 to USR-4, USR-6 to USR-9 | `usernames.test.ts`, `fixture-rows.test.ts` |
| Classes and dashboard | CLS-1, DSH-6 | `transfer.test.ts`, `school-area.test.ts` |
| Local ids | MOD-6 | `session-lifecycle.test.ts`, `memberships.test.ts` |
| Sync and write | SYN-1 | `licence-writers.test.ts`, `transfer.test.ts` |
| Fixture | CON-3 | `fixture-rows.test.ts` |

Rules with no draft test, and the reason:

- ACC-4 holds no behaviour in these ports. Accounts decides staff access.
- CON-1 belongs to task 1.2. Its test compares the keys of each `*Row` contract with the columns of its table. The guard file parses the rows only.
- SEAT-6 and SEAT-7 belong to tracks 10 and a staff function.
- SES-8, SES-11, SES-12 belong to tracks 7, 10 and 12.
- The class login lifetimes of SES-14 (6 hours, 7 days, until 17:00) live in the class login code. Track 9 moves it. The drafts test only how a session ends against the class login.
- USR-5 is a policy. No code path links accounts by name or e-mail.
- SYN-4 to SYN-10, DSH-2, DSH-3, DSH-5, DSH-7, DSH-9 to DSH-13, PRV-4 to PRV-10 and MOD-1 to MOD-5 belong to the later tracks.
- The sync operations of section 18.2 (`syncSchool`, `collectStudentDay`, `exportPerson`, `deletePerson`) come with the later tracks. Their contracts do not exist yet.

## Problems in the spec, the contracts and the fixture

The Red role changes no spec, schema or contract file. These points need a decision.

1. USR-9: the request contract holds `username` as `z.string().min(1)`, and the refusal list holds `username_empty`. A raw empty name fails the parse before the function runs. The function must check the raw name before the parse, or the schema must accept an empty string.
2. USR-1, USR-8 and sc_15: the fixture holds `fx-claim-a1-math-1` and `fx-claim-a1-reading-1` for one canonical form. The attempt of sc_15 asks in Math, so the same program holds the name too. The refusal `username_taken` holds either way, and the sentence of sc_15 names only the other program.
3. Q19: the spec names the error `DirectoryPermissionError` with the code `actor_not_allowed`. No package exports that class. The draft asserts the code and not the class.
4. SES-16: the port member `getRateLimit` takes `{ kind, identifier }`, and the adapter dependency takes `{ kind, key }` in `DirectoryRateLimitRequest`. The row of the bucket holds `identifier`. Track 2 confirms the mapping of the two fields.
5. The fixture lists the rows that break a rule on purpose under `scenario_only_rows`. A read that takes every row of the fixture must skip those rows. The drafts name the rows that they use.

## Recorded Red failures

Track 2 fills this section. One row for each test: the test name, the rule id and the error of the stub run.

| Test | Rule id | Error |
|---|---|---|
| none yet | none yet | none yet |

## Handoff to track 2

1. Create the stub first. The files are `packages/auth/src/account-adapter/index.ts`, `rate-limit.ts`, `port.ts`, `packages/domain/src/directory/index.ts` and `port.ts`. Each member throws `NotImplemented`.
2. Run both commands. Record each failure in the section above. A failure for any other reason is a defect of the test or of the stub. Fix it first.
3. Confirm or change the scripted reads listed above. Record each change in this file in the same commit.
4. Remove `// @ts-nocheck` from a file when its module exists.
5. Keep `fixture-rows.test.ts`. It guards the loaders, the cited scenarios and the student username rule.
6. Add the tests for the rules with no draft test, once the writers have their contracts.
7. Do not merge these tests to master before track 2 turns them green.
