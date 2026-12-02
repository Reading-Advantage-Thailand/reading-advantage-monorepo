#!/usr/bin/env tsx
/**
 * Legacy Reading transform CLI (P5.3).
 *
 * Reads a restored legacy dump (SOURCE_DATABASE_URL, opened read-only) and writes the monorepo
 * target (TARGET_DATABASE_URL) through the runner in `src/legacy-reading-transform/runner.ts`.
 * Importing this file has no side effects; the CLI entry runs only when the file is executed.
 *
 * Usage: SOURCE_DATABASE_URL=... TARGET_DATABASE_URL=... pnpm --filter @reading-advantage/db legacy-reading-transform
 *
 * The log holds table names and counts only: no password, token, or personal value.
 */
import { pathToFileURL } from "node:url";
import {
  LegacyTransformError,
  compareInvariants,
  computeInvariants,
  mapIdValue,
  tables,
  type LegacyRow,
  type PasswordHasher,
} from "../src/legacy-reading-transform/index.js";
import {
  RESERVED_SCHOOL_KEY,
  assertSafeRehearsalTargets,
  createTargetAdapter,
  runLegacyReadingTransform,
  type TableAdapter,
} from "../src/legacy-reading-transform/runner.js";

export {
  ALLOWED_TARGET_DATABASES,
  RESERVED_SCHOOL_KEY,
  RESERVED_SCHOOL_NAME,
  assertSafeRehearsalTargets,
  createTargetAdapter,
  parseDatabaseName,
  runLegacyReadingTransform,
  type RunArgs,
  type RunResult,
  type TableAdapter,
} from "../src/legacy-reading-transform/runner.js";

/* ------------------------------------------------------------------ */
/* CLI: database adapters. Loaded only when the script is executed.    */
/* ------------------------------------------------------------------ */

const SOURCE_ORDER: Record<string, string> = {
  license_on_users: '"userId", "licenseId"',
  verification_tokens: '"identifier", "token"',
};

const INVARIANT_SOURCE_TABLES = [
  "users",
  "classroomTeachers",
  "classroomStudents",
  "UserActivity",
  "XPLogs",
  "MultipleChoiceQuestion",
  "ShortAnswerQuestion",
  "LongAnswerQuestion",
];

const INVARIANT_TARGET_QUERIES: Record<string, string> = {
  users: "select id from users",
  classroom_teachers: "select teacher_id from classroom_teachers",
  classroom_students: "select classroom_id from classroom_students",
  user_activity: "select id from user_activity",
  xp_logs: "select user_id, xp_earned from xp_logs",
  multiple_choice_questions: "select article_id from multiple_choice_questions",
  short_answer_questions: "select article_id from short_answer_questions",
  long_answer_questions: "select article_id from long_answer_questions",
};

type SqlClient = import("postgres").Sql;

/** Wraps a read-only source transaction. Writes always throw. */
function createSourceAdapter(tx: import("postgres").TransactionSql): TableAdapter {
  const allowed = new Set(tables.map((t) => t.sourceTable ?? t.legacyTable));
  return {
    async readTable(name) {
      if (!allowed.has(name)) throw new LegacyTransformError(`table ${name} is not in the registry`);
      const order = SOURCE_ORDER[name] ?? '"id"';
      return (await tx.unsafe(`select * from public."${name}" order by ${order}`)) as unknown as LegacyRow[];
    },
    async writeTable() {
      throw new LegacyTransformError("the source is read-only");
    },
  };
}

/** Loads the real Argon2id hasher of `packages/auth` (db must not depend on auth, so the CLI loads it by path). */
async function loadAuthHasher(): Promise<PasswordHasher> {
  try {
    const mod = (await import("../../auth/src/password.js")) as { hashPassword: PasswordHasher };
    return mod.hashPassword;
  } catch {
    throw new LegacyTransformError(
      "the auth hasher is not available: run pnpm install and pnpm --filter @reading-advantage/db build first",
    );
  }
}

/** Compares source and target invariants after the write. Prints sections and counts only. */
async function verifyInvariants(
  src: SqlClient | import("postgres").TransactionSql,
  targetSql: SqlClient,
  log: (line: string) => void,
): Promise<boolean> {
  const sourceDump: Record<string, LegacyRow[]> = {};
  const adapter = createSourceAdapter(src as import("postgres").TransactionSql);
  for (const name of INVARIANT_SOURCE_TABLES) sourceDump[name] = await adapter.readTable(name);
  const targetDump: Record<string, LegacyRow[]> = {};
  for (const [name, query] of Object.entries(INVARIANT_TARGET_QUERIES)) {
    targetDump[name] = (await targetSql.unsafe(query)) as unknown as LegacyRow[];
  }
  const mapId = (table: string, id: string) => mapIdValue(table, id);
  const comparison = compareInvariants(
    computeInvariants(sourceDump, { mapId }),
    computeInvariants(targetDump),
  );
  if (comparison.ok) {
    log("invariants: ok (row counts, xp per user, classes per teacher, students per class, questions per article)");
    return true;
  }
  const sections = [...new Set(comparison.diffs.map((line) => line.split(".")[0]))];
  log(`invariants: ${comparison.diffs.length} differences in ${sections.join(", ")}`);
  return false;
}

/**
 * Runs the CLI: checks the environment and the database pair, opens the source read-only,
 * runs the transform in one target transaction, then compares the invariants.
 * @param env Environment with SOURCE_DATABASE_URL and TARGET_DATABASE_URL.
 * @returns The process exit code: 0 ok, 1 failed, 2 refused.
 */
export async function runCli(env: NodeJS.ProcessEnv): Promise<number> {
  const log = (line: string) => console.log(`[legacy-transform] ${line}`);
  const sourceUrl = env["SOURCE_DATABASE_URL"];
  const targetUrl = env["TARGET_DATABASE_URL"];
  if (!sourceUrl || !targetUrl) {
    console.error("[legacy-transform] SOURCE_DATABASE_URL and TARGET_DATABASE_URL are required.");
    return 2;
  }
  try {
    assertSafeRehearsalTargets(sourceUrl, targetUrl);
  } catch (error) {
    console.error(`[legacy-transform] refused: ${error instanceof Error ? error.message : "unsafe database pair"}`);
    return 2;
  }

  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { buildPostgresOptions, normalizePostgresConnectionString } = await import("../src/connection-options.js");
  const open = (url: string) =>
    postgres(normalizePostgresConnectionString(url), { ...buildPostgresOptions(url), max: 1, connect_timeout: 10 });
  let sourceSql: SqlClient | undefined;
  let targetSql: SqlClient | undefined;
  try {
    const hashPassword = await loadAuthHasher();
    const reservedSchoolId = mapIdValue("schools", RESERVED_SCHOOL_KEY);
    sourceSql = open(sourceUrl);
    targetSql = open(targetUrl);
    const targetClient = targetSql;
    let ok = false;
    await sourceSql.begin("isolation level repeatable read read only", async (src) => {
      const db = drizzle(targetClient);
      await db.transaction(async (tx) => {
        const result = await runLegacyReadingTransform({
          source: createSourceAdapter(src),
          target: await createTargetAdapter(tx as unknown as import("drizzle-orm/postgres-js").PostgresJsDatabase),
          hashPassword,
          reservedSchoolId,
          log,
        });
        log(`tables written: ${result.tablesWritten.length}`);
      });
      ok = await verifyInvariants(src, targetClient, log);
    });
    return ok ? 0 : 1;
  } catch (error) {
    if (error instanceof LegacyTransformError) {
      console.error(`[legacy-transform] failed: ${error.message}`);
    } else {
      // A database error message can hold row values (a unique key, for example): print codes only.
      const pg = error as { code?: string; table_name?: string; constraint_name?: string };
      console.error(
        `[legacy-transform] failed: database or runtime error (code=${pg.code ?? "none"} table=${pg.table_name ?? "none"} constraint=${pg.constraint_name ?? "none"})`,
      );
    }
    return 1;
  } finally {
    await sourceSql?.end({ timeout: 5 });
    await targetSql?.end({ timeout: 5 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.env);
}
