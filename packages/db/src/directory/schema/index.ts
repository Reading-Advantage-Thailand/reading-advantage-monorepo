/**
 * The schema of the directory database.
 *
 * The tables live in their own database. The barrel `packages/db/src/schema/index.ts`
 * does not export them, so the tenant coverage test of the main schema does
 * not see them. The coverage test of this folder does (MOD-3).
 */
export * from "./enums.js";
export * from "./schools.js";
export * from "./people.js";
export * from "./credentials.js";
export * from "./sessions.js";
export * from "./audit.js";
export * from "./memberships.js";
export * from "./classes.js";
export * from "./licences.js";
export * from "./mapping.js";
export * from "./outbox.js";
export * from "./reports.js";
