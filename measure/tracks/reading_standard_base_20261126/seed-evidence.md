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
