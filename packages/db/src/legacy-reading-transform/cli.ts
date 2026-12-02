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
  /** Receives table names and counts only. */
  log: (line: string) => void;
  /** Receives the failure line. */
  logError: (line: string) => void;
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
      const pg = error as { code?: string; table_name?: string; constraint_name?: string };
      args.logError(
        `failed: database or runtime error (code=${pg.code ?? "none"} table=${pg.table_name ?? "none"} constraint=${pg.constraint_name ?? "none"})`,
      );
    }
    return 1;
  }
}
