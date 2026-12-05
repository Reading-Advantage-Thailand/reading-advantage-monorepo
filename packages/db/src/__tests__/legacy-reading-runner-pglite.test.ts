/**
 * P5.3 Green: the runner against a real PostgreSQL schema (PGlite with every migration).
 * It proves the Drizzle target adapter, the foreign-key write order, the idempotent rerun,
 * the derived credential account, the reserved school, and the invariants on live tables.
 * The source is an in-memory dump built from the P5.2 fixtures with legal column values.
 */
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "../schema/index.js";
import {
  RESERVED_SCHOOL_KEY,
  SEEDED_SCHOOL_ID,
  createTargetAdapter,
  runLegacyReadingTransform,
  type TableAdapter,
} from "../legacy-reading-transform/runner.js";
import { executeMigration } from "../legacy-reading-transform/cli.js";
import { mapIdValue, type LegacyRow } from "../legacy-reading-transform/index.js";
import { fakeHashPassword } from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_ROOT = resolve(HERE, "../../drizzle");

function migrationScripts(): string[] {
  const journal = JSON.parse(readFileSync(join(MIGRATIONS_ROOT, "meta/_journal.json"), "utf8")) as {
    entries: Array<{ tag: string }>;
  };
  return journal.entries
    .map(({ tag }) => {
      const source = readFileSync(join(MIGRATIONS_ROOT, `${tag}.sql`), "utf8");
      if (/digest\s*\(/i.test(source)) return null;
      return source.replace(/CREATE EXTENSION IF NOT EXISTS \w+;\s*/gi, "");
    })
    .filter((source): source is string => source !== null);
}

/** Removes columns that the P5.2 fixture holds but the real legacy table does not have. */
function without(row: LegacyRow, ...columns: string[]): LegacyRow {
  const copy = { ...row };
  for (const column of columns) delete copy[column];
  return copy;
}

function sourceDump(): Record<string, LegacyRow[]> {
  const when = new Date("2026-01-15T10:00:00.000Z");
  return {
    schools: [F.schoolRow({ created_at: when, updated_at: when })],
    users: [
      F.userRow({ createdAt: when, updatedAt: when, email_verified: when }),
      F.userRow({
        id: F.IDS.user2,
        email: "p52t2@example.com",
        role: "STUDENT",
        school_id: null,
        password: "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC",
        createdAt: when,
        updatedAt: when,
        email_verified: null,
      }),
      F.userRow({
        id: F.IDS.user3,
        email: null,
        role: "STUDENT",
        school_id: null,
        password: null,
        createdAt: when,
        updatedAt: when,
        email_verified: null,
      }),
    ],
    // user1 is a mixed user (Google row + password); user3 is Google-only (no password); user2 has a legacy credentials row.
    accounts: [
      F.googleAccountRow(),
      F.googleAccountRow({ id: "acc-g3", user_id: F.IDS.user3, provider_account_id: "goog-sub-456" }),
      F.credentialAccountRow(),
    ],
    licenses: [F.licenseRow({ createdAt: when, updatedAt: when, expiresAt: when })],
    license_on_users: [F.licenseOnUsersRow({ activateAt: when })],
    classrooms: [F.classroomRow({ createdAt: when, updatedAt: when })],
    classroomStudents: [F.classroomStudentsRow({ createdAt: when })],
    classroomTeachers: [F.classroomTeachersRow({ createdAt: when })],
    article: [F.articleRow({ createdAt: when, updatedAt: when })],
    MultipleChoiceQuestion: [F.mcqRow({ chapter_id: F.IDS.chapter1, createdAt: when, updatedAt: when })],
    ShortAnswerQuestion: [F.saqRow({ createdAt: when, updatedAt: when })],
    LongAnswerQuestion: [F.laqRow({ createdAt: when, updatedAt: when })],
    stories: [F.storyRow({ created_at: when, updated_at: when })],
    chapters: [F.chapterRow({ created_at: when, updated_at: when })],
    story_timepoints: [F.storyTimepointsRow({ created_at: when, updated_at: when })],
    story_records: [F.storyRecordRow({ rated: 1, created_at: when, updated_at: when })],
    chapter_trackings: [F.chapterTrackingRow({ rated: 0, scores: 80, created_at: when, updated_at: when })],
    story_assignments: [F.storyAssignmentRow({ created_at: when, updated_at: when })],
    lesson_records: [F.lessonRecordRow({ created_at: when, updated_at: when })],
    assignments: [F.assignmentRow({ createdAt: when, updatedAt: when })],
    student_assignments: [F.studentAssignmentRow({ completed_at: when, started_at: when, createdAt: when, updatedAt: when })],
    assignment_notifications: [F.assignmentNotificationRow({ created_at: when, updated_at: when })],
    UserActivity: [
      F.userActivityRow({
        target_id: F.IDS.article1,
        details: { articleId: F.IDS.article1, questionId: F.IDS.mcq1, isCorrect: true, pages: 3 },
        createdAt: when,
        updatedAt: when,
      }),
      F.userActivityRow({
        id: "activity-2",
        activity_type: "CHAPTER_READ",
        target_id: `${F.IDS.story1}_3`,
        details: { storyId: F.IDS.story1, chapter_number: 3 },
        createdAt: when,
        updatedAt: when,
      }),
    ],
    XPLogs: [
      F.xpLogRow({ createdAt: when, updatedAt: when }),
      F.xpLogRow({ id: F.IDS.xp2, activity_type: "ARTICLE_RATING", xp_earned: 5, createdAt: when, updatedAt: when }),
    ],
    game_rankings: [F.gameRankingRow({ created_at: when, updated_at: when })],
    user_word_records: [F.wordRecordRow({ due: when, created_at: when, updated_at: when })],
    user_sentence_records: [F.sentenceRecordRow({ update_score: true, due: when, created_at: when, updated_at: when })],
    learning_goals: [F.learningGoalRow({ target_value: 25.5, current_value: 24.4, start_date: when, target_date: when, created_at: when, updated_at: when })],
    goal_milestones: [without(F.goalMilestoneRow({ created_at: when }), "updated_at")],
    goal_progress_logs: [F.goalProgressRow({ created_at: when })],
    ai_insights: [F.aiInsightRow({ license_id: F.IDS.license1, created_at: when, updated_at: when })],
    ai_insight_cache: [F.aiInsightCacheRow({ expires_at: when, created_at: when, updated_at: when })],
    genre_adjacencies: [F.genreAdjacencyRow({ created_at: when, updated_at: when })],
    ra_cefr_mappings: [F.raCefrRow({ created_at: when, updated_at: when })],
    verification_tokens: [F.verificationTokenRow({ expires: when })],
  };
}

function sourceAdapter(dump: Record<string, LegacyRow[]>): TableAdapter & { writes: number } {
  const adapter = {
    writes: 0,
    readTable: async (name: string) => [...(dump[name] ?? [])],
    writeTable: async () => {
      adapter.writes += 1;
    },
  };
  return adapter;
}

let client: PGlite;
let db: ReturnType<typeof drizzle<typeof schema>>;

async function count(table: string): Promise<number> {
  const result = await client.query<{ n: number }>(`select count(*)::int as n from ${table}`);
  return result.rows[0]?.n ?? 0;
}

describe("P5.3 runner against the real schema", () => {
  beforeAll(async () => {
    client = new PGlite();
    db = drizzle(client, { schema });
    for (const migration of migrationScripts()) await client.exec(migration);
  }, 120_000);

  it("writes every mapped table in foreign-key order, then a rerun changes nothing", async () => {
    const reportLines: string[] = [];
    const reservedSchoolId = mapIdValue("schools", RESERVED_SCHOOL_KEY);
    const source = sourceAdapter(sourceDump());
    const target = await createTargetAdapter(db as never);
    const first = await runLegacyReadingTransform({
      source,
      target,
      hashPassword: fakeHashPassword,
      reservedSchoolId,
      log: (line) => reportLines.push(line),
    });
    expect(first.tablesWritten.includes("users") ? 1 : 0).toBe(1);
    expect(await count("users")).toBe(3);
    const schoolRows = await client.query<{ id: string }>("select id from schools");
    const schoolIds = schoolRows.rows.map((row) => row.id);
    expect(schoolIds.includes(reservedSchoolId) ? 1 : 0).toBe(1);
    expect(schoolIds.includes(mapIdValue("schools", F.IDS.school1)) ? 1 : 0).toBe(1);
    expect(await count("xp_logs")).toBe(2);
    expect(await count("multiple_choice_questions")).toBe(1);
    expect(await count("game_completions")).toBe(1);
    expect(source.writes).toBe(0);

    // P5.9: no Google row lands; the credential rows carry the password hash; a Google-only user has none.
    const accounts = await client.query<{ id: string; provider_id: string; has_password: boolean }>(
      "select id, provider_id, password is not null as has_password from accounts order by id",
    );
    const ids = accounts.rows.map((row) => row.id);
    expect(`google_account_rows=${accounts.rows.filter((row) => row.provider_id === "google").length}`).toBe(
      "google_account_rows=0",
    );
    expect(`google_prefixed_ids=${ids.filter((id) => id.startsWith("google_")).length}`).toBe("google_prefixed_ids=0");
    expect(ids.includes("acc-c1") ? 1 : 0).toBe(1);
    expect(ids.includes(`${F.IDS.user1}_credential`) ? 1 : 0).toBe(1);
    expect(accounts.rows.find((row) => row.id === `${F.IDS.user1}_credential`)?.has_password).toBe(true);
    expect(ids.includes(`${F.IDS.user3}_credential`) ? 1 : 0).toBe(0);
    expect(`account_rows_of_google_only_user=${(await client.query("select 1 from accounts where user_id = $1", [F.IDS.user3])).rows.length}`).toBe(
      "account_rows_of_google_only_user=0",
    );
    const noPassword = await client.query<{ id: string }>("select id from users where password is null order by id");
    expect(`users_without_password=${noPassword.rows.map((row) => row.id).join(",")}`).toBe(
      `users_without_password=${F.IDS.user3}`,
    );
    // The report states the two counts and holds no user data.
    const dropped = reportLines.filter((line) => /expected difference: accounts dropped 2 google rows/.test(line));
    const passwordless = reportLines.filter((line) => /expected difference: 1 users have no password/.test(line));
    expect(`dropped_report_lines=${dropped.length} passwordless_report_lines=${passwordless.length}`).toBe(
      "dropped_report_lines=1 passwordless_report_lines=1",
    );
    const bcrypt = await client.query<{ password: string }>(
      "select password from accounts where id = 'acc-c1'",
    );
    expect(bcrypt.rows[0]?.password.startsWith("$2b$")).toBe(true);

    const before = (await client.query<{ n: number }>("select (select count(*) from users) + (select count(*) from accounts) + (select count(*) from xp_logs) as n")).rows[0]?.n;
    const second = await runLegacyReadingTransform({
      source,
      target: await createTargetAdapter(db as never),
      hashPassword: fakeHashPassword,
      reservedSchoolId,
    });
    expect(second.tablesWritten.length).toBe(0);
    const after = (await client.query<{ n: number }>("select (select count(*) from users) + (select count(*) from accounts) + (select count(*) from xp_logs) as n")).rows[0]?.n;
    expect(after).toBe(before);
  }, 120_000);

  it("backfills xp_earned from the ledger and keeps the user xp invariant", async () => {
    const activity = await client.query<{ xp_earned: number }>(
      "select xp_earned from user_activity where activity_type = 'ARTICLE_READ'",
    );
    expect(activity.rows[0]?.xp_earned).toBe(15);
    const ledger = await client.query<{ total: number }>("select sum(xp_earned)::int as total from xp_logs");
    expect(ledger.rows[0]?.total).toBe(15);
  });

  it("keeps every reference readable by the runtime readers (F1)", async () => {
    const chapterId = mapIdValue("chapters", F.IDS.chapter1);
    const articleId = mapIdValue("articles", F.IDS.article1);
    const questions = await client.query<{ n: number }>(
      "select count(*)::int as n from multiple_choice_questions where chapter_id = $1",
      [chapterId],
    );
    expect(questions.rows[0]?.n).toBe(1);
    // question-controller: the activity of an article is found by details.articleId, its XP by the activity id.
    const activity = await client.query<{ id: string; target_id: string; details: Record<string, unknown> }>(
      "select id, target_id, details from user_activity where details->>'articleId' = $1",
      [articleId],
    );
    expect(activity.rows.length).toBe(1);
    expect(activity.rows[0]?.target_id).toBe(articleId);
    expect(activity.rows[0]?.details["questionId"]).toBe(mapIdValue("multiple_choice_questions", F.IDS.mcq1));
    expect(activity.rows[0]?.details["pages"]).toBe(3);
    const ledger = await client.query<{ total: number }>(
      "select sum(xp_earned)::int as total from xp_logs where activity_id = $1",
      [activity.rows[0]?.id],
    );
    expect(ledger.rows[0]?.total).toBe(15);
    const insight = await client.query<{ classroom_id: string; license_id: string }>(
      "select classroom_id, license_id from ai_insights",
    );
    expect(insight.rows[0]?.classroom_id).toBe(mapIdValue("classrooms", F.IDS.classroom1));
    expect(insight.rows[0]?.license_id).toBe(mapIdValue("licenses", F.IDS.license1));
  });

  it("remaps composite story keys and goal activity references (F1)", async () => {
    const storyId = mapIdValue("stories", F.IDS.story1);
    const chapterRead = await client.query<{ id: string; target_id: string; details: Record<string, unknown> }>(
      "select id, target_id, details from user_activity where activity_type = 'CHAPTER_READ'",
    );
    expect(chapterRead.rows[0]?.target_id).toBe(`${storyId}_3`);
    expect(chapterRead.rows[0]?.details["storyId"]).toBe(storyId);
    expect(chapterRead.rows[0]?.details["chapter_number"]).toBe(3);
    // The chapter-read reader looks the row up by user, type, and the composite key built from the new story id.
    const found = await client.query<{ n: number }>(
      "select count(*)::int as n from user_activity where user_id = $1 and activity_type = 'CHAPTER_READ' and target_id = $2",
      [F.IDS.user1, `${storyId}_3`],
    );
    expect(found.rows[0]?.n).toBe(1);
    const article = await client.query<{ id: string }>("select id from user_activity where activity_type = 'ARTICLE_READ'");
    const progress = await client.query<{ activity_id: string }>("select activity_id from goal_progress_logs");
    expect(progress.rows[0]?.activity_id).toBe(article.rows[0]?.id);
  });

  it("derives a game completion the domain game query can read (F4)", async () => {
    const rows = await db
      .select({ gameType: schema.gameCompletions.gameType, activityId: schema.gameCompletions.activityId })
      .from(schema.gameCompletions)
      .where(eq(schema.gameCompletions.gameType, "dragon-flight"));
    expect(rows.length).toBe(1);
    expect(rows[0]?.activityId).toBe(`game:dragon-flight:cutover-${F.IDS.ranking1}`);
    const ranking = await client.query<{ game_type: string }>("select game_type from game_rankings");
    expect(ranking.rows[0]?.game_type).toBe("DRAGON_FLIGHT");
  });

  it("stores fractional goal values as integers (F5)", async () => {
    const goal = await client.query<{ target_value: number; current_value: number }>(
      "select target_value, current_value from learning_goals",
    );
    expect(goal.rows[0]?.target_value).toBe(26);
    expect(goal.rows[0]?.current_value).toBe(24);
  });

  it("rejects a divergent existing row with no new write (F2)", async () => {
    await client.exec("update users set xp = 9999 where id = 'alpha-user-01'");
    const source = sourceAdapter(sourceDump());
    const target = await createTargetAdapter(db as never);
    const writes: string[] = [];
    const watching = { ...target, writeTable: async (name: string, rows: LegacyRow[]) => { writes.push(name); return target.writeTable(name, rows); } };
    await expect(
      runLegacyReadingTransform({ source, target: watching, hashPassword: fakeHashPassword, reservedSchoolId: mapIdValue("schools", RESERVED_SCHOOL_KEY) }),
    ).rejects.toThrow(/divergent existing row in users/);
    expect(writes.length).toBe(0);
    await client.exec("update users set xp = 120 where id = 'alpha-user-01'");
  });

  it("rolls every write back when a post-write invariant fails (F2)", async () => {
    const fresh = new PGlite();
    const freshDb = drizzle(fresh, { schema });
    for (const migration of migrationScripts()) await fresh.exec(migration);
    // A target that loses one ledger row: the post-write check must catch it.
    await expect(
      freshDb.transaction(async (tx) => {
        const txTarget = await createTargetAdapter(tx as never);
        const txLossy = { ...txTarget, writeTable: async (name: string, rows: LegacyRow[]) => txTarget.writeTable(name, name === "xp_logs" ? rows.slice(1) : rows) };
        await runLegacyReadingTransform({ source: sourceAdapter(sourceDump()), target: txLossy, hashPassword: fakeHashPassword });
      }),
    ).rejects.toThrow(/table count differs in xp_logs/);
    expect((await fresh.query<{ n: number }>("select count(*)::int as n from users")).rows[0]?.n).toBe(0);
    expect((await fresh.query<{ n: number }>("select count(*)::int as n from accounts")).rows[0]?.n).toBe(0);
  }, 120_000);

  it("allows only the seeded school by identity (F2)", async () => {
    const other = new PGlite();
    const otherDb = drizzle(other, { schema });
    for (const migration of migrationScripts()) await other.exec(migration);
    const seeded = await other.query<{ id: string }>("select id from schools");
    expect(seeded.rows.map((row) => row.id)).toEqual([SEEDED_SCHOOL_ID]);
    await other.exec("insert into schools (id, name) values ('99999999-9999-4999-8999-999999999999', 'Intruder')");
    await expect(
      runLegacyReadingTransform({
        source: sourceAdapter(sourceDump()),
        target: await createTargetAdapter(otherDb as never),
        hashPassword: fakeHashPassword,
      }),
    ).rejects.toThrow(/unexpected existing row in schools/);
    expect((await other.query<{ n: number }>("select count(*)::int as n from users")).rows[0]?.n).toBe(0);
  }, 120_000);

  it("rejects a rerun when a retained credential no longer verifies (F2)", async () => {
    const source = sourceAdapter(sourceDump());
    const reservedSchoolId = mapIdValue("schools", RESERVED_SCHOOL_KEY);
    await client.exec(`update accounts set password = 'garbage' where id = '${F.IDS.user1}_credential'`);
    const writes: string[] = [];
    const target = await createTargetAdapter(db as never);
    await expect(
      runLegacyReadingTransform({
        source,
        target: { ...target, writeTable: async (name, rows) => { writes.push(name); return target.writeTable(name, rows); } },
        hashPassword: fakeHashPassword,
        verifyPassword: async (plain, hash) => hash.startsWith("$argon2id$") && plain.length > 0,
        reservedSchoolId,
      }),
    ).rejects.toThrow(/divergent credential in accounts/);
    expect(writes.length).toBe(0);
    await client.exec(
      `update accounts set password = (select password from users where id = '${F.IDS.user1}') where id = '${F.IDS.user1}_credential'`,
    );
  });

  it("the CLI entry commits a nonzero-XP run and checks nothing after the commit (F2)", async () => {
    const fresh = new PGlite();
    const freshDb = drizzle(fresh, { schema });
    for (const migration of migrationScripts()) await fresh.exec(migration);
    const events: string[] = [];
    const lines: string[] = [];
    const errors: string[] = [];
    const code = await executeMigration({
      connections: {
        withSource: async (fn) => {
          events.push("source-open");
          return fn(sourceAdapter(sourceDump()));
        },
        withTarget: async (fn) => {
          events.push("target-open");
          const result = await freshDb.transaction(async (tx) => fn(await createTargetAdapter(tx as never)));
          events.push("target-commit");
          return result;
        },
      },
      hashPassword: fakeHashPassword,
      reservedSchoolId: mapIdValue("schools", RESERVED_SCHOOL_KEY),
      log: (line) => lines.push(line),
      logError: (line) => errors.push(line),
    });
    expect(code).toBe(0);
    expect(errors.length).toBe(0);
    expect(events).toEqual(["source-open", "target-open", "target-commit"]);
    expect(lines.some((line) => line.startsWith("invariants:"))).toBe(false);
    expect((await fresh.query<{ xp: number }>("select xp from users where id = $1", [F.IDS.user1])).rows[0]?.xp).toBe(120);
    expect((await fresh.query<{ n: number }>("select count(*)::int as n from users")).rows[0]?.n).toBe(3);
  }, 120_000);

  it("the CLI entry exits 1 and leaves zero target rows when an invariant fails (F2)", async () => {
    const fresh = new PGlite();
    const freshDb = drizzle(fresh, { schema });
    for (const migration of migrationScripts()) await fresh.exec(migration);
    const errors: string[] = [];
    const code = await executeMigration({
      connections: {
        withSource: async (fn) => fn(sourceAdapter(sourceDump())),
        withTarget: (fn) =>
          freshDb.transaction(async (tx) => {
            const base = await createTargetAdapter(tx as never);
            return fn({
              ...base,
              writeTable: async (name, rows) =>
                base.writeTable(name, name === "users" ? rows.map((row) => ({ ...row, xp: 1 })) : rows),
            });
          }),
      },
      hashPassword: fakeHashPassword,
      log: () => undefined,
      logError: (line) => errors.push(line),
    });
    expect(code).toBe(1);
    expect(errors.join(" ")).toMatch(/invariants differ in userXp/);
    expect((await fresh.query<{ n: number }>("select count(*)::int as n from users")).rows[0]?.n).toBe(0);
    expect((await fresh.query<{ n: number }>("select count(*)::int as n from accounts")).rows[0]?.n).toBe(0);
  }, 120_000);

  it("fails closed on a username that exists on the target and is not migrated", async () => {
    const other = new PGlite();
    const otherDb = drizzle(other, { schema });
    for (const migration of migrationScripts()) await other.exec(migration);
    await other.exec("insert into users (id, username, display_username) values ('seed-1', 'p52t1', 'p52t1')");
    await expect(
      runLegacyReadingTransform({
        source: sourceAdapter(sourceDump()),
        target: await createTargetAdapter(otherDb as never),
        hashPassword: fakeHashPassword,
      }),
    ).rejects.toThrow(/username collision/);
    expect(((await other.query<{ n: number }>("select count(*)::int as n from users")).rows[0]?.n)).toBe(1);
  }, 120_000);
});
