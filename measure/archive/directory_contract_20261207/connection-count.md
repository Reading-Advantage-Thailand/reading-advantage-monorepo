RESULT: FAIL
# Connection count for the directory

RESULT: FAIL (count dated 2026-12-10). The verified limit of 50 gives an application budget of 42 (50 - 3 superuser - 5 administration). Basis: both as two named lines. Steady worst case, no overlap: 1,336 connections. Rollout worst case, factor 2: 2,656 connections. Headroom is -1,294 steady and -2,614 with rollout. The gate uses the rollout line. Track 3 stays blocked.

Track: `directory_contract_20261207`. Phase 1, task 1.4. Gate: FAIL-8. The file holds no secret and no connection string.

## 1. Method

Every command was read-only. The session opened no database connection. The session printed no secret value. No migration ran. No production write happened. No Task opened in track 1.

Commands used:

- `gcloud sql instances list --project=reading-advantage`
- `gcloud sql instances describe cloud-sql --project=reading-advantage`
- `gcloud sql databases list --instance=cloud-sql --project=reading-advantage`
- `gcloud run services list` and `gcloud run services describe` in each project
- `gcloud run jobs list` and `gcloud run jobs describe` in the reading-advantage project

The projects `primary-advantage`, `codecamp-advantage`, `www-reading-advantage`, and `tutor-advantage` hold no Cloud SQL instance. The projects `science-advantage` and `zhongwen-advantage` refuse read access.

## 2. The limit and the budget

One instance holds the databases of every app that the session could check. Each row names its source.

| Fact | Value | Source |
| --- | --- | --- |
| Instance | `cloud-sql` | `gcloud sql instances list --project=reading-advantage` |
| Project and region | `reading-advantage`, `asia-southeast1` | same command |
| Tier | `db-g1-small`, VERIFIED 2026-12-10 | `gcloud sql instances describe cloud-sql --project=reading-advantage`; live read below |
| Memory class | small, about 1.7 GB | Google machine series for `db-g1-small` |
| Edition and version | Enterprise, PostgreSQL 17 | same describe command |
| Availability | zonal | same describe command |
| Database flags | none, `settings.databaseFlags` is null | same describe command |
| `max_connections` | 50, VERIFIED 2026-12-10 | Google default for the small memory class; live read below |
| `superuser_reserved_connections` | 3, VERIFIED 2026-12-10 | PostgreSQL default; live read below |
| Administration reserve | 5 | `spec.md`, section 14, task 1.4, "an administration reserve of 5" |
| Application budget | 42 = 50 - 3 - 5 | computed from the three rows above |
| Connector enforcement | not required | same describe command, `settings.connectorEnforcement` |

Google sets `max_connections` from the memory of the largest instance in the replication chain. The table gives 25 for the tiny class and 50 for the small class. The instance sets no flag, so the default applies. The plan value of about 50 shared connections matches this tier. The live read below confirms the value.

FAIL-8 in `spec.md` section 13 stops track 3 when the count fails. Section 14 task 1.4 sets the PASS rule: worst case plus reserve must not exceed `max_connections` minus `superuser_reserved_connections`. With the reserve of 5, the worst case must not exceed 42. The live read below confirms the limit of 50 and the reserve of 3. The result stays FAIL because the worst case exceeds the budget.

No pooler runs in front of the instance today. The deployed Cloud Run services hold no Cloud SQL volume. Each client connection becomes one database session. Connector enforcement is off, so the connector is optional.

## Live read, 2026-12-10

The PM ran the three read-only statements through the Cloud SQL proxy. The run was late evening, Bangkok time. No write, no migration and no cloud login ran.

| Fact | Live value | Equals the assumption |
| --- | --- | --- |
| Instance | `reading-advantage:asia-southeast1:cloud-sql` | yes |
| Tier | `db-g1-small`; Enterprise, PostgreSQL 17, zonal | yes |
| `max_connections` | 50 | yes |
| `superuser_reserved_connections` | 3 | yes |
| Open sessions | 14 | not an assumption |
| Application sessions | 6 | not an assumption |

The 14 sessions break down as follows: 5 sessions of database `tutor_advantage` (role `postgres`), 1 session of `primary_v2` (role `postgres`; the reading session's own connection), 2 sessions of `cloudsqladmin` (role `cloudsqladmin`), 1 background session of `cloudsqladmin` with no database, and 5 background processes with no role. The application part was 6.

The three assumed values equal the live values: the limit of 50, the reserve of 3 and the tier `db-g1-small`. The application budget stays 42 = 50 - 3 - 5. The worst cases of section 9 exceed this budget, so the result stays FAIL.

## 3. The two statements the PM runs

This count opened no database connection. The PM runs the statements below on the instance `cloud-sql` in the project `reading-advantage`. The PM is the person who runs them. All statements are read-only and change no row.

```sql
SHOW max_connections;
SHOW superuser_reserved_connections;
SELECT count(*) FROM pg_stat_activity;
```

`SHOW max_connections;` returns the live limit. `SHOW superuser_reserved_connections;` returns the live reserve. `SELECT count(*) FROM pg_stat_activity;` returns the open session count at the moment of the run. The PM ran these three statements on 2026-12-10; the live read section records the values. The values 50, 3 and the tier `db-g1-small` are verified.

The pooler setting of option 2 in section 10 has a third check. The pooler does not exist yet. After a build track creates it, the PM runs `SHOW DATABASES;` and `SHOW CONFIG;` on the pooler admin console. Both are read-only. The PM adds the server cap of every row of `SHOW DATABASES;`. The sum must not exceed the total cap T of section 10. `SHOW CONFIG;` must show a reserve pool of 0 and one pooler instance.

## 4. Pool size per process

| Pool | Size | Path |
| --- | --- | --- |
| Application pool | 3 | `packages/db/src/connection-options.ts:49`, `DEFAULT_POOL_MAX` |
| Application pool override | `DATABASE_POOL_MAX` | `packages/db/src/connection-options.ts:51` |
| Privileged pool | 1 | `packages/db/src/privileged.ts:32` |
| Company identity pool | 3 | `packages/db/src/company-identity/client.ts:242` |
| Accounting pool | 3 | `packages/db/src/accounting/client.ts:113` |
| Storytime pool | 3 | `packages/backend/src/modules/storytime-access/runtime.ts:19` |
| Migration pool | 1 | `packages/db/src/migration.ts:188` |
| Learning pool of a new subject app | 3, assumed | `packages/db/src/connection-options.ts:49`, `DEFAULT_POOL_MAX`. The apps do not run yet. |
| Primary evidence pool | 2 | `apps/primary-advantage/lib/primary-evidence-sql.ts:16` |

Primary holds two pools in one process. The main pool holds 3. The evidence queue holds 2, because the route path builds a second client at `apps/primary-advantage/lib/primary-evidence-queue.ts:15`. The `learning-service` holds three pools of 3, so its pool per process is 9. The evidence is `measure/archive/credential_rotation_20261206/inventory.md:278-280`.

The pools per process in section 5 are the sum of the pools of one process. The second Primary pool of 2 is the evidence queue. The directory pool of 2 applies to a learner process (SES-9). The directory pool of 1 applies to a job process.

A new subject app has its own learning database (Q3 of `spec.md`), so it holds a learning pool and a directory pool. The count assumes the default pool of 3 for the learning pool of Science, Math and Zhongwen. The Science app exists in the repository but has no Cloud Run service. The assumption for Math and Zhongwen follows the Primary base that their product pages name.

## 5. Service caps and worst case

Every service with a pool reaches the shared instance. The database list of the instance holds the databases of each app. The list holds `reading_advantage_v2`, `reading_advantage`, `primary_v2`, `primary_advantage`, `codecamp_advantage`, `sales_advantage`, `marketing`, `accounting`, `company_identity`, `storytime`, `tutor_advantage`, and `tutor_advantage_staging`.

"Steady worst case" below means current cap times pools per process. "Rollout worst case" adds the factor of 2 of section 7. New apps have no current cap. Their worst case uses the planned caps of the earlier version of this file: 2 for Science, Math and Zhongwen, and 3 for the console. Each new subject app holds its own learning pool of 3 and a directory pool of 2. The console holds a directory pool of 2 only.

| Service | Current cap | Proposed cap | Pools per process (explicit sum) | Steady worst case | Rollout worst case |
| --- | --- | --- | --- | --- | --- |
| `reading-advantage-web` | 4 | 2 | 3 application + 2 directory = 5 | 4 × 5 = 20 | 20 × 2 = 40 |
| `primary-advantage-app` | 20 | 2 | 3 main + 2 evidence + 2 directory = 7 | 20 × 7 = 140 | 140 × 2 = 280 |
| `storytime-app` | 10 | 1 | 3 storytime + 2 directory = 5 | 10 × 5 = 50 | 50 × 2 = 100 |
| `accounts` | 20 | 3 | 3 application = 3 | 20 × 3 = 60 | 60 × 2 = 120 |
| `codecamp-advantage` in reading-advantage | 100 | 2 | 3 application = 3 | 100 × 3 = 300 | 300 × 2 = 600 |
| `codecamp-advantage` in codecamp-advantage | 100 | 2 | 3 application = 3 | 100 × 3 = 300 | 300 × 2 = 600 |
| `sales-advantage` | 100 | 3 | 3 application = 3 | 100 × 3 = 300 | 300 × 2 = 600 |
| `marketing` | 10 | 3 | 3 application = 3 | 10 × 3 = 30 | 30 × 2 = 60 |
| `accounting` | 10 | 3 | 3 accounting = 3 | 10 × 3 = 30 | 30 × 2 = 60 |
| `admin-console` | 3 | 1 | 3 application = 3 | 3 × 3 = 9 | 9 × 2 = 18 |
| `finance-mlm-service` | 3 | 1 | 3 application = 3 | 3 × 3 = 9 | 9 × 2 = 18 |
| `identity-service` | 3 | 1 | 3 company identity = 3 | 3 × 3 = 9 | 9 × 2 = 18 |
| `learning-service` | 3 | 1 | 3 + 3 + 3 = 9 | 3 × 9 = 27 | 27 × 2 = 54 |
| `science-advantage`, proposed | none | 2 | 3 learning + 2 directory = 5 | 2 × 5 = 10 | 10 × 2 = 20 |
| `math-advantage`, proposed | none | 2 | 3 learning + 2 directory = 5 | 2 × 5 = 10 | 10 × 2 = 20 |
| `zhongwen-advantage`, proposed | none | 2 | 3 learning + 2 directory = 5 | 2 × 5 = 10 | 10 × 2 = 20 |
| `console`, proposed | none | 3 | 2 directory = 2 | 3 × 2 = 6 | 6 × 2 = 12 |
| Sum of the service rows | | | | 20 + 140 + 50 + 60 + 300 + 300 + 300 + 30 + 30 + 9 + 9 + 9 + 27 + 4 + 4 + 4 + 6 = 1,320 | 40 + 280 + 100 + 120 + 600 + 600 + 600 + 60 + 60 + 18 + 18 + 18 + 54 + 20 + 20 + 20 + 12 = 2,640 |

The services `www-reading-advantage`, `student-liff` and `tutor-pwa` hold no database pool. They add 0. The rollout overlap of section 7 is in each rollout cell.

Evidence for the current caps and the pools:

- `gcloud run services describe` in each project gives the max instances and the concurrency.
- `apps/accounts/cloudbuild.yaml:31` gives 20 for Accounts.
- `apps/codecamp-advantage/cloudbuild.yaml:37` gives 100 for Codecamp.
- `apps/sales-advantage/cloudbuild.yaml:60` gives 100 for Sales.
- `apps/marketing/cloudbuild.yaml:47` gives 10 for Marketing.
- `apps/accounting/cloudbuild.yaml:38` gives 10 for Accounting.
- `measure/tracks/reading_phase_1_20261127/release-6-commands.md:161` gives 4 for Reading.
- `measure/archive/credential_rotation_20261206/inventory.md:278` binds the Tutor database secrets to the Tutor services.
- `docs/deployment/tutor-switch-brief.md:100` names the shared instance for the Primary database that Tutor reads.

## 6. The five services without a cap

These services have no `max-instances` value. The earlier count assumed the Cloud Run default of 1,000. Google documents a default of 100 instances per revision at `https://cloud.google.com/run/docs/configuring/max-instances`. The gate fails under either value. The table uses 1,000 for continuity with the earlier count.

| Service | Current cap | Proposed cap | Pools per process | Steady worst case | Rollout worst case |
| --- | --- | --- | --- | --- | --- |
| `reading-advantage-review` | 1,000 assumed | 2 | 3 | 1,000 × 3 = 3,000 | 3,000 × 2 = 6,000 |
| `admin-console-staging` | 1,000 assumed | 1 | 3 | 1,000 × 3 = 3,000 | 3,000 × 2 = 6,000 |
| `finance-mlm-service-staging` | 1,000 assumed | 1 | 3 | 1,000 × 3 = 3,000 | 3,000 × 2 = 6,000 |
| `identity-service-staging` | 1,000 assumed | 1 | 3 | 1,000 × 3 = 3,000 | 3,000 × 2 = 6,000 |
| `learning-service-staging` | 1,000 assumed | 1 | 9 | 1,000 × 9 = 9,000 | 9,000 × 2 = 18,000 |
| Sum | | | | 3,000 + 3,000 + 3,000 + 3,000 + 9,000 = 21,000 | 6,000 + 6,000 + 6,000 + 6,000 + 18,000 = 42,000 |

The services `storytime-staging`, `student-liff-staging` and `tutor-pwa-staging` hold no database secret. They add nothing.

## 7. Rollout overlap

A Cloud Run deploy can run an old revision and a new revision together. The new revision scales up before the old one stops serving. Traffic can split across both revisions. Both revisions can reach the same cap. Source: `https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration`, which states that requests may reach a new or a previous revision during the transition. Source for the cap: `https://cloud.google.com/run/docs/configuring/max-instances`, which sets max instances per revision.

The factor assumed here is 2. Worst case equals current cap times pool per process times 2. Jobs and proxies do not run as revisions, so the factor does not apply to them. A deploy of one service doubles only that service. The table applies 2 to every service to bound the case where a deploy runs on any service.

## 8. Jobs and proxies

Each job runs one task and holds one connection. The job list of the reading-advantage project holds five such jobs: `reading-advantage-review-db-migrate`, `tutor-advantage-db-inspect`, `tutor-advantage-db-migrate`, `tutor-advantage-db-migrate-staging`, and `tutor-advantage-db-recover`. They add 5.

The build steps run the Cloud SQL proxy during a deploy. Two such steps can run at once, as the guard and the migration in `apps/primary-advantage/cloudbuild-traffic.yaml:35` and `apps/primary-advantage/cloudbuild-traffic.yaml:44`. They add 2.

Six day-facts jobs add one connection each. They add 6.

The mirror job of MAP-2 and MAP-4 runs each hour in school hours. One execution reads the Primary database, reads the Reading database and writes the directory. It holds 1 + 1 + 1 = 3 connections. The count assumes one execution at a time. A build track must enforce this with a lock or with one task and parallelism 1. A job does not run as a revision, so the factor of 2 does not apply.

The jobs and the proxies add 5 + 2 + 6 + 3 = 16.

## 9. The worst case against the budget

Basis: both as two named lines. The steady line assumes no rollout overlap. The rollout line uses the factor of 2 of section 7. The gate uses the rollout line as the binding case. The budget is 42 in every row.

| Case | Connections (explicit sum) | Budget | Headroom |
| --- | --- | --- | --- |
| Before the directory, capped services, steady | 1,216 + 13 = 1,229 | 42 | -1,187 |
| Before the directory, capped services with rollout | 2,432 + 13 = 2,445 | 42 | -2,403 |
| After the directory, capped services, steady | 1,216 + 104 = 1,320, then 1,320 + 16 = 1,336 | 42 | -1,294 |
| After the directory, capped services with rollout | 2,432 + 208 = 2,640, then 2,640 + 16 = 2,656 | 42 | -2,614 |
| After the directory, all services with rollout | 2,656 + 42,000 = 44,656 | 42 | -44,614 |

The steady addition has two parts. The directory pools add 8 + 40 + 20 + 4 + 4 + 4 + 6 = 86. The learning pools of the three new subject apps add 2 × 3 + 2 × 3 + 2 × 3 = 18. The steady addition is 86 + 18 = 104. The rollout addition is 2 × 104 = 208. The jobs and the proxies of section 8 add 16 in every case after the directory. The 16 is 5 jobs, 2 proxy steps, 6 day-facts jobs and 3 for the mirror job. Before the directory they add 13, because the mirror job does not exist.

The directory pool of 2 per learner process is not the cause. The declared caps of the existing services exceed the budget before the directory exists. The instance relies on most services scaling to zero when idle. The idle state today holds 6 connections. The services with one minimum instance are Sales at 3 and Codecamp in its own project at 3.

## 10. No-spend options, in order of preference

The numbers below use the proposed caps of section 5, the rollout factor of 2 and the directory pools of SES-9. They include the learning pools of the new subject apps and the mirror job. The budget is 42. At the proposed caps alone, the worst case is 326 = 310 + 16. The 310 is the sum of 22 service values. 20 + 28 + 10 + 18 + 12 + 12 + 18 + 18 + 18 + 6 + 6 + 6 + 18 + 20 + 20 + 20 + 12 + 12 + 6 + 6 + 6 + 18 = 310. The 16 is jobs and proxies. Headroom: 42 - 326 = -284. It does not fit.

### Option 1: smaller pools per process

Set every pool to 1 connection. Set the directory pool to 1 for a learner process and 1 for a job. Add an idle timeout so a closed request frees its connection. The idle timeout lowers the steady state. It does not lower the worst case, because the gate assumes every pool is full.

Worst case: 130 = 114 + 6 + 5 + 2 + 3. The 22 services give 8 + 12 + 4 + 6 + 4 + 4 + 6 + 6 + 6 + 2 + 2 + 2 + 6 + 8 + 8 + 8 + 6 + 4 + 2 + 2 + 2 + 6 = 114. The 6 is the day-facts jobs. The 5 and the 2 are the jobs and the proxy. The 3 is the mirror job. Headroom: 42 - 130 = -88. It does not fit.

### Option 2: one shared pooler for the services

Run one PgBouncer service in transaction mode on Cloud Run in the project `reading-advantage`. A managed pooler from the platform gives the same cap if the platform offers one. No tier change is needed.

The cap rule is a total server cap T across all database and role pairs. A cap for each pair is not enough. A pooler holds a server pool for each pair of database and role. The pairs multiply the connections that the instance sees. PgBouncer has no single setting for the total. The build track sets a cap for each database, with one pooled role for each database. The caps must add up to T. The reserve pool must be 0, because it adds connections above the cap. The pooler runs as one instance only. A second instance would hold its own pools.

Choose T = 17. The pairs and their caps are:

- Directory 3, Primary 2, Reading 2.
- Storytime 1, Science 1, Math 1, Zhongwen 1.
- Company identity 1, Codecamp 1, Sales 1, Marketing 1, Accounting 1.
- Tutor 1.

T = 3 + 2 + 2 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 = 17. The count assumes one role for each database. The count also assumes that the Admin console, Finance and Identity services use databases in this list. The pairs for these services are not verified.

Connection math: the clients connect to the pooler. These are client connections. They do not count against the instance. The six day-facts jobs and the mirror job also connect to the pooler. The pooler runs as two revisions during a deploy, so the server sees at most 2 × 17 = 34. Add 7 direct connections: 5 jobs and 2 proxy steps. Worst case: 34 + 7 = 41. Headroom: 42 - 41 = 1. It fits with 1 to spare.

The earlier count used N = 16 and did not state a total across pairs. A cap of 16 for each of 13 pairs allows 13 × 16 = 208 server connections. The total cap rule replaces that figure.

The fit holds only if both conditions hold. The live `max_connections` is 50 or more. The live `superuser_reserved_connections` is 3 or less. Section 3 names the statements. The margin is 1, so any new pair or any higher cap breaks the fit.

The app code already supports a pooler. `packages/db/src/connection-options.ts:69` sets `prepare: false` for a pooler. The routes of the jobs can use the pooler too. Then the 7 direct connections go away and the server sees only 34.

Counts as no-spend only if the pooler runs on capacity we already pay for. The PM checks that before a build track uses this option. Section 11 lists it as not verified.

### Option 3: fewer instances of an app

Lower `max-instances` to 1 for every app. Keep the current pools of 3, 5 and 9. Keep the directory pool of 2.

Worst case: 198 = 106 + 34 + 42 + 6 + 7 + 3. The 106 is the 13 services of section 5 at one instance. The 34 is the four new apps at one instance: 10 + 10 + 10 + 4. The 42 is the five services of section 6 at one instance. The 6 is the day-facts jobs. The 7 is the five jobs and two proxies. The 3 is the mirror job. Headroom: 42 - 198 = -156. It does not fit.

User-facing risk: one instance serves all traffic of an app. A traffic spike gives slow responses or errors. A rolling deploy has no second instance to absorb requests. An instance restart causes a visible sign-in delay.

### Combination that fits with no spend

Only option 2 fits with no spend. Options 1 and 3, alone or together, do not fit. Options 1 and 3 together give 82 = 66 + 6 + 7 + 3. The 22 services give 4 + 6 + 4 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 6 + 4 + 4 + 4 + 2 + 2 + 2 + 2 + 2 + 6 = 66. Headroom: 42 - 82 = -40. Combine option 2 with option 1 if the team also wants smaller client pools. The server total stays at T = 17.

### Daniel's gate, only when a build track needs it and no no-spend option fits

Raise the tier to `db-n1-standard-1` or a larger tier. The memory class starts at 3.75 GB. `max_connections` becomes 100, unverified for the larger tier. The application budget becomes 100 - 3 - 5 = 92. The proposed-cap worst case of 326 still exceeds 92. The pooler of option 2 is still needed. This is a spend decision for the owner. Track 1 opens no Task.

## 11. What this count could not verify

- The live `max_connections` value and the open session count were read on 2026-12-10. The live read section records them. The role list of the new apps stays unverified.
- The pool size of the Tutor `learning-service`. That code lives in another repository. The count assumes 3 per pool.
- The learning pool of Science, Math and Zhongwen. The apps do not run. The count assumes 3 per app, with a cap of 2.
- The mirror job. It does not exist. The count assumes 3 connections and one execution at a time.
- The pooler. It does not exist. The pair list, one role for each database, and the cost of the pooler service are not verified. The per-database cap as a way to bound the total is also not verified. The PM verifies `SHOW DATABASES;` and `SHOW CONFIG;` on the pooler when a pooler exists, as section 3 describes.
- The instance behind each database secret. The database list of the instance holds the database of each app, which supports the mapping.
- The current `max-instances` of the five services in section 6. The count assumes 1,000, and notes the documented default of 100.
- The live cap of a service during a deploy. Section 7 assumes a rollout factor of 2.

No production write, migration, DNS change or cloud login was made for this revision. No commit to another branch was made.

## 12. Gate decision

Date: 2026-12-10. Result: FAIL.

Gate decision: Verified 2026-12-10: the limit is 50 and the budget is 42; the result stays FAIL; no spend; track 3 stays blocked until a revised count passes; a spend question to Daniel comes only when track 3 starts and no no-spend option fits (PM 2026-12-10 23:35).
