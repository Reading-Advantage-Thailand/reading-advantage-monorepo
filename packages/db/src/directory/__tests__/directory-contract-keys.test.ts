/**
 * CON-1: each persisted-row contract holds exactly the columns of its table.
 *
 * The test reads the Drizzle table config and the Zod row contracts of
 * `packages/types/src/directory/entities.ts`. The types package cannot import
 * the db package without a new dependency, so this test loads the row module
 * of the sibling package at run time. TypeScript does not follow the load, so
 * the db check-types stays inside its own package.
 *
 * A table that holds a secret has no row contract (SES-2). Its projection
 * lives in `summaries.ts` and this test names it.
 */
import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/pg-core";
import type { PgTable } from "drizzle-orm/pg-core";
import * as schema from "../schema/index.js";

/** One table and the export name of its row contract. */
const ROW_CONTRACTS: { table: string; row: string }[] = [
  { table: "directorySchools", row: "directorySchoolRowSchema" },
  { table: "directoryPeople", row: "directoryPersonRowSchema" },
  { table: "directoryMemberships", row: "directoryMembershipRowSchema" },
  { table: "directoryClasses", row: "directoryClassRowSchema" },
  { table: "directoryClassMembers", row: "directoryClassMemberRowSchema" },
  { table: "directoryLicences", row: "directoryLicenceRowSchema" },
  { table: "directoryLicenceSeats", row: "directoryLicenceSeatRowSchema" },
  { table: "directoryLoginRateLimits", row: "directoryLoginRateLimitRowSchema" },
  { table: "directoryAuditEvents", row: "directoryAuditEventRowSchema" },
  {
    table: "directoryReportStudentDay",
    row: "directoryStudentDayFactRowSchema",
  },
  { table: "directoryReportClassDay", row: "directoryClassDayFactRowSchema" },
  { table: "directoryReportFeedStatus", row: "directoryFeedStatusRowSchema" },
  { table: "directoryReportFeedDay", row: "directoryReportFeedDayRowSchema" },
  {
    table: "directoryReportSchoolTerm",
    row: "directorySchoolTermTotalsRowSchema",
  },
  { table: "directoryProgramIdMap", row: "directoryProgramIdMapRowSchema" },
  { table: "directoryUsernameClaims", row: "directoryUsernameClaimRowSchema" },
  { table: "directoryOutbox", row: "directoryOutboxRowSchema" },
];

/** One secret-bearing table and the export name of its summary. */
const SUMMARY_ONLY: { table: string; summary: string }[] = [
  { table: "directoryCredentials", summary: "directoryCredentialSummarySchema" },
  {
    table: "directoryStudentCredentials",
    summary: "directoryStudentCredentialSummarySchema",
  },
  { table: "directorySessions", summary: "directorySessionSummarySchema" },
  {
    table: "directoryClassLoginSessions",
    summary: "directoryClassLoginSessionSummarySchema",
  },
];

/**
 * Loads the row and summary contracts of the types package.
 * @returns The contract module, keyed by export name.
 */
async function loadContracts(): Promise<Record<string, unknown>> {
  const url = new URL(
    "../../../../types/src/directory/summaries.ts",
    import.meta.url,
  ).href;
  // The entities module is a static import target of the same package.
  const entitiesUrl = url.replace("summaries.ts", "entities.ts");
  const entities = (await import(/* @vite-ignore */ entitiesUrl)) as Record<
    string,
    unknown
  >;
  const summaries = (await import(/* @vite-ignore */ url)) as Record<
    string,
    unknown
  >;
  return { ...entities, ...summaries };
}

/**
 * Reads the SQL column names of one table.
 * @param table The table to read.
 * @returns The SQL names of the columns.
 */
function columnNames(table: PgTable): string[] {
  return getTableConfig(table)
    .columns.map((column) => column.name)
    .sort();
}

/**
 * Reads the keys of one Zod object contract.
 *
 * A row contract may carry a cross-field refinement (CON-5). Zod 3 wraps that
 * schema, so the helper unwraps to the inner object before it reads the shape.
 * @param contract The contract to read.
 * @returns The keys of the contract shape.
 * @throws When the contract holds no object shape.
 */
function contractKeys(contract: unknown): string[] {
  let current = contract as {
    shape?: Record<string, unknown>;
    _def?: { schema?: unknown };
  };
  while (current.shape === undefined && current._def?.schema !== undefined) {
    current = current._def.schema as typeof current;
  }
  if (current.shape === undefined) throw new Error("The contract has no shape");
  return Object.keys(current.shape).sort();
}

const contracts = await loadContracts();

describe("CON-1: a row contract holds exactly the columns of its table", () => {
  it.each(ROW_CONTRACTS)(
    "matches $row to the $table columns",
    ({ table, row }) => {
      const tableObject = (schema as Record<string, unknown>)[table] as PgTable;
      expect(tableObject, `Missing table ${table}`).toBeDefined();
      expect(contractKeys(contracts[row]), `${row} differs from ${table}`).toEqual(
        columnNames(tableObject),
      );
    },
  );

  it("gives every secret-bearing table a summary instead of a row", () => {
    for (const { table, summary } of SUMMARY_ONLY) {
      const tableObject = (schema as Record<string, unknown>)[table] as PgTable;
      expect(tableObject, `Missing table ${table}`).toBeDefined();
      const contract = contracts[summary];
      expect(contract, `Missing summary ${summary}`).toBeDefined();
      const keys = contractKeys(contract);
      expect(keys).not.toContain("token_hash");
      expect(keys).not.toContain("password_hash");
      expect(keys).not.toContain("picture_hash");
      expect(keys).not.toContain("card_token_hash");
      expect(keys).not.toContain("code_hash");
    }
  });

  it("keeps every row contract out of the secret list", () => {
    const forbidden = [
      "token",
      "token_hash",
      "password",
      "password_hash",
      "picture_hash",
      "card_token_hash",
      "code_hash",
    ];
    for (const { row } of ROW_CONTRACTS) {
      const keys = contractKeys(contracts[row]);
      for (const field of forbidden) {
        expect(keys, `${row} holds ${field}`).not.toContain(field);
      }
    }
  });
});
