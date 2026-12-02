/**
 * Legacy Reading transform runner (P5.3): reads a legacy dump through a source adapter, maps
 * every row in memory, and writes only the rows the target does not hold. The database
 * adapters and the CLI live in `scripts/legacy-reading-transform.ts`.
 * The log holds table names and counts only: no password, token, or personal value.
 */
import {
  LegacyTransformError,
  WRITE_ORDER,
  createTransformContext,
  tables,
  type LegacyRow,
  type PasswordHasher,
  type TableTransform,
} from "./index.js";

/** Reads and writes whole tables for the runner. The real adapters wrap a database; tests use fakes. */
export interface TableAdapter {
  /** Reads every row of a table. */
  readTable(name: string): Promise<LegacyRow[]>;
  /** Writes rows into a table. The source adapter always refuses. */
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
  /** Optional: reads only the named properties of every row (keys for the idempotency check). */
  readKeys?(name: string, props: string[]): Promise<LegacyRow[]>;
}

/** Arguments of `runLegacyReadingTransform`. */
export interface RunArgs {
  source: TableAdapter;
  target: TableAdapter;
  hashPassword: PasswordHasher;
  /** School id for users without a school (decision D9). The runner writes this school row. */
  reservedSchoolId?: string;
  /** Optional progress sink. Receives table names and counts only. */
  log?: (line: string) => void;
}

/** Result of one run. */
export interface RunResult {
  /** Target tables that received new rows. */
  tablesWritten: string[];
  /** Mapped row count per target table (rows already on the target included). */
  mappedCounts: Record<string, number>;
}

/** Name of the reserved school row (decision D9). */
export const RESERVED_SCHOOL_NAME = "Reserved school (no school)";

/** Seed text for the reserved school id. */
export const RESERVED_SCHOOL_KEY = "reserved-no-school";

/** The only target databases the CLI accepts. */
export const ALLOWED_TARGET_DATABASES: readonly string[] = [
  "reading_advantage_cutover_rehearsal",
  "reading_advantage_v2",
];

/**
 * Reads the database name from a Postgres connection string.
 * @param connectionString Postgres URL.
 * @returns The database name, or an empty string.
 */
export function parseDatabaseName(connectionString: string): string {
  return decodeURIComponent(new URL(connectionString).pathname.replace(/^\//, ""));
}

/** Identity of a server and database, with the Cloud SQL socket path when present. */
function databaseIdentity(connectionString: string): string {
  const url = new URL(connectionString);
  const socket = url.searchParams.get("host") ?? "";
  return `${url.hostname}|${url.port}|${socket}|${parseDatabaseName(connectionString)}`;
}

/**
 * Refuses unsafe database pairs. The target must be one of the allowed database names and the
 * source must not be the target. Messages hold database names only, never a connection string.
 * @param sourceUrl Source connection string.
 * @param targetUrl Target connection string.
 * @throws LegacyTransformError when the pair is unsafe.
 */
export function assertSafeRehearsalTargets(sourceUrl: string, targetUrl: string): void {
  const targetName = parseDatabaseName(targetUrl);
  if (!ALLOWED_TARGET_DATABASES.includes(targetName)) {
    throw new LegacyTransformError(
      `target database must be one of ${ALLOWED_TARGET_DATABASES.join(", ")} (got ${targetName || "none"})`,
    );
  }
  if (databaseIdentity(sourceUrl) === databaseIdentity(targetUrl)) {
    throw new LegacyTransformError("source and target are the same database");
  }
  if (parseDatabaseName(sourceUrl) === targetName) {
    throw new LegacyTransformError("source database has the target database name");
  }
}

function keyPropsFor(targetTable: string): string[] {
  return tables.find((t) => t.targetTable === targetTable && t.keyProps)?.keyProps ?? ["id"];
}

function keyOf(row: LegacyRow, props: string[]): string {
  return props.map((prop) => String(row[prop])).join("\u0000");
}

/** Fails closed on a source column the registry does not handle. Names columns only. */
function assertKnownColumns(table: TableTransform, row: LegacyRow): void {
  const unknown = Object.keys(row).filter((column) => !table.columns.includes(column));
  if (unknown.length > 0) {
    throw new LegacyTransformError(`unmapped columns in ${table.legacyTable}: ${unknown.join(", ")}`);
  }
}

/**
 * Runs the transform. It reads the source, maps every row in memory (any unmapped value fails
 * the run before a write), then writes only rows the target does not hold yet, in foreign-key
 * order. A rerun changes no row. The source adapter is never written.
 * @param args Adapters, hasher, reserved school id, and an optional log sink.
 * @returns The target tables written and the mapped counts.
 * @throws LegacyTransformError on an unmapped column, label, parent, subject, or username.
 */
export async function runLegacyReadingTransform(args: RunArgs): Promise<RunResult> {
  const { source, target, log } = args;
  const ctx = createTransformContext({
    hashPassword: args.hashPassword,
    ...(args.reservedSchoolId === undefined ? {} : { reservedSchoolId: args.reservedSchoolId }),
  });
  const sourceCache = new Map<string, LegacyRow[]>();
  const readSource = async (name: string): Promise<LegacyRow[]> => {
    let rows = sourceCache.get(name);
    if (!rows) {
      rows = await source.readTable(name);
      sourceCache.set(name, rows);
    }
    return rows;
  };
  const readTargetKeys = async (name: string, props: string[]): Promise<LegacyRow[]> =>
    target.readKeys ? target.readKeys(name, props) : target.readTable(name);

  // Usernames on the target that no migrated user owns must not be taken again.
  const migratedIds = new Set((await readSource("users")).map((row) => String(row["id"])));
  for (const row of await readTargetKeys("users", ["id", "username"])) {
    const username = row["username"];
    if (!migratedIds.has(String(row["id"])) && typeof username === "string") ctx.registerUsername(username);
  }

  const pending = new Map<string, LegacyRow[]>();
  for (const table of tables) {
    if (table.inRunner === false) continue;
    const rows = await readSource(table.sourceTable ?? table.legacyTable);
    const first = rows[0];
    if (first) assertKnownColumns(table, first);
    const bucket = pending.get(table.targetTable) ?? [];
    for (const row of rows) {
      const mapped = await table.mapRow(row, ctx);
      if (mapped === null) continue;
      for (const out of Array.isArray(mapped) ? mapped : [mapped]) bucket.push(out);
    }
    pending.set(table.targetTable, bucket);
    log?.(`mapped ${table.legacyTable}: ${rows.length} rows`);
  }
  if (args.reservedSchoolId !== undefined) {
    pending.get("schools")?.push({ id: args.reservedSchoolId, name: RESERVED_SCHOOL_NAME });
  }

  const unknownTargets = [...pending.keys()].filter((name) => !WRITE_ORDER.includes(name));
  if (unknownTargets.length > 0) {
    throw new LegacyTransformError(`no write order for ${unknownTargets.join(", ")}`);
  }

  const mappedCounts: Record<string, number> = {};
  const tablesWritten: string[] = [];
  for (const targetTable of WRITE_ORDER) {
    const rows = pending.get(targetTable) ?? [];
    mappedCounts[targetTable] = rows.length;
    if (rows.length === 0) continue;
    const props = keyPropsFor(targetTable);
    const seen = new Set<string>();
    for (const row of rows) {
      const key = keyOf(row, props);
      if (seen.has(key)) throw new LegacyTransformError(`duplicate key in mapped ${targetTable}`);
      seen.add(key);
    }
  }
  for (const targetTable of WRITE_ORDER) {
    const rows = pending.get(targetTable) ?? [];
    if (rows.length === 0) continue;
    const props = keyPropsFor(targetTable);
    const existing = new Set((await readTargetKeys(targetTable, props)).map((row) => keyOf(row, props)));
    const fresh = rows.filter((row) => !existing.has(keyOf(row, props)));
    if (fresh.length === 0) {
      log?.(`wrote ${targetTable}: 0 of ${rows.length} rows (already present)`);
      continue;
    }
    await target.writeTable(targetTable, fresh);
    tablesWritten.push(targetTable);
    log?.(`wrote ${targetTable}: ${fresh.length} of ${rows.length} rows`);
  }
  return { tablesWritten, mappedCounts };
}

function camelCase(name: string): string {
  return name.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

/**
 * Wraps a Drizzle target database or transaction. Row keys are camel-case column names; a key
 * that matches no column fails closed.
 * @param tx Drizzle database or transaction with `select` and `insert`.
 * @returns The target adapter.
 */
export async function createTargetAdapter(
  tx: import("drizzle-orm/postgres-js").PostgresJsDatabase,
): Promise<TableAdapter> {
  const { getTableName, getTableColumns, is } = await import("drizzle-orm");
  const { PgTable } = await import("drizzle-orm/pg-core");
  const schema = (await import("../schema/index.js")) as Record<string, unknown>;
  const byName = new Map<string, import("drizzle-orm/pg-core").PgTable>();
  for (const value of Object.values(schema)) {
    if (is(value, PgTable)) byName.set(getTableName(value), value);
  }
  const lookup = (name: string) => {
    const table = byName.get(name);
    if (!table) throw new LegacyTransformError(`target table ${name} is not in the schema`);
    const columns = getTableColumns(table) as Record<string, { name: string }>;
    const propFor = new Map<string, string>();
    for (const [prop, column] of Object.entries(columns)) propFor.set(camelCase(column.name), prop);
    return { table, columns, propFor };
  };
  return {
    async readTable(name) {
      const { table } = lookup(name);
      return (await tx.select().from(table)) as LegacyRow[];
    },
    async readKeys(name, props) {
      const { table, columns, propFor } = lookup(name);
      const selection: Record<string, unknown> = {};
      for (const prop of props) {
        const column = columns[propFor.get(prop) ?? prop];
        if (!column) throw new LegacyTransformError(`unknown key ${prop} on ${name}`);
        selection[prop] = column;
      }
      return (await tx.select(selection as never).from(table)) as LegacyRow[];
    },
    async writeTable(name, rows) {
      const { table, columns, propFor } = lookup(name);
      const converted = rows.map((row) => {
        const out: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(row)) {
          const prop = propFor.get(key) ?? (key in columns ? key : undefined);
          if (prop === undefined) throw new LegacyTransformError(`unmapped column ${key} on ${name}`);
          out[prop] = value;
        }
        return out;
      });
      const width = Math.max(1, Object.keys(converted[0] ?? {}).length);
      const size = Math.max(1, Math.floor(30000 / width));
      for (let i = 0; i < converted.length; i += size) {
        await tx.insert(table).values(converted.slice(i, i + size) as never);
      }
    },
  };
}

