# Program-to-subject map

Track: `directory_contract_20261207`. Task 1.3.
Date: 2026-12-10.
Scope: documents only. No code changed. No migration. No production change.

## 1. Purpose

This map names each app and program-like service in the monorepo.

It gives the subject, the sign-in system and the database of each program.

A licence in the directory names one subject. This map gives the subject value for each program.

A program key is a key that the spec and the code use. A key is often the app directory name.

## 2. Rules for this map

### 2.1 The subjects

Q1 is a default. The plan default applies until the owner changes it.

- Four subjects: `english`, `science`, `math`, `zhongwen`.
- The program keys are `primary`, `reading`, `science`, `math`, `zhongwen`, `storytime`, `games`.
- `primary` and `reading` both serve `english`.
- `storytime` and `games` come with `english` (Q9).

Q9 asks whether Storytime and Advantage Games always count as English. The default is `english`, from the plan. The owner confirms for each school contract. Q9 is decided by the PM 2026-12-10.

### 2.2 The sign-in systems

| Key | System | Code | Apps |
|---|---|---|---|
| A | Shared sign-in code. Each app runs it on its own database. | `packages/api/src/routes/auth/login.ts`, `packages/auth/src/session.ts` | Primary, Reading, Science, Advantage Games |
| B | Accounts. It is the company sign-in service and the OIDC issuer. | `apps/accounts/app/api/oidc/`, `packages/auth/src/company-identity/client.ts` | Codecamp, Sales, Marketing, Accounting, Workbooks. Accounts issues the sessions. |
| C | Storytime own accounts. | `apps/storytime/lib/auth/`, `packages/db/src/schema/storytime/index.ts` | Storytime |
| None | No sign-in of its own. | — | www, the session service, the job worker, the console |

### 2.3 Database name evidence

- `example` means the name comes from a `.env.example` localhost URL. It is not a verified production name.
- `verified` means the repo shows the name in a deployment file or a Secret Manager secret name. The cell names that file or secret.
- `not verified` means no repo file proves the name.

### 2.4 The basis column

- `default` means the subject comes from Q1.
- `from code` means the fact comes from code evidence in the main tree.
- `not verified` means no code or deployment file proves the fact.

## 3. The map

| Program key | App or service | App directory | Host | Subject | Sign-in today | Database name and source | Evidence | Basis |
|---|---|---|---|---|---|---|---|---|
| `primary` | Primary Advantage | `apps/primary-advantage` | `primary.reading-advantage.com` | `english` | A | `primary_advantage`: example, `apps/primary-advantage/.env.example`. Secret `PRIMARY_V2_DATABASE_URL` in `apps/primary-advantage/cloudbuild.yaml`. Live name: not verified. | `apps/primary-advantage/configs/site-config.ts`, `apps/primary-advantage/app/api/auth/login/route.ts` | default |
| `reading` | Reading Advantage | `apps/reading-advantage` | `app.reading-advantage.com` | `english` | A | `reading_advantage`: example, `apps/reading-advantage/.env.example`. Live name: not verified. | `apps/reading-advantage/configs/site-config.ts`, `apps/reading-advantage/app/api/auth/login/route.ts` | default |
| `science` | Science Advantage | `apps/science-advantage` | none | `science` | A | `science_advantage`: example, `apps/science-advantage/.env.example`. No deployment file. Live name: not verified. | `apps/science-advantage/README.md`, `apps/science-advantage/app/api/auth/login/route.ts` | from code |
| `math` | Math Advantage | none. No app today. | none | `math` | none | not verified | `apps/www-reading-advantage/src/locales/pages/products/math-advantage.ts` | default |
| `zhongwen` | Zhongwen Advantage | none. No app today. | none | `zhongwen` | none | not verified | `apps/www-reading-advantage/src/locales/pages/products/zhongwen-advantage.ts` | default |
| `storytime` | Storytime | `apps/storytime` | `storytime.reading-advantage.com` | `english` (Q9, decided by the PM 2026-12-10) | C | `storytime`: code names the dedicated database. The secret name is `STORYTIME_DATABASE_URL`. No deployment file names a live database. | `apps/storytime/lib/auth/store.ts`, `packages/db/src/schema/storytime/index.ts`, `apps/storytime/lib/auth/cookie.ts` | default |
| `games` | Advantage Games | `apps/advantage-games` | none | `english` (Q9, decided by the PM 2026-12-10) | A | The shared app schema through `@reading-advantage/db`. Name: not verified. | `apps/advantage-games/src/lib/auth/server.ts`, `apps/advantage-games/src/app/api/auth/login/route.ts`, `apps/advantage-games/package.json` | default |
| `codecamp` | CodeCamp Advantage | `apps/codecamp-advantage` | `codecamp.reading-advantage.com` | `outside` | B | `codecamp_advantage`: example, `apps/codecamp-advantage/.env.example`. Secret `CODECAMP_DATABASE_URL` in `apps/codecamp-advantage/cloudbuild.yaml`. | `apps/codecamp-advantage/cloudbuild.yaml`, `apps/codecamp-advantage/lib/company-oidc.ts` | from code |
| `tutor` | Tutor Advantage | none. No app today. | `tutor.reading-advantage.com` | `outside` | not verified | not verified | `measure/tracks/directory_contract_20261207/dns-records.md`, `apps/www-reading-advantage/src/locales/pages/products/tutor-advantage.ts` | not verified |
| `accounts` | Accounts | `apps/accounts` | `accounts.reading-advantage.com` | `outside` | B. It issues the sessions for system B. | `company_identity`: example, `apps/accounts/.env.example`. Secret `COMPANY_AUTH_DATABASE_URL` in `apps/accounts/cloudbuild.yaml`. | `apps/accounts/cloudbuild.yaml`, `apps/accounts/app/api/oidc/` | from code |
| `accounting` | Accounting | `apps/accounting` | `accounting.reading-advantage.com` | `outside` | B | `accounting`: code path in `packages/db/src/accounting/environment.ts`. The local example says `reading_advantage`. Secret `ACCOUNTING_DATABASE_URL` in `apps/accounting/cloudbuild.yaml`. | `apps/accounting/cloudbuild.yaml`, `apps/accounting/app/lib/auth.ts`, `packages/db/src/accounting/client.ts` | from code |
| `marketing` | Marketing | `apps/marketing` | `marketing.reading-advantage.com` | `outside` | B | `marketing`: example, `apps/marketing/.env.example`. Secret `MARKETING_DATABASE_URL` in `apps/marketing/cloudbuild.yaml`. | `apps/marketing/cloudbuild.yaml`, `apps/marketing/app/lib/auth.ts` | from code |
| `sales` | Sales Advantage | `apps/sales-advantage` | `sales.reading-advantage.com` | `outside` | B | Name not stated. The local example says `reading_advantage`. Secrets `SALES_DATABASE_URL` and `SALES_LEGACY_DATABASE_URL` in `apps/sales-advantage/cloudbuild.yaml`. | `apps/sales-advantage/cloudbuild.yaml`, `apps/sales-advantage/lib/company-oidc.ts` | from code |
| `workbooks` | Workbooks | `apps/workbooks` | `workbooks.reading-advantage.com` | `outside` | B | Name not stated. Secret `WORKBOOKS_DATABASE_URL` in `apps/workbooks/cloudbuild.yaml`. | `apps/workbooks/cloudbuild.yaml`, `apps/workbooks/app/lib/company-oidc.ts` | from code |
| `www` | www Reading Advantage | `apps/www-reading-advantage` | `www.reading-advantage.com` | `outside` | none | none | `apps/www-reading-advantage/cloudbuild.yaml`, `apps/www-reading-advantage/src/proxy.ts` | from code |
| `activity-vinext-fixture` | none. A build fixture for the activity runtime. | `apps/activity-vinext-fixture` | none | `outside` | none | none | `apps/activity-vinext-fixture/package.json` | from code |
| `session-service` | the Advantage Games session service | `services/session-service` | none | `outside` | none | none of its own. The room store is memory or Redis. | `services/session-service/src/server.ts`, `services/session-service/src/config.ts` | from code |
| `worker` | the job worker | `services/worker` | none | `outside` | none | none of its own | `services/worker/src/main.ts`, `services/worker/deploy/oci-contract.json` | from code |
| `console` | the console | none. No app today. | `school.reading-advantage.com` (Q4 proposal) | `outside` | none | not verified | `measure/tracks/directory_contract_20261207/spec.md`, Q4 | not verified |

Rows with subject `outside` are outside the subject map. They take no licence seat and no school membership.

### 3.1 Supporting evidence for the subject values

- Primary Advantage reads English books for grades 3 to 6. `apps/primary-advantage/README.md`
- Reading Advantage records a CEFR level per user. `packages/db/src/schema/users.ts`
- Science Advantage states that it is the K-12 science learning experience. `apps/science-advantage/README.md`
- Storytime Advantage states that it is an English app for ages 4 to 8. `apps/www-reading-advantage/src/locales/pages/products/storytime-advantage.ts`
- Advantage Games is a set of vocabulary games with English answers. `apps/advantage-games/README.md`

## 4. Subjects with no app today

Math Advantage and Zhongwen Advantage have no app folder. The www site has a product page for each.

- Math Advantage: `apps/www-reading-advantage/src/locales/pages/products/math-advantage.ts`
- Zhongwen Advantage: `apps/www-reading-advantage/src/locales/pages/products/zhongwen-advantage.ts`

Both pages state that the app is under construction on the Primary Advantage base. Both have the default subjects `math` and `zhongwen`.

Tutor Advantage has no app folder. The DNS record list names a Cloud Run service `tutor-pwa` for `tutor.reading-advantage.com`. The sign-in system and the database are not verified.

The console app does not exist today. `apps/console` is absent. Q4 proposes the host `school.reading-advantage.com`. Daniel decides the public console host (Q4 of `spec.md`).

Q9 asks whether Storytime and Advantage Games always count as English. The default is `english`, from the plan. Q9 is decided by the PM 2026-12-10. The owner confirms for each school contract.

The directory needs a program key and a host name for each subject program before a licence can name the subject.

## 5. Gaps

These rows are not settled by the code. Each one stays open and has a later track or a named decider. None of them blocks the directory schema.

1. **Science Advantage host.** The repo states no live host. An archived document names `science-advantage.vercel.app`. The app has no Dockerfile and no Cloud Build file. It has `vercel.json`. `apps/science-advantage/docs/archive/architecture/security-performance.md`, `apps/science-advantage/vercel.json` Later track: the Science program track, after track 10.
2. **Science Advantage future.** A decision marks the app for deletion after a salvage step. `measure/tracks/science_advantage_relaunch_20261006/decisions.md` D10 Later track: the Science program track, after track 10.
3. **Advantage Games host and database.** The repo states neither. The app reads the shared schema through `@reading-advantage/db`. `apps/advantage-games/package.json` Later track: the Advantage Games program track, after track 10.
4. **Workbooks database.** The repo names the secret only. `apps/workbooks/cloudbuild.yaml` Owner: the Workbooks app track. The directory does not read this database.
5. **Sales Advantage database.** The local example names `reading_advantage`. The deploy secrets are `SALES_DATABASE_URL` and `SALES_LEGACY_DATABASE_URL`. The live name is not stated. `apps/sales-advantage/.env.example`, `apps/sales-advantage/cloudbuild.yaml` Owner: the Sales app track. The directory does not read this database.
6. **The Accounting local example is stale.** It names `reading_advantage`. The dedicated client accepts only the `accounting` pathname. `apps/accounting/.env.example`, `packages/db/src/accounting/environment.ts` Owner: the Accounting app track. The directory does not read this database.
7. **Storytime has no school scope.** The accounts table has no school column and no tenant scopes it. A Storytime row cannot join a school licence until a school mapping exists. `packages/db/src/schema/storytime/index.ts` Later track: track M (id mapping and mirror) and the Storytime program track.
8. **Advantage Games has no stated host owner.** The shared schema holds a school column on `users` and on `game_completions`. The repo does not state which host owns each game result. `packages/db/src/schema/analytics.ts` Later track: the Advantage Games program track, after track 10.
9. **No subject column exists today.** The licence table names a school, a seat count and dates. The user table has no subject. `packages/db/src/schema/licenses.ts`, `packages/db/src/schema/users.ts` Closed by the directory schema of track 3, which adds the subject to the licence.
10. **The Accounts catalogue is short.** It lists Marketing, Sales and Codecamp. Accounting and Workbooks are OIDC clients but are not in the catalogue. `apps/accounts/lib/server/application-catalogue.ts` Later track: the console track, where the console becomes an Accounts client (SES-8).
11. **The session service is not containerized.** The folder has no Dockerfile. The APK multiplayer track is still open. `services/session-service/`, `measure/tracks.md` Later track: the open APK multiplayer track.
12. **The console app does not exist.** `apps/console` is absent. Q4 proposes `school.reading-advantage.com`. Daniel decides the public console host (Q4 of `spec.md`). `measure/tracks/directory_contract_20261207/spec.md`, Q4 Later track: the console track.
13. **Storytime and Advantage Games under English is a question.** Q9 asks the question. The default is `english`, from the plan. Q9 is decided by the PM 2026-12-10. The owner confirms for each school contract.
14. **Tutor has no app.** No folder under `apps/` serves Tutor. The DNS names a Cloud Run service `tutor-pwa`. The sign-in system and the database are not verified. Tutor takes no licence seat. A later program track names its sign-in. `measure/tracks/directory_contract_20261207/dns-records.md`

## 6. What this map means for the directory

- One licence names one subject. The subject values in section 3 are the licence subjects.
- Primary and Reading share one English seat by default.
- Storytime and Advantage Games ride the English licence by default. They add no seat.
- Staff apps keep the Accounts sign-in. They take no seat and no school membership.
- Rows marked `outside` take no seat and no school membership.
- The Storytime and games programs have no school scope today. Their rows stay out of school totals until a school mapping exists.
- The directory database name is `school_directory`. Q10 is decided by the PM 2026-12-10.
