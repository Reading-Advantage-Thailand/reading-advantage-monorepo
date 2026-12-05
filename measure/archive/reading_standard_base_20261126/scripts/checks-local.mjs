// Night-cutover P5.5 check list against a LOCAL transformed target.
// Copied from /home/daniebo/review-p48/p55/tools/checks-local.mjs.
// Deltas: database names come from SRC_DB/TGT_DB env (night defaults);
// the Cloud branches and conn.mjs are dropped (the night source is always
// local); the transform ids module resolves relative to the repo instead of
// an absolute worktree path. Check logic is unchanged from the rehearsal.
// Counts and booleans only; no ids, emails, or values are printed.
import { openLocal } from "./local-conn.mjs";
const { mapIdValue } = await import(
  "../../../../packages/db/src/legacy-reading-transform/ids.ts"
);
const S = openLocal(process.env.SRC_DB ?? "reading_advantage_legacy_local");
const T = openLocal(process.env.TGT_DB ?? "reading_advantage_v2");
const out = [];
const rec = (name, ok, detail) => { out.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`); };
const n = async (db, q) => Number((await db.unsafe(q))[0].n);
// 1. row counts
const pairs = [["schools","schools",2],["users","users",0],["licenses","licenses",0],["license_on_users","license_on_users",0],["classrooms","classrooms",0],["classroomStudents","classroom_students",0],["classroomTeachers","classroom_teachers",0],["article","articles",0],["MultipleChoiceQuestion","multiple_choice_questions",0],["ShortAnswerQuestion","short_answer_questions",0],["LongAnswerQuestion","long_answer_questions",0],["stories","stories",0],["chapters","chapters",0],["story_timepoints","story_timepoints",0],["story_records","story_records",0],["chapter_trackings","chapter_trackings",0],["story_assignments","story_assignments",0],["lesson_records","lesson_records",0],["assignments","assignments",0],["student_assignments","student_assignments",0],["assignment_notifications","assignment_notifications",0],["UserActivity","user_activity",0],["XPLogs","xp_logs",0],["game_rankings","game_rankings",0],["user_word_records","user_word_records",0],["user_sentence_records","user_sentence_records",0],["learning_goals","learning_goals",0],["goal_milestones","goal_milestones",0],["goal_progress_logs","goal_progress_logs",0],["ai_insights","ai_insights",0],["ai_insight_cache","ai_insight_cache",0],["genre_adjacencies","genre_adjacencies",0],["ra_cefr_mappings","ra_cefr_mappings",0],["verification_tokens","verification_tokens",0]];
const dupSurplus = await n(S, `select coalesce(sum(c-1),0) n from (select count(*) c from "XPLogs" group by user_id, activity_id, activity_type having count(*)>1) t`);
const insightOrphans = await n(S, `select count(*) n from ai_insights where user_id is not null and user_id not in (select id from users)`);
const adj = { XPLogs: -dupSurplus, ai_insights: -insightOrphans };
const diffs = [];
for (const [s, t, extra] of pairs) {
  const sc = await n(S, `select count(*) n from public."${s}"`); const tc = await n(T, `select count(*) n from public."${t}"`);
  const exp = sc + extra + (adj[s] ?? 0);
  if (tc !== exp) diffs.push(`${s}->${t} source=${sc} expected=${exp} target=${tc}`);
}
rec("row counts per table (34 tables, 1:1 except stated)", diffs.length === 0, diffs.length ? diffs.join("; ") : `all equal; schools +2 (reserved school and the migration-seeded school); xp_logs -${dupSurplus} duplicate ledger rows and ai_insights -${insightOrphans} orphan-user rows are stated filters`);
const accExp = (await n(S, `select count(*) n from accounts`)) + (await n(S, `select count(*) n from users u where password is not null and password <> '' and not exists (select 1 from accounts a where a.user_id=u.id and a.provider='credentials')`));
rec("accounts = legacy accounts + one credential account per user with a password", (await n(T, `select count(*) n from accounts`)) === accExp, `target=${await n(T, `select count(*) n from accounts`)} expected=${accExp}`);
rec("game_completions = game_rankings", (await n(T, `select count(*) n from game_completions`)) === (await n(S, `select count(*) n from game_rankings`)), `target=${await n(T, `select count(*) n from game_completions`)}`);
// 2. XP
const sx = new Map((await S.unsafe(`select id, xp from users`)).map((r) => [r.id, Number(r.xp)]));
const tx = new Map((await T.unsafe(`select id, xp from users`)).map((r) => [r.id, Number(r.xp)]));
let bad = 0; for (const [id, v] of sx) if (tx.get(id) !== v) bad += 1;
rec("users.xp equals the legacy value, per user", bad === 0 && sx.size === tx.size, `users=${sx.size} mismatches=${bad}`);
const ledS = new Map(); const seen = new Set();
for (const r of await S.unsafe(`select user_id, xp_earned from "XPLogs"`)) { ledS.set(r.user_id, (ledS.get(r.user_id) ?? 0) + Number(r.xp_earned)); }
const ledT = new Map((await T.unsafe(`select user_id, sum(xp_earned)::int s from xp_logs group by 1`)).map((r) => [r.user_id, Number(r.s)]));
bad = 0; for (const [u, v] of ledS) if (ledT.get(u) !== v) bad += 1; for (const u of ledT.keys()) if (!ledS.has(u)) bad += 1;
rec("sum xp_logs per user equals the legacy ledger sum (duplicates merged by summing)", bad === 0, `users with ledger=${ledS.size} mismatches=${bad}`);
const actSum = new Map((await T.unsafe(`select user_id, sum(xp_earned)::int s from user_activity group by 1`)).map((r) => [r.user_id, Number(r.s)]));
const legacyActIds = await S.unsafe(`select id, user_id from "UserActivity"`);
const bySrc = new Map(); for (const r of await S.unsafe(`select user_id, activity_id, xp_earned from "XPLogs"`)) { const k = `${r.user_id}|${r.activity_id}`; bySrc.set(k, (bySrc.get(k) ?? 0) + Number(r.xp_earned)); }
const expAct = new Map(); for (const a of legacyActIds) expAct.set(a.user_id, (expAct.get(a.user_id) ?? 0) + (bySrc.get(`${a.user_id}|${a.id}`) ?? 0));
bad = 0; for (const [u, v] of expAct) if ((actSum.get(u) ?? 0) !== v) bad += 1;
rec("sum user_activity.xp_earned per user equals the ledger sums matched by activity", bad === 0, `users with activity=${expAct.size} mismatches=${bad}`);
const eqUsers = [...sx].filter(([u, v]) => (ledS.get(u) ?? 0) === v).length;
rec("INFO users.xp versus ledger sum (legacy data, not a transform defect)", true, `users where users.xp = ledger sum: ${eqUsers} of ${sx.size}; total users.xp=${[...sx.values()].reduce((a, b) => a + b, 0)} total ledger=${[...ledS.values()].reduce((a, b) => a + b, 0)}`);
const nullLic = await n(T, `select count(*) n from users where license_id is null`);
const legacyNullLic = await n(S, `select count(*) n from users where license_id is null`);
const orphanLic = await n(S, `select count(*) n from users where license_id is not null and license_id not in (select id from licenses)`);
rec("users.license_id: null for users whose license has no row, kept for the others", nullLic === legacyNullLic + orphanLic && (await n(T, `select count(*) n from users where license_id is not null and license_id::text not in (select id::text from licenses)`)) === 0, `legacy null=${legacyNullLic} orphan=${orphanLic} target null=${nullLic}`);
const mergedGroups = await n(S, `select count(*) n from (select 1 from "XPLogs" group by user_id, activity_id, activity_type having count(*)>1) t`);
rec("INFO ledger merge", true, `duplicate groups=${mergedGroups} surplus rows=${dupSurplus} (reported by the run)`);
// 3. classes per teacher / students per class / questions per article
const cmp = (a, b) => { let d = 0; for (const [k, v] of a) if (b.get(k) !== v) d += 1; for (const k of b.keys()) if (!a.has(k)) d += 1; return d; };
const m = (rows, key, val = "c") => new Map(rows.map((r) => [key(r), Number(r[val])]));
let d1 = cmp(m(await S.unsafe(`select teacher_id k, count(*)::int c from "classroomTeachers" group by 1`), (r) => r.k), m(await T.unsafe(`select teacher_id k, count(*)::int c from classroom_teachers group by 1`), (r) => r.k));
rec("classes per teacher", d1 === 0, `differences=${d1}`);
let d2 = cmp(m(await S.unsafe(`select classroom_id k, count(*)::int c from "classroomStudents" group by 1`), (r) => mapIdValue("classrooms", r.k)), m(await T.unsafe(`select classroom_id::text k, count(*)::int c from classroom_students group by 1`), (r) => r.k));
rec("students per class", d2 === 0, `differences=${d2}`);
let d3 = 0;
for (const [s, t] of [["MultipleChoiceQuestion","multiple_choice_questions"],["ShortAnswerQuestion","short_answer_questions"],["LongAnswerQuestion","long_answer_questions"]]) {
  d3 += cmp(m(await S.unsafe(`select article_id k, count(*)::int c from "${s}" where article_id is not null group by 1`), (r) => mapIdValue("articles", r.k)), m(await T.unsafe(`select article_id::text k, count(*)::int c from ${t} where article_id is not null group by 1`), (r) => r.k));
}
rec("questions per article (MCQ, SAQ, LAQ)", d3 === 0, `differences=${d3}`);
// 4. F11 chapter-shaped references
const stories = new Set((await T.unsafe(`select id::text i from stories`)).map((r) => r.i));
const shape = /^(.+?)(?:_(\d+))(?:_mcq_(\d+))?$/;
const cntRef = async (q, label) => { let unresolved = 0, shaped = 0; const byType = {}; for (const r of await T.unsafe(q)) { const mm = shape.exec(r.v ?? ""); if (!mm) continue; shaped += 1; if (!stories.has(mm[1])) { unresolved += 1; byType[r.t] = (byType[r.t] ?? 0) + 1; } } return { label, shaped, unresolved, byType }; };
const f1 = await cntRef(`select target_id v, activity_type t from user_activity where target_id is not null`, "user_activity.target_id");
const f2 = await cntRef(`select activity_id v, activity_type t from xp_logs`, "xp_logs.activity_id");
rec("F11 chapter-shaped references that name no mapped story (0 expected)", f1.unresolved + f2.unresolved === 0, `${JSON.stringify(f1)} ${JSON.stringify(f2)}`);
out.length && 0;
await S.end(); await T.end();
