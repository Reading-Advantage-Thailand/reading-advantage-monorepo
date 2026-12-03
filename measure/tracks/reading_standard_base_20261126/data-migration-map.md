# Reading data migration map: legacy prod to monorepo v2 (P5.1)

Track: `reading_standard_base_20261126`. Status: `[~]` (auth decision lands in P5.0).

Sources: `/home/daniebo/review-p48/prodcheck/cols-reading_advantage.txt` (legacy),
`cols-reading_advantage_demo_review.txt` (monorepo 0076), `enums-*.txt`,
`summary-columns.txt`, `tables-reading_advantage.txt`, and
`packages/db/src/schema` (`users`, `classrooms`, `content`, `questions`,
`stories`, `progress`, `analytics`, `licenses`, `primary`, `marketing`).

## Global rules

- ID map: `users.id` is text and keeps the legacy id. Every other uuid PK or
  FK uses `map(table, legacyId)`: keep the value when it parses as UUID,
  else UUIDv5 over `table:legacyId` with namespace
  `7d44e1e0-8a5b-4a2e-9c3f-2b6d5a4e8f01` (recorded here and in the P5.2
  tests). Every FK in the tables below uses this function. No map table is
  stored; reruns rebuild the same ids, so the transform stays idempotent.
- Timestamps: `timestamp(3)` casts to `timestamp`. `createdAt`/`updatedAt`
  rename to `created_at`/`updated_at` and keep their values.
- `double precision` casts to `real` (narrowing; the review pass checks the
  rating, confidence, weight, and goal-value columns for material loss).
- `character varying` casts to `text`. `text[]` (MCQ options) becomes jsonb
  through `to_jsonb`.
- Insert order: schools, then users (license null) and licenses (owner null),
  then the license patch pass, then classrooms, articles, stories, chapters,
  questions, assignments, records, activity, xp_logs last.
- Row-count rule is `equal` unless the table row states a filter. The
  `_prisma_migrations` ledger is not migrated; it stays in the legacy DB.

## Enum maps

Legacy labels are PascalCase; the monorepo stores lowercase labels in
`activity_type`, `subscription_type`, and the `role` enum, or plain text.
Every legacy label below has a target. No label is unmapped.

- `Role` (USER, STUDENT, TEACHER, ADMIN, SYSTEM) to `role`
  (`0000` plus `0003`, `0012`, `0021`; v2 holds all five): label for label.
- `ActivityType` (28 labels, `ActivityType` list in `enums-*.txt`) to
  `activity_type` text (`user_activity`, `xp_logs`, `goal_progress_logs`
  store text): keep each label as is. Note: `user_activity.activityType`
  and `xp_logs.activityType` are text columns, so legacy game labels such
  as `DRAGON_FLIGHT` and `WIZARD_ZOMBIE` carry without a cast.
- `GameType` (DRAGON_FLIGHT, MAGIC_DEFENSE, RPG_BATTLE, RUNE_MATCH,
  WIZARD_VS_ZOMBIE, CASTLE_DEFENSE, POTION_RUSH, ENCHANTED_LIBRARY,
  DRAGON_RIDER) to `game_rankings.game_type` text: keep each label as is,
  including `WIZARD_VS_ZOMBIE`.
- `LicenseType` (BASIC, PREMIUM, ENTERPRISE) to `licenses.license_type`
  text and `licenses.subscription`: label for label.
- `QuizStatus` (READ, COMPLETED, COMPLETED_MCQ, COMPLETED_SAQ,
  COMPLETED_LAQ) to `chapter_trackings.status` and `story_records.status`
  text: keep each label.
- `Status` (NOT_STARTED, IN_PROGRESS, COMPLETED) to
  `story_assignments.status` and `student_assignments.status` text: keep.
- `TeacherRole` (OWNER, CO_TEACHER) to `classroom_teachers.role` text: keep
  each label (`classroom-controller.ts` uses `CO_TEACHER`).
- `GoalType`, `GoalStatus`, `GoalPriority`, `RecurringPeriod`,
  `AIInsightType`, `AIInsightScope`, `AIInsightPriority`, `AnswerStatus`:
  label for label into the matching text columns.

## Table maps (36 legacy app tables)

Conventions: `keep` (same name and type), `rename a>b`, `cast`,
`enum` (label map above), `default(x)`, `drop`, `idmap`, `derive(rule)`.

### 1. users to users (est 1,966; rule: equal)

| Legacy | Type | Target | Type | Transform |
| --- | --- | --- | --- | --- |
| id | text | id | text | keep (text PK) |
| email | text NOT NULL | email | text | keep |
| email_verified | timestamptz? timestamp | email_verified | timestamp | rename |
| name | text | name | text | keep |
| image | text | image | text | keep |
| role | Role | role | role | enum, label for label |
| school_id | text | school_id | uuid | idmap(schools) |
| license_id | text | license_id | text | idmap(licenses), stored as text; a license id with no `licenses` row becomes null (rehearsal finding F-B), and the run reports the count per missing license id, no user data |
| expired_date | timestamp | expired_date | timestamp | rename |
| level | integer | level | integer | keep |
| cefr_level | text | cefr_level | text | rename |
| xp | integer | xp | integer | keep |
| password | text | password | text | per auth decision (OPEN, see below) |
| createdAt | timestamp | created_at | timestamp | rename |
| updatedAt | timestamp | updated_at | timestamp | rename |
| onborda | boolean | — | — | drop (default; rehearsal proves no read) |
| — | — | username | text NOT NULL | derive (open point 1) |
| — | — | display_username | text NOT NULL | derive (open point 1) |
| — | — | github_username | text | default null |
| — | — | grade_level | integer | default null |

Open point 1: legacy has no username. Default: email local part when
`email` exists and is unique, else `user-<id-prefix>`; mirror into
`display_username`. Fail closed on a `users.username` collision.

### 2. accounts to accounts (rule: equal)

| Legacy | Type | Target | Type | Transform |
| --- | --- | --- | --- | --- |
| id | text | id | text | Google rows: `google_<provider_account_id>` (the subject binding). Other providers: `map(accounts, legacyId)` |
| user_id | text | user_id | text | keep |
| access_token | text | access_token | text | keep |
| refresh_token | text | refresh_token | text | keep |
| expires_at | integer | access_token_expires_at | timestamp | cast `to_timestamp`, null when null |
| provider | text | provider_id | text | `google`>`google`, `credentials`>`credential` |
| — | — | refresh_token_expires_at | timestamp | default null |
| — | — | password | text | per auth decision (OPEN) |
| — | — | temporary_password_issued_at | timestamp | default null |
| — | — | created_at / updated_at | timestamp NOT NULL | default now() |
| provider_account_id | text | — | — | Google rows: carried in `id` as the subject binding. Other providers: dropped |
| type, token_type, id_token, scope, session_state | — | — | — | drop |

### 3. sessions: not migrated (rule: zero rows)

Sessions do not carry. Users sign in once again. No `sessions` rows copy.

### 4. verification_tokens to verification_tokens (rule: equal)

`identifier`, `token`, `expires` keep. Default: copy all rows; expired rows
die on their own. Alternative (open): copy only unexpired rows.

### 5. schools to schools (rule: equal)

`id` text to uuid idmap. `name`, `country`, `district`, `province`,
`created_at`, `updated_at` keep. New `contact_email`, `contact_name`,
`owner_id` default null.

### 6. licenses to licenses (rule: equal)

`id` idmap. `key`, `maxUsers`>max_users, `used_licenses`,
`licenseType`>license_type (enum), `owner_user_id` keep text,
`schoolName`>school_name, `school_id` idmap(schools), `feature_flags`,
`expiresAt`>expires_at, `createdAt`/`updatedAt` renames keep.
New: `subscription` enum derive from `licenseType`; `status` default
`active`; `expires_at` and `expiry_date` both derive from `expiresAt`;
`name`, `description`, `start_date` default null.

### 7. license_on_users to license_on_users (est 1,730; rule: equal)

`userId`>user_id keep text. `licenseId`>license_id idmap(licenses).
`activateAt`>activate_at rename. Target PK is `(user_id, license_id)`;
fail closed on duplicates.

### 8. classrooms to classrooms (rule: equal)

`id` idmap. `classroom_name`>name (varchar to text, NOT NULL; fail closed
on null). `school_id` idmap(schools), nullable. `teacher_id` keep text;
legacy allows null but target is NOT NULL, so fail closed on null rows
and list them for manual fix. `created_by`, `class_code`, `code_expires_at`,
`grade` keep. `archived` nullable to NOT NULL: default false when null.
New `password_students` default null; `picture_password_enabled` keeps the
schema default true.

### 9. classroomStudents to classroom_students (est 1,645; rule: equal)

`id` idmap (new uuid PK). `classroom_id` idmap(classrooms).
`student_id` keep text. `createdAt`>joined_at rename (NOT NULL).

### 10. classroomTeachers to classroom_teachers (rule: equal)

`id` idmap. `classroom_id` idmap(classrooms). `teacher_id` keep text.
`role` enum to text, labels kept. `createdAt`>created_at rename.

### 11. article to articles (est 15,451; rule: equal)

`id` idmap. `title` keep (target NOT NULL; fail closed on null).
`passage`, `summary`, `type`, `genre`, `sub_genre`,
`translated_summary`, `translated_passage`, `image_description`,
`sentences`, `words`, `audio_url`, `audio_word_url` keep.
`ra_level` keep. `rating` double to real cast. `author_id` keep text.
`is_public` keep. New NOT NULL columns: `content` derive from `passage`
(fail closed when both null); `published` and `is_published` derive from
`is_public`; `is_approved` and `is_draft` default false. New nullable:
`level` derive from `ra_level`; `topic`, `image`, `brainstorming`,
`planning` default null.

### 12. MultipleChoiceQuestion to multiple_choice_questions (est 152,937; rule: equal)

`id` idmap. `article_id` idmap(articles), nullable. `chapter_id` keep text.
`question` keep. `options` text[] to jsonb through `to_jsonb`.
`answer` text keep. `textual_evidence` keep. New `correct_answer` integer
NOT NULL: derive the index of `answer` in `options`; fail closed when
absent (open point 2). New `order` NOT NULL default 0. New `explanation`
default null.

### 13. ShortAnswerQuestion to short_answer_questions (est 77,473; rule: equal)

`id` idmap. `article_id` idmap(articles). `chapter_id` keep. `question`
keep. `answer` keep (target nullable). New `order` NOT NULL default 0.
New `rubric`, `sample_answer` default null.

### 14. LongAnswerQuestion to long_answer_questions (est 13,869; rule: equal)

`id` idmap. `article_id` idmap(articles). `chapter_id` keep. `question`
keep. No other change.

### 15. chapters to chapters (rule: equal)

`id` idmap. `story_id` idmap(stories, NOT NULL). `chapter_number`,
`title` (fail closed on null), `summary`, `audio_url`, `rating` (cast),
`user_rating_count`, `word_count`, `sentences`, `words`,
`image_description`, `audio_word_url`, `author_id`, `cefr_level`,
`genre`, `passage`, `ra_level`, `sub_genre`, `translated_passage`,
`translated_summary`, `type`, `is_public` keep. New `image` default null
(null means the row id).

### 16. story_timepoints to story_timepoints (rule: equal)

`id` idmap. `story_id` idmap(stories). `chapter_number`, `timepoints` keep.

### 17. stories to stories (rule: equal)

`id` idmap. `title` (fail closed on null), `summary`, `type`, `genre`,
`subgenre`, `ra_level`, `cefr_level`, `rating` and `average_rating`
(cast), `author_id`, `image_description`, `story_bible`,
`translated_summary`, `is_public` keep. New `image` default null.

### 18. story_records to story_records (rule: equal)

`id` idmap. `user_id` keep. `story_id` idmap(stories, NOT NULL).
`title`, `level`, `rated`, `score` keep. `status` enum to text, labels
kept. Target unique is `(user_id, story_id)`; fail closed on duplicates.

### 19. chapter_trackings to chapter_trackings (rule: equal)

`id` idmap. `user_id` keep. `story_id` idmap(stories, NOT NULL).
`chapter_number`, `title`, `level`, `rated`, `scores` keep. `status`
enum to text, labels kept.

### 20. story_assignments to story_assignments (rule: equal)

`id` idmap. `classroom_id` idmap(classrooms, NOT NULL). `story_id`
idmap(stories, NOT NULL). `article_id` idmap(articles), nullable.
`user_id` keep, nullable. `status` enum to text. `title`, `description`,
`due_date` keep.

### 21. lesson_records to lesson_records (est 548; rule: equal)

`id` idmap. `article_id` idmap(articles, NOT NULL). `user_id` keep.
`phase1` through `phase14` jsonb keep.

### 22. assignments to assignments (est 26; rule: equal)

`id` idmap. `article_id` idmap(articles), nullable. `classroom_id`
idmap(classrooms, NOT NULL). `title` varchar keep (fail closed on null).
`description`, `due_date` keep. New: `lesson_id` default null;
`teacher_id` NOT NULL derive from the classroom teacher (open point 3,
default: the classroom `teacher_id`; fail closed when the classroom row
is missing); `type` NOT NULL default `article`; `teacher_name` derive
from the teacher `users.name`, null when absent.

### 23. student_assignments to student_assignments (est 435; rule: equal)

`id` idmap. `assignment_id` idmap(assignments, NOT NULL). `student_id`
keep. `completed_at`, `started_at`, `score` keep. `status` enum to text,
nullable. New `completed` NOT NULL derive: true when status is
`COMPLETED` or `completed_at` is set, else false.

### 24. assignment_notifications to assignment_notifications (rule: equal)

`id` idmap. `assignment_id` idmap(assignments, NOT NULL). `student_id`,
`teacher_id` keep. `is_noticed` keep.

### 25. UserActivity to user_activity (est 10,038; rule: equal)

New uuid PK through idmap (legacy text id feeds the map, not the row).
`user_id` keep. `activity_type` enum to text, label kept as is.
`completed` keep (target nullable). `target_id`, `timer`, `details` keep
(target `target_id` nullable). New `xp_earned` NOT NULL: backfill the sum
of matching `xp_logs` rows per (user, activity), else 0 (open point 4).
New `metadata` default null.

### 26. XPLogs to xp_logs (est 7,579; rule: legacy count minus the surplus rows of merged duplicate groups)

New uuid PK through idmap. `user_id` keep. `activity_id` keep text NOT
NULL. `activity_type` keep text. `xp_earned` keep. Target unique is
`(user_id, activity_id, activity_type)` plus the partial game index on
`game:` ids. A legacy duplicate group (rehearsal finding F-C: 33 groups, 39
surplus rows) merges into one row: `xp_earned` is the group sum, `created_at`
the earliest, the id and key come from the earliest row, so the per-user ledger
sum does not change. The run reports the group count and the surplus row count.
`activity_id` references to remapped PKs are remapped (activity row id first,
then the target of the activity type; a story id is a target of the three
question types); any other value, such as a game key, stays.

### 27. game_rankings to game_rankings (rule: equal)

New uuid PK through idmap. `user_id` keep. `game_type` enum to text,
labels kept. `difficulty` keep. `total_xp` keep. The table stays as the
legacy ranking store (monorepo readers move to `game_completions`).

### 28. user_word_records to user_word_records (est 2,599; rule: equal)

New uuid PK through idmap. `user_id` keep. `article_id` idmap(articles),
nullable. `story_id`, `chapter_number` keep. `word` jsonb keep.
`difficulty`, `stability` double to real cast. `due`, `elapsed_days`,
`lapses`, `reps`, `scheduled_days`, `state`, `save_to_flashcard` keep.

### 29. user_sentence_records to user_sentence_records (est 1,943; rule: equal)

Same pattern as word records, plus `sentence`, `translation`, `sn`,
`timepoint` and `end_timepoint` (cast), `audio_url`, `update_score` keep.

### 30. learning_goals to learning_goals (rule: equal)

New uuid PK through idmap. `user_id` keep. `goal_type`, `status`,
`priority`, `recurring_period` enums to text, labels kept. `title`,
`description`, `unit`, `metadata`, dates keep. `target_value` and
`current_value` double to integer through round (narrowing; the review
pass checks fractional goals).

### 31. goal_milestones to goal_milestones (rule: equal)

New uuid PK through idmap. `goal_id` idmap(learning_goals, NOT NULL).
`target_value` double to real cast. `achieved_at`, `description`,
`title`, `order` keep.

### 32. goal_progress_logs to goal_progress_logs (rule: equal)

New uuid PK through idmap. `goal_id` idmap(learning_goals, NOT NULL).
`value`, `previous_value`, `new_value` double to real cast. `note`,
`activity_id` keep, nullable. `activity_type` enum to text, nullable.

### 33. ai_insights to ai_insights (rule: legacy count minus the rows of users that are not in `users`)

New uuid PK through idmap. `insight_type`, `scope`, `priority` enums to
text, labels kept. `confidence` double to real cast. `classroom_id`,
`license_id`, `user_id` keep text, nullable. The target has a foreign key on
`user_id`: an insight whose `user_id` is not in `users` is left out (rehearsal
finding F-D: 115 of 367 rows) and the run reports the count; the legacy
database keeps it. `classroom_id` and `license_id` are remapped (no foreign
key, so a missing parent stays a dangling reference). Rest keeps.

### 34. ai_insight_cache to ai_insight_cache (rule: equal)

New uuid PK through idmap. `cache_key`, `scope` (enum to text),
`insights`, `metrics`, `expires_at` keep.

### 35. genre_adjacencies to genre_adjacencies (rule: equal)

New uuid PK through idmap. `adjacent_genre`, `primary_genre` keep.
`weight` double to real cast.

### 36. ra_cefr_mappings to ra_cefr_mappings (rule: equal)

New uuid PK through idmap. `cefr_level`, `ra_level` keep.

## Defaults for added columns and new tables

Added columns follow the per-table rows above. The 12 new Reading tables:

- `flashcard_cards`, `flashcard_decks`, `flashcard_progress`: stay empty.
  Users rebuild decks from word and sentence records. Open: backfill from
  `save_to_flashcard` rows; default no.
- `game_completions`: open point 5. Default: backfill one row per
  `game_rankings` row with the school from the user's school, and the
  reserved school row (decision D9) when the user has no school. The
  `activity_id` is `game:<gameType>:cutover-<rankingsId>`. No `xp_logs`
  rows pair with these; the XP already sits in the migrated ledger.
- `gamification_profiles`: stays empty; the app creates the row on demand.
  P5.3 proves sign-in needs no profile row.
- `lessons`: stays empty (no legacy source).
- `login_attempts`: stays empty (runtime rate-limit data).
- `roles`, `user_roles`: stay empty (no reader in the Reading app; single
  role comes from `users.role`).
- `school_admins`: stays empty (admin rights come from `users.role`).
- `settings`: stays empty (runtime key/value data).
- `student_answers`: stays empty (no legacy source table).
- Monorepo tables for other apps (`codecamp_*`, `science_*`, `primary_*`,
  `sales_*`, `mastery_*`, and the rest): out of scope. Migrations create
  them empty in the new DB. No legacy Reading row feeds them.

## Invariants for the rehearsal check list

- Row counts per table equal between the dump and the target, per the
  rules above (sessions excluded by design; verification tokens optional;
  `xp_logs` and `ai_insights` carry the stated filters; `schools` also holds
  the reserved school and the migration-seeded school).
- XP: `users.xp` equals the legacy `users.xp` for every user. The per-user
  `sum(xp_logs.xp_earned)` equals the legacy ledger sum per user (merged
  duplicates keep the sum). `user_activity.xp_earned` per user equals the
  ledger sums matched by activity. The legacy data does not hold
  `users.xp` = ledger sum (rehearsal finding F-G: 60,551,243 against
  29,220,634), so no check compares `users.xp` with a ledger sum.
- Classes per teacher equal: `classroom_teachers` grouped by `teacher_id`;
  students per class equal: `classroom_students` grouped by `classroom_id`.
- Questions per article equal: MCQ, SAQ, LAQ counts grouped by `article_id`.
- `user_activity` count equal; `xp_earned` backfill sums to the ledger per
  (user, activity).
- `student_assignments` count equal with the `completed` derivation spot
  checked on ten rows.

## ACCOUNTS AND AUTH: DECIDED (P5.0, option A)

PM decision 2026-12-02: option A. Google sign-in joins the monorepo app.
Rules: `signin-parity-spec.md` in this track folder.

- `accounts.provider` (`google`) maps to `provider_id`. A migrated Google
  row keeps the subject binding. The target `id` is
  `google_<legacy provider_account_id>` and the target `provider_id` is
  `google`. The target `accounts` table has no `provider_account_id`
  column, so the subject rides in `id`. The random legacy row `id` is not
  carried. `sessions` rows still do not carry.
- The transform validates the binding and stops on a conflict. One target
  account exists per `(provider, subject)`. No subject is shared by two
  users. No user holds two Google subjects. The transform reports the
  conflict and stops when a check fails.
- Legacy non-Google account rows, if any, keep a mapped id:
  `map(accounts, legacyId)`. A Google row without a `provider_account_id`
  is a conflict. The transform reports it and stops, because that row
  carries no subject to bind.
- Plain-text legacy passwords become Argon2id in the transform
  (`hashPassword`, `packages/auth/src/password.ts`). Kept bcrypt hashes
  (`$2` prefix) verify through `verifyPassword` and rehash on first
  sign-in (`rehashOnLogin`). No password enters any log or report.
- The sign-in form accepts an email or a username. New Google users are
  created as in the legacy `signIn` callback, with the map defaults.

Affected users: the schema files hold no row data, so no count exists
here. Count read-only on the restored dump (PM or scratch DB, never prod):

```sql
BEGIN READ ONLY;
SELECT count(*) AS google_users_no_password
FROM users u
WHERE u.password IS NULL
  AND EXISTS (SELECT 1 FROM accounts a
              WHERE a.user_id = u.id AND a.provider = 'google');
SELECT provider, count(*) FROM accounts GROUP BY 1;
COMMIT;
```

Open points kept with defaults: open point 1 (username rule), 2 (MCQ
`correct_answer`), 3 (assignment teacher), 4 (`xp_earned` backfill), 5
(`game_completions` backfill). The auth rules are decided in P5.0; the
auth transform tests move to the P5.0 task.
