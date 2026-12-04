import { LegacyTransformError } from "./errors.js";
import type { PasswordHasher } from "./passwords.js";
import { runLegacyReadingTransform, type TableAdapter } from "./runner.js";

/**
 * The two database sessions of one CLI run. `withSource` opens one read-only source transaction.
 * `withTarget` opens one target transaction: it commits when the callback returns and rolls back
 * every write when the callback throws. The CLI passes real connections; tests pass PGlite.
 */
export interface MigrationConnections {
  withSource<T>(fn: (source: TableAdapter) => Promise<T>): Promise<T>;
  withTarget<T>(fn: (target: TableAdapter) => Promise<T>): Promise<T>;
}

/** Arguments of `executeMigration`. */
export interface ExecuteMigrationArgs {
  connections: MigrationConnections;
  hashPassword: PasswordHasher;
  verifyPassword?: (plain: string, hash: string) => Promise<boolean>;
  reservedSchoolId?: string;
  /** Selects the full migration or the content-only cutover. */
  scope?: "all" | "content";
  /** Receives table names and counts only. */
  log: (line: string) => void;
  /** Receives the failure line. */
  logError: (line: string) => void;
}

/** Reads the PostgreSQL code, table, and constraint from an error or the first error in its cause chain that has a code. */
function pgFields(error: unknown): { code?: string; table_name?: string; constraint_name?: string } {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    const candidate = current as { code?: unknown; table_name?: unknown; constraint_name?: unknown; cause?: unknown };
    if (typeof candidate.code === "string") {
      return {
        code: candidate.code,
        ...(typeof candidate.table_name === "string" ? { table_name: candidate.table_name } : {}),
        ...(typeof candidate.constraint_name === "string" ? { constraint_name: candidate.constraint_name } : {}),
      };
    }
    current = candidate.cause;
  }
  return {};
}

/**
 * Runs the transform inside the two sessions. The runner verifies the target (counts and
 * invariants) before the target transaction commits, so nothing is checked after the commit:
 * a failed check throws, the target rolls back, and the exit code is 1.
 * @param args Connections, hashers, reserved school id, and log sinks.
 * @returns The exit code: 0 after a committed run, 1 after a failed run (target rolled back).
 */
export async function executeMigration(args: ExecuteMigrationArgs): Promise<number> {
  try {
    await args.connections.withSource((source) =>
      args.connections.withTarget(async (target) => {
        const result = await runLegacyReadingTransform({
          source,
          target,
          hashPassword: args.hashPassword,
          ...(args.verifyPassword === undefined ? {} : { verifyPassword: args.verifyPassword }),
          ...(args.reservedSchoolId === undefined ? {} : { reservedSchoolId: args.reservedSchoolId }),
          ...(args.scope === undefined ? {} : { scope: args.scope }),
          log: args.log,
        });
        args.log(`tables written: ${result.tablesWritten.length}`);
      }),
    );
    return 0;
  } catch (error) {
    if (error instanceof LegacyTransformError) {
      args.logError(`failed: ${error.message}`);
    } else {
      // A database error message can hold row values (a unique key, for example): print codes only.
      // Drizzle wraps the driver error, so the PostgreSQL fields can sit on `error.cause`.
      const found = pgFields(error);
      args.logError(
        `failed: database or runtime error (code=${found.code ?? "none"} table=${found.table_name ?? "none"} constraint=${found.constraint_name ?? "none"})`,
      );
    }
    return 1;
  }
}

/**
 * Reads the transform scope from the CLI environment.
 * @param env Environment values.
 * @returns The content scope by default, or the requested full scope.
 * @throws When the scope is not `content` or `all`.
 */
export function scopeFromEnv(
  env: Record<string, string | undefined>,
): "content" | "all" {
  const value = env["LEGACY_TRANSFORM_SCOPE"];
  if (value === undefined || value === "" || value === "content") return "content";
  if (value === "all") return "all";
  throw new LegacyTransformError(`unknown scope ${value}`);
}
