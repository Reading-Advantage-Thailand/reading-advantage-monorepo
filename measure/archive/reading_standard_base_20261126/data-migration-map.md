# Reading data migration map: content-only cutover (P5.10)

Track: `reading_standard_base_20261126`. The owner decision is: "There are no (non-system) active users of Reading Advantage right now. No users need to be migrated and no data needs to be retained."

## CONTENT-ONLY scope

The legacy database `reading_advantage` is the archive. User data stays in the legacy database. Nothing in it is dropped or deleted.

The transform reads and writes only these content tables:

- `article`
- `MultipleChoiceQuestion`
- `ShortAnswerQuestion`
- `LongAnswerQuestion`
- `stories`
- `chapters`
- `story_timepoints`
- `genre_adjacencies`
- `ra_cefr_mappings`

The content transform sets `author_id` to null because no legacy user rows move. It writes only the reserved school row. The migration-seeded school row remains allowed. Every other user-scoped target table must remain empty. The `users` and `accounts` target tables may hold the fresh system accounts created after the transform.

The PM restores the supplied legacy export locally, applies migrations 0000-0076 to a fresh local target, runs `LEGACY_TRANSFORM_SCOPE=content`, checks content counts, and dumps the verified target. The PM restores that dump into `reading_advantage_v2` and applies the rehearsed ownership step.

Google account rows are dropped from the P5.9 transform. No Google subject row is created.
