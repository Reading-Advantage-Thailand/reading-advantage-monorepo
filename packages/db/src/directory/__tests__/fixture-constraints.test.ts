/**
 * The two-school fixture set against the directory table configs.
 *
 * The loader reads `measure/archive/directory_contract_20261207/fixtures/`
 * `two-school-set.json`. It drops every row of `scenario_only_rows`, so the
 * good-path rows are the default load. It then checks the good-path rows
 * against the Drizzle table config of `packages/db/src/directory/schema/`.
 *
 * The checks: every primary key is unique; every unique key that the schema
 * declares is unique; every foreign key and the kind-based map target
 * resolves; every table check holds. The key columns come from
 * `getTableConfig`, never from a hand copy.
 *
 * A check that the table config cannot express as a value comparison is an
 * explicit assertion with its rule id. The exclusion constraints of REL-3,
 * REL-5 and REL-6 need `btree_gist`, so they are explicit too. The test
 * proves that each scenario-only row breaks exactly its named rule.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getTableConfig } from "drizzle-orm/pg-core";
import type { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../schema/index.js";

type Row = Record<string, unknown>;
type Fixture = Record<string, unknown>;
type ReadColumn = (column: string) => unknown;

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = resolve(
  HERE,
  "../../../../..",
  "measure/archive/directory_contract_20261207/fixtures/two-school-set.json",
);
const fixture = JSON.parse(readFileSync(FIXTURE_PATH, "utf8")) as Fixture;

const SCHOOL_A = "00000000-0000-4000-8000-0000000000a1";

/** The labels of the rows that only the conflict scenarios use. */
const scenarioOnly = new Set<string>(
  (fixture.scenario_only_rows as string[] | undefined) ?? [],
);

/** One fixture array and the table whose config reads it. */
interface Binding {
  /** The fixture array name. */
  array: string;
  /** The Drizzle table. */
  table: PgTable;
  /** A column that a summary contract projects under another name (CON-2). */
  aliases?: Record<string, string>;
}

/**
 * The bound tables. `sessions` and `class_login_sessions` load as summaries,
 * so `school_id` projects `active_school_id` (CON-2).
 */
const BINDINGS: Binding[] = [
  { array: "schools", table: schema.directorySchools },
  { array: "people", table: schema.directoryPeople },
  { array: "memberships", table: schema.directoryMemberships },
  { array: "classes", table: schema.directoryClasses },
  { array: "class_members", table: schema.directoryClassMembers },
  { array: "licences", table: schema.directoryLicences },
  { array: "licence_seats", table: schema.directoryLicenceSeats },
  {
    array: "sessions",
    table: schema.directorySessions,
    aliases: { active_school_id: "school_id" },
  },
  {
    array: "class_login_sessions",
    table: schema.directoryClassLoginSessions,
  },
  { array: "class_activities", table: schema.directoryReportClassDay },
  { array: "student_day_facts", table: schema.directoryReportStudentDay },
  { array: "feed_status", table: schema.directoryReportFeedStatus },
  { array: "feed_days", table: schema.directoryReportFeedDay },
  { array: "school_term_totals", table: schema.directoryReportSchoolTerm },
  { array: "program_id_map", table: schema.directoryProgramIdMap },
  { array: "username_claims", table: schema.directoryUsernameClaims },
  { array: "audit_events", table: schema.directoryAuditEvents },
];

/**
 * The tables with no fixture array, and the reason.
 *
 * The set holds no password hash, no card hash, no rate-limit bucket and no
 * outbox row. Every other directory table is bound above.
 */
const UNBOUND_TABLES: Record<string, string> = {
  credentials: "the fixture holds no password hash",
  student_credentials: "the fixture holds no card or picture hash",
  login_rate_limits: "the rate-limit buckets are not in the set",
  directory_outbox: "the outbox rows are not in the set",
};

/** A unique key that cannot be evaluated on the summary rows. */
const NOT_EVALUABLE_UNIQUE: Record<string, string> = {
  sessions_token_hash_unique: "SES-2: the fixture summary holds no token hash",
  directory_class_login_sessions_code_hash_unique:
    "SES-2: the fixture summary holds no class code hash",
};

/** A unique key on an expression that the column list cannot show. */
const EXPRESSION_UNIQUE: Record<
  string,
  { rule: string; key: (row: Row) => string | null }
> = {
  people_username_lower_unique: {
    rule: "USR-1",
    key: (row) =>
      typeof row.username === "string" ? row.username.toLowerCase() : null,
  },
};

/** A unique key with a partial predicate. */
const PARTIAL_UNIQUE: Record<
  string,
  { rule: string; include: (row: Row) => boolean }
> = {
  directory_licences_school_subject_term_unique: {
    rule: "REL-3",
    include: (row) => String(row.status ?? "active") !== "cancelled",
  },
  directory_licence_seats_active_unique: {
    rule: "SEAT-1",
    include: (row) => isNull(row.released_at),
  },
};

/** A table check, its rule id and its value comparison. */
interface CheckRule {
  /** The rule id of the specification. */
  rule: string;
  /** Returns a failure message, or null when the check holds. */
  evaluate: (read: ReadColumn) => string | null;
}

/** The explicit value of every check that the table configs declare. */
const CHECK_RULES: Record<string, CheckRule> = {
  directory_memberships_date_bounds_check: {
    rule: "ACC-7",
    evaluate: (read) => {
      const ends = read("ends_on");
      if (isNull(ends)) return null;
      return compareDays(ends, read("starts_on")) >= 0
        ? null
        : "ends_on is before starts_on";
    },
  },
  directory_licences_date_bounds_check: {
    rule: "ACC-7",
    evaluate: (read) =>
      compareDays(read("ends_on"), read("starts_on")) >= 0
        ? null
        : "ends_on is before starts_on",
  },
  directory_licences_seat_count_check: {
    rule: "REL-4",
    evaluate: (read) =>
      Number(read("seat_count")) >= 0 ? null : "seat_count is negative",
  },
  directory_licence_seats_release_bounds_check: {
    rule: "SEAT-4",
    evaluate: (read) => {
      const released = read("released_at");
      if (isNull(released)) return null;
      return compareTimes(released, read("assigned_at")) >= 0
        ? null
        : "released_at is before assigned_at";
    },
  },
  program_id_map_local_id_check: {
    rule: "MOD-5",
    evaluate: (read) => inLength(read("local_id"), 1, 128),
  },
  program_id_map_directory_id_check: {
    rule: "MOD-5",
    evaluate: (read) => inLength(read("directory_id"), 1, 128),
  },
  username_claims_one_owner_check: {
    rule: "CON-5",
    evaluate: (read) => {
      const person = !isNull(read("person_id"));
      const local = !isNull(read("local_id"));
      return person !== local ? null : "a claim holds exactly one owner";
    },
  },
  username_claims_kind_owner_check: {
    rule: "CON-5",
    evaluate: (read) =>
      (read("kind") === "person") === !isNull(read("person_id"))
        ? null
        : "the claim kind does not name its owner",
  },
  directory_audit_events_actor_check: {
    rule: "PRV-5",
    evaluate: (read) =>
      !isNull(read("actor_person_id")) && !isNull(read("actor_staff_id"))
        ? "an audit row names two actors"
        : null,
  },
  directory_audit_events_action_length_check: {
    rule: "PRV-5",
    evaluate: (read) => inLength(read("action"), 1, 128),
  },
  report_student_day_events_check: {
    rule: "DSH-12",
    evaluate: (read) =>
      Number(read("events")) >= 1 ? null : "events is below 1",
  },
  report_student_day_lessons_done_check: {
    rule: "DSH-1",
    evaluate: (read) => notNegative(read("lessons_done"), "lessons_done"),
  },
  report_student_day_items_read_check: {
    rule: "DSH-1",
    evaluate: (read) => notNegative(read("items_read"), "items_read"),
  },
  report_student_day_xp_earned_check: {
    rule: "DSH-1",
    evaluate: (read) => notNegative(read("xp_earned"), "xp_earned"),
  },
  report_class_day_activities_check: {
    rule: "DSH-7",
    evaluate: (read) => notNegative(read("activities"), "activities"),
  },
  report_school_term_students_check: {
    rule: "PRV-4",
    evaluate: (read) => notNegative(read("students"), "students"),
  },
  report_school_term_events_check: {
    rule: "PRV-4",
    evaluate: (read) => notNegative(read("events"), "events"),
  },
  report_school_term_lessons_done_check: {
    rule: "PRV-4",
    evaluate: (read) => notNegative(read("lessons_done"), "lessons_done"),
  },
  report_school_term_items_read_check: {
    rule: "PRV-4",
    evaluate: (read) => notNegative(read("items_read"), "items_read"),
  },
  report_school_term_xp_earned_check: {
    rule: "PRV-4",
    evaluate: (read) => notNegative(read("xp_earned"), "xp_earned"),
  },
  report_school_term_state_times_check: {
    rule: "PRV-4",
    evaluate: (read) => {
      const state = String(read("state") ?? "open");
      const frozen = !isNull(read("frozen_at"));
      const completed = !isNull(read("completed_at"));
      const okOpen = state === "open" && !frozen && !completed;
      const okFrozen = state === "frozen" && frozen && !completed;
      const okCompleted = state === "completed" && frozen && completed;
      return okOpen || okFrozen || okCompleted
        ? null
        : "the state and its time disagree";
    },
  },
  report_feed_day_rows_written_check: {
    rule: "DSH-12",
    evaluate: (read) => notNegative(read("rows_written"), "rows_written"),
  },
  directory_outbox_attempts_check: {
    rule: "STG-2",
    evaluate: (read) => notNegative(read("attempts"), "attempts"),
  },
  directory_outbox_kind_length_check: {
    rule: "STG-2",
    evaluate: (read) => inLength(read("kind"), 1, 64),
  },
  sessions_code_only_scope_check: {
    rule: "SES-14",
    evaluate: (read) => {
      if ((read("auth_strength") ?? "full") !== "code_only") return null;
      const missing = ["class_id", "class_login_session_id", "origin_program"]
        .filter((column) => isNull(read(column)));
      return missing.length === 0
        ? null
        : `a code_only row has no ${missing.join(", ")}`;
    },
  },
};

/** Tells whether a fixture value is absent. */
function isNull(value: unknown): boolean {
  return value === null || value === undefined;
}

/** Compares two YYYY-MM-DD days. */
function compareDays(a: unknown, b: unknown): number {
  return String(a).localeCompare(String(b));
}

/** Compares two timestamps. */
function compareTimes(a: unknown, b: unknown): number {
  return Date.parse(String(a)) - Date.parse(String(b));
}

/** Checks the length of a text value. */
function inLength(value: unknown, min: number, max: number): string | null {
  const text = typeof value === "string" ? value : "";
  return text.length >= min && text.length <= max
    ? null
    : `length ${text.length} is outside ${min}..${max}`;
}

/** Checks a count that is not below zero. */
function notNegative(value: unknown, name: string): string | null {
  return Number(value) >= 0 ? null : `${name} is negative`;
}

/** The rows of one fixture array. */
function rowsOf(binding: Binding): Row[] {
  return (fixture[binding.array] as Row[] | undefined) ?? [];
}

/** The good-path rows of one fixture array. */
function goodRowsOf(binding: Binding): Row[] {
  return rowsOf(binding).filter((row) => !scenarioOnly.has(String(row.label)));
}

/** Reads one column of one row, with a summary alias when needed. */
function read(row: Row, column: string, binding: Binding): unknown {
  if (Object.prototype.hasOwnProperty.call(row, column)) return row[column];
  const alias = binding.aliases?.[column];
  return alias === undefined ? undefined : row[alias];
}

/** The primary-key columns of one table. */
function primaryKeyColumns(binding: Binding): string[] {
  const config = getTableConfig(binding.table);
  const composite = config.primaryKeys.flatMap((key) =>
    key.columns.map((column) => column.name),
  );
  if (composite.length > 0) return composite;
  return config.columns
    .filter((column) => (column as { primary?: boolean }).primary === true)
    .map((column) => column.name);
}

/** One unique key of one bound table. */
interface UniquePlan {
  /** The fixture array. */
  array: string;
  /** The index name. */
  name: string;
  /** The rule id. */
  rule: string;
  /** Reads the key of one row, or null when the row is outside the index. */
  key: (row: Row) => string | null;
}

/** Builds the unique-key plans and fails on an index with no handler. */
function uniquePlans(): UniquePlan[] {
  const plans: UniquePlan[] = [];
  for (const binding of BINDINGS) {
    for (const index of getTableConfig(binding.table).indexes) {
      if (!index.config.unique) continue;
      const name = String(index.config.name);
      if (NOT_EVALUABLE_UNIQUE[name] !== undefined) continue;
      const expression = EXPRESSION_UNIQUE[name];
      if (expression !== undefined) {
        plans.push({
          array: binding.array,
          name,
          rule: expression.rule,
          key: expression.key,
        });
        continue;
      }
      const columns = index.config.columns.map((column) =>
        "name" in column ? String(column.name) : null,
      );
      if (columns.some((column) => column === null)) {
        throw new Error(`The unique index ${name} needs an explicit key rule`);
      }
      const partial = PARTIAL_UNIQUE[name];
      if (index.config.where !== undefined && partial === undefined) {
        throw new Error(`The partial index ${name} needs an explicit filter`);
      }
      const names = columns as string[];
      plans.push({
        array: binding.array,
        name,
        rule: partial?.rule ?? "CON-5",
        key: (row) => {
          if (partial !== undefined && !partial.include(row)) return null;
          const values = names.map((column) => read(row, column, binding));
          if (values.some(isNull)) return null;
          return JSON.stringify(values);
        },
      });
    }
  }
  return plans;
}

/**
 * Finds repeated keys in a set of rows.
 * @param rows The rows to check.
 * @param columns The key columns, for a message.
 * @param readKey Reads the key, or null when the row is outside the index.
 * @param nullIsMissing True when a null key is a defect and not a skip.
 * @returns One message for each defect.
 */
function repeatedKeys(
  rows: Row[],
  columns: string[],
  readKey: (row: Row) => string | null,
  nullIsMissing: boolean,
): string[] {
  const seen = new Map<string, string>();
  const bad: string[] = [];
  for (const row of rows) {
    const key = readKey(row);
    const label = String(row.label);
    if (key === null) {
      if (nullIsMissing) {
        bad.push(`${label}: no value for (${columns.join(", ")})`);
      }
      continue;
    }
    const first = seen.get(key);
    if (first !== undefined) bad.push(`${label} repeats ${first}`);
    else seen.set(key, label);
  }
  return bad;
}

/** The name of one Drizzle table. */
function tableName(table: PgTable): string {
  return String(
    (table as unknown as Record<symbol, unknown>)[Symbol.for("drizzle:Name")],
  );
}

/** One row of the fixture, with the array that holds it. */
interface Labelled {
  /** The array name. */
  array: string;
  /** The row. */
  row: Row;
}

/** Every fixture row, indexed by label. */
function byLabel(): Map<string, Labelled> {
  const index = new Map<string, Labelled>();
  for (const binding of BINDINGS) {
    for (const row of rowsOf(binding)) {
      index.set(String(row.label), { array: binding.array, row });
    }
  }
  return index;
}

/** Tells whether two day ranges overlap, with both ends included. */
function overlaps(a: Row, b: Row): boolean {
  const aStart = String(a.starts_on);
  const bStart = String(b.starts_on);
  const aEnd = isNull(a.ends_on) ? "9999-12-31" : String(a.ends_on);
  const bEnd = isNull(b.ends_on) ? "9999-12-31" : String(b.ends_on);
  return aStart <= bEnd && bStart <= aEnd;
}

/** The live row of ACC-7. */
function isLive(row: Row): boolean {
  return isNull(row.revoked_at);
}

/** REL-3: two live licences of one school and subject with overlapping days. */
function licenceOverlapPairs(rows: Row[]): [Row, Row][] {
  const pairs: [Row, Row][] = [];
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      const a = rows[i];
      const b = rows[j];
      if (String(a.status ?? "active") === "cancelled") continue;
      if (String(b.status ?? "active") === "cancelled") continue;
      if (a.school_id !== b.school_id || a.subject !== b.subject) continue;
      if (overlaps(a, b)) pairs.push([a, b]);
    }
  }
  return pairs;
}

/** REL-5, X1: two live rows of one person, school, program key and role. */
function x1Pairs(rows: Row[]): [Row, Row][] {
  const pairs: [Row, Row][] = [];
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      const a = rows[i];
      const b = rows[j];
      if (!isLive(a) || !isLive(b)) continue;
      if (a.person_id !== b.person_id || a.school_id !== b.school_id) continue;
      if (String(a.program ?? "*") !== String(b.program ?? "*")) continue;
      if (a.role !== b.role) continue;
      if (overlaps(a, b)) pairs.push([a, b]);
    }
  }
  return pairs;
}

/** REL-6, X2: two live STUDENT rows of one person in different schools. */
function x2Pairs(rows: Row[]): [Row, Row][] {
  const pairs: [Row, Row][] = [];
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      const a = rows[i];
      const b = rows[j];
      if (!isLive(a) || !isLive(b)) continue;
      if (a.role !== "STUDENT" || b.role !== "STUDENT") continue;
      if (a.person_id !== b.person_id || a.school_id === b.school_id) continue;
      if (overlaps(a, b)) pairs.push([a, b]);
    }
  }
  return pairs;
}

/** REL-6, X3: a live STUDENT row beside a live staff row of one person. */
function x3Pairs(rows: Row[]): [Row, Row][] {
  const pairs: [Row, Row][] = [];
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      const a = rows[i];
      const b = rows[j];
      if (!isLive(a) || !isLive(b)) continue;
      if (a.person_id !== b.person_id) continue;
      if ((a.role === "STUDENT") === (b.role === "STUDENT")) continue;
      if (overlaps(a, b)) pairs.push([a, b]);
    }
  }
  return pairs;
}

/** The bindings by Drizzle table name. */
const BINDING_BY_TABLE = new Map<string, Binding>(
  BINDINGS.map((binding) => [tableName(binding.table), binding]),
);

describe("the fixture loader against the directory table configs", () => {
  it("binds every directory table or names the reason", () => {
    const bound = new Set(BINDINGS.map((binding) => tableName(binding.table)));
    const missing: string[] = [];
    for (const value of Object.values(schema)) {
      const candidate = value as unknown as Record<symbol, unknown>;
      if (!candidate?.[Symbol.for("drizzle:IsDrizzleTable")]) continue;
      const name = tableName(value as PgTable);
      if (!bound.has(name) && UNBOUND_TABLES[name] === undefined) {
        missing.push(name);
      }
    }
    expect(missing, missing.join("\n")).toEqual([]);
  });

  it("derives a primary key for every bound table", () => {
    const missing = BINDINGS.filter(
      (binding) => primaryKeyColumns(binding).length === 0,
    ).map((binding) => binding.array);
    expect(missing, missing.join("\n")).toEqual([]);
  });

  it("keeps every primary key unique on the good path", () => {
    const failures: string[] = [];
    for (const binding of BINDINGS) {
      const columns = primaryKeyColumns(binding);
      const rows = goodRowsOf(binding);
      failures.push(
        ...repeatedKeys(rows, columns, (row) => {
          const values = columns.map((column) => read(row, column, binding));
          if (values.some(isNull)) return null;
          return JSON.stringify(values);
        }, true).map((failure) => `${binding.array}/${failure}`),
      );
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("keeps every unique key unique on the good path", () => {
    const plans = uniquePlans();
    const declared = BINDINGS.flatMap((binding) =>
      getTableConfig(binding.table).indexes.filter(
        (index) => index.config.unique,
      ),
    );
    expect(plans.length + Object.keys(NOT_EVALUABLE_UNIQUE).length).toBe(
      declared.length,
    );
    const failures: string[] = [];
    for (const plan of plans) {
      const binding = BINDINGS.find((entry) => entry.array === plan.array);
      if (binding === undefined) continue;
      failures.push(
        ...repeatedKeys(goodRowsOf(binding), [], plan.key, false).map(
          (failure) => `${plan.array}/${plan.name} (${plan.rule}): ${failure}`,
        ),
      );
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("resolves every foreign key and the map target", () => {
    const failures: string[] = [];
    for (const binding of BINDINGS) {
      for (const foreignKey of getTableConfig(binding.table).foreignKeys) {
        const reference = foreignKey.reference();
        const targetName = tableName(reference.foreignTable as PgTable);
        const target = BINDING_BY_TABLE.get(targetName);
        if (target === undefined) {
          failures.push(
            `${binding.array}: no fixture array for ${targetName}`,
          );
          continue;
        }
        const targetKeys = new Set(
          rowsOf(target).map((row) =>
            JSON.stringify(
              reference.foreignColumns.map((column) =>
                read(row, column.name, target),
              ),
            ),
          ),
        );
        for (const row of rowsOf(binding)) {
          const values = reference.columns.map((column) =>
            read(row, column.name, binding),
          );
          if (values.some(isNull)) continue;
          const key = JSON.stringify(values);
          if (!targetKeys.has(key)) {
            failures.push(
              `${binding.array}/${String(row.label)} -> ${targetName}: ${key} is missing`,
            );
          }
        }
      }
    }
    const maps = fixture.program_id_map as Row[] | undefined;
    const peopleIds = new Set(
      (fixture.people as Row[]).map((row) => String(row.id)),
    );
    const schoolIds = new Set(
      (fixture.schools as Row[]).map((row) => String(row.id)),
    );
    const classIds = new Set(
      (fixture.classes as Row[]).map((row) => String(row.id)),
    );
    for (const row of maps ?? []) {
      const target =
        row.kind === "person"
          ? peopleIds
          : row.kind === "school"
            ? schoolIds
            : classIds;
      if (!target.has(String(row.directory_id))) {
        failures.push(
          `program_id_map/${String(row.label)}: ${String(row.directory_id)} is not a ${String(row.kind)}`,
        );
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("holds every declared check on the good path", () => {
    const failures: string[] = [];
    for (const binding of BINDINGS) {
      const checks = getTableConfig(binding.table).checks;
      for (const row of goodRowsOf(binding)) {
        for (const check of checks) {
          const rule = CHECK_RULES[check.name];
          if (rule === undefined) {
            failures.push(`${binding.array}: ${check.name} has no rule`);
            continue;
          }
          const message = rule.evaluate((column) =>
            read(row, column, binding),
          );
          if (message !== null) {
            failures.push(
              `${binding.array}/${String(row.label)} ${check.name} (${rule.rule}): ${message}`,
            );
          }
        }
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("gives every declared check an explicit rule id", () => {
    const declared = BINDINGS.flatMap((binding) =>
      getTableConfig(binding.table).checks.map((check) => check.name),
    );
    const missing = declared.filter(
      (name) => CHECK_RULES[name] === undefined,
    );
    expect(missing, missing.join("\n")).toEqual([]);
  });

  it("keeps names, usernames and e-mails out of the audit rows", () => {
    const forbidden = new Set<string>();
    for (const row of (fixture.people as Row[]) ?? []) {
      for (const column of ["username", "display_username", "name", "email"]) {
        const value = row[column];
        if (typeof value === "string") forbidden.add(value.toLowerCase());
      }
    }
    for (const row of (fixture.username_claims as Row[]) ?? []) {
      if (typeof row.canonical === "string") {
        forbidden.add(row.canonical.toLowerCase());
      }
    }
    for (const row of (fixture.schools as Row[]) ?? []) {
      if (typeof row.name === "string") forbidden.add(row.name.toLowerCase());
    }
    const forbiddenKeys = ["username", "canonical", "email", "display_username"];
    const failures: string[] = [];
    const walk = (value: unknown, path: string): void => {
      if (typeof value === "string") {
        const lower = value.toLowerCase();
        if (forbidden.has(lower) || lower.includes("@")) {
          failures.push(`${path}: holds a name or an address`);
        }
        return;
      }
      if (value === null || typeof value !== "object") return;
      for (const [key, inner] of Object.entries(value as Row)) {
        const lowerKey = key.toLowerCase();
        if (
          forbiddenKeys.includes(lowerKey) ||
          lowerKey.includes("username") ||
          lowerKey === "name"
        ) {
          failures.push(`${path}.${key}: names a forbidden field`);
        }
        walk(inner, `${path}.${key}`);
      }
    };
    for (const row of (fixture.audit_events as Row[]) ?? []) {
      walk(row, `audit_events/${String(row.label)}`);
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("breaks exactly the named rule in each scenario-only scenario", () => {
    const index = byLabel();
    const cases = [
      { scenario: "sc_40_licence_dates_overlap", broken: ["REL-3"] },
      { scenario: "sc_41_membership_dates_overlap", broken: ["REL-5"] },
      { scenario: "sc_42_student_two_schools", broken: ["REL-6, X2"] },
      { scenario: "sc_43_student_and_staff_role", broken: ["REL-6, X3"] },
    ];
    const scenarios = (fixture.scenarios as Row[]) ?? [];
    const failures: string[] = [];
    for (const entry of cases) {
      const scenario = scenarios.find((item) => item.id === entry.scenario);
      if (scenario === undefined) {
        failures.push(`${entry.scenario}: no scenario`);
        continue;
      }
      if (scenario.scenario_only !== true) {
        failures.push(`${entry.scenario}: has no scenario_only flag`);
      }
      const records = (scenario.records as string[] | undefined) ?? [];
      const rows = records
        .map((label) => index.get(label))
        .filter((item): item is Labelled => item !== undefined);
      const licences = rows
        .filter((item) => item.array === "licences")
        .map((item) => item.row);
      const memberships = rows
        .filter((item) => item.array === "memberships")
        .map((item) => item.row);
      const broken: string[] = [];
      if (licenceOverlapPairs(licences).length > 0) broken.push("REL-3");
      if (x1Pairs(memberships).length > 0) broken.push("REL-5");
      if (x2Pairs(memberships).length > 0) broken.push("REL-6, X2");
      if (x3Pairs(memberships).length > 0) broken.push("REL-6, X3");
      if (JSON.stringify(broken) !== JSON.stringify(entry.broken)) {
        failures.push(
          `${entry.scenario}: broke ${JSON.stringify(broken)}, expected ${JSON.stringify(entry.broken)}`,
        );
      }
      for (const label of records) {
        if (!scenarioOnly.has(label)) {
          failures.push(`${entry.scenario}: ${label} is not scenario-only`);
        }
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("keeps the exclusion rules off the good path", () => {
    const licences = BINDINGS.find((binding) => binding.array === "licences");
    const memberships = BINDINGS.find(
      (binding) => binding.array === "memberships",
    );
    expect(licences).toBeDefined();
    expect(memberships).toBeDefined();
    if (licences === undefined || memberships === undefined) return;
    expect(licenceOverlapPairs(goodRowsOf(licences)), "REL-3").toEqual([]);
    expect(x1Pairs(goodRowsOf(memberships)), "REL-5").toEqual([]);
    expect(x2Pairs(goodRowsOf(memberships)), "REL-6 X2").toEqual([]);
    expect(x3Pairs(goodRowsOf(memberships)), "REL-6 X3").toEqual([]);
  });

  it("keeps the scenario-only licences out of the default school read", () => {
    const licences = BINDINGS.find((binding) => binding.array === "licences");
    expect(licences).toBeDefined();
    if (licences === undefined) return;
    const defaults = goodRowsOf(licences).filter(
      (row) => String(row.school_id) === SCHOOL_A,
    );
    expect(defaults.length).toBeGreaterThan(0);
    for (const row of defaults) {
      expect(scenarioOnly.has(String(row.label))).toBe(false);
    }
    expect(defaults.map((row) => row.label)).not.toContain(
      "fx-lic-a-math-t1-first",
    );
    expect(defaults.map((row) => row.label)).not.toContain(
      "fx-lic-a-math-t1b-second",
    );
  });
});
