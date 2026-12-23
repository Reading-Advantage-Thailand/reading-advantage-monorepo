import { getTableName, type Table } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@reading-advantage/auth";
import { directoryTableClasses } from "@reading-advantage/db/directory/classification";
import {
  directoryLicences,
  directoryLicenceSeats,
} from "@reading-advantage/db/directory/schema";
import { checkAccess } from "../access.js";
import { listSchoolPersons } from "../school-persons.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  PGLITE_SCHOOL_B,
  PGLITE_SCHOOL_C,
  seedDirectorySchools,
  type DirectoryPglite,
  type RecordedStatement,
} from "./fixtures/directory-pglite.js";
import {
  licenceOfSchool,
  seedDirectoryStaff,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

const DAY = "2026-12-10";

/** Names of the FLAT directory tables (MOD-3). */
const FLAT_TABLES = new Set(
  [...directoryTableClasses().entries()]
    .filter(([, tableClass]) => tableClass === "FLAT")
    .map(([table]) => getTableName(table as Table)),
);

/** SQL words that can follow a table name and are not an alias. */
const NOT_AN_ALIAS = new Set([
  "on", "where", "left", "right", "inner", "cross", "join", "group", "order",
  "limit", "for", "using", "union", "offset",
]);

/** One `<ref>.school_id = $n` predicate of a statement. */
interface SchoolPredicate {
  /** The table name or the alias before `.school_id`. */
  ref: string;
  /** The 1-based number of the bound parameter. */
  param: number;
  /** The matched text, used to neutralise the predicate. */
  text: string;
}

/**
 * Lists the FLAT table references of one SQL statement with their alias.
 * @param sqlText The recorded SQL text.
 * @returns The table name and the name by which the statement refers to it.
 */
function flatReferencesOf(sqlText: string): Array<{ table: string; ref: string }> {
  return [...sqlText.matchAll(/\b(?:from|join)\s+"([a-z_]+)"(?:\s+(?:as\s+)?"?([a-z_]\w*)"?)?/gi)]
    .map((match) => ({
      table: match[1],
      ref: match[2] && !NOT_AN_ALIAS.has(match[2].toLowerCase()) ? match[2] : match[1],
    }))
    .filter((entry) => FLAT_TABLES.has(entry.table));
}

/**
 * Lists the `<ref>.school_id = $n` predicates of one SQL statement.
 * A projection such as `'school_id', m.school_id` is not a predicate.
 * @param sqlText The recorded SQL text.
 * @returns The predicates, each with its reference and parameter number.
 */
function schoolPredicatesOf(sqlText: string): SchoolPredicate[] {
  return [
    ...sqlText.matchAll(/(?:"([a-z_]+)"|\b([a-z_]\w*))\."?school_id"?\s*=\s*\$(\d+)/gi),
  ].map((match) => ({
    ref: match[1] ?? match[2],
    param: Number(match[3]),
    text: match[0],
  }));
}

/**
 * Checks the school scope of each FLAT table read in one SQL statement (A1, T-4).
 *
 * A table is scoped when the statement holds `<ref>.school_id = $n` and the
 * parameter `$n` holds the session school. The table `people` is checked by
 * the statement holding at least one scoped predicate: `people.school_id` is
 * the home school (ACC-2), so a cross-school staff member has no people
 * predicate and takes the scope from the membership predicate.
 * @param statement The recorded statement.
 * @param schoolId The school scope of the session.
 * @returns The FLAT tables read and the tables with no scoped predicate.
 */
function flatReadOf(
  statement: RecordedStatement,
  schoolId: string,
): { tables: string[]; unscoped: string[] } {
  const references = flatReferencesOf(statement.sql);
  const predicates = schoolPredicatesOf(statement.sql).filter(
    (predicate) => statement.params[predicate.param - 1] === schoolId,
  );
  const unscoped = references
    .filter((entry) =>
      entry.table === "people"
        ? predicates.length === 0
        : !predicates.some(
            (predicate) => predicate.ref === entry.ref || predicate.ref === entry.table,
          ),
    )
    .map((entry) => entry.table);
  return { tables: references.map((entry) => entry.table), unscoped };
}

/**
 * Replaces one `<ref>.school_id = $n` predicate with a test that keeps `$n` in use.
 * The copy of the query then holds no school filter on that reference.
 * @param sqlText The recorded SQL text.
 * @param predicate The predicate to neutralise.
 * @returns The SQL text without that school filter.
 */
function neutralise(sqlText: string, predicate: SchoolPredicate): string {
  return sqlText.replace(predicate.text, `($${predicate.param}::text is not null)`);
}

/**
 * Collects every `school_id` value inside the jsonb cells of one raw result row.
 * Scalar cells hold the person and the school and are not read.
 * @param row The row in array mode.
 * @returns The `school_id` values of the jsonb arrays.
 */
function jsonbSchoolIds(row: unknown[]): string[] {
  return row
    .filter(Array.isArray)
    .flatMap((cell) =>
      (cell as Array<Record<string, unknown>>).map((entry) => String(entry.school_id)),
    );
}

describe("directory tenant scope on PGlite (T-2, T-4, AC-15)", () => {
  let h: DirectoryPglite;
  let ids: { studentA: string; studentB: string; studentC: string };

  beforeAll(async () => {
    const passwordHash = await hashPassword("correct-horse-battery");
    h = await createDirectoryPglite();
    ids = await seedDirectorySchools(h.db, passwordHash);
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  it("T-2: checkAccess denies a person of school B in session school A with membership_missing and listSchoolPersons lists no person of school C", async () => {
    const crossSchool = await checkAccess({
      db: h.portDb,
      input: {
        person_id: ids.studentB,
        school_id: PGLITE_SCHOOL_A,
        program: "reading",
        evaluated_at: PGLITE_NOW.toISOString(),
      },
    });
    expect(crossSchool).toMatchObject({
      allowed: false,
      reason: "membership_missing",
      school_id: PGLITE_SCHOOL_A,
    });

    const inOwnSchool = await checkAccess({
      db: h.portDb,
      input: {
        person_id: ids.studentB,
        school_id: PGLITE_SCHOOL_B,
        program: "reading",
        evaluated_at: PGLITE_NOW.toISOString(),
      },
    });
    expect(inOwnSchool).toMatchObject({ allowed: true, role: "STUDENT" });

    const personsA = await listSchoolPersons({
      db: h.portDb,
      schoolId: PGLITE_SCHOOL_A,
      day: DAY,
    });
    expect(personsA.map((person) => person.id)).toEqual([ids.studentA]);
    expect(personsA.every((person) => person.school_id === PGLITE_SCHOOL_A)).toBe(true);

    const personsC = await listSchoolPersons({
      db: h.portDb,
      schoolId: PGLITE_SCHOOL_C,
      day: DAY,
    });
    expect(personsC.map((person) => person.id)).toEqual([ids.studentC]);
    expect(personsC.map((person) => person.id)).not.toContain(ids.studentA);
    expect(personsC.map((person) => person.id)).not.toContain(ids.studentB);
  });

  it("T-4: every read of a FLAT directory table carries the school_id of the session", async () => {
    h.clearStatements();
    await checkAccess({
      db: h.portDb,
      input: {
        person_id: ids.studentA,
        school_id: PGLITE_SCHOOL_A,
        program: "reading",
        evaluated_at: PGLITE_NOW.toISOString(),
      },
    });
    await listSchoolPersons({ db: h.portDb, schoolId: PGLITE_SCHOOL_A, day: DAY });

    const flatReads = h.statements
      .map((statement) => ({
        ...statement,
        parsed: flatReadOf(statement, PGLITE_SCHOOL_A),
      }))
      .filter((entry) => entry.parsed.tables.length > 0);

    const tablesRead = new Set(flatReads.flatMap((entry) => entry.parsed.tables));
    for (const required of ["memberships", "licences", "licence_seats", "people"]) {
      expect(tablesRead.has(required), required).toBe(true);
    }
    for (const entry of flatReads) {
      expect({ sql: entry.sql, unscoped: entry.parsed.unscoped }).toEqual({
        sql: entry.sql,
        unscoped: [],
      });
      expect(entry.params, entry.sql).toContain(PGLITE_SCHOOL_A);
      expect(entry.params, entry.sql).not.toContain(PGLITE_SCHOOL_B);
    }
  });
});

describe("the school filter of each FLAT read has teeth (A1, T-4, test-strategy 7.5)", () => {
  let h: DirectoryPglite;

  /** Runs one recorded statement again on the raw client, in array mode. */
  async function runRaw(sqlText: string, params: unknown[]): Promise<unknown[][]> {
    const result = await h.client.query(sqlText, params, { rowMode: "array" });
    return result.rows as unknown[][];
  }

  /** Runs `checkAccess` for the staff member of two schools and returns the recorded jsonb read. */
  async function recordedAccessRead(): Promise<RecordedStatement> {
    h.clearStatements();
    await checkAccess({
      db: h.portDb,
      input: {
        person_id: STAFF_IDS.teacherAB,
        school_id: PGLITE_SCHOOL_A,
        program: "reading",
        evaluated_at: PGLITE_NOW.toISOString(),
      },
    });
    const read = h.statements.find((statement) => /jsonb_agg/i.test(statement.sql));
    if (!read) throw new Error("checkAccess recorded no jsonb read");
    return { sql: read.sql, params: [...read.params] };
  }

  beforeAll(async () => {
    const passwordHash = await hashPassword("correct-horse-battery");
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    // A seat of the staff member in each school, so the seat read has rows to leak.
    // The active-seat key is (person, subject, term), so school B holds a science licence.
    const licenceA = await licenceOfSchool(h.db, PGLITE_SCHOOL_A);
    await h.db.insert(directoryLicenceSeats).values({
      schoolId: PGLITE_SCHOOL_A,
      licenceId: licenceA.id,
      personId: STAFF_IDS.teacherAB,
      subject: "english",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
    });
    const [scienceB] = await h.db
      .insert(directoryLicences)
      .values({
        schoolId: PGLITE_SCHOOL_B,
        subject: "science",
        termKey: "2026-T2",
        seatCount: 5,
        startsOn: "2026-07-01",
        endsOn: "2026-12-31",
        status: "active",
      })
      .returning({ id: directoryLicences.id });
    await h.db.insert(directoryLicenceSeats).values({
      schoolId: PGLITE_SCHOOL_B,
      licenceId: scienceB.id,
      personId: STAFF_IDS.teacherAB,
      subject: "science",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
    });
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  it("T-4: the rows that the access read returns for school A hold no row of school B, and each row kind is present", async () => {
    const read = await recordedAccessRead();
    const rows = await runRaw(read.sql, read.params);
    expect(rows).toHaveLength(1);
    const ids = jsonbSchoolIds(rows[0]);
    expect({ onlySchoolA: ids.every((id) => id === PGLITE_SCHOOL_A), count: ids.length }).toEqual({
      onlySchoolA: true,
      // The memberships (1), the licences (1) and the seats (1) of school A.
      count: 3,
    });
  });

  it("T-4: removing the school filter of the memberships, the licences or the seats read leaks a row of school B into the result", async () => {
    const read = await recordedAccessRead();
    const references = flatReferencesOf(read.sql);
    const scoped = schoolPredicatesOf(read.sql).filter(
      (predicate) => read.params[predicate.param - 1] === PGLITE_SCHOOL_A,
    );
    const subqueryTables = ["memberships", "licences", "licence_seats"];
    const leaks: Record<string, string[]> = {};
    for (const table of subqueryTables) {
      const reference = references.find((entry) => entry.table === table);
      const predicate = scoped.find(
        (candidate) => candidate.ref === reference?.ref || candidate.ref === table,
      );
      expect(predicate, `the read holds a school predicate for ${table}`).toBeDefined();
      const mutated = neutralise(read.sql, predicate as SchoolPredicate);
      expect(mutated, `the copy of the read for ${table} differs`).not.toBe(read.sql);
      const rows = await runRaw(mutated, read.params);
      leaks[table] = [...new Set(jsonbSchoolIds(rows[0]))].filter(
        (id) => id !== PGLITE_SCHOOL_A,
      );
    }
    expect(
      Object.fromEntries(
        Object.entries(leaks).map(([table, ids]) => [table, ids.includes(PGLITE_SCHOOL_B)]),
      ),
    ).toEqual({ memberships: true, licences: true, licence_seats: true });
  });

  it("T-4: the predicate parser reports a table whose school filter is removed from the text", async () => {
    const read = await recordedAccessRead();
    expect(flatReadOf(read, PGLITE_SCHOOL_A).unscoped).toEqual([]);
    const scoped = schoolPredicatesOf(read.sql).filter(
      (predicate) => read.params[predicate.param - 1] === PGLITE_SCHOOL_A,
    );
    const references = flatReferencesOf(read.sql);
    const reported: Record<string, string[]> = {};
    for (const table of ["memberships", "licences", "licence_seats"]) {
      const reference = references.find((entry) => entry.table === table);
      const predicate = scoped.find(
        (candidate) => candidate.ref === reference?.ref || candidate.ref === table,
      ) as SchoolPredicate;
      reported[table] = flatReadOf(
        { sql: neutralise(read.sql, predicate), params: read.params },
        PGLITE_SCHOOL_A,
      ).unscoped;
    }
    expect(reported).toEqual({
      memberships: ["memberships"],
      licences: ["licences"],
      licence_seats: ["licence_seats"],
    });
  });

  it("T-4: listSchoolPersons reads only the memberships of school A, and the copy without the school filter reads school B", async () => {
    h.clearStatements();
    const persons = await listSchoolPersons({ db: h.portDb, schoolId: PGLITE_SCHOOL_A, day: DAY });
    expect(persons.every((person) => person.id !== "pg_person_b_1")).toBe(true);

    const read = h.statements.find(
      (statement) =>
        /from "memberships"/i.test(statement.sql) && !/\bjoin\b/i.test(statement.sql),
    );
    expect(read, "the recorded read of the memberships").toBeDefined();
    const sqlText = (read as RecordedStatement).sql;
    const params = (read as RecordedStatement).params;
    const originalRows = await h.client.query<{ school_id: string }>(sqlText, params);
    expect(
      [...new Set(originalRows.rows.map((row) => row.school_id))],
    ).toEqual([PGLITE_SCHOOL_A]);

    const predicate = schoolPredicatesOf(sqlText).find(
      (candidate) => params[candidate.param - 1] === PGLITE_SCHOOL_A,
    );
    expect(predicate, "the memberships read holds a school predicate").toBeDefined();
    const leaked = await h.client.query<{ school_id: string }>(
      neutralise(sqlText, predicate as SchoolPredicate),
      params,
    );
    expect([...new Set(leaked.rows.map((row) => row.school_id))].sort()).toEqual(
      [PGLITE_SCHOOL_A, PGLITE_SCHOOL_B, "10000000-0000-4000-8000-0000000000c1"].sort(),
    );
  });
});
