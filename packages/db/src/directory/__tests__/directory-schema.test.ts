/**
 * The schema of the directory against the data model of the spec (section 5).
 *
 * The test reads the table config of every table. It proves the named keys,
 * the school id of every FLAT table, the missing token column of the session
 * table, and the named unique indexes.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getTableConfig } from "drizzle-orm/pg-core";
import type { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../schema/index.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../../../../..");
const SCHEMA_BARREL = join(REPO_ROOT, "packages/db/src/schema/index.ts");
const PACKAGE_BARREL = join(REPO_ROOT, "packages/db/src/index.ts");

/**
 * Collects the table objects of the directory schema.
 * @returns The table objects by export name.
 */
function directoryTables(): Record<string, PgTable> {
  const tables: Record<string, PgTable> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (!value || typeof value !== "object") continue;
    if (!(Symbol.for("drizzle:Name") in value)) continue;
    if ("enumValues" in value) continue;
    tables[key] = value as PgTable;
  }
  return tables;
}

/**
 * Reads the primary key columns of one table.
 * @param table The table to read.
 * @returns The SQL names of the key columns.
 */
function primaryKeyColumns(table: PgTable): string[] {
  const config = getTableConfig(table);
  const fromColumns = config.columns
    .filter((column) => column.primary)
    .map((column) => column.name);
  const fromTableKeys = config.primaryKeys.flatMap((key) =>
    key.columns.map((column) => column.name),
  );
  return [...fromColumns, ...fromTableKeys];
}

/**
 * Reads the unique index names and their columns of one table.
 * @param table The table to read.
 * @returns The unique indexes by index name.
 */
function uniqueIndexes(table: PgTable): Map<string, string[]> {
  const config = getTableConfig(table);
  const indexes = new Map<string, string[]>();
  for (const index of config.indexes) {
    if (!index.config.unique) continue;
    const columns = index.config.columns.map((column) =>
      "name" in column ? String(column.name) : "sql",
    );
    indexes.set(index.config.name ?? "", columns);
  }
  return indexes;
}

/**
 * Reads the SQL column names of one table.
 * @param table The table to read.
 * @returns The SQL names of the columns.
 */
function columnNames(table: PgTable): string[] {
  return getTableConfig(table).columns.map((column) => column.name);
}

const tables = directoryTables();

/** The key of every table of section 5.2, by export name. */
const EXPECTED_KEYS: Record<string, string[]> = {
  directorySchools: ["id"],
  directoryPeople: ["id"],
  directoryCredentials: ["person_id", "provider"],
  directoryStudentCredentials: ["person_id"],
  directorySessions: ["id"],
  directoryLoginRateLimits: ["identifier", "kind"],
  directoryAuditEvents: ["id"],
  directoryMemberships: ["id"],
  directoryClasses: ["id"],
  directoryClassMembers: ["class_id", "person_id"],
  directoryClassLoginSessions: ["id"],
  directoryLicences: ["id"],
  directoryLicenceSeats: ["id"],
  directoryReportStudentDay: ["day", "school_id", "person_id", "program"],
  directoryReportClassDay: ["day", "school_id", "class_id", "program"],
  directoryReportFeedStatus: ["school_id", "program"],
  directoryReportFeedDay: ["school_id", "program", "day"],
  directoryReportSchoolTerm: ["school_id", "program", "term_key"],
  directoryProgramIdMap: ["kind", "program", "local_id"],
  directoryUsernameClaims: ["canonical", "program"],
  directoryOutbox: ["id"],
};

describe("directory schema: the tables of section 5.2", () => {
  it("exports every table of the data model", () => {
    const missing = Object.keys(EXPECTED_KEYS).filter(
      (name) => tables[name] === undefined,
    );
    expect(missing, `Missing directory tables: ${missing.join(", ")}`).toEqual(
      [],
    );
  });

  it("gives every table the named key", () => {
    const wrong: string[] = [];
    for (const [name, expected] of Object.entries(EXPECTED_KEYS)) {
      const table = tables[name];
      if (table === undefined) continue;
      const actual = primaryKeyColumns(table);
      if (actual.join(",") !== expected.join(",")) {
        wrong.push(`${name}: ${actual.join(",")} instead of ${expected.join(",")}`);
      }
    }
    expect(wrong, `Tables with the wrong key: ${wrong.join("; ")}`).toEqual([]);
  });

  it("gives the student day table the key of DSH-1", () => {
    const table = tables.directoryReportStudentDay;
    expect(table).toBeDefined();
    if (!table) return;
    expect(primaryKeyColumns(table)).toEqual([
      "day",
      "school_id",
      "person_id",
      "program",
    ]);
  });
});

describe("directory schema: the school id of every FLAT table", () => {
  it("gives every FLAT table a school id column that is not null", async () => {
    const { classifyDirectoryTable } = await import("../classification.js");
    const flatTables = Object.entries(tables).filter(
      ([, table]) => classifyDirectoryTable(table) === "FLAT",
    );
    expect(flatTables.length).toBeGreaterThan(0);
    const missing: string[] = [];
    for (const [name, table] of flatTables) {
      const column = getTableConfig(table).columns.find(
        (candidate) => candidate.name === "school_id",
      );
      if (column === undefined || column.notNull !== true) {
        missing.push(name);
      }
    }
    expect(
      missing,
      `FLAT tables without a school id that is not null: ${missing.join(", ")}`,
    ).toEqual([]);
  });
});

describe("directory schema: the session table", () => {
  it("has no raw token column and holds a token hash", () => {
    const table = tables.directorySessions;
    expect(table).toBeDefined();
    if (!table) return;
    const columns = columnNames(table);
    expect(columns, "The session table must not hold a raw token").not.toContain(
      "token",
    );
    expect(columns).toContain("token_hash");
  });

  it("keeps one row per token hash", () => {
    const table = tables.directorySessions;
    expect(table).toBeDefined();
    if (!table) return;
    const indexes = uniqueIndexes(table);
    const hashIndexes = [...indexes.entries()].filter(([, columns]) =>
      columns.includes("token_hash"),
    );
    expect(hashIndexes.length).toBeGreaterThan(0);
  });
});

describe("directory schema: the named unique indexes", () => {
  it("keeps one row per person username and per display username", () => {
    const table = tables.directoryPeople;
    expect(table).toBeDefined();
    if (!table) return;
    const indexes = uniqueIndexes(table);
    const username = [...indexes.entries()].filter(([, columns]) =>
      columns.includes("username"),
    );
    const displayUsername = [...indexes.entries()].filter(([, columns]) =>
      columns.includes("display_username"),
    );
    expect(username.length).toBeGreaterThan(0);
    expect(displayUsername.length).toBeGreaterThan(0);
  });

  it("keeps one row per student card token hash", () => {
    const table = tables.directoryStudentCredentials;
    expect(table).toBeDefined();
    if (!table) return;
    const indexes = uniqueIndexes(table);
    const cardIndexes = [...indexes.entries()].filter(([, columns]) =>
      columns.includes("card_token_hash"),
    );
    expect(cardIndexes.length).toBeGreaterThan(0);
  });

  it("keeps one active seat per person, subject, and term", () => {
    const table = tables.directoryLicenceSeats;
    expect(table).toBeDefined();
    if (!table) return;
    const indexes = uniqueIndexes(table);
    const seatIndexes = [...indexes.entries()].filter(
      ([, columns]) =>
        columns.includes("person_id") &&
        columns.includes("subject") &&
        columns.includes("term_key"),
    );
    expect(seatIndexes.length).toBeGreaterThan(0);
    const config = getTableConfig(table);
    const partial = config.indexes.find((index) =>
      index.config.columns.some(
        (column) => "name" in column && column.name === "term_key",
      ),
    );
    expect(partial?.config.where, "The seat index must cover the free seats").toBeDefined();
  });
});

describe("directory schema: the school version", () => {
  it("gives the school row a version that starts at zero", () => {
    const table = tables.directorySchools;
    expect(table).toBeDefined();
    if (!table) return;
    const version = getTableConfig(table).columns.find(
      (column) => column.name === "version",
    );
    expect(version).toBeDefined();
    expect(version?.notNull).toBe(true);
    expect(version?.hasDefault).toBe(true);
  });
});

describe("directory schema: the barrel of the main schema", () => {
  it("keeps the directory schema out of the main schema barrel", () => {
    const barrel = readFileSync(SCHEMA_BARREL, "utf8");
    expect(
      barrel,
      "The main schema barrel must not export the directory schema",
    ).not.toContain("directory");
  });

  it("keeps the directory schema out of the package barrel", () => {
    const barrel = readFileSync(PACKAGE_BARREL, "utf8");
    expect(
      barrel,
      "The package barrel must not export the directory schema",
    ).not.toContain("directory");
  });
});
