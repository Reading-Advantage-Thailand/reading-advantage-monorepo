# Test strategy — Company accounts in the customer apps

Track: `company_accounts_customer_apps_20261228`. [Spec](./spec.md) and [plan](./plan.md) reviewed at `253e6b1dc`.
Phase 2 is planned in full. Phases 3 and 4 are outlines. Phases 5 and 6 need a strategy before their build.

## 1. Risk and review gates

| Phase | Risk | Security review | Adversarial testing | UX/API review | Browser review |
|---|---|---|---|---|---|
| 2 Shared package, Accounts | critical | required | required | API only | not needed |
| 3 Reading | high | required | required | required | one pass of the sign-in page |
| 4 Second factor | critical | required | required | required | required |

- A model of another family does each security review before each deploy. The owner requires this in each lane.
- The other marks count in lane full only.
- A merge to `master` starts a deploy with no traffic. Therefore the review passes before the merge.
- The report names the commit. A later commit needs a new review.
- No open Critical or High finding can remain. A fix gets a new test.
- Phase 2 is critical for three reasons. It gives top roles, handles bearer tokens, and changes the session code of all apps.

The security review of Phase 2 also checks these items:

- The derived roles of all apps, including Accounting `OWNER`.
- No route gives a staff row a password sign-in (rename, password set, password reset).
- No log, error, or audit event holds a token, a code, or a client secret.
- A sign-out during an open introspection does not put the token back into the cache.
- Code that expects a `sessions` row for `session.id` works with a company session.

## 2. Start of the build

The track folder is on the travel branch. It is not on `origin/master`.

1. Commit this strategy.
2. Create the worktree for `feat/company-signin-20261228` from `origin/master` (`08f691c2b`).
3. Copy this track folder to that branch in one `chore(measure)` commit.
4. Add `"@electric-sql/pglite": "catalog:"` to the `devDependencies` of `packages/auth`. Commit it with the lockfile.
5. Capture the immutable `phase_base_sha` for Phase 2: the head of that branch after step 4.
6. Create a detached base worktree at `08f691c2b` for the Cloud Build comparison.

Step 4 comes before the capture, because the Red gate refuses a manifest change.
Mark a task `[~]` before the first change outside `measure/`.

## 3. Laptop rules

```sh
export HEAVY_MAX_LOAD=14 SLOT_MAX_LOAD=14
J="$HOME/Desktop/advantage-pr/scripts/jobs"
"$J/slot" wait --role "$ROLE" --session "$SESSION_ID"   # once for each role
HR="$J/heavy-run.sh"
# once in a new worktree
"$HR" pnpm install --frozen-lockfile
"$HR" pnpm --filter 'accounts^...' --filter '@reading-advantage/api^...' build
"$HR" pnpm --filter @reading-advantage/auth build
```

- Run 1 to 5 named test files with `--maxWorkers=1` through `$HR`.
- Exit code 75 is a load hold. It is not a test result. Run the command again.
- After a source change in `db` or `auth`, build that package again. A dependent package reads `dist`.
- Use an in-process database (PGlite) or a fake. Do not start a database server.
- The dependency build above is the only build on the laptop.

## 4. Phase 2: cases and Red commands

Each refusal case starts from an accepted fixture and changes one value.
The test first proves that the accepted fixture passes. A refusal that passes before the code exists proves nothing.

Run one task with: `"$HR" pnpm --filter <package> exec vitest run --maxWorkers=1 <files>`.

### 2.1 Derived roles (`@reading-advantage/backend`)

Files: `src/modules/company-identity/__tests__/derived-roles.test.ts` and `postgres-repository.test.ts`.

Fixture: PGlite with `packages/db/company-identity/drizzle/*.sql` in name order.
Replace `--> statement-breakpoint` with a new line. The four current files load (checked 2026-12-28).
A small adapter turns the `postgres` template tag into a `$n` query. It throws on a nested SQL value.
The SQL cases call the real repository. Then Red fails on values, not on a missing module.
A fake `sql` function cannot prove this task.

| Case | The test fails when |
|---|---|
| Administrator, no assignment: `reading` and `primary` give `["SYSTEM"]` | the list differs |
| `marketing` and `codecamp` give `["ADMIN"]`, `sales` gives `["SALES_ADMIN"]`, `accounting` gives `["OWNER"]` | a list differs |
| Employee, no assignment, gives `[]` | the code does not check `COMPANY_ADMIN` |
| `COMPANY_ADMIN` of another organization or another membership gives `[]` | the query does not bind both |
| Removed `COMPANY_ADMIN` gives `[]` on the next call | the result is stored or cached |
| Assigned role equal to the derived role appears one time | the list has a duplicate |
| Definition that is not `ACTIVE`, or an application with no entry, gives `[]` | the code adds a role |
| The calls write no row to `company_application_role_assignments` | the row count changes |
| The employee record `appRoles` holds assigned roles only | a derived role can reach a console save |
| `introspectApplicationSession` on a seeded session returns the derived role | introspection uses another query |

### 2.2 Registration (`accounts`)

Files: `lib/server/application-catalogue.test.ts`, `scripts/bootstrap-contract.test.ts`, `scripts/production-readiness.test.ts`.

| Case | The test fails when |
|---|---|
| `reading` and `primary` have exactly the roles `["SYSTEM"]` | a role differs or an app is absent |
| The contract refuses an absent Reading secret | the secret is optional |
| The contract refuses each other redirect URI (scheme, host, path, final `/`) | the match is not exact |
| `cloudbuild-traffic.yaml` names `READING_COMPANY_AUTH_OIDC_CLIENT_SECRET` | the name is absent |

`packages/db/src/company-identity/__tests__/bootstrap.integration.test.ts` asserts the current application and role lists.
Green updates both lists. Its two-run check covers the plan accept line. It needs real PostgreSQL.
The laptop and Cloud Build cannot prove it. The pull request checks can.

### 2.3 Staff row and link (`@reading-advantage/auth`)

File: `src/company-identity/__tests__/staff.test.ts`.
Fixture: PGlite with `pgcrypto` and all `packages/db/drizzle/*.sql`. Keep the helper under `__tests__/`.

| Case | The test fails when |
|---|---|
| The first call writes one user, one principal, one audit event; the second writes nothing | a count differs |
| The row has the exact `id` and `staff-` names, and an empty email, password, and school | a value differs |
| A trigger makes the audit insert fail: no user and no principal remain | the writes are not in one transaction |
| A local user with the same email stays unchanged and unlinked | the code matches by email |
| No role marks the principal `REVOKED`; a returned role restores it; `users` does not change | a state or a field differs |
| An existing ID or username with no principal stops with an error | the code takes over the row |
| Link accepts a `SYSTEM` row with no school and no licence | a right row is refused |
| Link refuses each other role (`it.each` on the role enum), a school, and a licence | the code uses a deny list |
| Link refuses a second link from each side | a second principal appears |
| Link changes no `users` field and writes one audit event | the row differs or the count differs |

### 2.4 Company session (`@reading-advantage/auth`)

File: `src/company-identity/__tests__/company-session.test.ts`. Use a fake `fetch` for Accounts and fake timers.

| Case | The test fails when |
|---|---|
| A local token makes zero requests and keeps its result, with no company environment | the old path changes |
| A valid `co.` token has `companyStaff: true`, the mapped role, and the principal's local ID (also a linked row) | a value differs |
| Second check at 59 999 ms uses the cache; a check at 60 001 ms sends a request | the limit differs |
| An `expiresAt` 10 s ahead gives `null` after 11 s | the cache outlives the token |
| Removed role gives `null` after 60 s | the session stays |
| Wrong issuer, audience, organization, or role (also `SYSTEM_VIEWER`) gives `null` | a match is absent or partial |
| `active: false`, HTTP 500, bad JSON, or a thrown `fetch` gives `null` | an error gives a session |
| A `fetch` that never answers gives `null` within a fixed time limit | the request has no timeout |
| After one failed discovery request, the next check sends a new one | the client keeps the failed result |
| No entry, no configuration, or a partial configuration gives `null` with no error | the call throws or passes |
| A `sessions` row with the hash of a refused `co.` token still gives `null` | the code falls back to the database |
| 1 000 entries: read entry 1, add entry 1 001, then entry 1 needs a request | the cache is not first in, first out |
| `deleteSession` sends the sign-out and drops the entry | the next check uses the cache |
| `deleteSession` resolves when the sign-out throws or returns an error | the cookie removal in `handleLogout` stops |
| Import of `company-identity/index.js` with no `DATABASE_URL` resolves with no request | the export has a side effect |

The timeout and discovery cases can need a change in `client.ts`.

### 2.5 Handlers (`@reading-advantage/auth`)

File: `src/company-identity/__tests__/handlers.test.ts`. Use real `Request` and `Response` objects.

| Case | The test fails when |
|---|---|
| Both cookies have each attribute of the plan, in development and production | an attribute differs or `Domain` exists |
| `Expires` equals the `expiresAt` of the token exchange | a fixed lifetime is used |
| Wrong state, absent or changed transaction cookie, or failed exchange: no session cookie, error redirect | a cookie appears |
| No role or wrong organization: no session cookie, no user row, no principal | the code writes before the check |
| A failed staff row write gives no session cookie | the cookie comes first |
| Each `callback` response removes the transaction cookie | the cookie remains |
| Return paths `https://x.example`, `//x.example`, `/\x.example` are refused | `Location` leaves the origin |
| No configuration: `start` gives 404 and `callback` sets no cookie | a request or a cookie appears |

### 2.6 Password refusal (`@reading-advantage/api`)

File: `src/__tests__/login-company-staff.test.ts`, with the setup of `login-real-password.test.ts`.

| Case | The test fails when |
|---|---|
| `staff-` and `Staff-` usernames with a right password get 401, no cookie, no session | a session appears |
| An email identifier that finds a `staff-` row gets 401 | the code checks the input only |
| With `temporaryPasswordChange`, the answer is 401, not 403 | the refusal comes too late |
| The body equals the body for a wrong password | the answer shows the account type |
| The username `staffan` still signs in | the filter is too broad |

### 2.6a Upload exclusion (artifact check)

Before the change, the plan command prints `1`. After it, it prints `0`.
Save the output of `gcloud meta list-files-for-upload . | sort` before the change.
The check fails when another name leaves or enters that list.

## 5. Phase 2 gate commands

Set each variable to the full block. Run it from the root of the Accounts worktree.

### `RED_TEST_COMMAND`

It exits non-zero only when each group fails.

```sh
export HEAVY_MAX_LOAD=14; HR="$HOME/Desktop/advantage-pr/scripts/jobs/heavy-run.sh"
test -d node_modules && test -d packages/db/dist && test -d packages/auth/dist || exit 0
t() { p=$1; shift; "$HR" pnpm --filter "$p" exec vitest run --maxWorkers=1 "$@"; }
red() { "$@"; s=$?; [ "$s" -eq 75 ] && exit 0; [ "$s" -ne 0 ]; }
A=src/company-identity/__tests__
red t @reading-advantage/backend src/modules/company-identity/__tests__/derived-roles.test.ts &&
red t accounts lib/server/application-catalogue.test.ts scripts/bootstrap-contract.test.ts scripts/production-readiness.test.ts &&
red t @reading-advantage/auth $A/staff.test.ts &&
red t @reading-advantage/auth $A/company-session.test.ts &&
red t @reading-advantage/auth $A/handlers.test.ts &&
red t @reading-advantage/api src/__tests__/login-company-staff.test.ts &&
exit 1
exit 0
```

The Red result quotes a failed value for 2.1, 2.2, 2.4, and 2.6.
For 2.3 and 2.5, it can quote a missing module that the task creates. Other errors are not Red.

### `GREEN_TEST_COMMAND`

```sh
set -e
export HEAVY_MAX_LOAD=14; HR="$HOME/Desktop/advantage-pr/scripts/jobs/heavy-run.sh"
t() { p=$1; shift; "$HR" pnpm --filter "$p" exec vitest run --maxWorkers=1 "$@"; }
"$HR" pnpm --filter @reading-advantage/db build
"$HR" pnpm --filter @reading-advantage/auth build
A=src/company-identity/__tests__; S=src/__tests__; B=src/modules/company-identity/__tests__
t @reading-advantage/auth $A/staff.test.ts $A/company-session.test.ts $A/handlers.test.ts $A/client.test.ts $A/cookies.test.ts
t @reading-advantage/auth $A/environment-contracts.test.ts $S/session.test.ts $S/auth-security-phase1-session-contracts.test.ts $S/session-student-policy.test.ts $S/session-auth-strength.test.ts
t @reading-advantage/auth $S/server.test.ts $S/barrel-import-timeout.test.ts
t @reading-advantage/backend $B/derived-roles.test.ts $B/postgres-repository.test.ts $B/service.test.ts $B/protocol.test.ts $B/protocol-safety.red.test.ts
t accounts lib/server/application-catalogue.test.ts scripts/bootstrap-contract.test.ts scripts/production-readiness.test.ts scripts/product-role-rejection.test.ts app/accounts-console.test.tsx
t accounts scripts/dev-local-product-access.test.ts
t @reading-advantage/api $S/login-company-staff.test.ts $S/login-real-password.test.ts $S/login-canonical-key.test.ts $S/login-legacy-password.test.ts $S/login-student-session-policy.test.ts
t @reading-advantage/api $S/temporary-password.test.ts $S/reset-password.test.ts
```

Green covers Tasks 2.1 to 2.6a. Tasks 2.7 to 2.9 can stay open at Green.
If the gate script refuses open tasks, record that result. Do not mark a task `[x]` without a result.

### `PROJECT_LINT`

No new lint error compared with the base can remain.

```sh
set -e
export HEAVY_MAX_LOAD=14; HR="$HOME/Desktop/advantage-pr/scripts/jobs/heavy-run.sh"
"$HR" pnpm --filter @reading-advantage/auth exec eslint src/company-identity src/session.ts
"$HR" pnpm --filter @reading-advantage/backend exec eslint src/modules/company-identity/derived-roles.ts src/modules/company-identity/postgres-repository.ts
"$HR" pnpm --filter @reading-advantage/db exec eslint src/company-identity/bootstrap.ts
"$HR" pnpm --filter @reading-advantage/api exec eslint src/routes/auth/login.ts
"$HR" pnpm --filter accounts exec eslint lib/server/application-catalogue.ts scripts/bootstrap-contract.ts
```

### `PROJECT_CHECKS` (Cloud Build: type check, tests, build)

Task 2.7 creates `scripts/ci/cloudbuild-check.yaml`. The check needs these two settings:

- `pnpm turbo run check-types test build --continue $_FILTERS`
- `NO_COLOR=1` and `FORCE_COLOR=0`

Set `BASE_WT` to the base worktree.

```sh
L=/tmp/opencode/company-check; mkdir -p "$L"; rm -f "$L"/*.log "$L"/*.sig
: "${BASE_WT:?}"; CFG="$PWD/scripts/ci/cloudbuild-check.yaml"
F='--filter=@reading-advantage/auth --filter=@reading-advantage/backend --filter=@reading-advantage/db --filter=@reading-advantage/api --filter=accounts'
test -z "$(git status --porcelain)" || exit 3
for side in base head; do
  dir=$PWD; [ "$side" = base ] && dir=$BASE_WT
  (cd "$dir" && gcloud builds submit --project=reading-advantage --config="$CFG" --substitutions=_FILTERS="$F" .) >"$L/$side.log" 2>&1
  grep -q 'Tasks: .*successful' "$L/$side.log" || exit 2
  { grep -ahoE 'FAIL +[^ ].*|● .*|[^ ]+\([0-9]+,[0-9]+\): error TS[0-9]+:.*' "$L/$side.log"
    sed -n 's/.*Failed: *//p' "$L/$side.log" | tr ',' '\n'
  } | sed -E 's/\([0-9]+,[0-9]+\)//; s/ +[0-9.]+ ?m?s$//; s/^ +//' | LC_ALL=C sort -u >"$L/$side.sig"
done
new=$(LC_ALL=C comm -13 "$L/base.sig" "$L/head.sig"); printf '%s\n' "$new"; test -z "$new"
```

A package task that did not run in the head build makes the verdict incomplete.
The log must list the five packages in scope.

### `PROJECT_TESTS` (the new tests ran in Cloud Build)

```sh
H=/tmp/opencode/company-check/head.log
for f in \
  src/modules/company-identity/__tests__/derived-roles.test.ts \
  src/company-identity/__tests__/staff.test.ts \
  src/company-identity/__tests__/company-session.test.ts \
  src/company-identity/__tests__/handlers.test.ts \
  src/__tests__/login-company-staff.test.ts \
  lib/server/application-catalogue.test.ts \
  scripts/bootstrap-contract.test.ts
do
  grep -F "$f (" "$H" | grep -qE '✓ .*\([0-9]+ tests?\)' || { echo "no full pass: $f"; exit 1; }
done
```

If the reporter line has another form, correct the pattern. A skipped test must still fail this check.

### Evidence

Record the verdict and the commit under Task 2.7 in `plan.md`.
Keep build IDs, logs, and review reports in the private handoff folder.

### Closeout gate

1. `PROJECT_CHECKS` and `PROJECT_TESTS` pass on the release commit.
2. The pull request checks to `master` pass. `bootstrap.integration.test.ts` shows as passed, not skipped.
3. The security review passes for the release commit.
4. Task 2.9: record the serving revision before the traffic move. Check the private release gates.
5. Task 2.9: after the move, the discovery document returns 200 and one existing company app signs in.

Until Phase 3 runs live, report the derived roles as "built, not proven".

## 6. Guardrails and changed contracts (Phase 2)

- Keep the derivation rule in `derived-roles.ts`. The repository calls it.
- Keep the sign-in logic in `packages/auth/src/company-identity`. An app only calls it.
- `staff.ts` and `company-session.ts` take the database as a parameter. They create no client at import.
- `validateSession` and `deleteSession` change for each app. An app with no entry refuses a `co.` token.
- `Session` gets `companyStaff`. A company session has no `sessions` row.
- The derivation changes what an administrator gets in the four existing apps.
- The bootstrap gets two applications, one client, and one new secret.
- `check-types` of `backend` and `accounts` includes the test files.
- The pull request checks also run `pnpm architecture:check` and `pnpm config-drift`. Cloud Build does not.
- Add no new hash. The cache key can be the token in memory.

## 7. Intentionally red suites and kinds of tests

- Do not run a full suite on the laptop.
- Between Red and Green, the new tests fail. A full run in that window is not a gate.
- Before the Red change, record the base result of each existing file in `GREEN_TEST_COMMAND`.
- A base failure stays recorded by test name. A new failure name fails the gate.
- Cloud Build has no PostgreSQL server. There, the bootstrap integration test fails on base and head.
  The `accounts` row of the pull request checks gives its proof. Confirm that the file ran and passed.
- The backend `postgres-*.integration.test.ts` files skip in Cloud Build and in the pull request checks.
  They read URL variables that no workflow sets. Their skip is not proof. The PGlite cases of 2.1 are.
- Behaviour tests: PGlite, fake Accounts, real handlers. These are not live proof.
- Artifact checks: the upload list, the traffic file name, the catalogue text. These prove no behaviour.
- Live proof comes only from Tasks 2.9, 3.8, and 4.4.

## 8. Anti-pattern coverage

| Phase | Class | Defense |
|---|---|---|
| 2 | A1 partial match as a signal | Exact role, issuer, audience, and organization cases |
| 2 | A3 any digit as a count | Exact row counts; full test count pattern |
| 2 | A4 pass with nothing done | Accepted control case, setup check, exit 75 rule, skip refusal, `Tasks:` line |
| 2 | A5, A6 claim without a result | Verdict and commit under the task; "built, not proven" until live |
| 2 | A7 broad filter | `staffan` sign-in; upload list comparison; exact failure names |
| 2 | A9 archived path | No test reads a file under `measure/` |
| 3 | A3 | Totals equal exactly 1 with one student and one staff row |
| 3 | A4 | The PGlite file skips without its flag: require 0 skipped |
| 3 | A7 | Student and teacher totals and redirects stay equal |
| 4 | A1 | Exact code length and exact recovery code match |
| 4 | A4 | A right code passes before each refusal case |
| 4 | A5 | Enrolment is "done" only after the live record |

A16 of the catalog forbids worktrees. The plan and `AGENTS.md` use them. This strategy follows the plan.

## 9. Phase 3 outline: Reading

Capture `phase_base_sha` on the Reading line before the port of Task 3.1.
Build `@reading-advantage/auth` before each Jest run. Jest can read a stale `dist` for the sub-path.

| Task | Red and Green command (through `$HR`) | The check fails when |
|---|---|---|
| 3.1 | the commands of 2.3 to 2.6 | the `git diff` of the plan is not empty |
| 3.2 | `pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/api/company-sign-in.test.tsx __tests__/lesson-address/signin-return.test.tsx` | a button shows with no configuration, or a second main button shows |
| 3.3 | `pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/proxy` | a company session goes to `/level`, or another session no longer does |
| 3.4 | `NODE_OPTIONS='--experimental-vm-modules' pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/controllers/company-staff-figures-pglite.test.ts` | a total is not 1, or a test is skipped |
| 3.5 | `pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/scripts/link-company-staff.test.ts` | bad arguments reach the database, the call count is not 1, or a refusal exits 0 |

- Plan gap: the plan names `proxy.ts` and the student layout. Other code also redirects to `/level`:
  the `history`, `sentences`, and `vocabulary` student pages, and `lib/fetchMoreArticles.ts`.
  Test each one with a company session. Acceptance criterion 5 fails otherwise.
- The full Jest run in Cloud Build does not set the PGlite flag. Keep the laptop run as the 3.4 proof.
- Green: the five commands pass. Checks: the block of section 5 with base `51d7d37a1` and the Task 3.6 filters.
- Closeout: security review, then the read-only checks and live criteria of Task 3.8, with the rollback revision recorded.

## 10. Phase 4 outline: second factor

Capture a new `phase_base_sha` on the Accounts line before Red.

| Task | Red and Green command (through `$HR`) |
|---|---|
| 4.1 | `pnpm --filter @reading-advantage/backend exec vitest run --maxWorkers=1 src/modules/company-identity/__tests__/second-factor.test.ts` |
| 4.2 | `pnpm --dir apps/accounts exec vitest run --maxWorkers=1 app/sign-in-panel.test.tsx` |
| 4.3 | `pnpm --dir apps/accounts exec vitest run --maxWorkers=1 scripts/reset-second-factor.test.ts` |

Each case below fails when the named rule is absent.

- RFC 6238 Appendix B vectors pass (6 digits: time 59 s gives `287082`).
- One step of skew passes. Two steps fail. A used step fails, also with two calls at one time.
- A recovery code works one time.
- A wrong code counts as a failure. An absent code does not.
- An administrator with no confirmed factor fails each of the four calls of the plan, in separate cases.
- An absent `COMPANY_AUTH_TOTP_KEY` gives an administrator no session. An employee signs in as before.
- Confirmation and reset revoke earlier sessions. Reset deletes no row.
- No audit event and no log holds a secret or a code.
- Migration `0004` only adds tables. It loads in PGlite after the other files.
- Green: the three commands pass, and the identity files of `GREEN_TEST_COMMAND` pass.
- Closeout: as Phase 2, then the live enrolment record of Task 4.4.
