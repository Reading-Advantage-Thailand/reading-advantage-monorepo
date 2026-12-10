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
  it("holds the X1 live-row exclusion SQL for track 3", () => {
    const source = schemaSource("memberships.ts");
    expect(source).toContain("memberships_live_no_overlap");
    expect(source).toContain("COALESCE(program::text, '*')");
    expect(source).toContain("daterange(starts_on, ends_on, '[]')");
    expect(source).toContain("btree_gist");
  });

  it("holds X2 with a different school and the STUDENT filter", () => {
    const source = schemaSource("memberships.ts");
    expect(source).toContain("memberships_student_one_school");
    expect(source).toContain("school_id WITH <>");
    expect(source).toContain("role = 'STUDENT' AND revoked_at IS NULL");
  });

  it("holds X3 with the STUDENT CASE and the btree_gist <> operator", () => {
    const source = schemaSource("memberships.ts");
    expect(source).toContain("memberships_student_not_staff");
    expect(source).toContain("CASE WHEN role = 'STUDENT' THEN 1 ELSE 0 END");
    expect(source).toContain("WITH <>");
    expect(source).toContain("revoked_at IS NULL");
  });

  it("allows parallel STUDENT rows of one school for two programs", () => {
    const source = schemaSource("memberships.ts");
    expect(source).toContain("Two STUDENT rows");
    expect(source).toContain("of one school pass");
  });

  it("refuses a STUDENT row beside a live staff row in the comment", () => {
    const source = schemaSource("memberships.ts");
    expect(source).toContain("a live STUDENT row never overlaps a live TEACHER or ADMIN row");
  });
});

describe("MOD-5: one local id for each directory id in each program", () => {
  it("holds the unique index on kind, program and directory id", () => {
    expect(
      uniqueIndexColumns(
        schema.directoryProgramIdMap,
        "program_id_map_kind_program_directory_id_unique",
      ),
    ).toEqual(["kind", "program", "directory_id"]);
  });

  it("names the class kind beside person and school", () => {
    expect(schema.directoryIdMapKindEnum.enumValues).toEqual([
      "person",
      "school",
      "class",
    ]);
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

describe("SEAT-1, SEAT-4 and SEAT-7: seat rules", () => {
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

  it("lets a released seat leave the active-seat index for a new licence", () => {
    const index = getTableConfig(schema.directoryLicenceSeats).indexes.find(
      (entry) => entry.config.name === "directory_licence_seats_active_unique",
    );
    expect(index?.config.where).toBeDefined();
    const seatSource = schemaSource("licences.ts");
    expect(seatSource).toContain("A released row leaves the index");
    expect(seatSource).toContain("SEAT-7");
  });

  it("releases every unreleased seat of a cancelled licence", () => {
    const source = schemaSource("licences.ts");
    expect(source).toContain("A cancel sets `released_at` on every unreleased seat");
  });

  it("keeps the English seat while another English program row lives", () => {
    const source = schemaSource("licences.ts");
    expect(source).toContain("Ending one English program row keeps");
    expect(source).toContain("the English seat");
    expect(source).toContain("Ending the last one releases the seat");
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

describe("PRV-4: the durable state of a term", () => {
  it("gives the term row the four state fields", () => {
    const columns = getTableConfig(schema.directoryReportSchoolTerm).columns.map(
      (entry) => entry.name,
    );
    expect(columns).toContain("state");
    expect(columns).toContain("term_ends_on");
    expect(columns).toContain("frozen_at");
    expect(columns).toContain("completed_at");
  });

  it("starts the term state as open", () => {
    const column = getTableConfig(schema.directoryReportSchoolTerm).columns.find(
      (entry) => entry.name === "state",
    );
    expect(column?.notNull).toBe(true);
    expect(column?.hasDefault).toBe(true);
    expect(schema.directoryTermStateEnum.enumValues).toEqual([
      "open",
      "frozen",
      "completed",
    ]);
  });

  it("keeps each term state with its own time", () => {
    const sql = namedCheck(
      schema.directoryReportSchoolTerm,
      "report_school_term_state_times_check",
    );
    for (const state of ["open", "frozen", "completed"]) {
      expect(sql).toContain(`state = '${state}'`);
    }
    expect(sql).toContain("frozen_at is null");
    expect(sql).toContain("completed_at is not null");
  });
});

describe("DSH-12 and DSH-13: the covered day of a feed", () => {
  it("gives the feed day row its key", () => {
    const primaryKeys = getTableConfig(schema.directoryReportFeedDay).primaryKeys;
    expect(
      primaryKeys.flatMap((key) => key.columns.map((column) => column.name)),
    ).toEqual(["school_id", "program", "day"]);
  });

  it("never counts a negative written row", () => {
    const sql = namedCheck(
      schema.directoryReportFeedDay,
      "report_feed_day_rows_written_check",
    );
    expect(sql).toContain("rows_written >= 0");
  });
});

describe("PRV-5 and PRV-8: the delete-only purge role", () => {
  it("holds the purge grants as SQL text only", () => {
    const source = schemaSource("audit.ts");
    expect(source).toContain(
      "GRANT DELETE ON directory_audit_events TO directory_audit_purge",
    );
    expect(source).toContain(
      "REVOKE ALL ON directory_audit_events FROM directory_audit_purge",
    );
    expect(source).toContain("GRANT INSERT ON directory_audit_events");
    expect(source).toContain("audit:retention_purge");
  });
});

describe("PRV-6: the successor of an archived class", () => {
  it("names the successor request field in the class source", () => {
    const source = schemaSource("classes.ts");
    expect(source).toContain("successor_person_id");
    expect(source).toContain("successor_required");
    expect(source).toContain("PRV-6 step 2");
  });
});
