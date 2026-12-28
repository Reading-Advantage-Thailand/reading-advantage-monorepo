# Track Specification: Company accounts in the customer apps

**Track ID:** `company_accounts_customer_apps_20261228`
**Type:** feature (staff identity)
**Created:** 2026-12-28

## Overview

Company staff use the company sign-in in every app of this repository that has a sign-in.

The owner wrote: "I think it's just better if we let the company accounts from
accounts.reading-advantage.com have permissions on the various apps." (Daniel, 2026-12-28)

This track builds FR-8 of [`shared_accounts_20261009`](../shared_accounts_20261009/spec.md).
Where this file and FR-8 differ, follow FR-8, except for the decisions dated 2026-12-28 below.

This track does not change the sign-in of students, teachers, or parents. The plan for students and
teachers is one account across the school apps, with access by school licence. That plan is
`shared_accounts_20261009`.

## Scope

| Order | Target | State in this track |
|---|---|---|
| 1 | Shared package and Accounts | Planned in full (plan Phase 2) |
| 2 | Reading | Planned in full (plan Phase 3) |
| 3 | Second factor for `COMPANY_ADMIN` | Planned in full (plan Phase 4) |
| 4 | Primary | Outline (plan Phase 5) |
| 5 | Storytime | Outline (plan Phase 6) |
| Later | Science, Math, Zhongwen | Each gets the staff sign-in from the start of its build |

Math and Zhongwen run inside Primary and use the application key `primary`.
Tutor Advantage is not part of this track. It serves a different market and has its own repository.

## Decisions (2026-12-28)

| ID | Decision | Source |
|---|---|---|
| D1 | The build of plan Phases 2 and 3 is approved. | PM |
| D2 | A `COMPANY_ADMIN` gets the top role in each app. Accounts derives this role. | PM |
| D3 | Top roles: Reading `SYSTEM`, Primary `SYSTEM`, Storytime teacher. | PM |
| D4 | An `EMPLOYEE` gets no app role until a person assigns one in Accounts. | PM |
| D5 | The button text is "Company sign-in" in every language. | PM |
| D6 | Staff do not take the level test. Totals of all users do not include staff. | PM |
| D7 | Existing staff sign-ins stay unchanged until the owner decides. | PM |
| D8 | A `COMPANY_ADMIN` needs a second factor. | PM |
| D9 | Tutor Advantage is out of this repository's sign-in plans. | Daniel |
| D10 | Staff local rows and the one principals table follow FR-8. Staff and learner accounts stay separate. | PM |

The order of this table does not set the release order. The private handoff page holds the release gates.

## Defaults

The plan uses these defaults. A default needs no further decision.

- The derived roles of the existing apps are: Marketing `ADMIN`, Sales `SALES_ADMIN`, CodeCamp
  `ADMIN`, and Accounting `OWNER`.
- Accounts offers one assignable staff role for Reading and for Primary: `SYSTEM`.
- The existing wrappers of CodeCamp, Sales, Marketing, and Accounting stay as they are.
- A refused company sign-in returns to the sign-in page with the existing error message.
- The second factor is a time-based one-time password (RFC 6238) with single-use recovery codes.

## Code base

| Change | Base | Reason |
|---|---|---|
| Accounts, shared packages | `origin/master` (`08f691c2b` or later) | The live Accounts source equals commit `01761d91e` on `master` (checked 2026-12-28 against its build source). The Reading base does not hold all of that source. |
| Reading | Head of `fix/reading-level-test-20261228` (`51d7d37a1`): `7b9bcc8b3` plus the level test repair | The live Reading source is not on `master`. |

Make each shared package commit on the Accounts line first. Then cherry-pick it to the Reading line.

## Functional requirements

**FR-1. Derived administrator role.** Accounts adds the top role of an application to the roles of a
`COMPANY_ADMIN`. The role is computed for each token exchange and each introspection. Accounts stores
no assignment for it. Only an `ACTIVE` role definition counts.

**FR-2. Registration.** Accounts knows the applications `reading` and `primary`, each with the role
`SYSTEM`. Phase 2 registers one OIDC client: `reading-web`, with the redirect URI
`https://app.reading-advantage.com/api/auth/company/callback`.

**FR-3. One shared package.** `@reading-advantage/auth/company-identity` holds the staff sign-in:

- `applications.ts`: one entry for each application (application key, Accounts role, local role).
  A new app adds its entry here and registers in Accounts.
- `handlers.ts`: `start` and `callback` on the web `Request` and `Response` types.
- `staff.ts`: the staff local row, the link, and the exclusion condition for totals.
- `company-session.ts`: the check of a company session with a 60-second cache.

**FR-4. Company session.** The session cookie `session_token` holds `co.` plus the Accounts
application token. `validateSession` and `deleteSession` accept this form. A token without the prefix
follows the existing code with no call to Accounts.

- A company token is valid only when the configured audience has an entry in `applications.ts`.
- The issuer, the audience, and the organization `internal-company` must match.
- The identity must hold the mapped role.
- A positive result stays in process memory for 60 seconds at most. The cache holds 1,000 entries
  at most, first in, first out.
- The cookie has `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production, and no `Domain`. It
  expires at the `expiresAt` of the token exchange.
- An error or an unreachable Accounts gives no session.
- The session carries `companyStaff: true`.
- Sign-out ends the Accounts application session.
- The session lifetime is the lifetime that Accounts sets for an application session.

**FR-5. Staff local row.** The first sign-in creates one `users` row and one
`company_product_principals` row in one transaction, with one audit event.

- `id` is `<applicationKey>:<companyAccountId>`.
- `username` and `display_username` are `staff-<companyAccountId>`.
- `role` is the mapped role. `school_id`, `email`, and `password` are empty.
- No step reads or matches an email address.
- A lost role marks the principal `REVOKED`. A returned role restores it. The `users` row does not
  change.
- Password sign-in refuses a username that starts with `staff-`.

**FR-6. Link to an existing staff row.** An operator command links one company account to one
existing row, one time, by the two IDs. It writes an audit event.

- The command accepts only a row with the role `SYSTEM`, no school, and no licence.
- It refuses a student row and a teacher row.
- It refuses when either side already has a link in that application.
- It changes no field of the `users` row. The existing sign-in of that row stays (D7).
- FR-8 gives `staff-` usernames to the rows that sign-in creates. A linked row keeps its username
  while its existing sign-in exists.

**FR-7. Reading.** The sign-in page shows the button "Company sign-in" when the company sign-in is
configured. A company session does not go to the level test. The subscription check passes through
the role `SYSTEM`.

**FR-8. Totals.** Reading totals of all users and of active users do not include a user with a
principal for `reading`. School figures and licence counts do not include staff rows, because these
rows have no school and no licence.

**FR-9. Second factor.** A `COMPANY_ADMIN` gets no session before the second factor passes.

- **First enrolment:** the account signs in with its password. Accounts gives no session. It shows a
  new secret as a Base32 key and an `otpauth://` link. A right code from that secret confirms it.
  The pending secret stays the same until the confirmation.
- **Recovery codes:** the confirmation shows 10 single-use codes on the same page, one time. Accounts
  sends no code by email or message. The person stores them.
- **Later sign-in:** the password and one one-time code or one recovery code.
- **Lost device:** a recovery code signs the person in. With no device and no code, an operator runs
  the reset command. The next sign-in starts a new enrolment.
- **Earlier sessions:** the confirmation revokes every earlier session of the account.

## Data changes

- Phase 2 and Phase 3 need no migration of a product database. `company_product_principals` exists
  (migrations `0040_company_product_principals.sql` and `0042_company_product_principal_local_unique.sql`).
- The two application rows and role rows come from the idempotent Accounts bootstrap.
- Phase 4 adds `packages/db/company-identity/drizzle/0004_company_second_factor.sql` (new tables only).
  The existing default grants give the runtime role access to them.
- No migration deletes or rewrites data.

## Dependency on the learner plan

The move of learner accounts (FR-9 of `shared_accounts_20261009`) must leave out every `users` row
that has a row in `company_product_principals`.

## Acceptance criteria

1. A `COMPANY_ADMIN` with no assigned role signs in to Reading as `SYSTEM`.
2. An `EMPLOYEE` with no assigned role gets no Reading session.
3. An `EMPLOYEE` with the assigned role `SYSTEM` for Reading signs in.
4. A removed role ends an open Reading session within 60 seconds.
5. A company session reaches no level test page by redirect.
6. Reading totals do not change when a staff row exists.
7. Students and teachers sign in as before.
8. Each shared package change is the same on the two lines.

## Out of scope

- The sign-in of students, teachers, and parents, and the learner identity database.
- Removal of existing staff sign-ins (D7).
- Tutor Advantage (D9).
- A change of the CodeCamp, Sales, Marketing, or Accounting app code.
