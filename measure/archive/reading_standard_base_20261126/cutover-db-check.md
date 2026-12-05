# Read-only production DB check — Reading cutover gate (draft)

Status: draft. The PM runs this before any cutover step. It compares the live
production Reading database (legacy Prisma app) with the monorepo Drizzle app.
No agent runs these commands. No gcloud, psql, migrate, or write happens here.

No write, no migrate, no DDL in this step. Only `SELECT` statements inside a
read-only transaction. See section 4.

## 1. What we know

(a) Live production database and user.

- Live service: project `reading-advantage`, service `reading-advantage-web`,
  region `asia-southeast1`.
  (`measure/tracks/reading_standard_base_20261126/review-deploy.md:47,91,96`)
- Deploy source is the standalone repo
  `Reading-Advantage-Thailand/reading-advantage` (Cloud Build triggers `Main`
  and `deploy-test`). The monorepo is not the deploy source.
  (`measure/deployment-status.md:7,14`;
  `measure/tracks/reading_standard_base_20261126/plan.md:432`)
- The live service reads the secret/env name `_DATABASE_URL` into
  `DATABASE_URL`, plus `_CLOUD_SQL_CONNECTION_NAME` for the instance
  attachment. Production values are secret names only, never values.
  (`apps/reading-advantage/cloudbuild.yaml:91-94`)
- Socket URL shape:
  `postgresql://USER:PASSWORD@localhost/DB_NAME?host=/cloudsql/PROJECT:REGION:INSTANCE`.
  (`docs/deployment/gcp-cloud-run-monorepo-deployment.md:168-177`;
  `measure/tracks/reading_standard_base_20261126/review-deploy.md:27`)
- Instance `reading-advantage:asia-southeast1:cloud-sql`, `POSTGRES_17`,
  `db-g1-small`, 14 databases including production `reading_advantage`.
  (`measure/tracks/reading_standard_base_20261126/review-deploy.md:49,166,183`)
- Production database name: `reading_advantage`. The review database
  `reading_advantage_demo_review` is not production.
  (`measure/tracks/reading_standard_base_20261126/review-deploy.md:97`)
- No file names the live production application login. Admin access uses a
  PM-supplied approved admin login through the Cloud SQL Auth Proxy against
  maintenance database `postgres`.
  (`measure/tracks/reading_standard_base_20261126/review-deploy.md:226-253`)
- `apps/reading-advantage/lib/enums.ts:2` references
  `apps/reading-advantage/prisma/schema.prisma`, but `apps/reading-advantage/prisma/`
  is absent from the monorepo. The Prisma schema lives in the legacy repo.

(b) Monorepo migration ledger.

- Journal: `packages/db/drizzle/meta/_journal.json` (77 entries, idx 0-76,
  latest `0076_xp_ledger_activity_type_key`). Design note:
  `packages/db/drizzle/MIGRATION_LEDGER.md`.
- Migrator ledger table: `drizzle.__drizzle_migrations`
  (`packages/db/src/migration.ts:197-208`, insert at `:225`).
- Commands: `pnpm --filter @reading-advantage/db migrate` runs
  `tsx scripts/migrate.ts` (reads `DIRECT_DATABASE_URL`, falls back to
  `DATABASE_URL`); `doctor` runs
  `tsx scripts/migration-ledger-doctor.ts` with `--check`,
  `--required-migration <tag>`, or `REQUIRED_MIGRATION`.
  (`packages/db/package.json:61,67`;
  `packages/db/scripts/migration-ledger-doctor.ts:19-43`;
  `measure/tracks/reading_standard_base_20261126/review-deploy.md:28`)
- The review database uses `review-migrate` only. Never run plain `migrate`
  or `doctor` against it, and never run either against production in this step.
  (`measure/tracks/reading_standard_base_20261126/review-deploy.md:626`)

(c) The legacy production database was never migrated by the monorepo.

- Production runs the legacy Prisma build; the monorepo never deployed it
  (`measure/deployment-status.md:7,14`; `plan.md:432` in the same track).
- The only recorded monorepo contact with production `reading_advantage`:
  Codecamp pointed at it, connected, but the schema did not match, so a
  dedicated `codecamp_advantage` database was created.
  (`docs/deployment/gcp-cloud-run-monorepo-deployment.md:137-143`)
- The review runbook forbids migrations and demo seed against any production
  URL (`review-deploy.md:32,361,952`). The only monorepo-migrated database on
  the instance is `reading_advantage_demo_review`. Expect outcome B or C.

## 2. PM read-only check

Start the Cloud SQL Auth Proxy per the approved admin pattern in
`review-deploy.md` section 2.3 (`review-deploy.md:226-253`), then set variables.
Every block below must pass `bash -n` before the PM pastes it.

```bash
OUT_DIR="$HOME/tmp/reading-prod-check-20261202"
mkdir -p "$OUT_DIR"
SQL_ADMIN_USER="ADMIN_USER"
```

```bash
read -r -s -p "Approved Cloud SQL admin password: " PGPASSWORD
export PGPASSWORD
echo
psql "host=127.0.0.1 port=15433 dbname=postgres user=${SQL_ADMIN_USER} sslmode=disable" -c "SELECT current_database(), current_user;"
```

Confirm the database guard, schemas, tables, row estimates, and ledger presence.
All reads run in one read-only transaction. Output goes to a local file.

```bash
psql "host=127.0.0.1 port=15433 dbname=reading_advantage user=${SQL_ADMIN_USER} sslmode=disable" -v ON_ERROR_STOP=1 -o "$OUT_DIR/prod-readonly.txt" <<'SQL'
BEGIN READ ONLY;
SELECT current_database() AS db, current_user AS usr;
SELECT n.nspname AS schema_name, c.relname AS table_name, c.reltuples::bigint AS est_rows FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1, 2;
SELECT to_regclass('public._prisma_migrations') AS prisma_table, to_regclass('drizzle.__drizzle_migrations') AS drizzle_table;
COMMIT;
SQL
```

If `prisma_table` is present, read its last rows (read only). If the read
fails with `permission denied for schema public` (SQLSTATE 42501), record
the denial and use the `est_rows` estimate from the section 1 output. Never
grant USAGE and never change table ownership to fix a read.

```bash
psql "host=127.0.0.1 port=15433 dbname=reading_advantage user=${SQL_ADMIN_USER} sslmode=disable" -v ON_ERROR_STOP=1 -o "$OUT_DIR/prod-prisma.txt" <<'SQL'
BEGIN READ ONLY;
SELECT count(*) AS prisma_rows FROM public._prisma_migrations;
SELECT migration_name, finished_at FROM public._prisma_migrations ORDER BY finished_at DESC LIMIT 20;
COMMIT;
SQL
```

If `drizzle_table` is present, read its rows (read only).

```bash
psql "host=127.0.0.1 port=15433 dbname=reading_advantage user=${SQL_ADMIN_USER} sslmode=disable" -v ON_ERROR_STOP=1 -o "$OUT_DIR/prod-ledger.txt" <<'SQL'
BEGIN READ ONLY;
SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY created_at, id;
COMMIT;
SQL
```

Missing and extra tables. The expected list is the core Reading set from the
monorepo schema (`packages/db/src/schema/users.ts`, `content.ts`,
`questions.ts`, `progress.ts`, `analytics.ts`, `classrooms.ts`,
`flashcards.ts`): users, accounts, schools, articles, lessons, assignments,
student_assignments, multiple_choice_questions, short_answer_questions,
long_answer_questions, student_answers, user_activity, user_word_records,
user_sentence_records, xp_logs, game_completions, classrooms,
classroom_students, classroom_teachers, flashcard_decks, flashcard_cards,
flashcard_progress.

```bash
psql "host=127.0.0.1 port=15433 dbname=reading_advantage user=${SQL_ADMIN_USER} sslmode=disable" -v ON_ERROR_STOP=1 -o "$OUT_DIR/prod-tablediff.txt" <<'SQL'
BEGIN READ ONLY;
SELECT expected.table_name AS missing_from_production FROM (VALUES ('users'), ('accounts'), ('schools'), ('articles'), ('lessons'), ('assignments'), ('student_assignments'), ('multiple_choice_questions'), ('short_answer_questions'), ('long_answer_questions'), ('student_answers'), ('user_activity'), ('user_word_records'), ('user_sentence_records'), ('xp_logs'), ('game_completions'), ('classrooms'), ('classroom_students'), ('classroom_teachers'), ('flashcard_decks'), ('flashcard_cards'), ('flashcard_progress')) AS expected(table_name) WHERE NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname = expected.table_name AND c.relkind IN ('r', 'p')) ORDER BY 1;
SELECT c.relname AS extra_in_production FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relname NOT IN ('users', 'accounts', 'schools', 'articles', 'lessons', 'assignments', 'student_assignments', 'multiple_choice_questions', 'short_answer_questions', 'long_answer_questions', 'student_answers', 'user_activity', 'user_word_records', 'user_sentence_records', 'xp_logs', 'game_completions', 'classrooms', 'classroom_students', 'classroom_teachers', 'flashcard_decks', 'flashcard_cards', 'flashcard_progress', '_prisma_migrations') ORDER BY 1;
COMMIT;
SQL
```

Column-level diff for the core tables, then diff locally against the same
query on the review database (which holds the full monorepo schema).
`information_schema` hides objects from a login without USAGE on the schema
(section 5 fault). Use `pg_catalog`, the exact read-only form of
`/home/daniebo/review-p48/prodcheck/run.sh` with `schema.sql`:
`pg_class` joined to `pg_namespace`, `pg_attribute` with `format_type`,
and `pg_type` joined to `pg_enum` for labels.

```bash
psql "host=127.0.0.1 port=15433 dbname=reading_advantage user=${SQL_ADMIN_USER} sslmode=disable" -v ON_ERROR_STOP=1 -o "$OUT_DIR/prod-columns.txt" <<'SQL'
BEGIN READ ONLY;
SELECT n.nspname || '.' || c.relname AS tbl, a.attname AS col, format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS notnull FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname IN ('users', 'accounts', 'schools', 'articles', 'lessons', 'assignments', 'student_assignments', 'multiple_choice_questions', 'short_answer_questions', 'long_answer_questions', 'student_answers', 'user_activity', 'user_word_records', 'user_sentence_records', 'xp_logs', 'game_completions', 'classrooms', 'classroom_students', 'classroom_teachers', 'flashcard_decks', 'flashcard_cards', 'flashcard_progress') AND c.relkind IN ('r', 'p') AND a.attnum > 0 AND NOT a.attisdropped ORDER BY 1, 2;
SELECT n.nspname || '.' || t.typname AS enum_name, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) AS labels FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public' GROUP BY 1 ORDER BY 1;
COMMIT;
SQL
```

```bash
diff -u "$OUT_DIR/review-columns.txt" "$OUT_DIR/prod-columns.txt" > "$OUT_DIR/columns.diff" || true
```

## 3. Decision table

| Outcome | Signal in the outputs | Cutover meaning |
| --- | --- | --- |
| A: Drizzle ledger present and current | `drizzle_table` exists; its rows match the journal through `0076`; missing list empty; column diff empty | Plain `migrate` path. Record the ledger rows as the baseline and proceed to the next cutover step. |
| B: Prisma-only schema, compatible tables | `prisma_table` exists with legacy rows; `drizzle_table` null; core tables present with a small column diff | Baseline plan. Record the existing Prisma schema as applied before any monorepo migration writes. No migrate in this step. |
| C: Incompatible | Core tables missing, extra legacy tables the monorepo does not know, or a large column or enum diff | Stop. A data migration track is needed before any cutover. No migrate, no DDL. |

## 4. Limits

No write. No migrate. No DDL. This step runs only `SELECT` statements inside
`BEGIN READ ONLY` transactions, as an approved read-only or admin login, with
the password read by `read -s` and never stored. Query outputs go to the local
`$OUT_DIR` files only, never into the repository. Any other result stops the
cutover until the owner decides.

## 5. Fault record (2026-12-02, PM run)

Fault: the draft used `information_schema` for the missing-table and column
queries. That view shows only objects the login may use. The admin login has
no USAGE on prod schema `public` (postgres owns every table), so the draft
queries reported every table as missing.

Fix: the `pg_catalog` form in sections 1 and 2, copied from the PM script
`/home/daniebo/review-p48/prodcheck/run.sh` with `schema.sql`. It reads
`pg_class` joined to `pg_namespace`, `pg_attribute` with `format_type`, and
`pg_type` joined to `pg_enum`. It sets
`PGOPTIONS='-c default_transaction_read_only=on'` and wraps every block in
`BEGIN READ ONLY`. Read only. No write, no DDL, no grant, no ownership change.
A `permission denied for schema public` (42501) on a ledger read is a recorded
result, not a reason to grant access; use the `est_rows` estimate instead.

PM result: outcome C, a mechanical data migration. The prod DB holds 37
tables (36 app tables); every one has a monorepo counterpart and 8 are
renamed. Most columns match after camelCase to snake_case. Real differences:
`accounts` and `sessions` need a transform, and sessions do not carry.
Fifteen PascalCase prod enums need label maps. Twelve monorepo Reading tables
are new. Size estimates: users 1,966; article 15,451; MultipleChoiceQuestion
152,937; ShortAnswerQuestion 77,473; LongAnswerQuestion 13,869; UserActivity
10,038; XPLogs 7,579; classroomStudents 1,645; license_on_users 1,730. Full
record: `/home/daniebo/review-p48/prodcheck/RESULT.md` with `tables-*.txt`,
`cols-*.txt`, `enums-*.txt`, `ledger-prod.txt`, and `summary-columns.txt`.
