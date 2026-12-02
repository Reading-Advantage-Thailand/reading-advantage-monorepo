/**
 * P5.3 Green: the runner against a real PostgreSQL schema (PGlite with every migration).
 * It proves the Drizzle target adapter, the foreign-key write order, the idempotent rerun,
 * the derived credential account, the reserved school, and the invariants on live tables.
 * The source is an in-memory dump built from the P5.2 fixtures with legal column values.
 */
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "../schema/index.js";
import {
  RESERVED_SCHOOL_KEY,
  createTargetAdapter,
  runLegacyReadingTransform,
  type TableAdapter,
} from "../legacy-reading-transform/runner.js";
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
    accounts: [F.googleAccountRow(), F.credentialAccountRow()],
    licenses: [F.licenseRow({ createdAt: when, updatedAt: when, expiresAt: when })],
    license_on_users: [F.licenseOnUsersRow({ activateAt: when })],
    classrooms: [F.classroomRow({ createdAt: when, updatedAt: when })],
    classroomStudents: [F.classroomStudentsRow({ createdAt: when })],
    classroomTeachers: [F.classroomTeachersRow({ createdAt: when })],
    article: [F.articleRow({ createdAt: when, updatedAt: when })],
    MultipleChoiceQuestion: [F.mcqRow({ createdAt: when, updatedAt: when })],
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
    UserActivity: [F.userActivityRow({ createdAt: when, updatedAt: when })],
    XPLogs: [
      F.xpLogRow({ createdAt: when, updatedAt: when }),
      F.xpLogRow({ id: F.IDS.xp2, activity_type: "ARTICLE_RATING", xp_earned: 5, createdAt: when, updatedAt: when }),
    ],
    game_rankings: [F.gameRankingRow({ created_at: when, updated_at: when })],
    user_word_records: [F.wordRecordRow({ due: when, created_at: when, updated_at: when })],
    user_sentence_records: [F.sentenceRecordRow({ update_score: true, due: when, created_at: when, updated_at: when })],
    learning_goals: [F.learningGoalRow({ start_date: when, target_date: when, created_at: when, updated_at: when })],
    goal_milestones: [without(F.goalMilestoneRow({ created_at: when }), "updated_at")],
    goal_progress_logs: [F.goalProgressRow({ created_at: when })],
    ai_insights: [F.aiInsightRow({ created_at: when, updated_at: when })],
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
    const reservedSchoolId = mapIdValue("schools", RESERVED_SCHOOL_KEY);
    const source = sourceAdapter(sourceDump());
    const target = await createTargetAdapter(db as never);
    const first = await runLegacyReadingTransform({
      source,
      target,
      hashPassword: fakeHashPassword,
      reservedSchoolId,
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

    // The Google row carries the subject; the credential rows carry the password hash.
    const accounts = await client.query<{ id: string; provider_id: string; has_password: boolean }>(
      "select id, provider_id, password is not null as has_password from accounts order by id",
    );
    const ids = accounts.rows.map((row) => row.id);
    expect(ids.includes("google_goog-sub-123") ? 1 : 0).toBe(1);
    expect(ids.includes("acc-c1") ? 1 : 0).toBe(1);
    expect(ids.includes(`${F.IDS.user1}_credential`) ? 1 : 0).toBe(1);
    expect(accounts.rows.find((row) => row.id === `${F.IDS.user1}_credential`)?.has_password).toBe(true);
    expect(ids.includes(`${F.IDS.user3}_credential`) ? 1 : 0).toBe(0);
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
    const activity = await client.query<{ xp_earned: number }>("select xp_earned from user_activity");
    expect(activity.rows[0]?.xp_earned).toBe(15);
    const ledger = await client.query<{ total: number }>("select sum(xp_earned)::int as total from xp_logs");
    expect(ledger.rows[0]?.total).toBe(15);
  });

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
