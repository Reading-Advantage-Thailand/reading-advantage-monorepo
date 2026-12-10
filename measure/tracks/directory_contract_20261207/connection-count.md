# Connection count for the directory

Track: directory_contract_20261207. Phase 1, task 1.4. Date: 2026-12-10.

**RESULT: FAIL.** The instance allows 44 application connections. The declared service caps need 1,216 connections before the directory. The directory pool adds 92. The worst case after the change is 1,315. The headroom is -1,271.

The existing caps exceed the limit before the directory exists. The gate fails on the current configuration, not on the directory pool alone. One service alone exceeds the limit: Codecamp at 100 instances gives 300 connections. Primary alone gives 100.

Five services have no cap. At the Cloud Run default of 1,000 instances they add 21,000 connections. The worst case with them is 22,315 against 44.

## 1. Method

Every command was read-only. The session opened no database connection. The session printed no secret value.

Commands used:

- `gcloud sql instances list --project=reading-advantage`
- `gcloud sql instances describe cloud-sql --project=reading-advantage`
- `gcloud sql databases list --instance=cloud-sql --project=reading-advantage`
- `gcloud run services list` and `gcloud run services describe` in each project
- `gcloud run jobs list` and `gcloud run jobs describe` in the reading-advantage project

The projects `primary-advantage`, `codecamp-advantage`, `www-reading-advantage`, and `tutor-advantage` hold no Cloud SQL instance. The projects `science-advantage` and `zhongwen-advantage` refuse read access.

## 2. The instance

One instance holds the databases of every app that the session could check. The command for each row is a `gcloud sql` read command.

| Fact | Value | Source |
| --- | --- | --- |
| Instance | `cloud-sql` | `gcloud sql instances list --project=reading-advantage` |
| Project and region | `reading-advantage`, `asia-southeast1` | same command |
| Tier | `db-g1-small` | `gcloud sql instances describe cloud-sql --project=reading-advantage` |
| Memory class | small, about 1.7 GB | Google machine series for `db-g1-small` |
| Edition and version | Enterprise, PostgreSQL 17 | same describe command |
| Availability | zonal | same describe command |
| Database flags | none | same describe command, `settings.databaseFlags` is null |
| `max_connections` | 50 | Google default for the small memory class |
| Superuser slots | 3 | PostgreSQL default for `superuser_reserved_connections` |
| Reserved role slots | 0 | PostgreSQL default for `reserved_connections` |
| Application budget | 44 | 50 minus 3 superuser slots minus a margin of 3 for admin sessions |
| Connector enforcement | not required | same describe command, `settings.connectorEnforcement` |

Google sets `max_connections` from the memory of the largest instance in the replication chain. The table gives 25 for the tiny class and 50 for the small class. The instance sets no flag, so the default applies. The plan value of about 50 shared connections matches this tier.

No pooler runs in front of the instance today. The deployed Cloud Run services hold no Cloud SQL volume, so each client connection becomes one database session. The connector enforcement is off, so the connector is optional.

## 3. Pool size per process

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

Primary holds two pools in one process. The main pool holds 3. The evidence queue holds 2, because the route path builds a second client at `apps/primary-advantage/lib/primary-evidence-queue.ts:15`.

The concurrency of a service changes the request queue. It does not add connections above the pool size.

## 4. Services that connect

Every service with a pool reaches the shared instance. The database list of the instance holds the databases of each app. The list holds `reading_advantage_v2`, `reading_advantage`, `primary_v2`, `primary_advantage`, `codecamp_advantage`, `sales_advantage`, `marketing`, `accounting`, `company_identity`, `storytime`, `tutor_advantage`, and `tutor_advantage_staging`.

| Service | Project | Max instances | Min | Concurrency | Pools | Connections at max |
| --- | --- | --- | --- | --- | --- | --- |
| `reading-advantage-web` | reading-advantage | 4 | 0 | 80 | 1 of 3 | 12 |
| `reading-advantage-review` | reading-advantage | no cap | 0 | 80 | 1 of 3 | 3,000 |
| `primary-advantage-app` | primary-advantage | 20 | 0 | 80 | 3 plus 2 | 100 |
| `storytime-app` | primary-advantage | 10 | 0 | 80 | 1 of 3 | 30 |
| `accounts` | reading-advantage | 20 | 0 | 40 | 1 of 3 | 60 |
| `codecamp-advantage` | reading-advantage | 100 | 0 | 80 | 1 of 3 | 300 |
| `codecamp-advantage` | codecamp-advantage | 100 | 1 | 80 | 1 of 3 | 300 |
| `sales-advantage` | reading-advantage | 100 | 1 | 80 | 1 of 3 | 300 |
| `marketing` | reading-advantage | 10 | 0 | 80 | 1 of 3 | 30 |
| `accounting` | reading-advantage | 10 | 0 | 80 | 1 of 3 | 30 |
| `admin-console` | reading-advantage | 3 | 0 | 80 | 1 of 3 | 9 |
| `finance-mlm-service` | reading-advantage | 3 | 0 | 80 | 1 of 3 | 9 |
| `identity-service` | reading-advantage | 3 | 0 | 80 | 1 of 3 | 9 |
| `learning-service` | reading-advantage | 3 | 0 | 80 | 3 of 3 | 27 |
| `www-reading-advantage` | www-reading-advantage | 10 | 1 | 80 | none | 0 |
| `student-liff` | reading-advantage | 5 | 0 | 80 | none | 0 |
| `tutor-pwa` | reading-advantage | 5 | 0 | 80 | none | 0 |

Evidence for the caps and the connections:

- `gcloud run services describe` in each project gives the max instances and the concurrency.
- `apps/accounts/cloudbuild.yaml:31` gives 20 for Accounts.
- `apps/codecamp-advantage/cloudbuild.yaml:37` gives 100 for Codecamp.
- `apps/sales-advantage/cloudbuild.yaml:60` gives 100 for Sales.
- `apps/marketing/cloudbuild.yaml:47` gives 10 for Marketing.
- `apps/accounting/cloudbuild.yaml:38` gives 10 for Accounting.
- `measure/tracks/reading_phase_1_20261127/release-6-commands.md:161` gives 4 for Reading.
- `measure/archive/credential_rotation_20261206/inventory.md:278` binds the Tutor database secrets to the Tutor services.
- `docs/deployment/tutor-switch-brief.md:100` names the shared instance for the Primary database that Tutor reads.

The `learning-service` holds three pools. It reads the Tutor database, the Reading database, and the Primary database. The evidence is `measure/archive/credential_rotation_20261206/inventory.md:278-280`.

The services without a cap hold these connections at the Cloud Run default of 1,000 instances:

| Service | Pools | Connections at the default |
| --- | --- | --- |
| `reading-advantage-review` | 1 of 3 | 3,000 |
| `admin-console-staging` | 1 of 3 | 3,000 |
| `finance-mlm-service-staging` | 1 of 3 | 3,000 |
| `identity-service-staging` | 1 of 3 | 3,000 |
| `learning-service-staging` | 3 of 3 | 9,000 |
| Sum | | 21,000 |

The `storytime-staging`, `student-liff-staging`, and `tutor-pwa-staging` services hold no database secret. They add nothing.

### Jobs

Each job runs one task and holds one connection. The job list of the reading-advantage project holds five such jobs: `reading-advantage-review-db-migrate`, `tutor-advantage-db-inspect`, `tutor-advantage-db-migrate`, `tutor-advantage-db-migrate-staging`, and `tutor-advantage-db-recover`. They add 5.

The build steps run the Cloud SQL proxy during a deploy. Two such steps can run at once, as the guard and the migration in `apps/primary-advantage/cloudbuild-traffic.yaml:35` and `apps/primary-advantage/cloudbuild-traffic.yaml:44`. They add 2.

The jobs and the proxy add 7.

## 5. The worst case before the directory

| Group | Connections |
| --- | --- |
| Services with a declared cap | 1,216 |
| Services without a cap, at the Cloud Run default | 21,000 |
| Jobs and the proxy | 7 |
| Sum | 22,223 |

The sum against the budget of 44 is over by 22,179.

The capped services alone reach 1,216. The limit is already broken at the declared caps. The instance relies on the fact that most services scale to zero when they are idle.

The idle state today holds 6 connections. The services with one minimum instance are Sales at 3, Codecamp in its own project at 3, and the public site at 0.

## 6. The directory addition

Each learning app that reads the directory needs one more pool. The plan allows a pool of 1 or 2 per process. This count uses 2, the larger allowed value, so the result holds for either choice.

| Process | Max instances | Directory pool | Connections |
| --- | --- | --- | --- |
| `reading-advantage-web` | 4 | 2 | 8 |
| `primary-advantage-app` | 20 | 2 | 40 |
| `storytime-app` | 10 | 2 | 20 |
| `science-advantage` | 2, proposed | 2 | 4 |
| `math-advantage` | 2, proposed | 2 | 4 |
| `zhongwen-advantage` | 2, proposed | 2 | 4 |
| `console` | 3, proposed | 2 | 6 |
| Day facts jobs | 6 programs | 1 each | 6 |
| Sum | | | 92 |

The proposed caps for the new apps match the small service caps in the repository.

| Case | Connections | Budget | Headroom |
| --- | --- | --- | --- |
| Before the change, capped services | 1,216 | 44 | -1,172 |
| After the change, capped services | 1,315 | 44 | -1,271 |
| After the change, all services | 22,315 | 44 | -22,271 |

The result is a fail in every case. The directory pool of 2 per process is not the cause. The cause is the declared caps of the existing services against a tier that allows 50 connections.

## 7. Smallest remedy, as a proposal

This task does not apply any remedy. The options below are for the owner.

The cap set below keeps one instance of each service and cuts the caps of the learning apps. The sum of every pool must stay at or below 44.

| Service or group | Instances | Pools | Connections |
| --- | --- | --- | --- |
| `primary-advantage-app` | 2 | 5 plus 2 | 14 |
| `reading-advantage-web` | 2 | 3 plus 2 | 10 |
| `storytime-app` | 1 | 3 plus 2 | 5 |
| `console` | 1 | 2 | 2 |
| `learning-service` | 1 | 3 of 3 | 9 |
| Eight staff and review services | 1 each | 3 each | 24 |
| `codecamp-advantage` in two projects | 1 each | 3 each | 6 |
| Day facts jobs | 6 | 1 each | 6 |
| Jobs and the proxy | | | 2 |
| Sum | | | 78 |

The eight staff and review services are Accounts, Admin Console, Finance, Identity, Sales, Marketing, Accounting, and the review service.

Options:

1. Put one transaction-mode pooler in front of the instance. The app code already supports it. `packages/db/src/connection-options.ts:69` sets `prepare: false` for a pooler. The client pools then stop counting against the instance. This option needs owner approval for spend.
2. Raise the tier to `db-n1-standard-1`. The memory class then starts at 3.75 GB, which gives 100 connections and 94 for the applications. The cap set of 78 then fits with 16 to spare. This option needs owner approval for spend.
3. Lower the pool size to 1 in the apps that own the pool code. The cap set then needs 36 connections, which fits with 8 to spare. This option needs code changes in Storytime and in the Primary evidence pool. The Tutor service pool lives in another repository, so the owner team must set it there.
4. Cap the services without any other change. The cap set of 78 does not fit in 44.

The smallest change that needs no spend is option 3 with option 4. It lowers the burst capacity of the learning apps.

## 8. What this count could not verify

- The live `max_connections` value. The number 50 comes from the tier and the Google table. A read-only query would confirm it.
- The open session count today. The session did not connect to the database. A read-only query on `pg_stat_activity` would give it.
- The pool size of the Tutor `learning-service`. That code lives in another repository. The count assumes 3 per pool.
- The instance behind each database secret. The database list of the instance holds the database of each app, which supports the mapping.
- The max instances of the services without a cap. The count assumes the Cloud Run default of 1,000.

A read-only check by the owner team would close the first two gaps. The command reads `max_connections` and counts the rows of `pg_stat_activity`.
