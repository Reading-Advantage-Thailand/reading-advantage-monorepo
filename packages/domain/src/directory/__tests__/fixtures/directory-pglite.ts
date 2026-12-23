import { PGlite, type Transaction } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import * as directorySchema from "@reading-advantage/db/directory/schema";
import {
  directoryCredentials,
  directoryLicences,
  directoryLicenceSeats,
  directoryMemberships,
  directoryPeople,
  directorySchools,
} from "@reading-advantage/db/directory/schema";
import type { DirectoryDb } from "../../rules.js";

/**
 * PGlite harness of the directory database (AC-13, D20, D27).
 *
 * The harness creates a separate `new PGlite()` instance with the contrib
 * module `btree_gist`. It builds the DDL from `packages/db/src/directory/schema/`
 * with `generateDrizzleJson` and `generateMigration` from `drizzle-kit/api`.
 * It never calls `createTestDb` and never replays `packages/db/drizzle/*.sql`.
 */

/** The directory schema files that `generateDrizzleJson` reads (D20). */
export const DIRECTORY_SCHEMA_FILES = [
  "index.ts",
  "enums.ts",
  "schools.ts",
  "people.ts",
  "credentials.ts",
  "sessions.ts",
  "audit.ts",
  "memberships.ts",
  "classes.ts",
  "licences.ts",
  "mapping.ts",
  "outbox.ts",
  "reports.ts",
] as const;

/** One recorded SQL statement of the PGlite instance. */
export interface RecordedStatement {
  sql: string;
  params: unknown[];
}

/** A PGlite directory instance with its Drizzle handle and SQL recorder. */
export interface DirectoryPglite {
  client: PGlite;
  db: PgliteDatabase<typeof directorySchema>;
  portDb: DirectoryDb;
  statements: RecordedStatement[];
  clearStatements(): void;
  close(): Promise<void>;
}

/**
 * Builds the directory DDL from the Drizzle schema objects (D20).
 *
 * `generateMigration` emits the composite unique index of `licences` after the
 * foreign keys, as a bare `CREATE UNIQUE INDEX`. Postgres requires a `UNIQUE`
 * constraint before a composite foreign key can reference those columns, so
 * the helper emits that one key as an `ALTER TABLE ... ADD CONSTRAINT UNIQUE`
 * ahead of the foreign keys.
 * @returns The snapshot and the generated SQL statements.
 */
export async function buildDirectoryDdl(): Promise<{
  snapshot: ReturnType<typeof generateDrizzleJson>;
  statements: string[];
}> {
  const snapshot = generateDrizzleJson(directorySchema);
  const empty = generateDrizzleJson({});
  const generated = await generateMigration(empty, snapshot);
  const uniquePrefix =
    'CREATE UNIQUE INDEX "directory_licences_id_school_subject_term_unique"';
  const uniqueIndex = generated.find((statement) => statement.startsWith(uniquePrefix));
  const rest = generated.filter((statement) => !statement.startsWith(uniquePrefix));
  const statements = uniqueIndex
    ? [
        ...rest.slice(0, rest.findIndex((statement) => statement.startsWith("ALTER TABLE"))),
        'ALTER TABLE "licences" ADD CONSTRAINT "directory_licences_id_school_subject_term_unique" UNIQUE ("id","school_id","subject","term_key");',
        ...rest.slice(rest.findIndex((statement) => statement.startsWith("ALTER TABLE"))),
      ]
    : rest;
  return { snapshot, statements };
}

/**
 * Wraps the PGlite client so every query records its SQL text and parameters.
 * @param client The PGlite instance.
 * @param statements The array that receives each statement.
 */
function attachRecorder(client: PGlite, statements: RecordedStatement[]): void {
  const originalQuery = client.query.bind(client);
  client.query = (async (
    query: string,
    params?: unknown[],
    ...rest: unknown[]
  ) => {
    statements.push({ sql: query, params: params ?? [] });
    return (originalQuery as (...args: unknown[]) => Promise<unknown>)(
      query,
      params,
      ...rest,
    );
  }) as typeof client.query;

  const originalTransaction = client.transaction.bind(client);
  client.transaction = (async (
    run: (tx: Transaction) => Promise<unknown>,
  ) => {
    return originalTransaction(async (tx) => {
      const originalTxQuery = tx.query.bind(tx);
      tx.query = (async (
        query: string,
        params?: unknown[],
        ...rest: unknown[]
      ) => {
        statements.push({ sql: query, params: params ?? [] });
        return (originalTxQuery as (...args: unknown[]) => Promise<unknown>)(
          query,
          params,
          ...rest,
        );
      }) as typeof tx.query;
      return run(tx);
    });
  }) as unknown as typeof client.transaction;
}

/**
 * Creates a separate PGlite instance and applies the directory DDL (AC-13, D20).
 * @returns The PGlite client, Drizzle handle, SQL recorder and `close`.
 */
export async function createDirectoryPglite(): Promise<DirectoryPglite> {
  const client = new PGlite({ extensions: { btree_gist } });
  await client.waitReady;
  const { statements: ddl } = await buildDirectoryDdl();
  if (ddl.length === 0) throw new Error("Directory DDL generator returned no statements");

  await client.exec("CREATE EXTENSION IF NOT EXISTS btree_gist");
  for (const statement of ddl) {
    await client.exec(statement);
  }

  const statements: RecordedStatement[] = [];
  attachRecorder(client, statements);
  const db = drizzle(client, { schema: directorySchema });
  return {
    client,
    db,
    portDb: db as unknown as DirectoryDb,
    statements,
    clearStatements() {
      statements.length = 0;
    },
    async close() {
      await client.close();
    },
  };
}

/** The fixed instant of the PGlite directory tests: 03:00 on 2026-12-10 in Bangkok. */
export const PGLITE_NOW = new Date("2026-12-10T03:00:00+07:00");

/** The id of school A. */
export const PGLITE_SCHOOL_A = "10000000-0000-4000-8000-0000000000a1";
/** The id of school B. */
export const PGLITE_SCHOOL_B = "10000000-0000-4000-8000-0000000000b1";
/** The id of school C. */
export const PGLITE_SCHOOL_C = "10000000-0000-4000-8000-0000000000c1";

/**
 * Seeds three schools, one English licence per school, and one student per school.
 * @param db The Drizzle handle of the PGlite instance.
 * @param passwordHash The Argon2id hash of the students' credential.
 * @returns The seeded person ids.
 */
export async function seedDirectorySchools(
  db: PgliteDatabase<typeof directorySchema>,
  passwordHash: string,
): Promise<{ studentA: string; studentB: string; studentC: string }> {
  await db.insert(directorySchools).values([
    { id: PGLITE_SCHOOL_A, name: "School A", version: 7 },
    { id: PGLITE_SCHOOL_B, name: "School B", version: 4 },
    { id: PGLITE_SCHOOL_C, name: "School C", version: 1 },
  ]);
  const students = [
    { id: "pg_person_a_1", username: "bluetiger47", schoolId: PGLITE_SCHOOL_A },
    { id: "pg_person_b_1", username: "swiftowl21", schoolId: PGLITE_SCHOOL_B },
    { id: "pg_person_c_1", username: "calmfox32", schoolId: PGLITE_SCHOOL_C },
  ];
  for (const student of students) {
    await db.insert(directoryPeople).values({
      id: student.id,
      username: student.username,
      displayUsername: student.username,
      name: `Student ${student.id}`,
      schoolId: student.schoolId,
      status: "active",
    });
    await db.insert(directoryCredentials).values({
      personId: student.id,
      provider: "credential",
      passwordHash,
    });
    await db.insert(directoryMemberships).values({
      personId: student.id,
      schoolId: student.schoolId,
      program: null,
      role: "STUDENT",
      startsOn: "2026-05-04",
      endsOn: null,
    });
    const [licence] = await db
      .insert(directoryLicences)
      .values({
        schoolId: student.schoolId,
        subject: "english",
        termKey: "2026-T2",
        seatCount: 10,
        startsOn: "2026-07-01",
        endsOn: "2026-12-31",
        status: "active",
      })
      .returning({ id: directoryLicences.id });
    await db.insert(directoryLicenceSeats).values({
      schoolId: student.schoolId,
      licenceId: licence.id,
      personId: student.id,
      subject: "english",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
    });
  }
  return { studentA: "pg_person_a_1", studentB: "pg_person_b_1", studentC: "pg_person_c_1" };
}
