# Reading content cutover runbook (P5.10)

## Night faults (2026-12-05)

- F-N1 (step 0): Cloud SQL `postgres` is not a superuser. The PM runs
  `GRANT "reading-advantage-production" TO postgres` before the
  `ALTER DATABASE ... OWNER TO`, then `REVOKE "reading-advantage-production"
  FROM postgres` after it.
- F-N2 (step 6): run the `ALTER ... OWNER` lines without `SET ROLE` or
  `RESET ROLE`. The load login owns the tables and holds SET on the
  audit-owner role.
- F-N3 (step 1): the tail grep anchors at line start
  (`grep -n '^REFRESH MATERIALIZED VIEW'`). The PM takes the section header
  line before the first match (the night used 301817).

Release image: APP_SHA 494c8b636455ecfdf7e009bc21e5a87b667e7f07, Cloud Build 0a4cdc49-3525-4c24-b764-6dace803495a (PM, 2026-12-04), digest sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741. The night deploys by digest.

Track: `reading_standard_base_20261126`. Scope: content-only. The owner decision is: "There are no (non-system) active users of Reading Advantage right now. No users need to be migrated and no data needs to be retained."

The legacy database `reading_advantage` stays untouched as the archive. Nothing is dropped or deleted. The PM runs every cloud command. No agent runs `gcloud`, cloud `psql`, a cloud migration, or a deploy.

Target: `reading_advantage_v2` on `reading-advantage:asia-southeast1:cloud-sql`, PostgreSQL 17. The target schema uses migrations 0000-0076. The rehearsed content path restores the PM's legacy export to a local database, transforms content into a fresh local target, dumps that target, and lets the PM restore it into v2 and apply the ownership step.

Cutover night: Saturday 2026-12-05 from 23:00 ICT.

## One-page checklist

- [ ] 0 Prerequisites and production settings confirmed (PM)
- [ ] 1 Restore the PM's legacy export to local PostgreSQL 17 (agent, PM watches)
- [ ] 2 Create a fresh local target and apply migrations 0000-0076 (agent)
- [ ] 3 Transform content only and verify local data (agent)
- [ ] 4 Content row counts match; no user-scoped target table holds rows (PM checks output)
- [ ] 5 Dump the local target and restore it into `reading_advantage_v2` (agent dump; PM restore)
- [ ] 6 Apply the rehearsed ownership and privilege step (PM)
- [ ] 7 Create admin and demo system accounts (PM)
- [ ] 8 Deploy a no-traffic tagged revision (PM)
- [ ] 9 Tag-URL smoke (PM)
- [ ] 10 Move traffic (PM)
- [ ] 11 Rollback remains ready to `reading-advantage-web-00794-sdj` (PM)

## 0. Prerequisites (PM)

- Confirm the release branch, APP_SHA, v2 database URL secret, service identity, and production settings from `production-deploy-plan.md`.
- Confirm `reading_advantage_v2` is ready for the rehearsed restore and holds the required extension.
- Night fault F-N1: Cloud SQL `postgres` is not a superuser, so the owner change needs `GRANT "reading-advantage-production" TO postgres` first, then the `ALTER DATABASE ... OWNER TO`, then the matching `REVOKE`.
- The image digest must match the recorded release image: digest sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741.
- Stop if any required setting or image proof is missing.

## 1. Restore the PM's legacy export locally (agent, PM watches)

Use the PM-provided export. Do not export from or modify the live database during this procedure. Start the local PostgreSQL 17 container on loopback port 55432 and load the export with the track helpers:

```bash
export PGPORT=55432 PGUSER=postgres PG_CONTAINER=cutover-pg LEGACY_DB=reading_advantage_legacy_local
bash measure/tracks/reading_standard_base_20261126/scripts/local-load.sh
export DUMP_GZ="<PM-provided-export>"
grep -n '^REFRESH MATERIALIZED VIEW' "$DUMP_GZ" | head -2
export TAIL_FROM_LINE=<section header line before the first match; the night used 301817>
bash measure/tracks/reading_standard_base_20261126/scripts/local-tail.sh
```

Expected output: `LOAD_OK` and `TAIL_OK`. Stop if either marker is absent or source table counts differ from the PM export record.

## 2. Create the fresh local target (agent)

```bash
createdb -h 127.0.0.1 -p 55432 -U postgres reading_advantage_v2
DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:55432/reading_advantage_v2" pnpm --filter @reading-advantage/db migrate
```

The target must be fresh and use migrations 0000-0076. Stop if migration fails or the target already holds unapproved data.

## 3. Transform content only (agent)

```bash
export PGPORT=55432 PGHOST=127.0.0.1 SRC_DB=reading_advantage_legacy_local TGT_DB=reading_advantage_v2
NODE_OPTIONS=--max-old-space-size=8192 \
  SOURCE_DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:55432/reading_advantage_legacy_local" \
  TARGET_DATABASE_URL="postgresql://postgres:${PGPASSWORD}@127.0.0.1:55432/reading_advantage_v2" \
  LEGACY_TRANSFORM_SCOPE=content \
  pnpm --filter @reading-advantage/db legacy-reading-transform
PGPASSWORD="$PGPASSWORD" node measure/tracks/reading_standard_base_20261126/scripts/content-checks-local.mjs
```

The P5.5 full-migration scripts `checks-local.mjs` and `readers-local.mjs` stay in the folder as rehearsal evidence and are not used on the content-only night.

Expected output: one `scope: content` line, no user-table write, and `content-checks-local.mjs` prints PASS on every line. Stop on a transform error or any unexpected data.

## 4. Content row counts (PM checks the outputs)

Compare the nine source and target content table counts. The content set is `article`, `MultipleChoiceQuestion`, `ShortAnswerQuestion`, `LongAnswerQuestion`, `stories`, `chapters`, `story_timepoints`, `genre_adjacencies`, and `ra_cefr_mappings`. Each count must match. Every user-scoped target table must hold zero rows. `schools` may hold only the migration-seeded school and the reserved school. Stop on any difference.

## 5. Dump and restore (agent dump; PM restores)

Dump the verified local target:

```bash
export PG_CONTAINER=cutover-pg TARGET_DB=reading_advantage_v2 OUT=target-v2.dump
bash measure/tracks/reading_standard_base_20261126/scripts/dump-local.sh
```

The PM restores `target-v2.dump` into `reading_advantage_v2` through the approved proxy, using the rehearsed extension exclusions. Stop on any restore error.

## 6. Ownership and privilege step (PM)

Apply the P5.5 ownership and privilege commands. Run the `ALTER ... OWNER`
lines without `SET ROLE` or `RESET ROLE` (night fault F-N2: the load login
owns the tables and holds SET on the audit-owner role). Compare schema,
journal, owners, and ACLs with the rehearsed output. Run the repository
migration command once; it must be a no-op. Stop on any unexpected
difference.

## 7. Create system accounts (PM)

The PM creates Secret Manager secrets `ra-web-system-admin-password` and `ra-web-system-demo-password`. The PM sets these secret values as `SYSTEM_ADMIN_PASSWORD` and `SYSTEM_DEMO_PASSWORD` for this one run. The PM finds the reserved school id with this read-only lookup through the approved proxy, then sets `SYSTEM_SCHOOL_ID` to the returned id for the one run below. No password value is written in this runbook.

```bash
PGPASSWORD="$ADMIN_PASS" psql -X "host=127.0.0.1 port=15433 dbname=reading_advantage_v2 user=${LOAD_ROLE} sslmode=disable" -tAc "SELECT id FROM schools WHERE name = 'Reserved school (no school)'"
```

```bash
DATABASE_URL="postgresql://USER:PASSWORD@127.0.0.1:15433/reading_advantage_v2" \
SYSTEM_SCHOOL_ID="$SYSTEM_SCHOOL_ID" \
SYSTEM_ADMIN_PASSWORD="$SYSTEM_ADMIN_PASSWORD" \
SYSTEM_DEMO_PASSWORD="$SYSTEM_DEMO_PASSWORD" \
pnpm --filter reading-advantage system-accounts
```

The secrets are PM-created. Expected output names the created account kinds and user ids only. Stop if the script refuses the database, school, or environment.

## 8. No-traffic tagged deploy (PM)

Deploy the built image to `reading-advantage-web` with `--no-traffic` and tag `mono-${APP_SHA:0:7}`. Keep the approved min/max settings, Cloud SQL attachment, and runtime names from the deploy plan. APP_SHA is 494c8b636455ecfdf7e009bc21e5a87b667e7f07, so the tag is mono-494c8b6.

Recorded image: `asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web:494c8b636455ecfdf7e009bc21e5a87b667e7f07`. Recorded digest: `sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741`. Deploy by digest: `asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web@sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741`.

Expected output: the new revision has 0 percent traffic and the expected tag, image, scale, and environment names. Stop on any mismatch.

## 9. Tag-URL smoke (PM)

Check the sign-in page, a system-account sign-in, a content read, question rendering, one MCQ answer, a game completion, the XP log route, and a rating. Keep all calls on the tag revision. Do not use callers that reach the public host during this smoke.

Expected output: each item passes. Stop on any failure and keep traffic unchanged.

## 10. Move traffic (PM)

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=NEW_REVISION=100
```

Expected output: the service reports 100 percent on the new revision. Stop on any other result. Keep the rollback command ready through the watch window.

## 11. Rollback (PM)

Before the move, leave the tagged revision at 0 percent or remove that revision. After the move, return traffic to the untouched legacy revision:

```bash
gcloud run services update-traffic reading-advantage-web --project=reading-advantage --region=asia-southeast1 --to-revisions=reading-advantage-web-00794-sdj=100
```

Verify 100 percent on `reading-advantage-web-00794-sdj` in two consecutive reads. Stop and roll back on a failed smoke, elevated 5xx rate, unexpected traffic split, or severed database attachment. The legacy database remains the archive and is not deleted.
