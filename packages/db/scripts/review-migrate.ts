#!/usr/bin/env tsx
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { migrateProductDatabase } from "../src/migration.js";
import { prepareReviewMigrationFolder } from "../src/review-role-rewrite.js";

/**
 * Applies the product migrations to the REVIEW database only.
 *
 * The repository SQL stays unchanged. The script copies `drizzle` to a fresh
 * temporary folder, rewrites the two production durable-job role names in the
 * copy, and migrates from the copy. The review ledger therefore holds the
 * rewritten hashes for 0052 and 0054. Run only this script against that database.
 */
const directDatabaseUrl =
  process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;

if (!directDatabaseUrl) {
  console.error(
    "DIRECT_DATABASE_URL is not set (and no DATABASE_URL fallback is available).",
  );
  process.exitCode = 2;
} else {
  const scratch = await mkdtemp(join(tmpdir(), "review-migrations-"));
  try {
    const prepared = prepareReviewMigrationFolder(
      fileURLToPath(new URL("../drizzle", import.meta.url)),
      scratch,
      {
        auditOwnerTarget: process.env.REVIEW_AUDIT_OWNER_ROLE,
        queueRuntimeTarget: process.env.REVIEW_QUEUE_RUNTIME_ROLE,
      },
    );
    console.log(
      JSON.stringify({
        operation: "review_migrate",
        changedFiles: prepared.changedFiles,
        counts: prepared.counts,
      }),
    );
    await migrateProductDatabase({
      directDatabaseUrl,
      migrationsFolder: prepared.targetDir,
      migrationCeilingTag: process.env.MIGRATION_CEILING_TAG,
    });
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
