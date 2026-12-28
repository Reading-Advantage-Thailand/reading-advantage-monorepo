# Plan — Company accounts in the customer apps

Track ID: `company_accounts_customer_apps_20261228`. Spec: [spec.md](./spec.md).
Status: design and track documents done. The build of Phases 2 and 3 is approved (PM, 2026-12-28).

## Rules for every task

- Base and branches: see "Code base" in `spec.md`. Use one worktree for each line.
  - Accounts line: `feat/company-signin-20261228` from `origin/master`.
  - Reading line: `feat/reading-company-signin-20261228` from the head of
    `fix/reading-level-test-20261228`.
- Write the failing test first. Then write the code.
- Run only the focused command of the task on the laptop. Run the type check, the build, and the full
  suite in Cloud Build.
- Build the shared package before a test of an app: `pnpm --filter @reading-advantage/auth build`.
- Run each test command through `heavy-run.sh`, with `--maxWorkers=1` for Vitest and `--runInBand` for Jest.
  [test-strategy.md](./test-strategy.md) gives the laptop rules, the cases, and the gate commands.
- This repository is public. Keep review reports, account facts, and live values in the private
  handoff folder. Record here only the verdict, the commit, and the revision.
- Phase numbers do not set the release order. The private handoff page holds the release gates.
  Check them before each release.

## Phase 1: Design

- [x] Task: Write the one-page design. Evidence: private handoff page `company-accounts-apps-20261228.md`, 2026-12-28.
- [x] Task: Write the specification and this plan. Evidence: `spec.md` and `plan.md` in this folder, 2026-12-28.

## Phase 2: Shared package and Accounts (Accounts line)

Green duel d-604 (2026-12-28): side b did not ship. Last commit of `duel/d-604-b`: `8369c07076371fa68c1e95dd4ba8237529b94659` (`git rev-parse`). It is an analyzer pin refresh, after which `measure/doctor.sh` passed; check this on the shipped side.

- [x] Task 2.1: Derive the administrator role (FR-1).
  - Files: `packages/backend/src/modules/company-identity/derived-roles.ts` (new),
    `postgres-repository.ts` (`listApplicationRoles`), `__tests__/derived-roles.test.ts` (new).
  - Accept: a `COMPANY_ADMIN` with no assignment gets `["SYSTEM"]` for `reading` and for `primary`.
  - Accept: the same account gets `ADMIN` (marketing, codecamp), `SALES_ADMIN` (sales), and `OWNER` (accounting).
  - Accept: an `EMPLOYEE` with no assignment gets `[]`.
  - Accept: after removal of `COMPANY_ADMIN`, the next call returns no derived role.
  - Accept: an assigned role equal to the derived role appears one time.
  - Accept: a definition that is not `ACTIVE`, or an application with no entry, adds no role.
  - Test: `pnpm --filter @reading-advantage/backend exec vitest run src/modules/company-identity/__tests__/derived-roles.test.ts src/modules/company-identity/__tests__/postgres-repository.test.ts`
  - Red evidence (2026-12-28, HEAD 6c70ea9b0, `RED_TEST_COMMAND` group 1 / isolated rerun via `heavy-run.sh --maxWorkers=1`): value Red — expected `["SYSTEM"]` got `[]` for COMPANY_ADMIN with no assignment (reading/primary) and derived roles for marketing/codecamp/sales/accounting; 3 failed | 5 passed (8). Test fixture adjusted for schema constraints (single ACTIVE INTERNAL_COMPANY index, role_status enum, role_definitions.description, normalized_username, assignment.organization_id, beforeAll 30s).
  - Green evidence (2026-12-28, b3aefdcad): backend group of `GREEN_TEST_COMMAND`, 5 files, 50 passed.
- [x] Task 2.2: Register the applications and the Reading client (FR-2).
  - Files: `packages/db/src/company-identity/bootstrap.ts`,
    `apps/accounts/lib/server/application-catalogue.ts` and its test,
    `apps/accounts/scripts/bootstrap-contract.ts` and its test,
    `apps/accounts/scripts/production-readiness.test.ts`,
    `packages/db/src/company-identity/__tests__/bootstrap.integration.test.ts` (the application and role lists),
    `apps/accounts/cloudbuild-traffic.yaml` (secret `READING_COMPANY_AUTH_OIDC_CLIENT_SECRET`).
  - Accept: the catalogue lists `reading` and `primary`, each with the roles `["SYSTEM"]`.
  - Accept: the contract refuses a missing Reading client secret and any other Reading redirect URI.
  - Accept: two bootstrap runs leave one row for each new application and role.
  - Accept: `cloudbuild-traffic.yaml` names `READING_COMPANY_AUTH_OIDC_CLIENT_SECRET`.
  - Test: `pnpm --dir apps/accounts exec vitest run lib/server/application-catalogue.test.ts scripts/bootstrap-contract.test.ts scripts/production-readiness.test.ts`
  - Red evidence (2026-12-28, HEAD 6c70ea9b0, `RED_TEST_COMMAND` group 2 via `heavy-run.sh`): value Red — catalogue missing reading/primary (3 apps), bootstrap contract missing reading-web/absent-secret rejection (length 4), production-readiness missing `READING_COMPANY_AUTH_OIDC_CLIENT_SECRET` in traffic bootstrap; 6 failed | 10 passed (16).
  - The database test `packages/db/src/company-identity/__tests__/bootstrap.integration.test.ts` runs in the pull request checks.
  - Green evidence (2026-12-28, b3aefdcad): accounts groups, 66 passed (39 and 27).
    A temporary in-process test ran the bootstrap two times: one row for each new application and role.
    `bootstrap.integration.test.ts` did not run here. It runs in the pull request checks.
- [x] Task 2.3: Staff local row, link, and exclusion condition (FR-5, FR-6, FR-8).
  - Files: `packages/auth/src/company-identity/applications.ts`, `staff.ts`, `index.ts`,
    `__tests__/staff.test.ts` (new).
  - Accept: the first call creates one `users` row, one principal, and one audit event in one transaction.
  - Accept: a second call creates nothing.
  - Accept: the new row has an empty `email`, `password`, and `school_id`, and a `staff-` username.
  - Accept: no query filters by email.
  - Accept: no role marks the principal `REVOKED` and changes no `users` row.
  - Accept: an ID or username that exists with no principal stops the call with an error.
  - Accept: the link refuses `STUDENT`, `TEACHER`, a row with a school or licence, and a second link.
  - Accept: the link changes no `users` field and writes one audit event.
  - Test: `pnpm --filter @reading-advantage/auth exec vitest run src/company-identity/__tests__/staff.test.ts`
  - Red evidence (2026-12-28, HEAD 6c70ea9b0, `RED_TEST_COMMAND` group 3 via `heavy-run.sh`): missing-module Red (acceptable per strategy 2.3) — `Cannot find module '../applications.js'` from `staff.test.ts`.
  - Green evidence (2026-12-28, b3aefdcad): `staff.test.ts` passes in the auth group (5 files, 33 passed).
    `company-flow.test.ts` (new) covers the drizzle database form: 13 passed.
- [x] Task 2.4: Company session, 60-second cache, and sign-out (FR-4).
  - Files: `packages/auth/src/company-identity/company-session.ts` (new),
    `packages/auth/src/session.ts`, `packages/auth/src/company-identity/client.ts`,
    `__tests__/company-session.test.ts` (new).
  - Accept: each request to Accounts ends after 5 seconds at most. A failed discovery request is not kept.
  - Accept: a token without `co.` makes no call to Accounts.
  - Accept: two checks within 60 seconds make one introspection call. A check after 60 seconds makes a second call.
  - Accept: a removed role, a wrong audience, a wrong organization, or a fetch error gives `null`.
  - Accept: an application with no entry, or no configuration, gives `null` for a `co.` token.
  - Accept: a valid session has `companyStaff: true` and the mapped role.
  - Accept: `deleteSession` calls the Accounts sign-out and drops the cache entry.
  - Accept: the cache holds 1,000 entries at most. A new entry in a full cache removes the oldest inserted entry (first in, first out).
  - Test: `pnpm --filter @reading-advantage/auth exec vitest run src/company-identity/__tests__/company-session.test.ts src/__tests__/auth-security-phase1-session-contracts.test.ts`
  - Red evidence (2026-12-28, HEAD 6c70ea9b0, `RED_TEST_COMMAND` group 4 via `heavy-run.sh`): value Red — `validateSession` returned null for valid `co.` token (no company-session handling), no cache/introspection reuse, no logout introspection; 3 failed | 5 passed (8).
  - Green evidence (2026-12-28, b3aefdcad): `company-session.test.ts` and
    `auth-security-phase1-session-contracts.test.ts` pass (auth groups, 33 and 52 passed).
- [x] Task 2.5: Sign-in handlers (FR-3).
  - Files: `packages/auth/src/company-identity/handlers.ts`, `__tests__/handlers.test.ts` (new).
  - Accept: `start` redirects to the issuer with PKCE `S256` and sets the transaction cookie `company_oidc_transaction`
    (`__Host-company_oidc_transaction` in production): `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=600`, `Secure` in production, no `Domain`.
  - Accept: `callback` with a right state and role sets `session_token` as `co.<token>`: `HttpOnly`, `SameSite=Lax`, `Path=/`,
    `Secure` in production, no `Domain`, and `Expires` equal to the `expiresAt` that the token exchange returns.
  - Accept: each `callback` response removes the transaction cookie.
  - Accept: a wrong state, no role, or a failed exchange sets no session cookie and returns to `/auth/signin?reason=error`.
  - Accept: a return path to another origin is refused.
  - Accept: with no configuration, `start` returns 404.
  - Test: `pnpm --filter @reading-advantage/auth exec vitest run src/company-identity/__tests__/handlers.test.ts src/company-identity/__tests__/client.test.ts`
  - Red evidence (2026-12-28, HEAD 6c70ea9b0, `RED_TEST_COMMAND` group 5 via `heavy-run.sh`): missing-module Red (acceptable per strategy 2.5) — `Cannot find module '../handlers.js'` from `handlers.test.ts`.
  - Green evidence (2026-12-28, b3aefdcad): `handlers.test.ts` and `client.test.ts` pass (auth group, 33 passed).
- [x] Task 2.6: Refuse password sign-in for `staff-` usernames (FR-5).
  - Files: `packages/api/src/routes/auth/login.ts`, `packages/api/src/__tests__/login-company-staff.test.ts` (new).
  - Accept: a `staff-` username with a right password gets 401 and no cookie.
  - Accept: the other login tests pass with no change.
  - Test: `pnpm --filter @reading-advantage/api exec vitest run src/__tests__/login-company-staff.test.ts src/__tests__/login-real-password.test.ts`
  - Red evidence (2026-12-28, HEAD 6c70ea9b0, `RED_TEST_COMMAND` group 6 via `heavy-run.sh`): value Red — `staff-`/`Staff-`/email-resolved staff row returned 200 (expected 401); temporaryPasswordChange returned 403 (expected 401); 5 failed | 1 passed (6).
  - Green evidence (2026-12-28, b3aefdcad): API login groups, 55 passed (28 and 27).
- [x] Task 2.6a: Exclude CI credential files from build uploads.
  - Files: `.gcloudignore` (add the line `gha-creds-*.json`).
  - Accept: with an empty file `gha-creds-check.json` at the root, `gcloud meta list-files-for-upload .` does not list it. Then remove the file.
  - Accept: the same command lists the same other files as before the change.
  - Test: `touch gha-creds-check.json && gcloud meta list-files-for-upload . | grep -c gha-creds-check; rm gha-creds-check.json` prints `0`.
  - Green evidence (2026-12-28, 5d5c2430e): the upload list does not hold `gha-creds-check.json`.
    The only new name in the list is `scripts/ci/cloudbuild-check.yaml`, a new file of Task 2.7.
- [x] Task 2.7: Add the Cloud Build check and run it.
  - Files: `scripts/ci/cloudbuild-check.yaml` (new): install, then `pnpm turbo run check-types test build --continue $_FILTERS`
    with `NO_COLOR=1` and `FORCE_COLOR=0`. It deploys nothing.
  - Accept: a run on the Accounts line, with filters for `@reading-advantage/auth`, `@reading-advantage/backend`, `@reading-advantage/db`, `@reading-advantage/api`, and `accounts`, has no failure that the base commit does not have.
  - Accept: the pull request checks to `master` pass, with the database tests of the identity module.
  - Run: `gcloud builds submit --project=reading-advantage --config=scripts/ci/cloudbuild-check.yaml --substitutions=_FILTERS="<filters>" .` from a clean worktree.
  - Evidence (2026-12-29, commit 2caa6f904): `PROJECT_CHECKS` passes. The head adds no failure to the base `6c70ea9b0`.
    - Base build `75aedc7a-2327-47ea-918a-3a9f6d354e56`, head build `89643861-1ef0-40f0-ae10-e0c51797c8c7`.
    - In each build, 39 of 43 tasks pass. The same four test tasks fail at the base and at the head.
    - `PROJECT_TESTS` passes on the head log: each of the seven files passes in full. `company-flow.test.ts` passes (13).
    - The check runs one task at a time (`--concurrency=1`).
    - The first builds, `8155d8d6-7444-4f0e-9df3-26d1c2b85fa3` (base) and `1627bc37-440f-4b54-8456-0529f28492e9` (head),
      give no result: the head build stopped at the memory limit of the build machine.
  - Open: the pull request checks to `master` did not run. Nothing is pushed. Closeout gate item 2 holds them.
  - Architecture pins (2026-12-29, be33eec08): refreshed for the Phase 2 sources. No list entry changed.
  - The CI boundary check found 15 new entries on `bd1ed9c9e`. Task 2.7a resolves them.
- [x] Task 2.7a: Move the database access of the Phase 2 `auth` files to places the boundary rules allow.
  - Accept: the CI boundary check exits 0. No rule or list changes. No behaviour changes.
  - Evidence (2026-12-29, commits 19a706894 and 668704239, pins 27605df96):
    - `architecture:check --skip-input-snapshot-pin --policy v2`: exit 0, additions 0, removals 0, renames 0.
    - `measure/doctor.sh`: exit 0. The focused `GREEN_TEST_COMMAND` groups and lint of changed files pass.
    - Cloud Build `64ad4e5a-cec5-4e0f-bbe1-56053f0a3f59` on `19a706894`: `PROJECT_CHECKS` and `PROJECT_TESTS` pass.
  - Placement:
    - `packages/db/src/company-staff.ts`: `companyStaffStore` (drizzle access, session read) and `staffUserExclusion`.
    - `packages/auth/src/session.ts` gives the store to the session check and to the sign-in handlers.
    - `company-flow.test.ts` is now `company-sign-in-flow.test.ts` in `packages/backend`.
  - Changed interfaces for Phases 3 to 5:
    - The staff functions take a client with `transaction`, such as `companyStaffStore(db)`, not a drizzle database.
    - Import `staffUserExclusion` from `@reading-advantage/db`.
  - Remains in `auth`: `staff.ts` runs SQL text on the client it receives (ensure, revoke, link).
    `staff.test.ts` requires this: it gives a raw PGlite client. The boundary check does not detect this SQL text.
- [ ] Task 2.8: Security review by a model of another family, then phase acceptance.
  - Accept: the report names the reviewed commit. It covers token handling, the cache, role derivation, the cookie, and the link.
  - Accept: no open Critical or High finding. A fix gets a new test and a new review of that commit.
- [ ] Task 2.9: Release Accounts.
  - Tell the PM first. An operator creates the secret `READING_COMPANY_AUTH_OIDC_CLIENT_SECRET`.
  - Merge to `master`. The push build deploys with no traffic.
  - Run the traffic file as `docs/runbooks/traffic-moves.md` says. The runbook needs Daniel's word.
  - Accept: before the move, the serving revision is recorded. The rollback is a traffic move to it.
  - Accept: after the move, the discovery document returns 200 and one existing company app signs in.

## Phase 3: Reading (Reading line)

- [ ] Task 3.1: Port the shared package commits of Phase 2.
  - Accept: `git diff <accounts-line> <reading-line> -- packages/auth/src packages/api/src/routes/auth/login.ts` is empty.
  - Accept: `.gcloudignore` on this line holds the line `gha-creds-*.json`.
  - Test: the commands of Tasks 2.3 to 2.6 pass on this line.
- [ ] Task 3.2: Company sign-in routes and button (FR-7).
  - Files in `apps/reading-advantage/`: `app/api/auth/company/start/route.ts` (new),
    `app/api/auth/company/callback/route.ts` (new), `app/[locale]/(auth)/auth/signin/page.tsx`,
    `__tests__/api/company-sign-in.test.tsx` (new).
  - Accept: the routes only call the shared handlers.
  - Accept: the page shows "Company sign-in" in every locale when configured, and no button when not configured.
  - Accept: the page keeps one filled main button.
  - Test: `pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/api/company-sign-in.test.tsx __tests__/lesson-address/signin-return.test.tsx`
- [ ] Task 3.3: Level test and subscription (FR-7).
  - Files in `apps/reading-advantage/`: `proxy.ts`, `lib/session.ts` (`getCurrentUser` returns `companyStaff`),
    `app/[locale]/(student)/student/layout.tsx`, `app/[locale]/(student)/student/history/page.tsx`,
    `app/[locale]/(student)/student/sentences/page.tsx`, `app/[locale]/(student)/student/vocabulary/page.tsx`,
    `lib/fetchMoreArticles.ts`, `__tests__/proxy/proxy-company-staff.test.ts` (new),
    `__tests__/proxy/company-staff-level-redirects.test.ts` (new).
  - Accept: a company session with XP 0 gets no redirect to `/level`.
  - Accept: the student layout, the three student pages, and `fetchMoreArticles` each make no redirect to `/level`
    for a company session with level 0 and an empty CEFR level.
  - Accept: each of these five still redirects a student with level 0 and an empty CEFR level.
  - Accept: a local `SYSTEM` session and a student session with XP 0 redirect as before.
  - Accept: a company session passes `assertActiveSubscription`.
  - Test: `pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/proxy`
- [ ] Task 3.4: Leave staff out of totals (FR-8).
  - Files: `server/controllers/activity-controller.ts` (`getAllUserActivity`, `updateAllUserActivity`, `getActivitySummary`),
    `server/controllers/admin-controller.ts` (`getAdminOverview`: new users and active users),
    `server/controllers/metrics-controller.ts` (`getActivityMetrics`: active users),
    `lib/cache/advanced-cache.ts` (`user-count:total`),
    `__tests__/controllers/company-staff-figures-pglite.test.ts` (new).
  - Accept: with one student and one staff user, both with activity today, each total above returns 1.
  - Accept: student and teacher totals do not change.
  - Test: `NODE_OPTIONS='--experimental-vm-modules' pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/controllers/company-staff-figures-pglite.test.ts`
- [ ] Task 3.5: Operator link command (FR-6).
  - Files: `scripts/link-company-staff.ts` (new), `__tests__/scripts/link-company-staff.test.ts` (new).
  - Arguments: `--account <uuid> --organization <uuid> --user <localUserId>`.
  - Accept: a missing or malformed argument stops before a database call.
  - Accept: the command calls `linkCompanyStaffUser` one time and exits non-zero on a refusal.
  - Test: `pnpm --dir apps/reading-advantage exec jest --runInBand __tests__/scripts/link-company-staff.test.ts`
  - Run it on live data only when a row exists to link. The release does not depend on it.
- [ ] Task 3.6: Cloud Build check of the Reading line.
  - Accept: a run of `scripts/ci/cloudbuild-check.yaml` for `reading-advantage`, `@reading-advantage/auth`, and `@reading-advantage/api` has no failure that the base commit does not have.
- [ ] Task 3.7: Security review by a model of another family, then phase acceptance.
  - Accept: the report names the reviewed commit. It covers the routes, the level test skip, the totals, and the link command.
  - Accept: no open Critical or High finding.
- [ ] Task 3.8: Release Reading after you tell the PM. Task 2.9 must be done.
  - Set on `reading-advantage-web`: `COMPANY_AUTH_ISSUER_URL=https://accounts.reading-advantage.com`,
    `COMPANY_AUTH_OIDC_CLIENT_ID=reading-web`, `COMPANY_AUTH_OIDC_CLIENT_SECRET` (secret),
    `COMPANY_AUTH_OIDC_REDIRECT_URI=https://app.reading-advantage.com/api/auth/company/callback`,
    `COMPANY_AUTH_EXPECTED_AUDIENCE=reading`.
  - Accept (before, read only): the Reading runtime role can select, insert, and update `company_product_principals`, and can insert `users` and `audit_events`.
  - Accept (before, read only): no existing username starts with `staff-`.
  - Build with `apps/reading-advantage/cloudbuild-web.yaml`. Record the serving revision. Deploy.
  - Accept (live): a company administrator signs in and sees the system pages with no level test.
  - Accept (live): a student and a teacher sign in as before.
  - Accept (live): sign-out ends the session. A removed role ends an open session within 60 seconds.
  - Rollback: move the traffic to the recorded revision.

## Phase 4: Second factor for administrators (Accounts line)

The behaviour is in FR-9 of `spec.md`.

- [ ] Task 4.1: Tables, codes, and the sign-in rule.
  - Files: `packages/db/company-identity/drizzle/0004_company_second_factor.sql` (new tables only),
    `packages/db/company-identity/drizzle/meta/`, `packages/db/src/company-identity/schema/index.ts`,
    `packages/db/src/company-identity/doctor.ts`, and in `packages/backend/src/modules/company-identity/`:
    `second-factor.ts` (new), `service.ts`, `contracts.ts`, `repository.ts`, `postgres-repository.ts`,
    `__tests__/second-factor.test.ts` (new).
  - Tables: `company_second_factors` (account, encrypted secret, `created_at`, `confirmed_at`,
    `revoked_at`, last used time step) and `company_recovery_codes` (factor, code hash, `used_at`).
    One account has one factor that is not revoked, at most.
  - Method: RFC 6238 with `node:crypto` (SHA-1, 6 digits, 30-second step, one step of clock skew each way).
    The secret is 20 random bytes, encrypted with AES-256-GCM and the key `COMPANY_AUTH_TOTP_KEY`.
  - Recovery codes: 10 codes, each 16 random Base32 characters. Store each with `hashBearerToken`.
  - Request: the sign-in input takes an optional `code`.
  - Accept: a right password with no code gives no session and asks for the code or the enrolment. It adds no failure to the rate limit.
  - Accept: a wrong code gives no session and counts as a failed sign-in.
  - Accept: for a `COMPANY_ADMIN`, the failure count resets only after a right code.
  - Accept: a sign-in before the confirmation shows the same pending secret again.
  - Accept: a wrong password gives the same answer for every account.
  - Accept: one time step works one time. One recovery code works one time.
  - Accept: the first right code confirms the factor, returns the 10 recovery codes one time, and revokes every earlier session of the account.
  - Accept: a `COMPANY_ADMIN` with no confirmed factor fails `currentEmployee`, `authorize`, `exchangeCode`, and `introspect`.
  - Accept: the sign-in of an `EMPLOYEE` does not change.
  - Accept: no audit event and no log holds a secret or a code.
  - Test: `pnpm --filter @reading-advantage/backend exec vitest run src/modules/company-identity/__tests__/second-factor.test.ts`
- [ ] Task 4.2: Enrolment and sign-in screens.
  - Files: `apps/accounts/app/api/session/login/route.ts`, `apps/accounts/app/sign-in-panel.tsx`,
    `apps/accounts/app/sign-in-panel.test.tsx` (new), `apps/accounts/lib/server/identity.ts`,
    `apps/accounts/cloudbuild.yaml` (secret `COMPANY_AUTH_TOTP_KEY`).
  - Accept: enrolment shows the Base32 key and an `otpauth://` link, and a field for the code. It adds no dependency.
  - Accept: after enrolment the panel shows the recovery codes and one button, "Continue", which goes to the return path.
  - Accept: a later sign-in shows one code field. The field accepts a one-time code or a recovery code.
  - Test: `pnpm --dir apps/accounts exec vitest run app/sign-in-panel.test.tsx`
- [ ] Task 4.3: Operator reset.
  - Files: `apps/accounts/scripts/reset-second-factor.ts` (new), `reset-second-factor.test.ts` (new).
  - Arguments: `--account <uuid>`.
  - Accept: it sets `revoked_at` on the factor, revokes every session of the account, and writes one audit event. It deletes no row.
  - Accept: the next sign-in of that account starts a new enrolment.
  - Test: `pnpm --dir apps/accounts exec vitest run scripts/reset-second-factor.test.ts`
- [ ] Task 4.4: Cloud Build check, security review, and Accounts release, as in Tasks 2.7 to 2.9.
  - An operator creates the secret `COMPANY_AUTH_TOTP_KEY` (32 random bytes, Base64) before the merge to `master`.
  - Accept (live): each `ACTIVE` `COMPANY_ADMIN` enrols directly after the release and stores the recovery codes.

## Phase 5: Primary (outline)

- [ ] Task: Register the client `primary-web`, add the routes and the button to Primary, and check the school screens.

## Phase 6: Storytime (outline)

- [ ] Task: Add `company_product_principals` to the Storytime database, the role `TEACHER` in Accounts, and the company sign-in in Storytime.

## Later apps

Science gets the shared package as part of its own build. Math and Zhongwen use the Primary sign-in.
Each other app with a sign-in adds one entry in `applications.ts` and registers in Accounts.
