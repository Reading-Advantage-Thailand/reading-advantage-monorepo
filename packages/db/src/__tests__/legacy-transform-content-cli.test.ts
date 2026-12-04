/**
 * P5.10 Red: the CLI path runs the content-only transform (Daniel 2026-12-04:
 * "There are no (non-system) active users of Reading Advantage right now. No
 * users need to be migrated and no data needs to be retained.").
 *
 * `executeMigration` takes `scope`. `scopeFromEnv` (in `cli.ts`) reads
 * `LEGACY_TRANSFORM_SCOPE`: absent or `content` gives `content`, `all` gives
 * `all` (the P5.3 full transform stays reachable for the tests and for a later
 * decision), anything else throws. `runCli` in
 * `scripts/legacy-reading-transform.ts` passes `scopeFromEnv(env)` to
 * `executeMigration`, so the cutover never runs the user transform by default.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as cli from "../legacy-reading-transform/cli.js";
import { executeMigration } from "../legacy-reading-transform/cli.js";
import type { LegacyRow } from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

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

interface TableAdapter {
  readTable(name: string): Promise<LegacyRow[]>;
  readKeys?(name: string, props: string[]): Promise<LegacyRow[]>;
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
}

function pick(row: LegacyRow, props: string[]): LegacyRow {
  const out: LegacyRow = {};
  for (const prop of props) out[prop] = row[prop];
  return out;
}

function dump(): Record<string, LegacyRow[]> {
  return {
    schools: [F.schoolRow()],
    users: [F.userRow()],
    classrooms: [F.classroomRow()],
    article: [F.articleRow()],
    MultipleChoiceQuestion: [F.mcqRow()],
    ShortAnswerQuestion: [F.saqRow()],
    LongAnswerQuestion: [F.laqRow()],
    stories: [F.storyRow()],
    chapters: [F.chapterRow()],
    story_timepoints: [F.storyTimepointsRow()],
    genre_adjacencies: [F.genreAdjacencyRow()],
    ra_cefr_mappings: [F.raCefrRow()],
    UserActivity: [F.userActivityRow()],
    XPLogs: [F.xpLogRow()],
  };
}

/** Transactional fakes: staged target rows commit only when the run resolves. */
function fakeConnections(targetSeed: Record<string, LegacyRow[]> = {}) {
  const source = dump();
  const committed: Record<string, LegacyRow[]> = Object.fromEntries(
    Object.entries(targetSeed).map(([key, rows]) => [key, rows.map((row) => ({ ...row }))]),
  );
  let staged: Array<{ table: string; rows: LegacyRow[] }> = [];
  const visible = (name: string): LegacyRow[] => [
    ...(committed[name] ?? []),
    ...staged.filter((w) => w.table === name).flatMap((w) => w.rows),
  ];
  const sourceAdapter: TableAdapter = {
    readTable: async (name) => [...(source[name] ?? [])],
    readKeys: async (name, props) => (source[name] ?? []).map((row) => pick(row, props)),
    writeTable: async () => {
      throw new Error("the source is read-only");
    },
  };
  const target: TableAdapter = {
    readTable: async (name) => visible(name),
    readKeys: async (name, props) => visible(name).map((row) => pick(row, props)),
    writeTable: async (name, rows) => {
      staged.push({ table: name, rows });
    },
  };
  return {
    committed,
    withSource: async <T>(fn: (s: TableAdapter) => Promise<T>): Promise<T> => fn(sourceAdapter),
    withTarget: async <T>(fn: (t: TableAdapter) => Promise<T>): Promise<T> => {
      staged = [];
      try {
        const result = await fn(target);
        for (const { table, rows } of staged) committed[table] = [...(committed[table] ?? []), ...rows];
        staged = [];
        return result;
      } catch (error) {
        staged = [];
        throw error;
      }
    },
  };
}

function committedTables(committed: Record<string, LegacyRow[]>): string[] {
  return Object.keys(committed)
    .filter((name) => (committed[name] ?? []).length > 0)
    .sort();
}

async function migrate(
  connections: ReturnType<typeof fakeConnections>,
  scope: string | undefined,
): Promise<{ exit: number; out: string[]; err: string[]; hashCalls: number }> {
  const out: string[] = [];
  const err: string[] = [];
  let hashCalls = 0;
  const exit = await executeMigration({
    connections,
    hashPassword: async (plain: string) => {
      hashCalls += 1;
      return `$argon2id$p510test$${plain}`;
    },
    log: (line: string) => out.push(line),
    logError: (line: string) => err.push(line),
    ...(scope === undefined ? {} : { scope }),
  } as never);
  return { exit, out, err, hashCalls };
}

describe("P5.10 executeMigration in the content scope", () => {
  it("RED: exits 0, commits only the content tables, and hashes no password", async () => {
    const connections = fakeConnections();
    const result = await migrate(connections, "content");
    expect(`exit=${result.exit}`).toBe("exit=0");
    expect(committedTables(connections.committed)).toEqual(CONTENT_TARGET);
    expect(`hash_calls=${result.hashCalls}`).toBe("hash_calls=0");
    expect(result.out.filter((line) => /^scope: content\b/.test(line)).length).toBe(1);
  });

  it("RED: a stray user row on the target exits 1 and commits nothing", async () => {
    const connections = fakeConnections({ classrooms: [{ id: "stray-row" }] });
    const result = await migrate(connections, "content");
    expect(`exit=${result.exit}`).toBe("exit=1");
    expect(result.err.join("\n")).toMatch(/failed: unexpected user data in classrooms/);
    expect(committedTables(connections.committed)).toEqual(["classrooms"]);
  });
});

describe("P5.10 scopeFromEnv", () => {
  const scopeFromEnv = (cli as Record<string, unknown>)["scopeFromEnv"] as
    | ((env: Record<string, string | undefined>) => string)
    | undefined;

  it("RED: is exported and defaults to content", () => {
    expect(`scopeFromEnv=${typeof scopeFromEnv}`).toBe("scopeFromEnv=function");
    expect(`default=${scopeFromEnv?.({})}`).toBe("default=content");
    expect(`empty=${scopeFromEnv?.({ LEGACY_TRANSFORM_SCOPE: "" })}`).toBe("empty=content");
    expect(`content=${scopeFromEnv?.({ LEGACY_TRANSFORM_SCOPE: "content" })}`).toBe("content=content");
  });

  it("RED: reads all only from the exact value and refuses any other value", () => {
    expect(`all=${scopeFromEnv?.({ LEGACY_TRANSFORM_SCOPE: "all" })}`).toBe("all=all");
    for (const value of ["ALL", "users", "everything", "content,users"]) {
      const outcome = (() => {
        try {
          return `returned ${String(scopeFromEnv?.({ LEGACY_TRANSFORM_SCOPE: value }))}`;
        } catch (error) {
          return (error as Error).message;
        }
      })();
      expect(outcome).toBe(`unknown scope ${value}`);
    }
  });
});

describe("P5.10 runCli wiring", () => {
  const source = readFileSync(resolve(import.meta.dirname, "../../scripts/legacy-reading-transform.ts"), "utf8");

  it("RED: runCli passes scopeFromEnv(env) to executeMigration (source check; runCli needs live databases)", () => {
    const call = /executeMigration\(\{[\s\S]*?\n {4}\}\);/.exec(source)?.[0] ?? "";
    expect(`call_found=${call.length > 0}`).toBe("call_found=true");
    expect(`scope_arg=${/\bscope:\s*scopeFromEnv\(env\)/.test(call)}`).toBe("scope_arg=true");
    expect(`import=${/scopeFromEnv[\s\S]*from "\.\.\/src\/legacy-reading-transform\/cli\.js"/.test(source)}`).toBe(
      "import=true",
    );
  });

  it("RED: runCli refuses an unknown scope with exit 2 before it opens a database", async () => {
    const mod = (await import("../../scripts/legacy-reading-transform.js")) as {
      runCli: (env: NodeJS.ProcessEnv) => Promise<number>;
    };
    const exit = await mod.runCli({
      SOURCE_DATABASE_URL: "postgres://u:p@127.0.0.1:1/reading_advantage",
      TARGET_DATABASE_URL: "postgres://u:p@127.0.0.1:1/reading_advantage_cutover_rehearsal",
      LEGACY_TRANSFORM_SCOPE: "everything",
    });
    expect(`exit=${exit}`).toBe("exit=2");
  }, 30000);
});
