// Reader-parity checks (the same lookups question-controller and user-controller run), legacy versus target. Counts only.
// Copied from /home/daniebo/review-p48/p55/tools/readers-local.mjs.
// Deltas: database names come from SRC_DB/TGT_DB env (night defaults); the
// Cloud branches and conn.mjs are dropped; the transform ids module resolves
// relative to the repo. The sign-in rehash check runs only when
// SMOKE_SIGNIN_EMAIL is set (rehearsal synthetic user); otherwise it is
// skipped, because the night smoke user is created fresh with Argon2id.
import { openLocal } from "./local-conn.mjs";
const { mapIdValue } = await import(
  "../../../../packages/db/src/legacy-reading-transform/ids.ts"
);
const S = openLocal(process.env.SRC_DB ?? "reading_advantage_legacy_local");
const T = openLocal(process.env.TGT_DB ?? "reading_advantage_v2");
const res = [];
const rec = (n, ok, d) => { res.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${n}  ${d}`); };
// MCQ answer history: MC_QUESTION activities found by details.articleId, and their questionId resolved in the question table
const sa = await S.unsafe(`select details->>'articleId' a, details->>'questionId' q, id from "UserActivity" where activity_type='MC_QUESTION' and details->>'articleId' is not null`);
const ta = await T.unsafe(`select details->>'articleId' a, details->>'questionId' q, id::text from user_activity where activity_type='MC_QUESTION' and details->>'articleId' is not null`);
const tArticles = new Set((await T.unsafe(`select id::text i from articles`)).map((r) => r.i)); const tMcq = new Set((await T.unsafe(`select id::text i from multiple_choice_questions`)).map((r) => r.i));
const sArticles = new Set((await S.unsafe(`select id from article`)).map((r) => r.id)); const sMcq = new Set((await S.unsafe(`select id from "MultipleChoiceQuestion"`)).map((r) => r.id));
const sRes = sa.filter((r) => sArticles.has(r.a)).length, sQ = sa.filter((r) => r.q && sMcq.has(r.q)).length;
const tRes = ta.filter((r) => tArticles.has(r.a)).length, tQ = ta.filter((r) => r.q && tMcq.has(r.q)).length;
rec("MCQ answer history: activities found by details.articleId and questions resolved", sa.length === ta.length && sRes === tRes && sQ === tQ, `activities legacy=${sa.length} target=${ta.length}; article resolves legacy=${sRes} target=${tRes}; question resolves legacy=${sQ} target=${tQ}`);
// MCQ question rows: correct_answer index points at the stored answer
const bad = Number((await T.unsafe(`select count(*) n from multiple_choice_questions where answer is not null and (options->>correct_answer)::text is distinct from answer`))[0].n);
rec("MCQ correct_answer index equals the stored answer text", bad === 0, `mismatches=${bad} of ${(await T.unsafe(`select count(*)::int n from multiple_choice_questions`))[0].n}`);
// xp-logs reader: each ledger row resolves to an activity row by id or by (type, target)
const resolveCount = async (db, act, led) => { const a = await db.unsafe(act); const byId = new Set(a.map((r) => String(r.id))); const byTT = new Set(a.map((r) => `${r.t}|${r.target}`)); let r1 = 0, r2 = 0, none = 0; for (const l of await db.unsafe(led)) { if (byId.has(String(l.a))) r1 += 1; else if (byTT.has(`${l.t}|${l.a}`)) r2 += 1; else none += 1; } return { r1, r2, none }; };
const ls = await resolveCount(S, `select id, activity_type t, target_id target from "UserActivity"`, `select distinct on (user_id, activity_id, activity_type) activity_id a, activity_type t from "XPLogs" order by user_id, activity_id, activity_type, id`);
const lt = await resolveCount(T, `select id, activity_type t, target_id target from user_activity`, `select activity_id a, activity_type t from xp_logs`);
rec("xp-logs reader: ledger rows resolve to activity rows (by id, by type and target), legacy (after the stated duplicate drop) versus target", ls.r1 === lt.r1 && ls.r2 === lt.r2 && ls.none === lt.none, `legacy by-id=${ls.r1} by-target=${ls.r2} unresolved=${ls.none}; target by-id=${lt.r1} by-target=${lt.r2} unresolved=${lt.none}`);
// game completions: the domain leaderboard query shape
const g = await T.unsafe(`select game_type, count(*)::int c, sum(xp_earned)::int xp from game_completions group by 1 order by 1`);
const gs = await S.unsafe(`select game_type, count(*)::int c, sum(total_xp)::int xp from game_rankings group by 1 order by 1`);
const cur = (t) => t.toLowerCase().replace(/_/g, "-");
const gm = new Map(g.map((r) => [r.game_type, `${r.c}|${r.xp}`])); const same = g.length === gs.length && gs.every((r) => gm.get(cur(r.game_type)) === `${r.c}|${r.xp}`);
rec("game completions: per-game rows and XP equal the legacy rankings (current game ids)", same, `games=${g.length} rows=${g.reduce((a, r) => a + r.c, 0)} xp=${g.reduce((a, r) => a + r.xp, 0)}`);
const lb = await T.unsafe(`select user_id, sum(xp_earned)::int xp from game_completions where game_type='dragon-flight' group by 1 order by 2 desc limit 1`);
rec("game completions: the leaderboard query returns a row for a migrated user", lb.length === 1, `top dragon-flight xp=${lb[0]?.xp}`);
// credentials after sign-in: the bcrypt user was rehashed. On the night the
// smoke user is created fresh with Argon2id, so this runs only when
// SMOKE_SIGNIN_EMAIL names a migrated bcrypt user to sign in as.
if (process.env.SMOKE_SIGNIN_EMAIL) {
  const rh = await T`select (a.password like '$argon2id$%') ok from accounts a join users u on u.id = a.user_id where u.email = ${process.env.SMOKE_SIGNIN_EMAIL} and a.provider_id = 'credential'`;
  rec("bcrypt credential rehashed to Argon2id after sign-in", rh[0]?.ok === true, `rehashed=${rh[0]?.ok}`);
} else {
  console.log("SKIP  bcrypt credential rehashed after sign-in  set SMOKE_SIGNIN_EMAIL to check");
}
await S.end(); await T.end();
process.exit(res.every(Boolean) ? 0 : 1);
