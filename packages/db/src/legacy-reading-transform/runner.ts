/**
 * Legacy Reading transform runner (P5.3): reads a legacy dump through a source adapter, maps
 * every row in memory, and writes only the rows the target does not hold. The database
 * adapters and the CLI live in `scripts/legacy-reading-transform.ts`.
 * The log holds table names and counts only: no password, token, or personal value.
 */
import { mergeLedgerRows, mergeLegacyLedger } from "./merge.js";
import {
  LegacyTransformError,
  WRITE_ORDER,
  compareInvariants,
  computeInvariants,
  createTransformContext,
  mapIdValue,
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
  /**
   * Verifies a plain-text legacy password against a stored hash. A rerun uses it to check retained
   * credentials by verification, never by comparing freshly salted hashes. Without it, a retained
   * credential must be identical to the mapped one.
   */
  verifyPassword?: (plain: string, hash: string) => Promise<boolean>;
  /** School id for users without a school (decision D9). The runner writes this school row. */
  reservedSchoolId?: string;
  /** Selects every legacy table or the content-only cutover set. */
  scope?: "all" | "content";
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

/** The one row a migration seeds that the transform does not own: `drizzle/0029_activity_sessions.sql` inserts this school. Allowed by identity. */
export const SEEDED_SCHOOL_ID = "c0deca00-0000-4000-8000-000000000001";

/** Existing target rows the transform does not own but allows, by table and key. */
const EXTRA_ROWS_ALLOWED: ReadonlyMap<string, ReadonlySet<string>> = new Map([["schools", new Set([SEEDED_SCHOOL_ID])]]);

/** Target properties that skip the value comparison: a credential is checked by `checkCredential` (a rerun hashes with a new salt). */
const COMPARE_EXCLUDED: ReadonlySet<string> = new Set(["password"]);

/** Legacy tables, and the target properties that read back, for the source-versus-target invariants. */
const INVARIANT_TABLES: ReadonlyArray<{ legacy: string; target: string; props: string[] }> = [
  { legacy: "users", target: "users", props: ["id", "xp"] },
  { legacy: "classroomTeachers", target: "classroom_teachers", props: ["teacherId"] },
  { legacy: "classroomStudents", target: "classroom_students", props: ["classroomId"] },
  { legacy: "UserActivity", target: "user_activity", props: ["id", "userId", "xpEarned"] },
  { legacy: "XPLogs", target: "xp_logs", props: ["userId", "xpEarned"] },
  { legacy: "MultipleChoiceQuestion", target: "multiple_choice_questions", props: ["articleId"] },
  { legacy: "ShortAnswerQuestion", target: "short_answer_questions", props: ["articleId"] },
  { legacy: "LongAnswerQuestion", target: "long_answer_questions", props: ["articleId"] },
];

const CONTENT_TABLES: ReadonlySet<string> = new Set([
  "article",
  "MultipleChoiceQuestion",
  "ShortAnswerQuestion",
  "LongAnswerQuestion",
  "stories",
  "chapters",
  "story_timepoints",
  "genre_adjacencies",
  "ra_cefr_mappings",
]);
const CONTENT_TARGETS: ReadonlySet<string> = new Set([
  "articles",
  "multiple_choice_questions",
  "short_answer_questions",
  "long_answer_questions",
  "stories",
  "chapters",
  "story_timepoints",
  "genre_adjacencies",
  "ra_cefr_mappings",
]);
const OPEN_CONTENT_TARGETS: ReadonlySet<string> = new Set(["schools", "users", "accounts"]);

/** Normalizes a value for the divergence check: dates, JSON, and numbers compare by value. */
function normalizeValue(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const time = Date.parse(value);
    return Number.isNaN(time) ? value : new Date(time).toISOString();
  }
  if (typeof value === "object") return stableJson(value);
  return value;
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => {
    if (inner instanceof Date) return inner.toISOString();
    if (inner !== null && typeof inner === "object" && !Array.isArray(inner)) {
      return Object.fromEntries(Object.entries(inner as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y)));
    }
    return inner;
  });
}

function sameValue(a: unknown, b: unknown): boolean {
  const x = normalizeValue(a);
  const y = normalizeValue(b);
  if (typeof x === "number" && typeof y === "number") {
    return Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x), Math.abs(y));
  }
  return x === y;
}

/** Target properties the divergence check compares for one table. */
function compareProps(rows: LegacyRow[]): string[] {
  const props = new Set<string>();
  for (const row of rows) for (const key of Object.keys(row)) if (!COMPARE_EXCLUDED.has(key)) props.add(key);
  return [...props];
}

/**
 * Checks a retained credential of an existing user or credential account. A kept bcrypt or
 * Argon2id hash must be equal; a hashed plain text must verify (never compared byte for byte; an
 * identical hash passes, a non-identical one needs a verifier); a missing or divergent credential
 * fails closed, and so does a stored password on a row whose legacy password is absent.
 * Messages hold table names only.
 */
async function checkCredential(
  table: string,
  existing: LegacyRow,
  mapped: LegacyRow,
  legacyPasswords: ReadonlyMap<string, string | null>,
  verifyPassword: RunArgs["verifyPassword"],
): Promise<void> {
  const stored = existing["password"];
  if (typeof mapped["password"] !== "string") {
    // The legacy row has no password: the target row must hold none either.
    if (typeof stored === "string" && stored !== "") throw new LegacyTransformError(`divergent credential in ${table}`);
    return;
  }
  const owner = String(table === "users" ? mapped["id"] : mapped["userId"]);
  if (typeof stored !== "string" || stored === "") {
    throw new LegacyTransformError(`missing credential in ${table}`);
  }
  const legacy = legacyPasswords.get(owner) ?? null;
  const kept = legacy !== null && (legacy.startsWith("$2") || legacy.startsWith("$argon2id$"));
  let ok: boolean;
  if (legacy === null || kept || stored === mapped["password"]) {
    ok = stored === mapped["password"];
  } else if (verifyPassword) {
    ok = await verifyPassword(legacy, stored);
  } else {
    // A retained non-identical credential cannot be trusted without a verifier.
    ok = false;
  }
  if (!ok) throw new LegacyTransformError(`divergent credential in ${table}`);
}

/**
 * Runs the transform. It reads the source, registers every source primary key, maps every row in
 * memory (any unmapped value or missing parent fails the run before a write), checks the existing
 * target rows (a divergent row, or a row the transform does not own, fails the run), then writes
 * only rows the target does not hold yet, in foreign-key order. When the target adapter can read
 * back (`readKeys`), the runner then verifies every table count and the source-versus-target
 * invariants (row counts, `users.xp`, `user_activity.xp_earned`, ledger XP per user, classes per
 * teacher, students per class, questions per article); a failure throws so that the caller's
 * transaction rolls back every write. A rerun changes no row. The source adapter is never written.
 * @param args Adapters, hasher, reserved school id, and an optional log sink.
 * @returns The target tables written and the mapped counts.
 * @throws LegacyTransformError on an unmapped column, label, parent, subject, username, divergent
 * row, extra row, count, or invariant.
 */
export async function runLegacyReadingTransform(args: RunArgs): Promise<RunResult> {
  const { source, target, log } = args;
  const scope = args.scope ?? "all";
  if (scope !== "all" && scope !== "content") {
    throw new LegacyTransformError(`unknown scope ${String(scope)}`);
  }
  const activeTables = scope === "content"
    ? tables.filter((table) => CONTENT_TABLES.has(table.sourceTable ?? table.legacyTable))
    : tables;
  const ctx = createTransformContext({
    hashPassword: args.hashPassword,
    ...(args.reservedSchoolId === undefined ? {} : { reservedSchoolId: args.reservedSchoolId }),
    nullAuthors: scope === "content",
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

  if (scope === "all") {
    // Usernames on the target that no migrated user owns must not be taken again.
    const migratedIds = new Set((await readSource("users")).map((row) => String(row["id"])));
    for (const row of await readTargetKeys("users", ["id", "username"])) {
      const username = row["username"];
      if (!migratedIds.has(String(row["id"])) && typeof username === "string") ctx.registerUsername(username);
    }
  } else {
    await verifyContentScope({ readKeys: readTargetKeys, reservedSchoolId: args.reservedSchoolId });
    log?.("scope: content");
  }

  // A parent is present when its row exists in the dump: register every source key first, so the
  // check does not depend on row order and a derived id alone never counts.
  for (const table of activeTables) {
    if (table.inRunner === false || table.idTable === undefined) continue;
    for (const row of await readSource(table.sourceTable ?? table.legacyTable)) {
      ctx.mapId(table.idTable, String(row["id"]));
    }
  }

  const pending = new Map<string, LegacyRow[]>();
  for (const table of activeTables) {
    if (table.inRunner === false) continue;
    const rows = await readSource(table.sourceTable ?? table.legacyTable);
    const first = rows[0];
    if (first) assertKnownColumns(table, first);
    const bucket = pending.get(table.targetTable) ?? [];
    for (const row of rows) {
      const mapped = await table.mapRow(row, ctx);
      if (mapped === null) continue;
      for (const out of Array.isArray(mapped) ? mapped : [mapped]) {
        if (scope === "content" && ["articles", "stories", "chapters"].includes(table.targetTable)) {
          bucket.push({ ...out, authorId: null });
        } else {
          bucket.push(out);
        }
      }
    }
    pending.set(table.targetTable, bucket);
    log?.(`mapped ${table.legacyTable}: ${rows.length} rows`);
  }
  if (args.reservedSchoolId !== undefined) {
    pending.set("schools", [
      ...(pending.get("schools") ?? []),
      { id: args.reservedSchoolId, name: RESERVED_SCHOOL_NAME },
    ]);
  }

  const unknownTargets = [...pending.keys()].filter((name) => !WRITE_ORDER.includes(name));
  if (unknownTargets.length > 0) {
    throw new LegacyTransformError(`no write order for ${unknownTargets.join(", ")}`);
  }

  // Expected differences, stated and counted (no user data): dropped Google accounts, users with no password,
  // ledger duplicates merged, users with a license
  // that has no license row, insights of users that are not in `users`.
  if (scope === "all") {
    const ledger = mergeLedgerRows(pending.get("xp_logs") ?? []);
    pending.set("xp_logs", ledger.rows);
    if (ledger.groups > 0) {
      log?.(`expected difference: merged duplicate xp_logs rows: ${ledger.groups} groups, ${ledger.surplus} surplus rows`);
    }
    if (ctx.googleAccountsDropped > 0) {
      log?.(`expected difference: accounts dropped ${ctx.googleAccountsDropped} google rows`);
    }
    const passwordlessUsers = (await readSource("users")).filter((row) => {
      const password = row["password"];
      return typeof password !== "string" || password === "";
    }).length;
    if (passwordlessUsers > 0) {
      log?.(`expected difference: ${passwordlessUsers} users have no password`);
    }
    for (const [licenseId, count] of [...ctx.missingLicenses].sort(([x], [y]) => x.localeCompare(y))) {
      log?.(`expected difference: users.license_id ${licenseId} has no license row: ${count} users set to null`);
    }
    for (const [table, count] of ctx.exclusions) {
      log?.(`expected difference: ${table} excluded ${count} rows (the user is not in users)`);
    }
  }

  const mappedCounts: Record<string, number> = {};
  const tablesWritten: string[] = [];
  const fresh = new Map<string, LegacyRow[]>();
  const existingUsers = new Set<string>();
  const legacyPasswords = new Map<string, string | null>();
  if (scope === "all") {
    for (const row of await readSource("users")) {
      const password = row["password"];
      legacyPasswords.set(String(row["id"]), typeof password === "string" && password !== "" ? password : null);
    }
  }
  const writeOrder = scope === "content"
    ? ["schools", ...WRITE_ORDER.filter((name) => CONTENT_TARGETS.has(name))]
    : WRITE_ORDER;
  for (const targetTable of writeOrder) {
    const rows = pending.get(targetTable) ?? [];
    mappedCounts[targetTable] = rows.length;
    const props = keyPropsFor(targetTable);
    const seen = new Map<string, LegacyRow>();
    for (const row of rows) {
      const key = keyOf(row, props);
      if (seen.has(key)) throw new LegacyTransformError(`duplicate key in mapped ${targetTable}`);
      seen.set(key, row);
    }
    // Existing target rows: each must equal its mapped row, and none may be foreign to the transform.
    if (scope === "content" && (targetTable === "users" || targetTable === "accounts")) continue;
    const credentialTable = targetTable === "users" || targetTable === "accounts";
    const readProps = [...new Set([...props, ...compareProps(rows), ...(credentialTable ? ["password"] : [])])];
    const existing = await readTargetKeys(targetTable, readProps);
    const present = new Set<string>();
    for (const row of existing) {
      const key = keyOf(row, props);
      const mapped = seen.get(key);
      if (!mapped) {
        if (!EXTRA_ROWS_ALLOWED.get(targetTable)?.has(String(row["id"]))) {
          throw new LegacyTransformError(`unexpected existing row in ${targetTable}`);
        }
        continue;
      }
      for (const prop of compareProps([mapped])) {
        if (!sameValue(row[prop], mapped[prop])) {
          throw new LegacyTransformError(`divergent existing row in ${targetTable} (column ${prop})`);
        }
      }
      if (credentialTable) await checkCredential(targetTable, row, mapped, legacyPasswords, args.verifyPassword);
      present.add(key);
    }
    // A credential account that is missing while its user already exists is a partial state.
    if (targetTable === "accounts") {
      for (const mapped of rows) {
        if (mapped["providerId"] !== "credential" || typeof mapped["password"] !== "string") continue;
        if (!present.has(keyOf(mapped, props)) && existingUsers.has(String(mapped["userId"]))) {
          throw new LegacyTransformError("missing credential account for an existing user");
        }
      }
    }
    if (targetTable === "users") for (const row of existing) existingUsers.add(String(row["id"]));
    fresh.set(targetTable, rows.filter((row) => !present.has(keyOf(row, props))));
  }

  for (const targetTable of writeOrder) {
    const rows = pending.get(targetTable) ?? [];
    const toWrite = fresh.get(targetTable) ?? [];
    if (rows.length === 0) continue;
    if (toWrite.length === 0) {
      log?.(`wrote ${targetTable}: 0 of ${rows.length} rows (already present)`);
      continue;
    }
    await target.writeTable(targetTable, toWrite);
    tablesWritten.push(targetTable);
    log?.(`wrote ${targetTable}: ${toWrite.length} of ${rows.length} rows`);
  }

  const readBack = target.readKeys?.bind(target);
  if (readBack) {
    if (scope === "content") {
      await verifyContentScope({ readKeys: readBack, reservedSchoolId: args.reservedSchoolId });
      for (const table of writeOrder) {
        const rows = pending.get(table) ?? [];
        const written = await readBack(table, keyPropsFor(table));
        if (table === "schools") {
          const allowed = new Set([SEEDED_SCHOOL_ID, ...(args.reservedSchoolId ? [args.reservedSchoolId] : [])]);
          if (written.some((row) => !allowed.has(String(row["id"])))) {
            throw new LegacyTransformError("unexpected user data in schools");
          }
          continue;
        }
        if (written.length !== rows.length) throw new LegacyTransformError(`table count differs in ${table}`);
      }
    } else {
      await verifyAfterWrite({ readKeys: readBack, pending, readSource });
    }
    log?.("verified: table counts and invariants");
  }
  return { tablesWritten, mappedCounts };
}

async function verifyContentScope(args: {
  readKeys: (name: string, props: string[]) => Promise<LegacyRow[]>;
  reservedSchoolId?: string;
}): Promise<void> {
  for (const table of WRITE_ORDER) {
    if (CONTENT_TARGETS.has(table) || OPEN_CONTENT_TARGETS.has(table)) continue;
    if ((await args.readKeys(table, keyPropsFor(table))).length > 0) {
      throw new LegacyTransformError(`unexpected user data in ${table}`);
    }
  }
  const schools = await args.readKeys("schools", ["id"]);
  const allowed = new Set([SEEDED_SCHOOL_ID, ...(args.reservedSchoolId ? [args.reservedSchoolId] : [])]);
  if (schools.some((row) => !allowed.has(String(row["id"])))) {
    throw new LegacyTransformError("unexpected user data in schools");
  }
}

/**
 * Verifies the target after the writes: every table holds its mapped rows (a table with a seeded
 * row may hold more), and the source-versus-target invariants match. Throws on any difference,
 * so the caller's transaction rolls back every write.
 */
async function verifyAfterWrite(args: {
  readKeys: NonNullable<TableAdapter["readKeys"]>;
  pending: Map<string, LegacyRow[]>;
  readSource: (name: string) => Promise<LegacyRow[]>;
}): Promise<void> {
  const { readKeys, pending, readSource } = args;
  for (const targetTable of WRITE_ORDER) {
    const rows = pending.get(targetTable) ?? [];
    const written = await readKeys(targetTable, keyPropsFor(targetTable));
    const allowed = EXTRA_ROWS_ALLOWED.get(targetTable);
    const owned = allowed ? written.filter((row) => !allowed.has(String(row["id"]))) : written;
    const equal = owned.length === rows.length;
    if (!equal) throw new LegacyTransformError(`table count differs in ${targetTable}`);
  }
  const sourceDump: Record<string, LegacyRow[]> = {};
  const targetDump: Record<string, LegacyRow[]> = {};
  for (const entry of INVARIANT_TABLES) {
    const legacyRows = await readSource(entry.legacy);
    sourceDump[entry.legacy] = entry.legacy === "XPLogs" ? mergeLegacyLedger(legacyRows) : legacyRows;
    targetDump[entry.target] = await readKeys(entry.target, entry.props);
  }
  const comparison = compareInvariants(
    computeInvariants(sourceDump, { mapId: (table, id) => mapIdValue(table, id) }),
    computeInvariants(targetDump),
  );
  if (!comparison.ok) {
    const sections = [...new Set(comparison.diffs.map((line) => line.split(".")[0]))];
    throw new LegacyTransformError(`invariants differ in ${sections.join(", ")}`);
  }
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
