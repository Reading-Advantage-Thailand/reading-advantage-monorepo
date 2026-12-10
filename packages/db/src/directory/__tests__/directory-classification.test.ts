/**
 * The tenant class of every directory table (MOD-3).
 *
 * The test reads the table config of the directory schema. It fails when a
 * table has no class in `packages/db/src/directory/classification.ts`, and
 * it fails when a FLAT table has no school id that is not null.
 */
import { getTableConfig } from "drizzle-orm/pg-core";
import type { PgTable } from "drizzle-orm/pg-core";
import { pgTable, text } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import {
  classifyDirectoryTable,
  directoryTableClasses,
  type DirectoryTableClass,
} from "../classification.js";
import * as schema from "../schema/index.js";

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

const tables = directoryTables();

describe("MOD-3: the classification of every directory table", () => {
  it("classifies every table of the directory schema", () => {
    const unclassified: string[] = [];
    for (const [name, table] of Object.entries(tables)) {
      try {
        classifyDirectoryTable(table);
      } catch {
        unclassified.push(name);
      }
    }
    const count = unclassified.length;
    expect(
      count,
      `Unclassified directory table count: ${count}. ` +
        `Unclassified tables: ${unclassified.join(", ")}. ` +
        `Add them to packages/db/src/directory/classification.ts.`,
    ).toBe(0);
  });

  it("covers both classes", () => {
    const counts: Record<DirectoryTableClass, number> = { FLAT: 0, EXEMPT: 0 };
    for (const table of Object.values(tables)) {
      counts[classifyDirectoryTable(table)] += 1;
    }
    expect(counts.FLAT, "FLAT table count must be above zero").toBeGreaterThan(0);
    expect(counts.EXEMPT, "EXEMPT table count must be above zero").toBeGreaterThan(
      0,
    );
  });

  it("gives every FLAT table a school id that is not null", () => {
    const missing: string[] = [];
    for (const [name, table] of Object.entries(tables)) {
      if (classifyDirectoryTable(table) !== "FLAT") continue;
      const column = getTableConfig(table).columns.find(
        (candidate) => candidate.name === "school_id",
      );
      if (column === undefined || column.notNull !== true) missing.push(name);
    }
    const count = missing.length;
    expect(
      count,
      `FLAT tables without a school id that is not null: ${count}. ` +
        `Tables: ${missing.join(", ")}.`,
    ).toBe(0);
  });

  it("leaves the school table and the credential table outside the scope", () => {
    expect(classifyDirectoryTable(schema.directorySchools)).toBe("EXEMPT");
    expect(classifyDirectoryTable(schema.directoryCredentials)).toBe("EXEMPT");
    expect(classifyDirectoryTable(schema.directorySessions)).toBe("EXEMPT");
    expect(classifyDirectoryTable(schema.directoryPeople)).toBe("FLAT");
    expect(classifyDirectoryTable(schema.directoryLicenceSeats)).toBe("FLAT");
  });

  it("fails when a table has no class", () => {
    const unregistered = pgTable("directory_unregistered", {
      id: text("id").primaryKey(),
    });
    expect(() => classifyDirectoryTable(unregistered)).toThrow(
      /has no class in packages\/db\/src\/directory\/classification\.ts/,
    );
  });

  it("lists the class of every table", () => {
    const classes = directoryTableClasses();
    expect(classes.size).toBe(Object.keys(tables).length);
  });
});
