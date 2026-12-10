/**
 * The database rules of the directory schema against section 5.2, section 7,
 * section 8 and SES-14.
 *
 * The test reads the Drizzle table config and the schema source. It proves the
 * named checks, the composite foreign key, the partial unique indexes and the
 * exclusion SQL that Drizzle cannot express. No database runs here, so a
 * comment test reads the SQL text that the track 3 migration carries.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getTableConfig } from "drizzle-orm/pg-core";
import type { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../schema/index.js";

const HERE = dirname(fileURLToPath(import.meta.url));

/**
 * Reads the SQL text of one check.
 * @param check The check config of one table.
 * @returns The SQL text of the check.
 */
function checkSql(check: { value: unknown }): string {
  const chunks = (check.value as { queryChunks?: unknown[] }).queryChunks ?? [];
  return chunks
    .map((chunk) => {
      if (typeof chunk === "string") return chunk;
      const value = (chunk as { value?: unknown }).value;
      if (Array.isArray(value)) return value.join("");
      const name = (chunk as { name?: unknown }).name;
      if (typeof name === "string") return name;
      return "";
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Reads the SQL of one table check by name.
 * @param table The table to read.
 * @param name The name of the check.
 * @returns The SQL text of the check.
 * @throws When the table has no check with that name.
 */
function namedCheck(table: PgTable, name: string): string {
  const check = getTableConfig(table).checks.find((entry) => entry.name === name);
  if (check === undefined) throw new Error(`Missing check ${name}`);
  return checkSql(check);
}

/**
 * Reads the columns of a named unique index.
 * @param table The table to read.
 * @param name The name of the index.
 * @returns The SQL names of the index columns, or undefined.
 */
function uniqueIndexColumns(
  table: PgTable,
  name: string,
): string[] | undefined {
  const index = getTableConfig(table).indexes.find(
    (entry) => entry.config.name === name,
  );
  if (index === undefined) return undefined;
  return index.config.columns.map((column) =>
    "name" in column ? String(column.name) : "sql",
  );
}

/**
 * Reads the source text of one schema file.
 * @param file The file name inside the directory schema folder.
 * @returns The source text of the file.
 */
function schemaSource(file: string): string {
  return readFileSync(join(HERE, "..", "schema", file), "utf8");
}

describe("REL-1: a seat matches its licence", () => {
  it("links school, licence, subject and term in one composite key", () => {
    const foreignKeys = getTableConfig(schema.directoryLicenceSeats).foreignKeys;
    const composite = foreignKeys.find(
      (key) => key.reference().name === "directory_licence_seats_licence_fk",
    );
    expect(composite, "The seat needs the composite licence key").toBeDefined();
    if (composite === undefined) return;
    const reference = composite.reference();
    expect(reference.columns.map((column) => column.name)).toEqual([
      "licence_id",
      "school_id",
      "subject",
      "term_key",
    ]);
    expect(reference.foreignColumns.map((column) => column.name)).toEqual([
      "id",
      "school_id",
      "subject",
      "term_key",
    ]);
    expect(composite.onDelete).toBe("cascade");
  });

  it("gives the licence a unique target for the composite key", () => {
    expect(
      uniqueIndexColumns(
        schema.directoryLicences,
        "directory_licences_id_school_subject_term_unique",
      ),
    ).toEqual(["id", "school_id", "subject", "term_key"]);
  });
});

describe("REL-3: the licence term is unique and does not overlap", () => {
  it("keeps one licence row per school, subject and term", () => {
    expect(
      uniqueIndexColumns(
        schema.directoryLicences,
        "directory_licences_school_subject_term_unique",
      ),
    ).toEqual(["school_id", "subject", "term_key"]);
  });

  it("leaves a cancelled licence out of the unique rule", () => {
    const index = getTableConfig(schema.directoryLicences).indexes.find(
      (entry) => entry.config.name === "directory_licences_school_subject_term_unique",
    );
    expect(index?.config.where).toBeDefined();
  });

  it("holds the no-overlap SQL with both ends included for track 3", () => {
    const source = schemaSource("licences.ts");
    expect(source).toContain("licences_term_no_overlap");
    expect(source).toContain("daterange(starts_on, ends_on, '[]')");
    expect(source).toContain("status <> 'cancelled'");
  });
});

describe("REL-5 and REL-6: membership overlap", () => {
  it("holds the live-row exclusion SQL for track 3", () => {
    const source = schemaSource("memberships.ts");
    expect(source).toContain("memberships_live_no_overlap");
    expect(source).toContain("COALESCE(program::text, '*')");
    expect(source).toContain("memberships_student_one_school");
    expect(source).toContain("daterange(starts_on, ends_on, '[]')");
    expect(source).toContain("btree_gist");
  });
});

describe("ACC-7: membership and licence date bounds", () => {
  it("accepts a membership whose end day equals its start day", () => {
    const sql = namedCheck(
      schema.directoryMemberships,
      "directory_memberships_date_bounds_check",
    );
    expect(sql).toContain("ends_on is null or ends_on >= starts_on");
  });

  it("accepts a licence whose end day equals its start day", () => {
    const sql = namedCheck(
      schema.directoryLicences,
      "directory_licences_date_bounds_check",
    );
    expect(sql).toContain("ends_on >= starts_on");
  });
});

describe("SEAT-1 and SEAT-4: seat rules", () => {
  it("keeps one free seat per person, subject and term", () => {
    expect(
      uniqueIndexColumns(
        schema.directoryLicenceSeats,
        "directory_licence_seats_active_unique",
      ),
    ).toEqual(["person_id", "subject", "term_key"]);
    const index = getTableConfig(schema.directoryLicenceSeats).indexes.find(
      (entry) => entry.config.name === "directory_licence_seats_active_unique",
    );
    expect(index?.config.where, "The seat index covers the free seats").toBeDefined();
  });

  it("accepts a release that equals its assignment time", () => {
    const sql = namedCheck(
      schema.directoryLicenceSeats,
      "directory_licence_seats_release_bounds_check",
    );
    expect(sql).toContain("released_at is null or released_at >= assigned_at");
  });
});

describe("CLS-1: every class has one owner", () => {
  it("makes the teacher id not null", () => {
    const column = getTableConfig(schema.directoryClasses).columns.find(
      (entry) => entry.name === "teacher_id",
    );
    expect(column?.notNull).toBe(true);
  });
});

describe("SES-14: the scope of a code_only session", () => {
  it("requires the class, the class login and the program", () => {
    const sql = namedCheck(
      schema.directorySessions,
      "sessions_code_only_scope_check",
    );
    expect(sql).toContain("code_only");
    expect(sql).toContain("class_id is not null");
    expect(sql).toContain("class_login_session_id is not null");
    expect(sql).toContain("origin_program is not null");
  });

  it("gives the session the active school and class columns", () => {
    const columns = getTableConfig(schema.directorySessions).columns.map(
      (entry) => entry.name,
    );
    expect(columns).toContain("active_school_id");
    expect(columns).toContain("class_id");
    expect(columns).toContain("class_login_session_id");
    expect(columns).not.toContain("token");
  });
});

describe("DSH-1 and DSH-12: the student day fact", () => {
  it("holds the term key of PRV-4", () => {
    const column = getTableConfig(schema.directoryReportStudentDay).columns.find(
      (entry) => entry.name === "term_key",
    );
    expect(column?.notNull).toBe(true);
  });

  it("writes a row only for a day with one event or more", () => {
    const sql = namedCheck(
      schema.directoryReportStudentDay,
      "report_student_day_events_check",
    );
    expect(sql).toContain("events >= 1");
  });
});

describe("USR-1 and STG-2: the new tables", () => {
  it("keeps exactly one owner on a username claim", () => {
    const sql = namedCheck(
      schema.directoryUsernameClaims,
      "username_claims_one_owner_check",
    );
    expect(sql).toContain("person_id is null");
    expect(sql).toContain("local_id is null");
  });

  it("never counts a negative outbox attempt", () => {
    const sql = namedCheck(
      schema.directoryOutbox,
      "directory_outbox_attempts_check",
    );
    expect(sql).toContain("attempts >= 0");
  });
});
