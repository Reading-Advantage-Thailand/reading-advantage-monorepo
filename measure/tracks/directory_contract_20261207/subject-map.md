# Program-to-subject map

Track: `directory_contract_20261207`. Task 1.3.
Date: 2026-12-10.
Scope: documents only. No code changed. No migration. No production change.

## 1. Purpose

This map names every app and program-like service in the monorepo.

It gives the subject each program serves, the sign-in system it uses today, and the database it uses today.

A licence in the directory names one subject. This map gives the subject value for each program.

## 2. Rules for this map

### 2.1 The subjects

The plan default in section 7, question 1 applies until the owner answers.

- Four subjects: English, Science, Math, Zhongwen.
- Primary Advantage and Reading Advantage are both English.
- Storytime and Advantage Games come with English.

### 2.2 The sign-in systems

| Key | System | Code | Apps |
|---|---|---|---|
| A | Shared sign-in code. Each app runs it on its own database. | `packages/api/src/routes/auth/login.ts`, `packages/auth/src/session.ts` | Primary, Reading, Science, Advantage Games |
| B | Accounts. It is the company sign-in service and the OIDC issuer. | `apps/accounts/app/api/oidc/`, `packages/auth/src/company-identity/client.ts` | Codecamp, Sales, Marketing, Accounting, Workbooks. Accounts issues the sessions. |
| C | Storytime own accounts. | `apps/storytime/lib/auth/`, `packages/db/src/schema/storytime/index.ts` | Storytime |
| None | No sign-in of its own. | — | www, the session service, the job worker |

### 2.3 The basis column

- `default` means the subject comes from the plan default in section 2.1.
- `from code` means the subject or the program fact comes from code evidence in the main tree.

## 3. The map

| App or service | Program name | Host name in the repo | Subject | Sign-in today | Database today | Evidence | Basis |
|---|---|---|---|---|---|---|---|
| `apps/primary-advantage` | Primary Advantage | `primary.reading-advantage.com` | English | A | `primary_advantage` | `apps/primary-advantage/configs/site-config.ts`, `apps/primary-advantage/app/api/auth/login/route.ts`, `apps/primary-advantage/.env.example` | default |
| `apps/reading-advantage` | Reading Advantage | `app.reading-advantage.com` | English | A | `reading_advantage` | `apps/reading-advantage/configs/site-config.ts`, `apps/reading-advantage/app/api/auth/login/route.ts`, `apps/reading-advantage/.env.example` | default |
| `apps/science-advantage` | Science Advantage | none stated in the repo | Science | A | `science_advantage` | `apps/science-advantage/README.md`, `apps/science-advantage/app/api/auth/login/route.ts`, `apps/science-advantage/.env.example` | from code |
| `apps/storytime` | Storytime | `storytime.reading-advantage.com` | English | C | `storytime` | `apps/storytime/lib/auth/store.ts`, `apps/storytime/lib/auth/cookie.ts`, `packages/db/src/schema/storytime/index.ts` | default |
| `apps/advantage-games` | Advantage Games | none stated in the repo | English | A | the shared app schema through `@reading-advantage/db`. The database name is not stated in the repo. | `apps/advantage-games/src/lib/auth/server.ts`, `apps/advantage-games/src/app/api/auth/login/route.ts`, `apps/advantage-games/package.json` | default |
| `apps/accounts` | Accounts | `accounts.reading-advantage.com` | staff or company, no subject | B. It issues the sessions for system B. | `company_identity` | `apps/accounts/cloudbuild.yaml`, `apps/accounts/app/api/oidc/`, `apps/accounts/.env.example` | from code |
| `apps/accounting` | Accounting | `accounting.reading-advantage.com` | staff or company, no subject | B | `accounting`. The app uses the dedicated runtime client. | `apps/accounting/cloudbuild.yaml`, `apps/accounting/app/lib/auth.ts`, `packages/db/src/accounting/client.ts`, `packages/db/src/accounting/runtime.ts` | from code |
| `apps/marketing` | Marketing | `marketing.reading-advantage.com` | staff or company, no subject | B | `marketing` | `apps/marketing/cloudbuild.yaml`, `apps/marketing/app/lib/auth.ts`, `apps/marketing/.env.example` | from code |
| `apps/sales-advantage` | Sales Advantage | `sales.reading-advantage.com` | staff or company, no subject | B | the local example names `reading_advantage`. The deploy secret is `SALES_DATABASE_URL`. The live name is not stated in the repo. | `apps/sales-advantage/cloudbuild.yaml`, `apps/sales-advantage/lib/company-oidc.ts`, `apps/sales-advantage/.env.example` | from code |
| `apps/codecamp-advantage` | CodeCamp Advantage | `codecamp.reading-advantage.com` | staff or company, no subject | B | `codecamp_advantage` | `apps/codecamp-advantage/cloudbuild.yaml`, `apps/codecamp-advantage/lib/company-oidc.ts`, `apps/codecamp-advantage/.env.example` | from code |
| `apps/workbooks` | Workbooks | `workbooks.reading-advantage.com` | staff or company, no subject | B | the deploy secret is `WORKBOOKS_DATABASE_URL`. The database name is not stated in the repo. | `apps/workbooks/cloudbuild.yaml`, `apps/workbooks/app/lib/company-oidc.ts` | from code |
| `apps/www-reading-advantage` | www Reading Advantage | `www.reading-advantage.com` | staff or company, no subject | none | none | `apps/www-reading-advantage/cloudbuild.yaml`, `apps/www-reading-advantage/src/proxy.ts` | from code |
| `apps/activity-vinext-fixture` | none. It is a build fixture for the activity runtime. | none stated in the repo | not a program, no subject | none | none | `apps/activity-vinext-fixture/package.json` | from code |
| `services/session-service` | the Advantage Games session service | none stated in the repo | English, through Advantage Games | none | none of its own. The room store is memory or Redis. | `services/session-service/src/server.ts`, `services/session-service/src/config.ts` | default |
| `services/worker` | the job worker | none stated in the repo | staff or company, no subject | none | none of its own | `services/worker/src/main.ts`, `services/worker/deploy/oci-contract.json` | from code |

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

Both pages state that the app is under construction on the Primary Advantage base.

The directory needs a program key and a host name for each subject program before a licence can name the subject.

## 5. Gaps

These rows are not settled by the code. Each one needs an answer before the directory schema freezes.

1. **Science Advantage host.** The repo states no live host. An archived document names `science-advantage.vercel.app`. The app has no Dockerfile and no Cloud Build file. It has `vercel.json`. `apps/science-advantage/docs/archive/architecture/security-performance.md`, `apps/science-advantage/vercel.json`
2. **Science Advantage future.** A decision marks the app for deletion after a salvage step. `measure/tracks/science_advantage_relaunch_20261006/decisions.md` D10
3. **Advantage Games host and database.** The repo states neither. The app reads the shared schema through `@reading-advantage/db`. `apps/advantage-games/package.json`
4. **Workbooks database.** The repo names the secret only. `apps/workbooks/cloudbuild.yaml`
5. **Sales Advantage database.** The local example names `reading_advantage`. The deploy secret is `SALES_DATABASE_URL`. The live name is not stated. `apps/sales-advantage/.env.example`, `apps/sales-advantage/cloudbuild.yaml`
6. **The Accounting local example is stale.** It names `reading_advantage`. The dedicated client accepts only the `accounting` pathname. `apps/accounting/.env.example`, `packages/db/src/accounting/environment.ts`
7. **Storytime has no school scope.** The accounts table has no school column and no tenant scopes it. A Storytime row cannot join a school licence until a school mapping exists. `packages/db/src/schema/storytime/index.ts`
8. **Advantage Games has no stated host owner.** The shared schema holds a school column on `users` and on `game_completions`. The repo does not state which host owns each game result. `packages/db/src/schema/analytics.ts`
9. **No subject column exists today.** The licence table names a school, a seat count and dates. The user table has no subject. `packages/db/src/schema/licenses.ts`, `packages/db/src/schema/users.ts`
10. **The Accounts catalogue is short.** It lists Marketing, Sales and Codecamp. Accounting and Workbooks are OIDC clients but are not in the catalogue. `apps/accounts/lib/server/application-catalogue.ts`
11. **The session service is not containerized.** The folder has no Dockerfile. The APK multiplayer track is still open. `services/session-service/`, `measure/tracks.md`

## 6. What this map means for the directory

- One licence names one subject. The subject values in section 3 are the licence subjects.
- Primary and Reading share one English seat by default.
- Storytime and Advantage Games ride the English licence by default. They add no seat.
- Staff apps keep the Accounts sign-in. They take no seat and no school membership.
- The Storytime and games programs have no school scope today. Their rows stay out of school totals until a school mapping exists.
