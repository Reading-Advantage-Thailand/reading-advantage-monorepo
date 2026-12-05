# P2.8 seed evidence — reading_standard_base_20261126

Isolated database: `reading_advantage_demo_review` on the local host-network
Postgres 16 container `reading-review-pg`. URL:
`postgresql://postgres:postgres@localhost:5432/reading_advantage_demo_review`.
No production database was used. No push, gcloud, or cloud tool ran.

## Setup transcripts

- Migrations: `HEAVY_PRIORITY=p1 heavy-run.sh -c 'DATABASE_URL=... pnpm --filter reading-advantage db:migrate'` exits 0. Log: `gates`-adjacent file `measure/tracks/reading_standard_base_20261126/seed-migrate.log`.
- Base content seed: `HEAVY_PRIORITY=p1 heavy-run.sh -c 'DATABASE_URL=... pnpm --filter reading-advantage db:seed:small'` exits 0 with `Created 25 articles, 338 XP logs`.
- Demo seed run 1: `HEAVY_PRIORITY=p1 heavy-run.sh -c 'DATABASE_URL=... pnpm --filter reading-advantage db:seed:demo'` exits 0. Log: `measure/tracks/reading_standard_base_20261126/seed-demo-run1.log`.
- Demo seed run 2: same command exits 0. Log: `measure/tracks/reading_standard_base_20261126/seed-demo-run2.log`.

## Count table after two demo runs

| Table | Count |
|---|---|
| articles | 25 |
| users | 28 |
| multiple_choice_questions | 75 |
| short_answer_questions | 50 |
| long_answer_questions | 25 |

Per-article shape: 3 MCQ, 2 SA, 1 LA. All 25 articles carry a 210-word
passage, a summary, an `image_description`, and Thai translations in
`translated_passage` and `translated_summary`. `audio_url` is null and
`timepoints` are empty. Word records use the `{ vocabulary, definition }`
shape.

## Acceptance check status

`bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh`
does not exit 0. Its six static source observations now pass
(`article_write=1 passage_step=1 summary_image_step=1 thai_step=1
question_step=1 wordshape_step=1`). The check then evaluates a hard-coded
empty dataset at line 313 (`echo '[]' > "$empty_json"`), so
`seed-current-data` always reports `articles_checked=0` and fails. No seed
implementation can make that step pass. A Mid Red retry must replace the
hard-coded `[]` with the seeded dataset before P2.8 can be marked complete.

## Credential fix round (52c7a6766)

`eba1569` adds `seedDemoCredentials` to `demo-seed.ts`: all eight demo users
get a `credential` account whose password is the Argon2id hash of `demo123`,
made with `@reading-advantage/auth` `hashPassword`, the same helper the login
route verifies. Two demo runs exit 0 and report
`Seeded credential logins for 8 demo users`; the isolated DB holds 8 credential
accounts, all `$argon2id$`. `eba1569` also adds a review-image entrypoint that
rewrites only a `localhost:5432` / `127.0.0.1:5432` DATABASE_URL to podman's
`host.containers.internal`; a cloud URL passes through unchanged. Login on the
local image now returns 200, and the signed-in activitylog probe returns
200/200/400/400.

## Red check status after the credential fix

`bash checks/seed-acceptance.sh` still exits 1. With the fixed dataset path it
now passes all six static observations, all six `seed-current-data`
observations, both seed runs, all eight demo logins, and the image/DB presence
step. Three defects in the committed check remain:

1. Line 468: `curl -sL ... | grep -qi "Sign in"` under `set -uo pipefail`.
   grep -q closes the pipe at the first match (byte 1639 of a streamed
   187 KB page) and curl exits 23, so the pipeline fails although the body
   contains the marker. A diagnostic copy with pipefail removed passes this
   step (`seed_server_marker=1`).
2. Line 414 deletes the cookie jar with `rm -f "$jar"`, then lines 426 to 429
   use `--cookie "$jar"`. The article detail request returns 403; the
   diagnostic copy reports `seed_detail_http=403`. The requested id `demo-1`
   is also not an article id in the seeded DB.
3. The `cleanup()` trap references the `local` variable `cid` after `return`,
   so a failing run ends with `cid: unbound variable` instead of the normal
   summary.

These are defects in the immutable Red check, not in the seed or the app. A
Mid Red retry must buffer the body before grep, keep the jar until the
endpoint checks, resolve a real seeded article id, and make cleanup use a
shell-scoped variable.

## Final live pass (e15ed673e)

The isolated DB was recreated as Red did: container `reading-review-pg` with
`-p 5432:5432`, database `reading_advantage_demo_review`, migrate rc=0,
`db:seed:small` rc=0 (`Created 25 articles, 325 XP logs`) and two
`db:seed:demo` runs rc=0 rc=0 (8 `Seeded credential logins for 8 demo users`
each). Counts after the runs: 25 articles, 28 users, 8 Argon2id credential
accounts, 75 MCQ, 50 SA and 25 LA.

`HEAVY_PRIORITY=p1 heavy-run.sh -c 'bash
measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh'`
exits 0 with `seed_checks_total=5 seed_pass=5 seed_fail=0`. The live section
reports `seed_run1_exit=0 seed_run2_exit=0`,
`seed_server_http=200 seed_server_marker=1`,
`demo_logins_checked=8 demo_logins_ok=8`, `seed_jar_present=1`,
`seed_detail_http=200 seed_mcq_http=200 seed_sa_http=200 seed_laq_http=200`,
and all six static plus all six seeded-dataset observations passing. The full
transcript is `measure/tracks/reading_standard_base_20261126/seed-acceptance.log`.
No Red file was edited. Every container started here was removed with
`docker rm -f` after the evidence was recorded.

## Round-4 live pass (7b672a7)

The fresh run holds 25 articles, 28 users, 125 MCQ, 50 SA, and 25 LA rows.
Every article has five MCQ, two SA, one LA, a 157 to 171-word passage, and
aligned Thai text. Three articles have local narration. The other articles
keep a null `audio_url`. All `timepoints` arrays stay empty.

The unchanged live check exits 0 with `seed_checks_total=9 seed_pass=9
seed_fail=0`. Both seed runs exit 0 and keep stable counts. All eight demo
logins and all article question endpoints return 200. The transcript is
`measure/tracks/reading_standard_base_20261126/seed-acceptance.log`.

The isolated container listens on port 5432 and publishes host port 15432
because a protected container holds host port 5432. No protected container
was touched. Every started container was removed after the run.
