/**
 * The tenant class of every directory table (MOD-3).
 *
 * The class follows `packages/domain/src/tenant-registry.ts`. A FLAT table has
 * a `school_id` column and the tenant scope filters it. An EXEMPT table holds
 * infrastructure rows, or the school row itself.
 *
 * The domain registry holds the tables of the main schema. This file holds the
 * tables of the directory database, because the directory has its own
 * database and its own roles.
 */

import type { PgTable } from "drizzle-orm/pg-core";
import {
  directoryAuditEvents,
  directoryClasses,
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryCredentials,
  directoryLicences,
  directoryLicenceSeats,
  directoryLoginRateLimits,
  directoryMemberships,
  directoryOutbox,
  directoryPeople,
  directoryProgramIdMap,
  directoryReportClassDay,
  directoryReportFeedDay,
  directoryReportFeedStatus,
  directoryReportSchoolTerm,
  directoryReportStudentDay,
  directorySchools,
  directorySessions,
  directoryStudentCredentials,
  directoryUsernameClaims,
} from "./schema/index.js";

/** The tenant class of a directory table. */
export type DirectoryTableClass = "FLAT" | "EXEMPT";

/** The class of each table, by table object. */
const classByTable = new Map<object, DirectoryTableClass>();

/**
 * Records the class of one table.
 * @param table The table object.
 * @param tableClass The class of the table.
 */
function register(table: PgTable, tableClass: DirectoryTableClass): void {
  classByTable.set(table, tableClass);
}

register(directorySchools, "EXEMPT");
register(directoryPeople, "FLAT");
register(directoryCredentials, "EXEMPT");
register(directoryStudentCredentials, "FLAT");
register(directorySessions, "EXEMPT");
register(directoryLoginRateLimits, "EXEMPT");
register(directoryAuditEvents, "EXEMPT");
register(directoryMemberships, "FLAT");
register(directoryClasses, "FLAT");
register(directoryClassMembers, "FLAT");
register(directoryClassLoginSessions, "FLAT");
register(directoryLicences, "FLAT");
register(directoryLicenceSeats, "FLAT");
register(directoryReportStudentDay, "FLAT");
register(directoryReportClassDay, "FLAT");
register(directoryReportFeedStatus, "FLAT");
register(directoryReportFeedDay, "FLAT");
register(directoryReportSchoolTerm, "FLAT");
register(directoryProgramIdMap, "FLAT");
register(directoryUsernameClaims, "FLAT");
register(directoryOutbox, "FLAT");

/**
 * Reads the class of one directory table.
 * @param table The table object to look up.
 * @returns The class of the table.
 * @throws When the table has no class in this file.
 */
export function classifyDirectoryTable(table: unknown): DirectoryTableClass {
  const result = classByTable.get(table as object);
  if (result !== undefined) return result;
  const name =
    table && typeof table === "object"
      ? String(
          (table as Record<string | symbol, unknown>)[
            Symbol.for("drizzle:Name")
          ] ?? "unknown",
        )
      : "unknown";
  throw new Error(
    `[Directory] The table "${name}" has no class in packages/db/src/directory/classification.ts. ` +
      `Add it as FLAT or EXEMPT.`,
  );
}

/**
 * Lists the class of every directory table.
 * @returns The table objects and their classes.
 */
export function directoryTableClasses(): Map<object, DirectoryTableClass> {
  return new Map(classByTable);
}
