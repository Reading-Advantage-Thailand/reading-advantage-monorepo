#!/usr/bin/env tsx
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import {
  buildPostgresOptions,
  normalizePostgresConnectionString,
} from "../src/connection-options.js";
import { migrateProductDatabase } from "../src/migration.js";
import {
  APPROVED_REVIEW_ROLE_COUNTS,
  assertReviewDatabaseIdentity,
  prepareReviewMigrationFolder,
  resolveReviewTargets,
} from "../src/review-role-rewrite.js";

/**
 * Applies the product migrations to the REVIEW database only.
 *
 * The repository SQL stays unchanged. The script copies `drizzle` to a fresh
 * temporary folder, rewrites the two production durable-job role names in the
 * copy, and migrates from the copy. The review ledger therefore holds the
 * rewritten hashes for 0052 and 0054. Run only this script against that database.
 *
 * Fail-closed order, all before the first migration statement: the target names
 * must be in the review allowlist, the copy must hold the approved token counts,
 * and the connection must be the review database as the review login.
 */
const directDatabaseUrl =
  process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;

if (!directDatabaseUrl) {
  console.error(
    "DIRECT_DATABASE_URL is not set (and no DATABASE_URL fallback is available).",
  );
  process.exitCode = 2;
} else {
  const targets = resolveReviewTargets(process.env);
  const scratch = await mkdtemp(join(tmpdir(), "review-migrations-"));
  try {
    const prepared = prepareReviewMigrationFolder(
      fileURLToPath(new URL("../drizzle", import.meta.url)),
      scratch,
      { ...targets, expectedCounts: APPROVED_REVIEW_ROLE_COUNTS },
    );
    console.log(
      JSON.stringify({
        operation: "review_migrate",
        changedFiles: prepared.changedFiles,
        counts: prepared.counts,
      }),
    );

    const probe = postgres(normalizePostgresConnectionString(directDatabaseUrl), {
      ...buildPostgresOptions(directDatabaseUrl),
      max: 1,
    });
    try {
      const [identity] = await probe<{ database: string; login: string }[]>`
        SELECT current_database() AS database, current_user AS login
      `;
      assertReviewDatabaseIdentity({
        database: identity.database,
        user: identity.login,
      });
    } finally {
      await probe.end({ timeout: 5 });
    }

    await migrateProductDatabase({
      directDatabaseUrl,
      migrationsFolder: prepared.targetDir,
      migrationCeilingTag: process.env.MIGRATION_CEILING_TAG,
    });
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
