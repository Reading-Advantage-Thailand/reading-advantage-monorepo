/**
 * P5.10 Red: content-only cutover (Daniel 2026-12-04: "There are no
 * (non-system) active users of Reading Advantage right now. No users need to
 * be migrated and no data needs to be retained.").
 *
 * The runner takes `scope: "content"`. In that scope it reads only the content
 * tables of the legacy dump, writes only the content tables (plus the reserved
 * school row when the caller passes its id), maps every content reference to a
 * user (`author_id`) to null, and verifies the content counts strictly. Every
 * user-scoped table stays empty on the target. The tables `users` and
 * `accounts` are never written by the run, and rows in them (the system
 * accounts the seed creates) do not fail a rerun.
 *
 * The default scope (no `scope` argument) is the full transform of P5.3 and
 * stays as it is.
 */
import { describe, expect, it } from "vitest";
import {
  WRITE_ORDER,
  type LegacyRow,
} from "../legacy-reading-transform/index.js";
import {
  runLegacyReadingTransform,
  type TableAdapter,
} from "../legacy-reading-transform/runner.js";
import { fakeHashPassword } from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

/** Legacy tables of the content scope (the names the runner reads from the dump). */
const CONTENT_LEGACY = [
  "LongAnswerQuestion",
  "MultipleChoiceQuestion",
  "ShortAnswerQuestion",
  "article",
  "chapters",
  "genre_adjacencies",
  "ra_cefr_mappings",
  "stories",
  "story_timepoints",
];

/** Target tables of the content scope. */
const CONTENT_TARGET = [
  "articles",
  "chapters",
  "genre_adjacencies",
  "long_answer_questions",
  "multiple_choice_questions",
  "ra_cefr_mappings",
  "short_answer_questions",
  "stories",
  "story_timepoints",
];

/** `schools` holds only the reserved row; `users` and `accounts` belong to the system-account seed. */
const OPEN_TARGET = ["schools", "users", "accounts"];

const USER_SCOPED_TARGET = WRITE_ORDER.filter(
  (name) => !CONTENT_TARGET.includes(name) && !OPEN_TARGET.includes(name),
);

const RESERVED_SCHOOL = "123e4567-e89b-12d3-a456-426614174999";

function pick(row: LegacyRow, props: string[]): LegacyRow {
  const out: LegacyRow = {};
  for (const prop of props) out[prop] = row[prop];
  return out;
}

/** Legacy dump with user data and content. Every user-scoped table holds a row. */
function legacyDump(): Record<string, LegacyRow[]> {
  return {
    schools: [F.schoolRow()],
    users: [F.userRow(), F.userRow({ id: F.IDS.user2, email: "second@example.com" })],
    accounts: [F.credentialAccountRow()],
    classrooms: [F.classroomRow()],
    classroomTeachers: [F.classroomTeachersRow()],
    classroomStudents: [F.classroomStudentsRow()],
    article: [
      F.articleRow(),
      F.articleRow({ id: "article-2", title: "Second article", author_id: null }),
      F.articleRow({ id: "article-3", title: "Second author article", author_id: F.IDS.user2 }),
    ],
    MultipleChoiceQuestion: [
      F.mcqRow(),
      F.mcqRow({ id: "mcq-2", article_id: "article-2" }),
    ],
    ShortAnswerQuestion: [F.saqRow()],
    LongAnswerQuestion: [F.laqRow(), F.laqRow({ id: "laq-2", article_id: "article-2" })],
    stories: [F.storyRow(), F.storyRow({ id: "story-2", author_id: null })],
    chapters: [F.chapterRow(), F.chapterRow({ id: "chapter-2", chapter_number: 2 })],
    story_timepoints: [F.storyTimepointsRow()],
    genre_adjacencies: [F.genreAdjacencyRow()],
    ra_cefr_mappings: [F.raCefrRow()],
    UserActivity: [F.userActivityRow()],
    XPLogs: [F.xpLogRow()],
    lesson_records: [F.lessonRecordRow()],
    ai_insight_cache: [F.aiInsightCacheRow()],
  };
}

interface Recorder {
  reads: string[];
  source: TableAdapter;
}

/** Source that fails on any table outside the content scope and records every read. */
function contentOnlySource(dump: Record<string, LegacyRow[]>): Recorder {
  const reads: string[] = [];
  return {
    reads,
    source: {
      readTable: async (name) => {
        reads.push(name);
        if (!CONTENT_LEGACY.includes(name)) throw new Error(`user table read: ${name}`);
        return [...(dump[name] ?? [])];
      },
      writeTable: async () => {
        throw new Error("the source is read-only");
      },
    },
  };
}

/** Plain source (user tables readable) for tests that must not fail on a read. */
function openSource(dump: Record<string, LegacyRow[]>): TableAdapter {
  return {
    readTable: async (name) => [...(dump[name] ?? [])],
    writeTable: async () => {
      throw new Error("the source is read-only");
    },
  };
}

interface FakeTarget extends TableAdapter {
  store: Record<string, LegacyRow[]>;
  writes: Array<{ table: string; count: number }>;
}

/** Target with readKeys (the runner then verifies after the writes). `tamper` can drop rows on write. */
function fakeTarget(
  seed: Record<string, LegacyRow[]> = {},
  tamper?: (table: string, rows: LegacyRow[]) => LegacyRow[],
): FakeTarget {
  const store: Record<string, LegacyRow[]> = Object.fromEntries(
    Object.entries(seed).map(([key, rows]) => [key, rows.map((row) => ({ ...row }))]),
  );
  const writes: Array<{ table: string; count: number }> = [];
  return {
    store,
    writes,
    readTable: async (name) => [...(store[name] ?? [])],
    readKeys: async (name, props) => (store[name] ?? []).map((row) => pick(row, props)),
    writeTable: async (name, rows) => {
      const kept = tamper ? tamper(name, rows) : rows;
      writes.push({ table: name, count: kept.length });
      store[name] = [...(store[name] ?? []), ...kept];
    },
  };
}

function run(
  source: TableAdapter,
  target: TableAdapter,
  extra: Record<string, unknown> = {},
): Promise<{ tablesWritten: string[]; mappedCounts: Record<string, number> }> {
  return runLegacyReadingTransform({
    source,
    target,
    hashPassword: fakeHashPassword,
    scope: "content",
    ...extra,
  } as never);
}

function countsOf(store: Record<string, LegacyRow[]>, names: readonly string[]): string {
  return names.map((name) => `${name}=${(store[name] ?? []).length}`).join(" ");
}

describe("P5.10 content-only runner", () => {
  it("RED: reads only the content tables of the dump and never a user table", async () => {
    const { source, reads } = contentOnlySource(legacyDump());
    const outcome = await run(source, fakeTarget()).then(
      () => "ran",
      (error: Error) => `refused: ${error.message}`,
    );
    expect(`outcome=${outcome}`).toBe("outcome=ran");
    const userReads = [...new Set(reads)].filter((name) => !CONTENT_LEGACY.includes(name));
    expect(`user_table_reads=${userReads.join(",")}`).toBe("user_table_reads=");
  });

  it("RED: writes exactly the content tables and zero rows to every user-scoped table", async () => {
    const target = fakeTarget();
    const result = await run(openSource(legacyDump()), target);
    expect([...result.tablesWritten].sort()).toEqual(CONTENT_TARGET);
    expect(`user_scoped_rows=${countsOf(target.store, USER_SCOPED_TARGET)}`).toBe(
      `user_scoped_rows=${USER_SCOPED_TARGET.map((name) => `${name}=0`).join(" ")}`,
    );
    expect(`open_rows=${countsOf(target.store, OPEN_TARGET)}`).toBe(
      "open_rows=schools=0 users=0 accounts=0",
    );
  });

  it("RED: content row counts equal the legacy counts", async () => {
    const dump = legacyDump();
    const target = fakeTarget();
    await run(contentOnlySource(dump).source, target);
    const expected = [
      `articles=${dump["article"]?.length}`,
      `chapters=${dump["chapters"]?.length}`,
      `genre_adjacencies=${dump["genre_adjacencies"]?.length}`,
      `long_answer_questions=${dump["LongAnswerQuestion"]?.length}`,
      `multiple_choice_questions=${dump["MultipleChoiceQuestion"]?.length}`,
      `ra_cefr_mappings=${dump["ra_cefr_mappings"]?.length}`,
      `short_answer_questions=${dump["ShortAnswerQuestion"]?.length}`,
      `stories=${dump["stories"]?.length}`,
      `story_timepoints=${dump["story_timepoints"]?.length}`,
    ].join(" ");
    expect(`content_rows=${countsOf(target.store, CONTENT_TARGET)}`).toBe(`content_rows=${expected}`);
  });

  it("RED: a content reference to a user maps to null (articles, stories, chapters)", async () => {
    const target = fakeTarget();
    await run(openSource(legacyDump()), target);
    const authors = (table: string): string =>
      (target.store[table] ?? []).map((row) => String(row["authorId"] ?? null)).join(",");
    expect(`articles.author=${authors("articles")}`).toBe("articles.author=null,null,null");
    expect(`stories.author=${authors("stories")}`).toBe("stories.author=null,null");
    expect(`chapters.author=${authors("chapters")}`).toBe("chapters.author=null,null");
  });

  it("RED: an author that no users row owns does not fail the content run", async () => {
    const dump = legacyDump();
    dump["users"] = [];
    dump["article"] = [...(dump["article"] ?? []).slice(0, 2), F.articleRow({ id: "article-3", author_id: "ghost-user" })];
    const target = fakeTarget();
    const outcome = await run(openSource(dump), target).then(
      () => "ran",
      (error: Error) => `refused: ${error.message}`,
    );
    expect(`outcome=${outcome}`).toBe("outcome=ran");
    expect((target.store["articles"] ?? []).length).toBe(3);
  });

  it("RED: the content run never hashes a password", async () => {
    let hashCalls = 0;
    const target = fakeTarget();
    await run(openSource(legacyDump()), target, {
      hashPassword: async (plain: string) => {
        hashCalls += 1;
        return fakeHashPassword(plain);
      },
    });
    expect(`hash_calls=${hashCalls}`).toBe("hash_calls=0");
  });

  it("RED: with a reserved school id, schools holds only the reserved row and no legacy school", async () => {
    const target = fakeTarget();
    await run(openSource(legacyDump()), target, { reservedSchoolId: RESERVED_SCHOOL });
    const ids = (target.store["schools"] ?? []).map((row) => String(row["id"]));
    expect(`schools=${ids.join(",")}`).toBe(`schools=${RESERVED_SCHOOL}`);
  });

  it("RED: the log states the scope and holds no user-table or expected-difference line", async () => {
    const lines: string[] = [];
    // A passwordless user and a Google account row would print expected-difference lines in the full scope.
    const dump = legacyDump();
    dump["users"] = [...(dump["users"] ?? []), F.userRow({ id: "third-user", email: "third@example.com", password: null })];
    dump["accounts"] = [...(dump["accounts"] ?? []), F.googleAccountRow({ user_id: "third-user" })];
    await run(openSource(dump), fakeTarget(), { log: (line: string) => lines.push(line) });
    const scope = lines.filter((line) => /^scope: content\b/.test(line));
    expect(`scope_lines=${scope.length}`).toBe("scope_lines=1");
    const userLines = lines.filter((line) =>
      /(mapped|wrote) (users|accounts|classrooms|classroomStudents|classroomTeachers|UserActivity|user_activity|XPLogs|xp_logs|lesson_records|ai_insight_cache)\b/.test(line),
    );
    expect(`user_table_lines=${userLines.length}`).toBe("user_table_lines=0");
    const differences = lines.filter((line) => line.startsWith("expected difference:"));
    expect(`expected_difference_lines=${differences.length}`).toBe("expected_difference_lines=0");
    const leaked = lines.filter((line) => /p52t1@example\.com|P52-Plain-One|second@example\.com/.test(line));
    expect(`leaked_lines=${leaked.length}`).toBe("leaked_lines=0");
  });

  it("RED: a rerun writes no row and leaves every count as it was", async () => {
    const target = fakeTarget();
    await run(contentOnlySource(legacyDump()).source, target);
    const before = countsOf(target.store, CONTENT_TARGET);
    const second = await run(contentOnlySource(legacyDump()).source, target);
    expect(`second_tables_written=${second.tablesWritten.length}`).toBe("second_tables_written=0");
    expect(countsOf(target.store, CONTENT_TARGET)).toBe(before);
  });

  it("RED: system accounts on the target (a users row and a credential account) do not fail a rerun and are not written", async () => {
    const target = fakeTarget({
      users: [{ id: "system-admin-id", username: "admin", role: "ADMIN" }],
      accounts: [{ id: "system-admin-credential", userId: "system-admin-id", providerId: "credential" }],
    });
    const outcome = await run(openSource(legacyDump()), target).then(
      () => "ran",
      (error: Error) => `refused: ${error.message}`,
    );
    expect(`outcome=${outcome}`).toBe("outcome=ran");
    expect(`written_users_accounts=${target.writes.filter((w) => w.table === "users" || w.table === "accounts").length}`).toBe(
      "written_users_accounts=0",
    );
    expect(countsOf(target.store, ["users", "accounts"])).toBe("users=1 accounts=1");
  });

  it("RED: a content table that loses a row on write fails the run and no user table was written", async () => {
    const target = fakeTarget({}, (table, rows) => (table === "short_answer_questions" ? rows.slice(0, -1) : rows));
    const outcome = await run(openSource(legacyDump()), target).then(
      () => "ran",
      (error: Error) => error.message,
    );
    expect(outcome).toMatch(/^table count differs in short_answer_questions$/);
    const userWrites = target.writes.filter((w) => !CONTENT_TARGET.includes(w.table));
    expect(`user_table_writes=${userWrites.map((w) => w.table).join(",")}`).toBe("user_table_writes=");
  });

  it("RED: a stray row in a user-scoped table fails the verification, naming the table only", async () => {
    for (const table of ["classrooms", "xp_logs", "user_activity"]) {
      const target = fakeTarget({ [table]: [{ id: "stray-row", userId: "private-user-value" }] });
      const outcome = await run(openSource(legacyDump()), target).then(
        () => "ran",
        (error: Error) => error.message,
      );
      expect(outcome).toBe(`unexpected user data in ${table}`);
    }
  });

  it("RED: a stray legacy school row on the target fails the verification", async () => {
    const target = fakeTarget({ schools: [{ id: "legacy-school-copy", name: "Legacy school" }] });
    const outcome = await run(openSource(legacyDump()), target, { reservedSchoolId: RESERVED_SCHOOL }).then(
      () => "ran",
      (error: Error) => error.message,
    );
    expect(outcome).toBe("unexpected user data in schools");
  });

  it("RED: the migration-seeded school row (0029) does not fail the content run and is not written", async () => {
    const target = fakeTarget({
      schools: [{ id: "c0deca00-0000-4000-8000-000000000001", name: "Codecamp Platform", country: "Thailand" }],
    });
    const outcome = await run(openSource(legacyDump()), target, { reservedSchoolId: RESERVED_SCHOOL }).then(
      () => "ran",
      (error: Error) => `refused: ${error.message}`,
    );
    expect(`outcome=${outcome}`).toBe("outcome=ran");
    const ids = (target.store["schools"] ?? []).map((row) => String(row["id"])).sort();
    expect(`schools=${ids.join(",")}`).toBe(`schools=${RESERVED_SCHOOL},c0deca00-0000-4000-8000-000000000001`);
  });

  it("RED: a user-scoped row that appears during the write is caught by the verification after the writes", async () => {
    const target = fakeTarget();
    const plainWrite = target.writeTable.bind(target);
    target.writeTable = async (name, rows) => {
      await plainWrite(name, rows);
      // A trigger-like side effect: writing articles also leaves a ledger row behind.
      if (name === "articles") target.store["xp_logs"] = [{ id: "side-effect", userId: "private-user-value" }];
    };
    const outcome = await run(openSource(legacyDump()), target).then(
      () => "ran",
      (error: Error) => error.message,
    );
    expect(outcome).toBe("unexpected user data in xp_logs");
  });

  it("RED: an unknown scope is refused before any read or write", async () => {
    const reads: string[] = [];
    const source: TableAdapter = {
      readTable: async (name) => {
        reads.push(name);
        return [];
      },
      writeTable: async () => {
        throw new Error("the source is read-only");
      },
    };
    const target = fakeTarget();
    const outcome = await run(source, target, { scope: "everything" }).then(
      () => "ran",
      (error: Error) => error.message,
    );
    expect(outcome).toMatch(/^unknown scope everything$/);
    expect(`reads=${reads.length} writes=${target.writes.length}`).toBe("reads=0 writes=0");
  });
});
