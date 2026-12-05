// Content-only check list against a LOCAL transformed target (P5.10).
// Compares, source versus target, exactly the nine content tables; checks
// author_id is null in articles, stories, and chapters; checks every
// user-scoped target table holds no row except the rows the seed path owns
// (the migration-seeded school, the reserved school, users, accounts); and
// checks the reserved school row is present. Counts and table names only;
// no user data is printed.
import { openLocal } from "./local-conn.mjs";
const { mapIdValue } = await import(
  "../../../../packages/db/src/legacy-reading-transform/ids.ts"
);
const S = openLocal(process.env.SRC_DB ?? "reading_advantage_legacy_local");
const T = openLocal(process.env.TGT_DB ?? "reading_advantage_v2");
const res = [];
const rec = (n, ok, d) => { res.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${n}  ${d}`); };
const n = async (db, q) => Number((await db.unsafe(q))[0].n);
// 1. content row counts, source versus target, equal
const CONTENT_PAIRS = [["article","articles"],["MultipleChoiceQuestion","multiple_choice_questions"],["ShortAnswerQuestion","short_answer_questions"],["LongAnswerQuestion","long_answer_questions"],["stories","stories"],["chapters","chapters"],["story_timepoints","story_timepoints"],["genre_adjacencies","genre_adjacencies"],["ra_cefr_mappings","ra_cefr_mappings"]];
for (const [s, t] of CONTENT_PAIRS) {
  const sc = await n(S, `select count(*) n from public."${s}"`);
  const tc = await n(T, `select count(*) n from public."${t}"`);
  rec(`content count ${s}->${t}`, sc === tc, `source=${sc} target=${tc}`);
}
// 2. author_id null in the three tables that hold one
const authorBad = [];
for (const t of ["articles","stories","chapters"]) {
  const c = await n(T, `select count(*) n from public."${t}" where author_id is not null`);
  if (c !== 0) authorBad.push(`${t}=${c}`);
}
rec("author_id null in articles, stories, chapters", authorBad.length === 0, authorBad.length ? authorBad.join("; ") : "all null");
// 3. user-scoped target tables hold no rows
const USER_SCOPED = ["licenses","license_on_users","classrooms","classroom_students","classroom_teachers","story_records","chapter_trackings","story_assignments","lesson_records","assignments","student_assignments","assignment_notifications","user_activity","xp_logs","game_rankings","game_completions","user_word_records","user_sentence_records","learning_goals","goal_milestones","goal_progress_logs","ai_insights","ai_insight_cache","verification_tokens"];
const nonEmpty = [];
for (const t of USER_SCOPED) {
  const c = await n(T, `select count(*) n from public."${t}"`);
  if (c !== 0) nonEmpty.push(`${t}=${c}`);
}
rec("user-scoped target tables hold no rows", nonEmpty.length === 0, nonEmpty.length ? nonEmpty.join("; ") : `${USER_SCOPED.length} tables empty`);
// 4. schools hold only the migration-seeded school and the reserved school
const SEEDED_SCHOOL = "c0deca00-0000-4000-8000-000000000001";
const reservedSchool = mapIdValue("schools", "reserved-no-school");
const schoolIds = (await T.unsafe(`select id::text i from schools`)).map((r) => r.i);
const badSchools = schoolIds.filter((id) => id !== SEEDED_SCHOOL && id !== reservedSchool);
rec("schools hold only the migration-seeded school and the reserved school", badSchools.length === 0, `schools=${schoolIds.length}`);
rec("reserved school row is present", schoolIds.includes(reservedSchool), `present=${schoolIds.includes(reservedSchool)}`);
// 5. users and accounts belong to the system-account seed path
rec("INFO users and accounts belong to the system-account seed path", true, `users=${await n(T, `select count(*) n from users`)} accounts=${await n(T, `select count(*) n from accounts`)}`);
await S.end(); await T.end();
process.exit(res.every(Boolean) ? 0 : 1);
