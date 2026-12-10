# Connection count for the directory

RESULT: FAIL (count dated 2026-12-10). The unverified limit of 50 gives an application budget of 42 (50 - 3 superuser - 5 administration). Basis: both as two named lines. Steady worst case, no overlap: 1,315 connections. Rollout worst case, factor 2: 2,617 connections. Headroom is -1,273 steady and -2,575 with rollout. The gate uses the rollout line. Track 3 stays blocked.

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
| Tier | `db-g1-small` | `gcloud sql instances describe cloud-sql --project=reading-advantage` |
| Memory class | small, about 1.7 GB | Google machine series for `db-g1-small` |
| Edition and version | Enterprise, PostgreSQL 17 | same describe command |
| Availability | zonal | same describe command |
| Database flags | none, `settings.databaseFlags` is null | same describe command |
| `max_connections` | 50, unverified until section 3 | Google default for the small memory class |
| `superuser_reserved_connections` | 3 | PostgreSQL default |
| Administration reserve | 5 | `spec.md`, section 14, task 1.4, "an administration reserve of 5" |
| Application budget | 42 = 50 - 3 - 5 | computed from the three rows above |
| Connector enforcement | not required | same describe command, `settings.connectorEnforcement` |

Google sets `max_connections` from the memory of the largest instance in the replication chain. The table gives 25 for the tiny class and 50 for the small class. The instance sets no flag, so the default applies. The plan value of about 50 shared connections matches this tier.

FAIL-8 in `spec.md` section 13 stops track 3 when the count fails. Section 14 task 1.4 sets the PASS rule: worst case plus reserve must not exceed `max_connections` minus `superuser_reserved_connections`. With the reserve of 5, the worst case must not exceed 42. The value of 50 stays unverified until section 3. While it is unverified, the result stays FAIL.

No pooler runs in front of the instance today. The deployed Cloud Run services hold no Cloud SQL volume. Each client connection becomes one database session. Connector enforcement is off, so the connector is optional.

## 3. The two statements the PM runs

This count opened no database connection. The PM runs the two statements below on the instance `cloud-sql` in the project `reading-advantage`. The PM is the person who runs them. Both statements are read-only and change no row.

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
```

`SHOW max_connections;` returns the live limit. Replace 50 in section 2 with that value. `SELECT count(*) FROM pg_stat_activity;` returns the open session count today. The value 50 stays marked "unverified until then".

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
| Primary evidence pool | 2 | `apps/primary-advantage/lib/primary-evidence-sql.ts:16` |

Primary holds two pools in one process. The main pool holds 3. The evidence queue holds 2, because the route path builds a second client at `apps/primary-advantage/lib/primary-evidence-queue.ts:15`. The `learning-service` holds three pools of 3, so its pool per process is 9. The evidence is `measure/archive/credential_rotation_20261206/inventory.md:278-280`.

The pools per process in section 5 are the sum of the pools of one process. The second Primary pool of 2 is the evidence queue. The directory pool of 2 applies to a learner process (SES-9). The directory pool of 1 applies to a job process.

## 5. Service caps and worst case

Every service with a pool reaches the shared instance. The database list of the instance holds the databases of each app. The list holds `reading_advantage_v2`, `reading_advantage`, `primary_v2`, `primary_advantage`, `codecamp_advantage`, `sales_advantage`, `marketing`, `accounting`, `company_identity`, `storytime`, `tutor_advantage`, and `tutor_advantage_staging`.

"Steady worst case" below means current cap times pools per process. "Rollout worst case" adds the factor of 2 of section 7. New apps have no current cap. Their worst case uses the planned caps of the earlier version of this file: 2 for Science, Math and Zhongwen, and 3 for the console.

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
| `science-advantage`, proposed | none | 2 | 2 directory = 2 | 2 × 2 = 4 | 4 × 2 = 8 |
| `math-advantage`, proposed | none | 2 | 2 directory = 2 | 2 × 2 = 4 | 4 × 2 = 8 |
| `zhongwen-advantage`, proposed | none | 2 | 2 directory = 2 | 2 × 2 = 4 | 4 × 2 = 8 |
| `console`, proposed | none | 3 | 2 directory = 2 | 3 × 2 = 6 | 6 × 2 = 12 |
| Sum of the service rows | | | | 20 + 140 + 50 + 60 + 300 + 300 + 300 + 30 + 30 + 9 + 9 + 9 + 27 + 4 + 4 + 4 + 6 = 1,302 | 40 + 280 + 100 + 120 + 600 + 600 + 600 + 60 + 60 + 18 + 18 + 18 + 54 + 8 + 8 + 8 + 12 = 2,604 |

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

Six day-facts jobs add one connection each. They add 6. The jobs and the proxies add 5 + 2 + 6 = 13.

## 9. The worst case against the budget

Basis: both as two named lines. The steady line assumes no rollout overlap. The rollout line uses the factor of 2 of section 7. The gate uses the rollout line as the binding case. The budget is 42 in every row.

| Case | Connections (explicit sum) | Budget | Headroom |
| --- | --- | --- | --- |
| Before the directory, capped services, steady | 1,216 + 13 = 1,229 | 42 | -1,187 |
| Before the directory, capped services with rollout | 2,432 + 13 = 2,445 | 42 | -2,403 |
| After the directory, capped services, steady | 1,216 + 86 = 1,302, then 1,302 + 13 = 1,315 | 42 | -1,273 |
| After the directory, capped services with rollout | 2,432 + 172 = 2,604, then 2,604 + 13 = 2,617 | 42 | -2,575 |
| After the directory, all services with rollout | 2,617 + 42,000 = 44,617 | 42 | -44,575 |

The directory pool adds 2 per learner process. The steady addition is 8 + 40 + 20 + 4 + 4 + 4 + 6 = 86. The rollout addition is 2 × 86 = 172. Jobs and proxies add 13 in every case: 5 jobs, 2 proxy steps and 6 day-facts jobs.

The directory pool of 2 per learner process is not the cause. The declared caps of the existing services exceed the budget before the directory exists. The instance relies on most services scaling to zero when idle. The idle state today holds 6 connections. The services with one minimum instance are Sales at 3 and Codecamp in its own project at 3.

## 10. No-spend options, in order of preference

The numbers below use the proposed caps of section 5, the rollout factor of 2 and the directory pools of SES-9. The budget is 42. At the proposed caps alone, the worst case is 287 = 274 + 13. The 274 is the sum of 22 service values. 20 + 28 + 10 + 18 + 12 + 12 + 18 + 18 + 18 + 6 + 6 + 6 + 18 + 8 + 8 + 8 + 12 + 12 + 6 + 6 + 6 + 18 = 274. The 13 is jobs and proxies. Headroom: 42 - 287 = -245. It does not fit.

### Option 1: smaller pools per process

Set every pool to 1 connection. Set the directory pool to 1 for a learner process and 1 for a job. Add an idle timeout so a closed request frees its connection. The idle timeout lowers the steady state. It does not lower the worst case, because the gate assumes every pool is full.

Worst case: 115 = 102 + 6 + 5 + 2. The 22 services give 8 + 12 + 4 + 6 + 4 + 4 + 6 + 6 + 6 + 2 + 2 + 2 + 6 + 4 + 4 + 4 + 6 + 4 + 2 + 2 + 2 + 6 = 102. The 6 is the day-facts jobs. The 5 and the 2 are the jobs and the proxy. Headroom: 42 - 115 = -73. It does not fit.

### Option 2: one shared pooler for the services

Run one PgBouncer service in transaction mode on Cloud Run in the project `reading-advantage`. A managed pooler from the platform gives the same cap if the platform offers one. The pooler holds a server pool of N connections to `cloud-sql`. No tier change is needed.

Connection math: the clients connect to the pooler. The service clients reach 2,604 at the current caps with rollout, or 102 after option 1. The six day-facts jobs also connect to the pooler. These are client connections. They do not count against the instance. The pooler connects to the server with N connections. The pooler can run two revisions, so the server sees at most 2 × N. Choose N = 16. The server sees 2 × 16 = 32. Add 7 direct job and proxy connections. Worst case: 32 + 7 = 39. Headroom: 42 - 39 = 3. It fits with no spend.

The app code already supports a pooler. `packages/db/src/connection-options.ts:69` sets `prepare: false` for a pooler. The routes of the jobs can use the pooler too. Then the 7 direct connections go away and the server sees only 32.

### Option 3: fewer instances of an app

Lower `max-instances` to 1 for every app. Keep the current pools of 3, 5 and 9. Keep the directory pool of 2.

Worst case: 177 = 106 + 16 + 42 + 6 + 7. The 106 is the 13 services of section 5 at one instance. The 16 is the four new apps at one instance. The 42 is the five services of section 6 at one instance. The 6 is the day-facts jobs. The 7 is the five jobs and two proxies. Headroom: 42 - 177 = -135. It does not fit.

User-facing risk: one instance serves all traffic of an app. A traffic spike gives slow responses or errors. A rolling deploy has no second instance to absorb requests. An instance restart causes a visible sign-in delay.

### Combination that fits with no spend

Only option 2 fits with no spend. Options 1 and 3, alone or together, do not fit. Options 1 and 3 together give 73 = 60 + 6 + 7. The 22 services give 4 + 6 + 4 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 6 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 2 + 6 = 60. Headroom: 42 - 73 = -31. Combine option 2 with option 1 if the team also wants smaller client pools. The server cap stays at N = 16.

### Daniel's gate, only when a build track needs it and no no-spend option fits

Raise the tier to `db-n1-standard-1` or a larger tier. The memory class starts at 3.75 GB. `max_connections` becomes 100, unverified until section 3. The application budget becomes 100 - 3 - 5 = 92. The proposed-cap worst case of 287 still exceeds 92. The pooler of option 2 is still needed. This is a spend decision for the owner. Track 1 opens no Task.

## 11. What this count could not verify

- The live `max_connections` value and the open session count today. Section 3 names the two statements and the person who runs them. The value 50 stays unverified until then.
- The pool size of the Tutor `learning-service`. That code lives in another repository. The count assumes 3 per pool.
- The instance behind each database secret. The database list of the instance holds the database of each app, which supports the mapping.
- The current `max-instances` of the five services in section 6. The count assumes 1,000, and notes the documented default of 100.
- The live cap of a service during a deploy. Section 7 assumes a rollout factor of 2.

No production write, migration, DNS change or cloud login was made for this revision. No commit to another branch was made.
