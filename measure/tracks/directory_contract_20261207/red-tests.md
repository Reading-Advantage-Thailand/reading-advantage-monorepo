# Red tests: the auth adapter and the directory port (track 2)

Status: DRAFT. The files are drafts. They are not proof of Red.

Revision round 1. Spec section 6.1 splits the ports. The auth adapter keeps login, session, rate limit and audit. The directory port keeps access, seats and usernames.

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

Result today: both commands exit with status 1. Every draft file fails to load with `Cannot find module`. The one exception is `fixture-rows.test.ts`. It needs no module of track 2 and it passes.

The domain suite imports `@reading-advantage/types/directory`. That path resolves to the built `dist` of the types package. Run `pnpm --filter @reading-advantage/types build` first in a fresh checkout. The `dist` folder is not tracked.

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
| `session-lifecycle.test.ts` | SES-2, SES-3, SES-4, SES-6, SES-7, SES-15, ACC-5 | Return a 32-byte hex token. Store only its SHA-256 hash. Apply the student rules to every program: 30 minutes idle, end at 17:00 Bangkok, next day from 17:00:00, one device. Give teachers and admins 7 days with no idle limit. Cap live sessions at 10 and end the oldest. Create a session in one transaction under a person lock for every role. Set the cookie `Expires` to `expires_at`. Honour the session end, idle and last-seen boundaries. Read once for each request. Fail closed. Take the school from the session and never from a parameter. Ask for a school choice when no live membership remains. | Module `account-adapter/index.js` not found. |
| `code-only-sessions.test.ts` | SES-5, SES-10, SES-14, SES-3, ACC-5 | Make a `code_only` session from a class code and name. Fill `class_id`, `class_login_session_id` and `origin_program`. Keep picture and QR sign-in `full`. End at the first of the student end, the class login `expires_at` and its `closed_at`. Open a page only when the page allows code-only, names the same class and runs in the same program. Never gain strength. Delete the sessions of a class login in the same transaction as its close. Never revive a session after a restart. | Module `account-adapter/index.js` not found. |
| `rate-limit-and-audit.test.ts` | SES-13, SES-16, SES-9, SES-10, MEM-1, ACC-3 | Expose the six calls and `adapter.session`. Check the username bucket and the IP bucket as two buckets before the password. Refuse with 429. Count a failure in both buckets. Return 503 on a database error and count no failure. Hold the bucket rule: 5 and 30 in 15 minutes, refuse at the maximum below the window. Write audit rows with no token, hash or password. Answer 403 `PASSWORD_CHANGE_REQUIRED` for a temporary password. Adopt a legacy hash on the first good sign-in. Verify the current password before a change. Map a refused access decision to 403. | Modules `account-adapter/index.js` and `account-adapter/rate-limit.js` not found. |

Support files `fixtures/load-fixture.ts` and `fixtures/make-adapter.ts` hold the loader and the builders. The second file imports the missing module, so it fails to load too.

## Test files: directory port

The folder is `packages/domain/src/directory/__tests__/`. The tests use `createMockDb` of `packages/domain/src/__tests__/mock-db.ts`.

| File | Rule ids | What the port must do | Failing reason today |
|---|---|---|---|
| `access.test.ts` | ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, ACC-7, SEAT-3, SEAT-5 | Decide the access of a student (membership, seat, licence, term) and of a teacher or admin (membership, licence, no seat) in one read. Return a decision that parses with `directoryAccessDecisionSchema`. Use the Bangkok day D. Apply the date bounds, the revoke instant, the licence status, the person status and the school status. Use one English seat for Primary, Reading, Storytime and Games. | Module `directory/index.js` not found. |
| `memberships.test.ts` | MEM-1, MEM-2, MEM-5, ACC-5 | Scope the admin role by the membership of the active school. Let a live program row win over an all-programs row. Let a revoked or ended program row never block the all-programs row. Give ADMIN when TEACHER and ADMIN overlap at one specificity. Let a program row of one role win over an all-programs row of another role. | Module `directory/index.js` not found. |
| `seats.test.ts` | SEAT-1, SEAT-2, SEAT-3, SEAT-4, REL-1, REL-2, LCK-1 | Assign a seat in one transaction under the person lock and the licence lock. Check in the order of SEAT-2. Return `already_held` for a repeat request. Leave one winner when two requests take the last seat. Copy school, subject and term from the licence. Refuse a holder that is not an active student of the school. Release with `released_at`, write an audit row, and change nothing on a second release. | Module `directory/index.js` not found. |
| `usernames.test.ts` | USR-1, USR-2, USR-3, USR-4, USR-6, USR-7, USR-8 | Compute the canonical form (NFKC, trim, lower case). Refuse a collision with a `people` row or a claim of any program. Write an audit row on a refusal. Merge nothing. Refuse the prefixes in one constant. Skip Storytime. Apply the e-mail rule of USR-7. Store a `local` claim with its local id. | Module `directory/index.js` not found. |
| `port.test.ts` | SES-2, SES-3, SES-7, SES-13, SES-14, SES-16 | Implement every member of the auth `DirectoryPort`. Read once in `validateSession` and write nothing. Fail by rejecting. Store `token_hash` and no raw token. Delete the other sessions. Delete the sessions of a class login. Write a bucket row. | Module `directory/port.js` not found. |
| `fixture-rows.test.ts` | CON-1, CON-3 | Needs no module of track 2. It parses the fixture rows with the `*Row` contracts. It checks that each cited scenario exists, that its rule ids appear in `spec.md`, and that its labels name rows. | None. It passes. |

Support files `fixtures/load-fixture.ts` and `fixtures/directory-db.ts` hold the loader and the builders.

## Fixture use

The loaders read `measure/tracks/directory_contract_20261207/fixtures/two-school-set.json` and `expected.json`.

- A row is found by its `fx-` label. The label is never a stored id (CON-3).
- A scenario is found by its id (`sc_20_code_only_session_class`). The loader joins the scenario of `two-school-set.json` with its entry in `expected.json` (`scenario_id`, `result`, `reason`).
- The label of each row that a test uses sits in one object, `LABELS`, in each loader.
- A boundary case changes a copy of a fixture row. The fixture is never edited.

## Members of each port, as the spec states them

Section 6.1 of `spec.md` states these shapes. All take one object.

| Module | Member | Shape | Rules |
|---|---|---|---|
| `packages/domain/src/directory/` | `checkAccess` | `({ db, input: DirectoryAccessInput }) => DirectoryAccessDecision` | ACC-1, ACC-2 |
| same | `assignSeat` | `({ db, actor, input: DirectorySeatRequest }) => DirectorySeatResult` or `DirectorySeatRefusal` | SEAT-2 |
| same | `releaseSeat` | `({ db, actor, input: DirectorySeatReleaseRequest }) => void` | SEAT-4 |
| same | `claimUsername` | `({ db, actor, input: { username, kind, program, school_id } }) => { canonical }` or a refusal | USR-1, USR-2 |
| same | `syncSchool`, `transferStudent`, `collectStudentDay`, `exportPerson`, `deletePerson` | One object each | SYN-4, MEM-3, DSH-2, PRV-6 |
| `packages/auth/src/account-adapter/` | `createAccountAdapter` | `(deps: { store, production, db: DirectoryPort, audit, rateLimit, now? }) => AccountAdapter` | SES-9 |
| same | `login` | `({ username, password, program, ip, userAgent }) => LoginResult` | SES-10, SES-16 |
| same | `logout` | `({ token, program }) => LogoutResult` (returns the cookie clear) | SES-6 |
| same | `getCurrentUser`, `requireUser` | `({ token, program, page?, ip?, userAgent? }) => CurrentUser or null` (`requireUser` throws) | SES-7, SES-14 |
| same | `requireRole` | The same plus `roles` | MEM-1 |
| same | `changePassword` | `({ token, program, currentPassword, newPassword }) => void` | SES-13 |
| same | session create, validate, delete; rate limit; audit | `adapter.session.*`, `deps.rateLimit.consume`, `deps.audit.record` | SES-2 to SES-4, SES-16 |

The adapter never exports the four domain operations. The old draft files `access-and-seats.test.ts` and `username-claims.test.ts` called them through the adapter. This round moved those tests to the domain folder and removed the old files.

## Members that the drafts use and the spec does not state

The spec names the port `DirectoryPort` and does not list its members. The drafts use the members below. Track 2 confirms or changes each one and records the change here.

| Member | Draft call shape | Used for |
|---|---|---|
| `transaction` | `(run) => result` | Atomic creation, close of a class login |
| `lockPerson` | `({ personId })` | Person lock (SES-3, LCK-1) |
| `findLoginSubject` | `({ canonical }) => { person, credentials[] }` or null | Password sign-in; credential rows hold `provider`, `password_hash`, `temporary_password_issued_at` |
| `adoptLegacyCredential`, `replaceCredential` | `({ personId, passwordHash })` | Legacy adoption, password change |
| `resolveSignIn` | `({ personId, program, now }) => { role, schools[], activeSchoolId, access }` | Role, live schools, active school (ACC-5) |
| `resolveStudentLogin` | `({ method, program, now, ... }) => { person, classLogin } or null` | Class code and name, picture, QR card |
| `createSession` | `(row)` with `token_hash`, `person_id`, `expires_at`, `auth_strength`, `idle_timeout_seconds`, `origin_program`, `active_school_id`, `class_id`, `class_login_session_id`, `ip_address`, `user_agent` | SES-2, SES-14 |
| `countLiveSessions`, `deleteOtherSessions`, `deleteOldestSessions` | `({ personId, now })`, `({ personId })`, `({ personId, keep })` | SES-3, SES-4 |
| `deleteSessionByTokenHash`, `deleteSessionsByClassLogin`, `deleteExpiredSession` | `({ tokenHash })`, `({ classLoginSessionId })`, `({ sessionId })` | SES-6, SES-14, SES-15 |
| `validateSession` | `({ tokenHash, program, now }) => { session, person, role, liveMembershipForActiveSchool, access, schoolVersion, classLogin }` or null | The one read of SES-7. `session` is the summary of `summaries.ts`. |
| `touchSession` | `({ sessionId, lastSeenAt })` | Throttled `last_seen_at` write |
| `setActiveSchool` | `({ sessionId, schoolId })` | ACC-5 choice |
| `getRateLimit`, `putRateLimit` | `({ kind, identifier })`, `(row)` | `login_rate_limits` (SES-16) |

The adapter module also exports `SESSION_COOKIE_NAMES`, `resolveAccountStore`, `resolveSessionCookie`, `directoryPoolMax` and `AccountAdapterError` (with `statusCode` and `code`). A second module, `account-adapter/rate-limit.js`, exports `createLoginRateLimit({ db, now })` with `consume` and `recordFailure`. The drafts use `consume` as the check before the password and `recordFailure` as the count. `adapter.session` also holds `chooseSchool` and `closeClassLogin`. The directory module exports `RESERVED_USERNAME_PREFIXES`. The file `directory/port.js` exports `createDirectoryPort({ db })`.

The domain drafts script the rows of each read query, in the order that the spec states. `createMockDb` cannot read a SQL predicate. The scripts are therefore a draft assumption.

- `checkAccess`: one read. It returns one row with `person`, `school`, `memberships`, `licences` and `seats`. The function derives the states with the Bangkok day D.
- `assignSeat`: four reads. They are the person with its memberships, the licences of the school, subject and term, the live seats of the person for the subject and term, and the live seats of the licence. The first two take `FOR UPDATE`.
- `releaseSeat`: one read of the seat, then an update and an audit insert.
- `claimUsername`: two reads. They are the `people` rows with the canonical form, then the `username_claims` rows of every program.

## Rule coverage

A rule is listed when a draft test carries its id in a test name.

| Group | Rules | Files |
|---|---|---|
| Session and cookie | SES-1, SES-2, SES-3, SES-4, SES-5, SES-6, SES-7, SES-9, SES-10, SES-13, SES-14, SES-15, SES-16 | auth folder |
| Access | ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, ACC-7 | `access.test.ts`, `memberships.test.ts`, `session-lifecycle.test.ts` |
| Membership | MEM-1, MEM-2, MEM-5 | `memberships.test.ts`, `rate-limit-and-audit.test.ts` |
| Seats and relations | SEAT-1 to SEAT-5, REL-1, REL-2, LCK-1 | `seats.test.ts`, `access.test.ts` |
| Usernames | USR-1 to USR-4, USR-6 to USR-8 | `usernames.test.ts` |

Rules with no draft test, and the reason:

- ACC-4 holds no behaviour in these ports. Accounts decides staff access.
- ACC-8 (console school area) has no operation in section 6.1. The console tracks carry it.
- REL-3, REL-5, REL-6 and MEM-3, MEM-6 need a licence writer, a membership writer or `transferStudent`. Section 6.1 names no signature for the writers. The SQL constraints are in `packages/db/src/directory/__tests__/directory-constraints.test.ts`. The fixture scenarios sc_40 to sc_43 wait for those writers.
- REL-4 needs a licence writer for the same reason.
- SEAT-4 (ending a `STUDENT` membership releases the seats) needs the membership writer. SEAT-6 and SEAT-7 belong to tracks 10 and a staff function.
- SES-8, SES-11, SES-12 belong to tracks 7, 10 and 12.
- The class login lifetimes of SES-14 (6 hours, 7 days, until 17:00) live in the class login code. Track 9 moves it. The drafts test only how a session ends against the class login.
- USR-5 is a policy. No code path links accounts by name or e-mail.

## Problems in the spec, the contracts and the fixture

The Red role changes no spec, schema or contract file. These points need a decision.

1. Section 6.1 does not list the members of `DirectoryPort`. The drafts propose the list above.
2. `DirectoryAccessInput` in `access.ts` holds states that are already derived (membership, seat, licence, term). `checkAccess({ db, input })` then has nothing to read. The drafts pass `{ person_id, school_id, program, evaluated_at }` and expect the function to derive the states. A request contract is missing.
3. Section 6.1 names `DirectorySeatReleaseRequest`. No such contract exists in `packages/types/src/directory/`. The drafts pass `{ seat_id }`.
4. The `claimUsername` input has no name and no e-mail. Scenario sc_30 (F-7) refuses a new account that has the name and e-mail of a person. The drafts hold this as `it.todo`. The input field `kind` is `student` or `teacher` in USR-3 and USR-7 and `person` or `local` in the contract. The drafts use `person` and `local`, and they detect an e-mail address by the `@` sign. A `local` claim also needs `local_id`.
5. `DIRECTORY_ACCESS_REASONS` has no reason for an inactive person or school (ACC-1 (1)). `DirectoryStaffAccessInput` has no term field, so ACC-2 (3) has no date check. The drafts assert only `allowed: false` for those cases.
6. The spec names `deps.rateLimit.consume` only. A failure count needs a second call, or `consume` must count each attempt. The drafts use `consume` and `recordFailure`.
7. USR-3 says the fixture follows the student username shape. The words of `fixturefox42` are not in the lists of `student-usernames.ts`. `isStudentUsername` rejects them. The draft checks letters and two digits from 10 to 99 without 69 and 88.
8. The fixture memberships `fx-mem-a1-conflict`, `fx-mem-a1-teacher-conflict` and `fx-mem-b5-overlap` break REL-5 and REL-6 on purpose. They belong to persons that the good-path scenarios also use (sc_05, sc_14). A naive load gives person `fx-person-a-1` a TEACHER row and a second school. The access drafts leave those rows out.
9. The fixture licence `fx-lic-b-math-1` has the status `expired`. Scenario sc_05 expects the reason `licence_out_of_term`. The decision function gives `licence_inactive` for that status. The draft asserts only a refusal.

## Recorded Red failures

Track 2 fills this section. One row for each test: the test name, the rule id and the error of the stub run.

| Test | Rule id | Error |
|---|---|---|
| none yet | none yet | none yet |

## Handoff to track 2

1. Create the stub first. The files are `packages/auth/src/account-adapter/index.ts`, `rate-limit.ts`, `port.ts`, `packages/domain/src/directory/index.ts` and `port.ts`. Each member throws `NotImplemented`.
2. Run both commands. Record each failure in the section above. A failure for any other reason is a defect of the test or of the stub. Fix it first.
3. Confirm or change the members and the scripted reads listed above. Record each change in this file in the same commit.
4. Remove `// @ts-nocheck` from a file when its module exists.
5. Keep `fixture-rows.test.ts`. It guards the loaders and the cited scenarios.
6. Add the tests for the rules with no draft test, once the writers have signatures.
7. Do not merge these tests to master before track 2 turns them green.
