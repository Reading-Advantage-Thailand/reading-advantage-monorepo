# Red tests: the auth adapter and the directory port (track 2)

Status: DRAFT. The files are drafts with a `.draft` extension. They are not proof of Red.

Revision round 4. The spec (round 4 commit `38dce1dc6` and the figures commit `12c9ee6d3`) is final for this round. The schema and contracts (commits `5d6a500f7`, `e4a53e7bf`, `68079eaa1`) and the fixture (commit `5666cfedb`) are final too. The drafts follow them.

## What a draft means

Track 1 adds no production code (PM order of 2026-12-10). So no stub exists. Every draft file imports a module that does not exist yet.

The `.draft` extension keeps the test run and the architecture analyzer from reading a file. Track 2 renames each file back with `git mv` when its module exists.

The only proof today is "module not found". That error shows that the file loads and that the module is missing. It does not show a failed behaviour.

Track 2 supplies the stub first. The stub throws a typed `NotImplemented` error. Before track 2 implements anything, it runs both commands below. It then records each intended Red failure in the section "Recorded Red failures". A stub may live only in a test file in track 1. No such stub exists in these files.

The Red role also ran the drafts against a throwaway implementation outside the repository. That check found defects of the tests, and the tests now follow it. The throwaway files are deleted and never committed.

Each draft file starts with `// @ts-nocheck`. The line keeps `tsc` of `packages/auth` and `packages/domain` free of errors until the modules exist. Track 2 removes the line from a file when the module of that file exists.

## Commands

Run all commands from the repository root.

Vitest matches no `.draft` file today. The commands below apply after track 2 renames the files back.

```bash
pnpm --filter @reading-advantage/types build
pnpm --filter @reading-advantage/auth exec vitest run src/__tests__/account-adapter
pnpm --filter @reading-advantage/domain exec vitest run src/directory/__tests__
```

Result after the rename: both test commands exit with status 1. Every draft file fails to load with `Cannot find module`. The guard file `fixture-rows.test.ts` needs no module of track 2, and it passes.

The domain suite imports `@reading-advantage/types/directory`. That path resolves to the built `dist` of the types package. The first command builds it. The `dist` folder is not tracked, so run it again after a change of the contracts.

The guard file reads `packages/db/src/student-usernames.ts` as text. It builds the student username pattern from the lists of that file, because the package builds a database client at import.

Existing suites must still pass. Run these two commands:

```bash
pnpm --filter @reading-advantage/auth test
pnpm --filter @reading-advantage/api exec vitest run src/routes/auth/__tests__
```

Both commands exit with status 0. The parked `.draft` files are not in the run.

## Test files: auth adapter

The folder is `packages/auth/src/__tests__/account-adapter/`. Each test name starts with its rule id. The tests call the port with exactly the inputs of section 18.1.

| File | Rule ids | What the adapter must do | Failing reason today |
|---|---|---|---|
| `mode-selection.test.ts.draft` | SES-1, SES-9, SES-15 | Select `local` or `directory` from `AUTH_ACCOUNT_STORE`. Default `local`. Refuse an unknown value. Hold both cookie names in one constant. Name the cookie `__Secure-ra_session` on `.reading-advantage.com` in production directory mode. Use `ra_session` with no `Domain` outside production. Keep `session_token` in local mode. Return pool size 2 for a learner process and 1 for a job process. In local mode, never call the directory port. Clear the cookie with `Max-Age=0`, the same `Domain` and the same `Path`. | Module `account-adapter/index.js` not found. |
| `session-lifecycle.test.ts.draft` | SES-2, SES-3, SES-4, SES-6, SES-7, SES-15, ACC-5, MOD-6 | Return a 32-byte hex token. Store only its SHA-256 hash. Make the session `id` as random text. Send `createSession` exactly the twelve fields of section 18.1, and use no return value of it. Apply the student rules to every program. Give teachers and admins 7 days with no idle limit. Cap live sessions at 10 and end the oldest. Create a session in one transaction under a person lock for every role. Set the cookie `Expires` to `expires_at`. Honour the session end, the idle and the last-seen boundaries. Delete by the hash of the token in one transaction, and delete no other row for an unknown token. Read once for each request. Fail closed. Take the school from the session. Run `chooseSchool` in one transaction. | Module `account-adapter/index.js` not found. |
| `code-only-sessions.test.ts.draft` | SES-3, SES-5, SES-10, SES-14, ACC-5 | Send `resolveStudentLogin` the fields of the three methods and nothing else: `classCode` and `studentId` (and `pictures`), or `token`. Answer 401 and create no session when the port gives null. Make a `code_only` session from a class login. Fill `class_id`, `class_login_session_id` and `origin_program`. Keep picture and QR sign-in `full`. End at the first of the student end and the class login `expires_at`. Open a page only when the page allows code-only, names the same class and runs in the same program. Never gain strength. Close a class login with the port `closeClassLogin` and then `deleteSessionsByClassLogin` in one transaction. A failed delete rolls back the close. A second close changes nothing. The sessions of another class login stay. | Module `account-adapter/index.js` not found. |
| `rate-limit-and-audit.test.ts.draft` | SES-9, SES-10, SES-13, SES-16, MEM-1, ACC-3, PRV-5 | Expose the six calls and `adapter.session` with `create`, `validate`, `delete`, `chooseSchool` and `closeClassLogin`. Check the username bucket and the IP bucket as two buckets before the password. Refuse with 429. Count a failure in both buckets. Return 503 on a database error and count no failure. Hold the bucket rule: 5 and 30 in 15 minutes. Translate the adapter key to the port identifier for both kinds, with no `kind:` prefix. Keep the `kind:` store key in local mode. Write audit rows with ids only: no token, hash, password, username or name. Answer 403 `PASSWORD_CHANGE_REQUIRED` for a temporary password. Adopt a legacy hash on the first good sign-in. Verify the current password before a change. Map a refused access decision to 403. | Modules `account-adapter/index.js` and `account-adapter/rate-limit.js` not found. |

Support files `fixtures/load-fixture.ts` and `fixtures/make-adapter.ts.draft` hold the loader and the builders. The second file imports the missing module, so it fails to load too.

## Test files: directory port

The folder is `packages/domain/src/directory/__tests__/`. The tests use `createMockDb` of `packages/domain/src/__tests__/mock-db.ts`.

| File | Rule ids | What the port must do | Failing reason today |
|---|---|---|---|
| `access.test.ts.draft` | ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, ACC-7, ACC-9, SEAT-3, SEAT-5 | Decide the access of a student (membership, seat, licence, term) and of a teacher or admin (membership, licence, no seat) in one read. Return a decision that parses with `directoryAccessDecisionSchema`. Use the Bangkok day D. Apply the date bounds, the revoke instant, the licence status, the person status and the school status. Give `licence_inactive` to a licence with status `expired` even after its end day, and `licence_out_of_term` to an active licence whose dates exclude D, also for a teacher. Use one English seat for Primary, Reading, Storytime and Games. | Module `directory/index.js` not found. |
| `memberships.test.ts.draft` | ACC-5, MEM-1, MEM-2, MEM-5, MOD-6 | Scope the admin role by the membership of the active school. Let a live program row win over an all-programs row. Let a revoked or ended program row never block the all-programs row. Give ADMIN when TEACHER and ADMIN overlap at one specificity. Let a program `TEACHER` row win over an all-programs `ADMIN` row for that program, and give ADMIN for the other programs. Give each program of parallel `STUDENT` rows its own row. | Module `directory/index.js` not found. |
| `seats.test.ts.draft` | SEAT-1, SEAT-2, SEAT-3, SEAT-4, SEAT-5, REL-1, REL-2, LCK-1 | Assign a seat in one transaction under the person lock and the licence lock. Check in the order of SEAT-2. Return `already_held` for a repeat request. Leave one winner when two requests take the last seat. Copy school, subject and term from the licence. Refuse a holder that is not an active student of the school. Release with `released_at`, write an audit row, and change nothing on a second release. | Module `directory/index.js` not found. |
| `usernames.test.ts.draft` | USR-1, USR-2, USR-3, USR-4, USR-6, USR-7, USR-8, USR-9, USR-10, LCK-1, PRV-5 | Compute the canonical form (NFKC, trim, lower case). Refuse a collision with a `people` row or a claim of the same program or another program. Never block the owner of a claim. Write one audit row of ids only on a refusal: no username, canonical form, e-mail or name. Merge nothing. Refuse the prefixes in one constant. Skip Storytime. Apply the e-mail rule of USR-7 to a `person` claim only. Refuse an empty and a blank name with `username_empty` and a null `canonical`, and keep the order of USR-9. Store a `local` claim with its local id. Convert the `local` claim of the same owner in place and change nothing on a repeat. Take the claim lock before the first read. | Module `directory/index.js` not found. |
| `licence-writers.test.ts.draft` | REL-3, REL-4, SEAT-1, SEAT-7, SYN-1 | Refuse a licence whose days overlap a live licence of the same school and subject. Refuse a second licence of one school, subject and term. Ignore a cancelled licence in both checks. Refuse a seat count below the live seats. Take the licence lock. Release every unreleased seat of a cancelled licence in the same transaction, write one audit row for each seat, and delete no row. Let a new licence of the same school, subject and term key give a seat to the same person with no `seat_held`. Raise the version of the school and write one audit row for the licence in the same transaction. Let only `SYSTEM` write a licence. | Module `directory/licence-writers.js` not found. |
| `membership-writers.test.ts.draft` | REL-5, REL-6, MEM-5, MEM-6, SEAT-4 | Refuse two overlapping rows of one person, school, program and role, with both ends counted. Refuse a second live `STUDENT` school. Refuse a `STUDENT` row beside an overlapping `TEACHER` or `ADMIN` row, in any school, with `student_and_staff_overlap`. Accept parallel `STUDENT` rows of one school. Accept a `TEACHER` row beside an `ADMIN` row. Ignore a revoked row. End an all-programs row at the day before D and add the other programs from D. Release the seat of a subject only when no other live `STUDENT` row covers it: ending one English program row keeps the English seat, and ending the last one releases it. | Module `directory/membership-writers.js` not found. |
| `transfer.test.ts.draft` | MEM-3, CLS-1, SEAT-2, SEAT-4, SYN-1 | End the old rows at D minus 1, release the old seat before the new seat request, and start the new rows at D. Refuse a person who owns a class that is not archived. Fail the whole transfer when one seat request is refused. Raise the version of both schools and write one audit row in one transaction. | Module `directory/transfer.js` not found. |
| `school-area.test.ts.draft` | ACC-8, DSH-6 | Open the school area to a live `ADMIN` or `TEACHER` of that school. Need no licence and no seat. Ignore the program key of the row. Refuse a revoked row, an ended row, a student-only person and an inactive person or school. | Module `directory/index.js` not found. |
| `port.test.ts.draft` | SES-2, SES-3, SES-6, SES-7, SES-10, SES-13, SES-14, SES-16 | Implement every member of the auth `DirectoryPort`. Run `transaction` on one database transaction, and reject on a throw. Lock the person row `FOR UPDATE`. Store `id` and `token_hash` in `createSession` and return nothing. Set `closed_at` in `closeClassLogin` and change nothing on a second call. Read once in `validateSession`, write nothing, return the members of section 18.1, and give null for an unknown hash. Give null from `resolveStudentLogin` for each of the three methods when no row matches. Read and write a bucket row by `kind` and `identifier`. | Module `directory/port.js` not found. |
| `fixture-rows.test.ts` | CON-1, CON-3, CON-5, USR-2, USR-3, PRV-5 | Needs no module of track 2. It parses the fixture rows with the `*Row` contracts. It checks that each cited scenario exists, that its rule ids appear in `spec.md`, and that its labels name rows. It checks the student username rule. It proves that the default read excludes every scenario-only row, that an explicit read finds it, that each claim holds one owner and that no audit row holds a username key or a personal text. | None. It passes. |

Support files `fixtures/load-fixture.ts`, `fixtures/directory-db.ts` and `fixtures/student-username.ts` hold the loader and the builders.

## Fixture use

The loaders read `measure/tracks/directory_contract_20261207/fixtures/two-school-set.json` and `expected.json`.

- A row is found by its `fx-` label. The label is never a stored id (CON-3).
- A scenario is found by its id (`sc_20_code_only_session_class`). The loader joins the scenario of `two-school-set.json` with its entry in `expected.json` (`scenario_id`, `result`, `reason`).
- The label of each row that a test uses sits in one object, `LABELS`, in each loader.
- A boundary case changes a copy of a fixture row. The fixture is never edited.
- The default read (`rows`, `fx`) excludes the rows listed under `scenario_only_rows`. A conflict test of sc_40 to sc_43 names its rows and reads them with `scenarioRows`, `fxScenarioOnly` or `scenarioRow`. A guard test proves both reads.
- The collision test of sc_15 loads the claim of Reading only, and the attempt asks in Math. The same-program collision uses sc_49 and the attempt `fx-attempt-006`.

## Members of the auth port, as section 18.1 states them

The port is `DirectoryPort`. The adapter defines it in `packages/auth/src/account-adapter/port.ts`. The domain package implements it in `packages/domain/src/directory/port.ts` with `createDirectoryPort({ db })`. All members take one object.

| Member | Input | Output | Rules |
|---|---|---|---|
| `transaction`, `lockPerson` | `(run)`, `{ personId }` | the result of `run` (a throw rolls back); void (`FOR UPDATE` on the `people` row) | SES-3, SES-14, LCK-1 |
| `findLoginSubject` | `{ canonical }` | `{ person: DirectoryPersonRow, credentials: [{ provider, password_hash, temporary_password_issued_at }] }` or null | SES-10 |
| `adoptLegacyCredential`, `replaceCredential` | `{ personId, passwordHash }` | void | section 6.1 |
| `resolveSignIn` | `{ personId, program, now }` | `{ role, schools: [{ school_id, version }], activeSchoolId, access: DirectoryAccessDecision or null }` | ACC-5, MEM-2 |
| `resolveStudentLogin` | One of three objects. All hold `program` and `now`. `{ method: "picture_password", classCode, studentId, pictures }`, `{ method: "qr_card", token }`, `{ method: "class_code_name", classCode, studentId }`. `studentId` is the person id. | `{ person, classLogin: DirectoryClassLoginSessionSummary or null }` or null. `classLogin` is not null for `class_code_name`. | SES-10, SES-14 |
| `createSession` | `{ id, token_hash, person_id, expires_at, auth_strength, idle_timeout_seconds, origin_program, active_school_id, class_id, class_login_session_id, ip_address, user_agent }`. The adapter makes `id` as a random text. | void | SES-2, SES-14 |
| `closeClassLogin` | `{ classLoginSessionId, now }` | void. It sets `closed_at` to `now` where it is null. A second call changes nothing. | SES-14 |
| `countLiveSessions`, `deleteOtherSessions`, `deleteOldestSessions`, `deleteSessionByTokenHash`, `deleteSessionsByClassLogin`, `deleteExpiredSession` | `{ personId, now }`, `{ personId }`, `{ personId, keep }`, `{ tokenHash }`, `{ classLoginSessionId }`, `{ sessionId }` | a count, then void for each other member | SES-3, SES-4, SES-6, SES-14, SES-15 |
| `validateSession` | `{ tokenHash, program, now }` | `{ session: DirectorySessionSummary, person: DirectoryPersonSummary, role, liveMembershipForActiveSchool, access: DirectoryAccessDecision, schoolVersion, classLogin }` or null. One read, no write. | SES-7, SES-15 |
| `touchSession`, `setActiveSchool`, `getRateLimit`, `putRateLimit` | `{ sessionId, lastSeenAt }`, `{ sessionId, schoolId }`, `{ kind, identifier }`, `DirectoryLoginRateLimitRow` | void, void, the row or null, void | SES-15, ACC-5, SES-16 |

Transaction scope, as section 18.1 states it. Four adapter operations run inside `transaction`. `login` runs `lockPerson`, then `deleteOtherSessions` (student) or `countLiveSessions` with `deleteOldestSessions`, then `createSession`. `closeClassLogin` runs the port `closeClassLogin`, then `deleteSessionsByClassLogin`. `chooseSchool` runs `setActiveSchool` and the audit row. `session.delete` runs `deleteSessionByTokenHash`. `validateSession` runs in no transaction.

The adapter module also exports `SESSION_COOKIE_NAMES`, `resolveAccountStore`, `resolveSessionCookie`, `directoryPoolMax` and `AccountAdapterError` (with `statusCode` and `code`). A second module, `account-adapter/rate-limit.js`, exports `createLoginRateLimit({ db, now })` with `consume` and `recordFailure`. Both take `DirectoryRateLimitRequest` (`{ kind, key }`, a bare key). The adapter passes `kind` and `identifier` to the port (SES-16). `adapter.session` holds `create`, `validate`, `delete`, `chooseSchool` and `closeClassLogin({ classLoginSessionId })`.

The student sign-in of `adapter.login` sends `method` and the fields of `resolveStudentLogin` in place of `username` and `password`. It also sends `program`, `ip` and `userAgent`.

## Domain operations, as section 18.2 states them

All operations live in `packages/domain/src/directory/` and are exported by `index.ts`. The writers sit in `licence-writers.ts`, `membership-writers.ts` and `transfer.ts`. Every writer takes `{ db, actor, input }` and takes the locks of LCK-1.

| Operation | Who may call | Input contract | Output contract | Refusal reasons | Rules |
|---|---|---|---|---|---|
| `checkAccess` | the adapter | `DirectoryAccessRequest` | `DirectoryAccessDecision` | none; the decision holds the reason | ACC-1 to ACC-7, ACC-9 |
| `checkSchoolArea` | the console | `DirectorySchoolAreaRequest` | `DirectorySchoolAreaDecision` | `person_inactive`, `school_inactive`, `membership_missing`, `membership_ended`, `membership_revoked` | ACC-8 |
| `assignSeat` | school `ADMIN`, `SYSTEM` | `DirectorySeatRequest` | `DirectorySeatResult` or `DirectorySeatRefusal` | `person_not_a_student`, `licence_missing`, `licence_inactive`, `licence_out_of_term`, `seat_held`, `licence_full` | SEAT-1 to SEAT-5, REL-1, REL-2 |
| `releaseSeat` | school `ADMIN`, `SYSTEM` | `DirectorySeatReleaseRequest` | `DirectorySeatReleaseResult` or `DirectorySeatReleaseRefusal` | `seat_not_found` | SEAT-4 |
| `claimUsername` | school `ADMIN`, `SYSTEM`, the move | `DirectoryUsernameClaimRequest` | `DirectoryUsernameClaimResult` or `DirectoryUsernameClaimRefusal` | `username_empty`, `reserved_prefix`, `address_invalid`, `username_taken`, `email_in_use` | USR-1 to USR-10 |
| `createLicence` | `SYSTEM` | `DirectoryLicenceCreateRequest` | `DirectoryLicenceWriteResult` or `DirectoryLicenceRefusal` | `licence_term_exists`, `licence_overlap` | REL-3 |
| `changeLicence` | `SYSTEM` | `DirectoryLicenceChangeRequest` | the same | `licence_not_found`, `licence_overlap`, `seat_count_below_live_seats` | REL-3, REL-4 |
| `addMembership` | school `ADMIN`, `SYSTEM` | `DirectoryMembershipAddRequest` | `DirectoryMembershipAddResult` or `DirectoryMembershipAddRefusal` | `person_inactive`, `school_inactive`, `membership_overlap`, `student_in_two_schools`, `student_and_staff_overlap` | REL-5, REL-6, MEM-5 |
| `removeMembership` | school `ADMIN`, `SYSTEM` | `DirectoryMembershipRemoveRequest` | `DirectoryMembershipRemoveResult` or `DirectoryMembershipRemoveRefusal` | `membership_not_found`, `membership_not_live`, `program_not_in_membership` | MEM-6, SEAT-4 |
| `transferPerson` | `SYSTEM`, or `ADMIN` of both schools | `DirectoryTransferRequest` | `DirectoryTransferResult` or `DirectoryTransferRefusal` | the `addMembership` reasons, `membership_missing`, `owns_open_classes`, `seat_refused` (with the SEAT-2 refusal) | MEM-3, CLS-1 |

A failed permission check throws `DirectoryPermissionError` with the code `actor_not_allowed`. A refused rule returns a value with a reason from a closed list.

## Scripted reads

The domain drafts script the rows of each read query, in the order that the spec states. `createMockDb` cannot read a SQL predicate. The scripts are therefore a draft assumption. Track 2 confirms or changes each one and records the change in this file.

- `checkAccess`: one read. It returns one row with `person`, `school`, `memberships`, `licences` and `seats`. The function derives the states with the Bangkok day D.
- `checkSchoolArea`: three reads. They are the person, the school, then the memberships of the person in that school.
- `assignSeat`: four reads. They are the person with its memberships and the licences of the school and subject. The other two are the live seats of the person and of the licence. The first two take `FOR UPDATE`. The seats of the person are the unreleased ones, so a released seat never gives `seat_held`.
- `releaseSeat`: one read of the seat, then an update and an audit insert.
- `claimUsername`: one `db.execute` call for the claim lock, then three reads. The call holds an advisory lock in a transaction, and it runs before the first read. The reads are the `people` rows with the canonical form or the equal e-mail, the `username_claims` rows of every program, then the `program_id_map` rows that pair the local ids of those claims with a person. A conversion of the same owner is one update of the claim row. A Storytime claim and an empty name make no read.
- `createLicence`: one read of the licences of the school. The read holds every status, and the function ignores a cancelled row.
- `changeLicence`: three reads. They are the licence row (with the lock), the licences of the school, then the live seats of the licence. A cancel updates the licence, updates `released_at` of the live seats, and writes one audit row for each seat and one for the licence.
- `addMembership`: three reads. They are the person, the school, then the memberships of the person in every school.
- `removeMembership`: three reads. They are the membership row, the memberships of the person in the school, then the live seats of the person in the school. A removal writes one audit row for the membership and one for each released seat.
- `transferPerson`: five reads. They are the person and the live memberships of the old school. The other three are the live seats of the old school, the classes that the person owns, and the licences of the new school.
- `resolveStudentLogin` of the port, method `class_code_name`: two reads. They are the live class login of the class code, then the student of the class.

## Rule coverage

A rule is listed when a draft test carries its id in a test name or in the title of its group.

| Group | Rules | Files |
|---|---|---|
| Session and cookie | SES-1, SES-2, SES-3, SES-4, SES-5, SES-6, SES-7, SES-9, SES-10, SES-13, SES-14, SES-15, SES-16 | auth folder, `port.test.ts.draft` |
| Access | ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, ACC-7, ACC-8, ACC-9 | `access.test.ts.draft`, `memberships.test.ts.draft`, `school-area.test.ts.draft`, `session-lifecycle.test.ts.draft`, `rate-limit-and-audit.test.ts.draft` |
| Membership | MEM-1, MEM-2, MEM-3, MEM-5, MEM-6 | `memberships.test.ts.draft`, `membership-writers.test.ts.draft`, `transfer.test.ts.draft`, `rate-limit-and-audit.test.ts.draft` |
| Seats and relations | SEAT-1 to SEAT-5, SEAT-7, REL-1 to REL-6, LCK-1 | `seats.test.ts.draft`, `access.test.ts.draft`, `licence-writers.test.ts.draft`, `membership-writers.test.ts.draft`, `transfer.test.ts.draft`, `usernames.test.ts.draft` |
| Usernames | USR-1 to USR-4, USR-6 to USR-10, PRV-5 | `usernames.test.ts.draft`, `fixture-rows.test.ts`, `rate-limit-and-audit.test.ts.draft` |
| Classes and dashboard | CLS-1, DSH-6 | `transfer.test.ts.draft`, `school-area.test.ts.draft` |
| Local ids | MOD-6 | `session-lifecycle.test.ts.draft`, `memberships.test.ts.draft` |
| Sync and write | SYN-1 | `licence-writers.test.ts.draft`, `transfer.test.ts.draft` |
| Fixture | CON-3, CON-5 | `fixture-rows.test.ts` |

Rules with no draft test, and the reason:

- ACC-4 holds no behaviour in these ports. Accounts decides staff access.
- CON-1 belongs to task 1.2. Its test compares the keys of each `*Row` contract with the columns of its table. The guard file parses the rows only.
- SEAT-6 belongs to track 10. SEAT-7 (the copy of the seats of a new term) belongs to a staff function. The drafts test only the replacement licence of SEAT-7.
- SES-8, SES-11, SES-12 belong to tracks 7, 10 and 12.
- The class login lifetimes of SES-14 (6 hours, 7 days, until 17:00) live in the class login code. Track 9 moves it. The drafts test only how a session ends against the class login.
- USR-5 is a policy. No code path links accounts by name or e-mail.
- PRV-8 (`listSchoolPersons`, the membership read of the scope) belongs to track 3. Its test is `directory-scope.test.ts` and it reads the built SQL. Section 18 names no port member for it.
- The purge role of PRV-5 holds `DELETE` and nothing else on `directory_audit_events`. That is a SQL test of track 3.
- DSH-9 to DSH-13 belong to track 4. Section 18 names no member for `collectStudentDay` yet.
- SYN-4 to SYN-10, DSH-2, DSH-3, DSH-5, DSH-7, PRV-4 to PRV-10 and MOD-1 to MOD-5 belong to the later tracks.
- The sync operations of section 18.2 (`syncSchool`, `collectStudentDay`, `exportPerson`, `deletePerson`, `linkLocalRow`) come with the later tracks. Their contracts do not exist yet.

## Open problems in the spec, the contracts and the fixture

The Red role changes no spec, schema or contract file. The points below are open. Each names its rule id.

1. Q19, section 6.1: the spec names the error `DirectoryPermissionError` with the code `actor_not_allowed`. No package exports that class. The drafts assert the code and not the class.
2. LCK-1, USR-10: the spec says "claim lock, a transaction advisory lock" and does not say how the function takes it. The drafts assume one `db.execute` call before the first read, with SQL text that holds `advisory`. They assume three reads. Track 2 confirms both.
3. SES-16: the auth package has no dependency on the types package. The draft test of the key translation loads `rate-limit.ts` of the types package by its path at run time, because a static import breaks the `rootDir` of `tsc`. Track 2 adds the dependency and replaces the load.
4. SES-10, SES-15: section 18.1 does not say whether `now` of a port call is a `Date` or an ISO text. The contract of `resolveStudentLogin` types it as an ISO text. The drafts accept both for `resolveStudentLogin` and `closeClassLogin`. They expect a `Date` for `countLiveSessions` and `touchSession`.
5. SEAT-4, MEM-6, REL-4, SYN-1: the spec asks for "one audit row" for a removal and for each seat change. The drafts read it as one row for the membership or the licence and one row for each released seat. Track 2 confirms.
6. USR-1, USR-10: USR-1 says a claim of the owner never blocks the owner. USR-10 says a claim of another program refuses. The drafts let the same person claim a name in a second program (USR-1), and refuse another owner in any program. A decision is open for the same person in a second program.
7. REL-4, SEAT-4, REL-6, MEM-5, PRV-8, SYN-8: the fixture has no scenario for F-15 to F-18 (task 1.6). The drafts of F-15 to F-17 build their rows in memory from fixture rows. No draft exists for F-18, because it needs `listSchoolPersons`, and section 18 names no port member for it.

## Recorded Red failures

Track 2 fills this section. One row for each test: the test name, the rule id and the error of the stub run.

| Test | Rule id | Error |
|---|---|---|
| none yet | none yet | none yet |

## Handoff to track 2

1. `git mv` each `*.draft` file back to its name without `.draft` when the modules exist; run the drafts; they must fail for the missing modules before the stub exists and pass after.
2. Create the stub first. The files are `packages/auth/src/account-adapter/index.ts`, `rate-limit.ts`, `port.ts`, `packages/domain/src/directory/index.ts`, `port.ts`, `licence-writers.ts`, `membership-writers.ts` and `transfer.ts`. Each member throws `NotImplemented`.
3. Run both test commands. Record each failure in the section above. A failure for any other reason is a defect of the test or of the stub. Fix it first.
4. Confirm or change the scripted reads listed above, and the lock call of the claim. Record each change in this file in the same commit.
5. Add the types package to the dependencies of the auth package. Replace the run-time load in `rate-limit-and-audit.test.ts.draft` with an import.
6. Remove `// @ts-nocheck` from a file when its module exists.
7. Keep `fixture-rows.test.ts`. It guards the loaders, the cited scenarios, the scenario-only rows and the student username rule.
8. Add the tests for the rules with no draft test, once the writers have their contracts.
9. Do not merge these tests to master before track 2 turns them green.
