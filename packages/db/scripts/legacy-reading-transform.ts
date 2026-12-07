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
  mapIdValue,
  tables,
  type LegacyRow,
  type PasswordHasher,
} from "../src/legacy-reading-transform/index.js";
import {
  RESERVED_SCHOOL_KEY,
  assertSafeRehearsalTargets,
  createTargetAdapter,
  type TableAdapter,
} from "../src/legacy-reading-transform/runner.js";
import { executeMigration, scopeFromEnv } from "../src/legacy-reading-transform/cli.js";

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
async function loadAuthHasher(): Promise<{
  hashPassword: PasswordHasher;
  verifyPassword: (plain: string, hash: string) => Promise<boolean>;
}> {
  try {
    const specifier: string = "../../auth/src/password.js";
    return (await import(specifier)) as {
      hashPassword: PasswordHasher;
      verifyPassword: (plain: string, hash: string) => Promise<boolean>;
    };
  } catch {
    throw new LegacyTransformError(
      "the auth hasher is not available: run pnpm install and pnpm --filter @reading-advantage/db build first",
    );
  }
}

/**
 * Runs the CLI: checks the environment and the database pair, opens the source read-only,
 * runs the transform in one target transaction. The runner verifies before the commit; nothing is checked after it.
 * @param env Environment with SOURCE_DATABASE_URL and TARGET_DATABASE_URL.
 * @returns The process exit code: 0 ok, 1 failed, 2 refused.
 */
export async function runCli(env: NodeJS.ProcessEnv): Promise<number> {
  const log = (line: string) => console.log(`[legacy-transform] ${line}`);
  const sourceUrl = env["SOURCE_DATABASE_URL"];
  const targetUrl = env["TARGET_DATABASE_URL"];
  try {
    scopeFromEnv(env);
  } catch (error) {
    console.error(`[legacy-transform] refused: ${error instanceof Error ? error.message : "unknown scope"}`);
    return 2;
  }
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
    const { hashPassword, verifyPassword } = await loadAuthHasher();
    sourceSql = open(sourceUrl);
    targetSql = open(targetUrl);
    const sourceClient = sourceSql;
    const targetClient = targetSql;
    return await executeMigration({
      connections: {
        withSource: (fn) =>
          sourceClient.begin("isolation level repeatable read read only", async (src) => fn(createSourceAdapter(src))) as ReturnType<typeof fn>,
        withTarget: (fn) =>
          drizzle(targetClient).transaction(async (tx) =>
            fn(await createTargetAdapter(tx as unknown as import("drizzle-orm/postgres-js").PostgresJsDatabase)),
          ),
      },
      hashPassword,
      verifyPassword,
      reservedSchoolId: mapIdValue("schools", RESERVED_SCHOOL_KEY),
      scope: scopeFromEnv(env),
      log,
      logError: (line) => console.error(`[legacy-transform] ${line}`),
    });
  } catch (error) {
    // Only the hasher loader or a connection can fail here.
    console.error(`[legacy-transform] failed: ${error instanceof LegacyTransformError ? error.message : "connection error"}`);
    return 1;
  } finally {
    await sourceSql?.end({ timeout: 5 });
    await targetSql?.end({ timeout: 5 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.env);
}
