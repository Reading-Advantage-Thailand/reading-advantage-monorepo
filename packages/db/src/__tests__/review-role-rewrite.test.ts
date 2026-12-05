/**
 * Red tests for the review-DB migration role rewrite.
 *
 * Track: reading_standard_base_20261126. Task: P4.8a. Phase: P4.
 * Design: measure/tracks/reading_standard_base_20261126/review-db-owner-design.md
 * (Option R). Orchestrator decisions O1, O2, O4.
 *
 * Red state: the module under test does not exist. Every test in this file
 * fails now with "Cannot find module .../packages/db/src/review-role-rewrite.ts".
 *
 * Contract that Green implements in `packages/db/src/review-role-rewrite.ts`:
 *
 *   export interface ReviewMigrationFile {
 *     name: string;      // path relative to the migration folder
 *     content: string;   // full file text
 *   }
 *   export interface ReviewRoleCounts {
 *     durableJobAuditOwner: number;
 *     durableJobQueueRuntime: number;
 *   }
 *   export interface ReviewRoleRewriteOptions {
 *     auditOwnerTarget?: string;    // default "review_audit_owner"
 *     queueRuntimeTarget?: string;  // default "review_queue_runtime"
 *     expectedCounts?: Partial<ReviewRoleCounts>;
 *   }
 *   export interface ReviewRoleRewriteResult {
 *     files: ReviewMigrationFile[];
 *     counts: ReviewRoleCounts;
 *     changedFiles: string[];
 *   }
 *   export interface ReviewMigrationFolderResult extends ReviewRoleRewriteResult {
 *     targetDir: string;
 *   }
 *   export function rewriteMigrationRoles(
 *     files: readonly ReviewMigrationFile[],
 *     options?: ReviewRoleRewriteOptions,
 *   ): ReviewRoleRewriteResult;
 *   export function prepareReviewMigrationFolder(
 *     sourceDir: string,
 *     targetDir: string,
 *     options?: ReviewRoleRewriteOptions,
 *   ): ReviewMigrationFolderResult;
 *
 * Rules the implementation must hold:
 *   R1. The replacement is exact-token. `durable_job_audit_owner_x` and
 *       `xdurable_job_queue_runtime` are not production role names.
 *   R2. After the rewrite no production role name appears in the output, even
 *       inside a longer identifier. A surviving name fails closed.
 *   R3. The counts come from the source copy. They are never a fixed constant.
 *   R4. `expectedCounts` must equal the counts computed from the source. A
 *       different value fails closed.
 *   R5. A target name must match [a-z_][a-z0-9_]{0,62}, must not start with
 *       `pg_`, must not equal a production role name, and must not equal the
 *       other target.
 *   R6. The rewrite writes the copy only. The repository folder stays
 *       byte-identical.
 *   R7. A failing rewrite throws an Error whose message names the offending
 *       production role name.
 *
 * Targeted Red command:
 *   pnpm --filter @reading-advantage/db exec vitest run \
 *     src/__tests__/review-role-rewrite.test.ts \
 *     src/__tests__/review-deploy-runbook.test.ts
 */

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const PACKAGE_ROOT = resolve(import.meta.dirname, "../..");
const DRIZZLE_DIR = join(PACKAGE_ROOT, "drizzle");
const REWRITE_MODULE_URL = new URL(
  "../review-role-rewrite.ts",
  import.meta.url,
).href;

const PRODUCTION_AUDIT_OWNER = "durable_job_audit_owner";
const PRODUCTION_QUEUE_RUNTIME = "durable_job_queue_runtime";
const REVIEW_AUDIT_OWNER = "review_audit_owner";
const REVIEW_QUEUE_RUNTIME = "review_queue_runtime";

/** One migration file handed to the pure rewrite function. */
interface ReviewMigrationFile {
  name: string;
  content: string;
}

/** Per-role replacement counts. */
interface ReviewRoleCounts {
  durableJobAuditOwner: number;
  durableJobQueueRuntime: number;
}

/** Options accepted by the rewrite and the folder preparation. */
interface ReviewRoleRewriteOptions {
  auditOwnerTarget?: string;
  queueRuntimeTarget?: string;
  expectedCounts?: Partial<ReviewRoleCounts>;
}

/** Result of the pure rewrite. */
interface ReviewRoleRewriteResult {
  files: ReviewMigrationFile[];
  counts: ReviewRoleCounts;
  changedFiles: string[];
}

/** Result of the folder preparation. */
interface ReviewMigrationFolderResult extends ReviewRoleRewriteResult {
  targetDir: string;
}

/** The module surface Green adds. */
interface ReviewRoleRewriteModule {
  rewriteMigrationRoles: (
    files: readonly ReviewMigrationFile[],
    options?: ReviewRoleRewriteOptions,
  ) => ReviewRoleRewriteResult;
  prepareReviewMigrationFolder: (
    sourceDir: string,
    targetDir: string,
    options?: ReviewRoleRewriteOptions,
  ) => ReviewMigrationFolderResult;
}

/**
 * Loads the module under test.
 * @returns The rewrite module.
 * @throws When the module is missing or does not expose the required names.
 */
async function loadRewriteModule(): Promise<ReviewRoleRewriteModule> {
  const loaded = (await import(REWRITE_MODULE_URL)) as Partial<ReviewRoleRewriteModule>;
  if (
    typeof loaded.rewriteMigrationRoles !== "function" ||
    typeof loaded.prepareReviewMigrationFolder !== "function"
  ) {
    throw new Error(
      "packages/db/src/review-role-rewrite.ts must export rewriteMigrationRoles and prepareReviewMigrationFolder.",
    );
  }
  return loaded as ReviewRoleRewriteModule;
}

const tempDirs: string[] = [];

/**
 * Creates a scratch directory under the system temporary directory.
 * @param prefix The directory name prefix.
 * @returns The absolute path of the new directory.
 */
function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

/**
 * Lists every file under a directory, relative to that directory.
 * @param dir The directory to walk.
 * @param base The directory the returned paths are relative to.
 * @returns The sorted relative file paths, using forward slashes.
 */
function listFilesRecursive(dir: string, base: string = dir): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...listFilesRecursive(full, base));
    } else if (entry.isFile()) {
      found.push(relative(base, full).split(sep).join("/"));
    }
  }
  return found.sort();
}

/**
 * Reads every file under a directory as bytes.
 * @param dir The directory to read.
 * @returns A map from relative file path to file bytes.
 */
function snapshotDir(dir: string): Map<string, Buffer> {
  const snapshot = new Map<string, Buffer>();
  for (const name of listFilesRecursive(dir)) {
    snapshot.set(name, readFileSync(join(dir, name)));
  }
  return snapshot;
}

/**
 * Reads every file under a directory as text.
 * @param dir The directory to read.
 * @returns The migration files, relative paths and full text.
 */
function readMigrationFiles(dir: string): ReviewMigrationFile[] {
  return listFilesRecursive(dir).map((name) => ({
    name,
    content: readFileSync(join(dir, name), "utf8"),
  }));
}

/**
 * Counts the exact-token occurrences of an identifier in a text.
 * @param text The text to scan.
 * @param token The identifier to count.
 * @returns The number of whole-token occurrences.
 */
function countExactTokens(text: string, token: string): number {
  const matches = text.match(new RegExp(`\\b${token}\\b`, "g"));
  return matches ? matches.length : 0;
}

/**
 * Writes one fixture file below a scratch directory.
 * @param dir The scratch directory.
 * @param name The relative file path.
 * @param content The file text.
 */
function writeFixture(dir: string, name: string, content: string): void {
  const full = join(dir, name);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

/**
 * Builds a fixture with one audit-owner occurrence and one queue-runtime occurrence.
 * @returns The fixture files.
 */
function twoRoleFixture(): ReviewMigrationFile[] {
  return [
    {
      name: "0052_probe.sql",
      content: [
        "CREATE ROLE durable_job_audit_owner NOLOGIN;",
        "GRANT SELECT ON TABLE durable_jobs TO durable_job_audit_owner;",
        "GRANT INSERT ON TABLE durable_jobs TO durable_job_queue_runtime;",
      ].join("\n"),
    },
  ];
}

describe("review role rewrite — exact-token replacement", () => {
  it("replaces both production role names with the review names and reports the source counts", async () => {
    const module = await loadRewriteModule();
    const result = module.rewriteMigrationRoles(twoRoleFixture());

    expect(result.counts.durableJobAuditOwner).toBe(2);
    expect(result.counts.durableJobQueueRuntime).toBe(1);
    expect(result.changedFiles).toEqual(["0052_probe.sql"]);

    const rewritten = result.files.find((file) => file.name === "0052_probe.sql");
    expect(rewritten?.content).toContain("CREATE ROLE review_audit_owner NOLOGIN;");
    expect(rewritten?.content).toContain(
      "GRANT SELECT ON TABLE durable_jobs TO review_audit_owner;",
    );
    expect(rewritten?.content).toContain(
      "GRANT INSERT ON TABLE durable_jobs TO review_queue_runtime;",
    );
    expect(rewritten?.content).not.toContain(PRODUCTION_AUDIT_OWNER);
    expect(rewritten?.content).not.toContain(PRODUCTION_QUEUE_RUNTIME);
  });

  it("derives the counts from the source copy instead of a fixed constant", async () => {
    const module = await loadRewriteModule();
    const five = Array.from(
      { length: 5 },
      (_, index) => `GRANT SELECT ON TABLE t${index} TO durable_job_audit_owner;`,
    ).join("\n");
    const two = Array.from(
      { length: 2 },
      (_, index) => `GRANT SELECT ON TABLE t${index} TO durable_job_queue_runtime;`,
    ).join("\n");

    const fiveResult = module.rewriteMigrationRoles([
      { name: "0052_probe.sql", content: five },
    ]);
    expect(fiveResult.counts.durableJobAuditOwner).toBe(5);
    expect(fiveResult.counts.durableJobQueueRuntime).toBe(0);

    const twoResult = module.rewriteMigrationRoles([
      { name: "0052_probe.sql", content: two },
    ]);
    expect(twoResult.counts.durableJobAuditOwner).toBe(0);
    expect(twoResult.counts.durableJobQueueRuntime).toBe(2);
  });
});

describe("review role rewrite — exact-token boundaries", () => {
  it("does not rewrite a longer identifier that contains the production audit-owner name and fails closed", async () => {
    const module = await loadRewriteModule();
    const files: ReviewMigrationFile[] = [
      {
        name: "0001_probe.sql",
        content: "CREATE ROLE durable_job_audit_owner_x NOLOGIN;\n",
      },
    ];

    // A substring rewrite would replace the name inside the longer identifier
    // and would not fail. The throw proves the rewrite is exact-token.
    expect(() => module.rewriteMigrationRoles(files)).toThrow(
      new RegExp(PRODUCTION_AUDIT_OWNER),
    );
  });

  it("does not rewrite a longer identifier that contains the production queue-runtime name and fails closed", async () => {
    const module = await loadRewriteModule();
    const files: ReviewMigrationFile[] = [
      {
        name: "0001_probe.sql",
        content: "GRANT INSERT ON TABLE durable_jobs TO xdurable_job_queue_runtime;\n",
      },
    ];

    expect(() => module.rewriteMigrationRoles(files)).toThrow(
      new RegExp(PRODUCTION_QUEUE_RUNTIME),
    );
  });
});

describe("review role rewrite — target name validation", () => {
  it("refuses a target that equals a production role name", async () => {
    const module = await loadRewriteModule();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        auditOwnerTarget: PRODUCTION_AUDIT_OWNER,
      }),
    ).toThrow();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        queueRuntimeTarget: PRODUCTION_QUEUE_RUNTIME,
      }),
    ).toThrow();
  });

  it("refuses a target that equals the other review target", async () => {
    const module = await loadRewriteModule();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        auditOwnerTarget: REVIEW_QUEUE_RUNTIME,
      }),
    ).toThrow();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        queueRuntimeTarget: REVIEW_AUDIT_OWNER,
      }),
    ).toThrow();
  });

  it("refuses an empty target", async () => {
    const module = await loadRewriteModule();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), { auditOwnerTarget: "" }),
    ).toThrow();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), { queueRuntimeTarget: "" }),
    ).toThrow();
  });

  it("refuses a target that is not a valid lowercase identifier", async () => {
    const module = await loadRewriteModule();
    const invalidTargets = [
      "Review_Owner",
      "1review",
      "review-owner",
      "review owner",
      "review.owner",
      "review$owner",
      "r".repeat(64),
    ];
    for (const target of invalidTargets) {
      expect(
        () => module.rewriteMigrationRoles(twoRoleFixture(), { auditOwnerTarget: target }),
        `the target ${target} must be refused`,
      ).toThrow();
    }
  });

  it("refuses a target with a pg_ prefix", async () => {
    const module = await loadRewriteModule();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        auditOwnerTarget: "pg_review_audit_owner",
      }),
    ).toThrow();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        queueRuntimeTarget: "pg_review_queue_runtime",
      }),
    ).toThrow();
  });
});

describe("review role rewrite — fail-closed guards", () => {
  it("fails closed when the injected expected count disagrees with the source count", async () => {
    const module = await loadRewriteModule();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        expectedCounts: { durableJobAuditOwner: 99 },
      }),
    ).toThrow();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        expectedCounts: { durableJobQueueRuntime: 99 },
      }),
    ).toThrow();
  });

  it("accepts an expected count that matches the source count", async () => {
    const module = await loadRewriteModule();
    expect(() =>
      module.rewriteMigrationRoles(twoRoleFixture(), {
        expectedCounts: { durableJobAuditOwner: 2, durableJobQueueRuntime: 1 },
      }),
    ).not.toThrow();
  });

  it("fails closed when a copied file still holds a production name after the rewrite", async () => {
    const module = await loadRewriteModule();
    const source = makeTempDir("review-rewrite-source-");
    const target = makeTempDir("review-rewrite-target-");
    writeFixture(
      source,
      "0052_probe.sql",
      "CREATE ROLE durable_job_audit_owner_x NOLOGIN;\n",
    );

    expect(() => module.prepareReviewMigrationFolder(source, target)).toThrow(
      new RegExp(PRODUCTION_AUDIT_OWNER),
    );
  });
});

describe("review migration folder — the real packages/db/drizzle copy", () => {
  it("leaves the repository drizzle folder byte-identical", async () => {
    const module = await loadRewriteModule();
    const before = snapshotDir(DRIZZLE_DIR);
    const target = makeTempDir("review-rewrite-target-");

    module.prepareReviewMigrationFolder(DRIZZLE_DIR, target);

    const after = snapshotDir(DRIZZLE_DIR);
    expect([...after.keys()]).toEqual([...before.keys()]);
    for (const [name, bytes] of before) {
      const current = after.get(name);
      expect(current?.equals(bytes), `${name} must stay byte-identical`).toBe(
        true,
      );
    }
  });

  it("removes both production role names from every copied file", async () => {
    const module = await loadRewriteModule();
    const target = makeTempDir("review-rewrite-target-");

    module.prepareReviewMigrationFolder(DRIZZLE_DIR, target);

    expect(listFilesRecursive(target).length).toBeGreaterThan(0);
    for (const name of listFilesRecursive(target)) {
      const content = readFileSync(join(target, name), "utf8");
      expect(
        content.includes(PRODUCTION_AUDIT_OWNER),
        `${name} must not hold ${PRODUCTION_AUDIT_OWNER}`,
      ).toBe(false);
      expect(
        content.includes(PRODUCTION_QUEUE_RUNTIME),
        `${name} must not hold ${PRODUCTION_QUEUE_RUNTIME}`,
      ).toBe(false);
    }
  });

  it("changes only the files that hold a production name and copies every other file byte-identically", async () => {
    const module = await loadRewriteModule();
    const target = makeTempDir("review-rewrite-target-");

    module.prepareReviewMigrationFolder(DRIZZLE_DIR, target);

    const sourceNames = listFilesRecursive(DRIZZLE_DIR);
    expect(listFilesRecursive(target)).toEqual(sourceNames);
    for (const name of sourceNames) {
      const source = readFileSync(join(DRIZZLE_DIR, name));
      const copy = readFileSync(join(target, name));
      const holdsProductionName =
        source.toString("utf8").includes(PRODUCTION_AUDIT_OWNER) ||
        source.toString("utf8").includes(PRODUCTION_QUEUE_RUNTIME);
      if (!holdsProductionName) {
        expect(
          copy.equals(source),
          `${name} must be copied byte-identically`,
        ).toBe(true);
      }
    }
    expect(
      readFileSync(join(target, "meta/_journal.json")).equals(
        readFileSync(join(DRIZZLE_DIR, "meta/_journal.json")),
      ),
      "meta/_journal.json must be copied byte-identically",
    ).toBe(true);
  });

  it("reports the per-role counts computed from the real source copy", async () => {
    const module = await loadRewriteModule();
    const target = makeTempDir("review-rewrite-target-");

    const result = module.prepareReviewMigrationFolder(DRIZZLE_DIR, target);

    const files = readMigrationFiles(DRIZZLE_DIR);
    const auditOwnerCount = files.reduce(
      (sum, file) => sum + countExactTokens(file.content, PRODUCTION_AUDIT_OWNER),
      0,
    );
    const queueRuntimeCount = files.reduce(
      (sum, file) => sum + countExactTokens(file.content, PRODUCTION_QUEUE_RUNTIME),
      0,
    );
    expect(auditOwnerCount).toBe(13);
    expect(queueRuntimeCount).toBe(6);
    expect(result.counts.durableJobAuditOwner).toBe(auditOwnerCount);
    expect(result.counts.durableJobQueueRuntime).toBe(queueRuntimeCount);
    expect(result.targetDir).toBe(target);
  });

  it("keeps the IF NOT EXISTS role checks with the review names in 0052 and the four SET ROLE lines in 0054", async () => {
    const module = await loadRewriteModule();
    const target = makeTempDir("review-rewrite-target-");

    module.prepareReviewMigrationFolder(DRIZZLE_DIR, target);

    const sql52 = readFileSync(join(target, "0052_durable_jobs.sql"), "utf8");
    expect(sql52).toContain(
      "IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'review_audit_owner')",
    );
    expect(sql52).toContain("CREATE ROLE review_audit_owner NOLOGIN;");
    expect(sql52).toContain("ALTER ROLE review_audit_owner NOINHERIT;");
    expect(sql52).toContain(
      "IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'review_queue_runtime')",
    );
    expect(sql52).toContain("CREATE ROLE review_queue_runtime NOLOGIN;");
    expect(sql52).toContain("ALTER ROLE review_queue_runtime NOINHERIT;");
    expect(sql52).toContain(
      "rolname IN ('review_audit_owner', 'review_queue_runtime')",
    );
    expect(sql52).not.toContain(PRODUCTION_AUDIT_OWNER);
    expect(sql52).not.toContain(PRODUCTION_QUEUE_RUNTIME);

    const sql54 = readFileSync(join(target, "0054_chunky_dazzler.sql"), "utf8");
    expect(countExactTokens(sql54, "SET ROLE review_audit_owner")).toBe(4);
    expect(countExactTokens(sql54, "RESET ROLE")).toBe(4);
    expect(sql54).not.toContain(PRODUCTION_AUDIT_OWNER);
  });
});

describe("review migration folder — the source folder must exist", () => {
  it("refuses a source folder that does not exist", async () => {
    const module = await loadRewriteModule();
    const missing = join(makeTempDir("review-rewrite-missing-"), "absent");
    const target = makeTempDir("review-rewrite-target-");
    expect(existsSync(missing)).toBe(false);
    expect(() => module.prepareReviewMigrationFolder(missing, target)).toThrow();
  });
});
