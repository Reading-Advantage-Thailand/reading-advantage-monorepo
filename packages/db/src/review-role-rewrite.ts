import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const PRODUCTION_AUDIT_OWNER = "durable_job_audit_owner";
const PRODUCTION_QUEUE_RUNTIME = "durable_job_queue_runtime";
const PRODUCTION_ROLE_NAMES: readonly string[] = [
  PRODUCTION_AUDIT_OWNER,
  PRODUCTION_QUEUE_RUNTIME,
];
const DEFAULT_AUDIT_OWNER_TARGET = "review_audit_owner";
const DEFAULT_QUEUE_RUNTIME_TARGET = "review_queue_runtime";
const TARGET_NAME_PATTERN = /^[a-z_][a-z0-9_]{0,62}$/;

/** One migration file handed to the rewrite. */
export interface ReviewMigrationFile {
  /** Path relative to the migration folder, using forward slashes. */
  readonly name: string;
  /** Full file text. */
  readonly content: string;
}

/** Number of exact-token production role names found in the source files. */
export interface ReviewRoleCounts {
  readonly durableJobAuditOwner: number;
  readonly durableJobQueueRuntime: number;
}

/** Options for the review role rewrite. */
export interface ReviewRoleRewriteOptions {
  /** Review role that replaces `durable_job_audit_owner`. Defaults to `review_audit_owner`. */
  readonly auditOwnerTarget?: string;
  /** Review role that replaces `durable_job_queue_runtime`. Defaults to `review_queue_runtime`. */
  readonly queueRuntimeTarget?: string;
  /** Counts the source must hold. A different count fails closed. */
  readonly expectedCounts?: Partial<ReviewRoleCounts>;
}

/** Result of the pure rewrite. */
export interface ReviewRoleRewriteResult {
  readonly files: ReviewMigrationFile[];
  readonly counts: ReviewRoleCounts;
  readonly changedFiles: string[];
}

/** Result of the folder preparation. */
export interface ReviewMigrationFolderResult extends ReviewRoleRewriteResult {
  readonly targetDir: string;
}

/**
 * Builds an exact-token pattern for one identifier.
 * @param name The identifier to match.
 * @returns A global pattern that does not match inside a longer identifier.
 */
function exactTokenPattern(name: string): RegExp {
  return new RegExp(`(?<![A-Za-z0-9_$])${name}(?![A-Za-z0-9_$])`, "g");
}

/**
 * Checks one review target role name.
 * @param label The option name, used in the error message.
 * @param target The proposed review role name.
 * @param other The other review role name.
 * @returns Nothing.
 * @throws When the name is not a safe review role name.
 */
function assertValidTarget(label: string, target: string, other: string): void {
  if (!TARGET_NAME_PATTERN.test(target)) {
    throw new Error(
      `${label} "${target}" must match ${TARGET_NAME_PATTERN.source}.`,
    );
  }
  if (target.startsWith("pg_")) {
    throw new Error(`${label} "${target}" must not start with pg_.`);
  }
  const production = PRODUCTION_ROLE_NAMES.find((name) => name === target);
  if (production) {
    throw new Error(
      `${label} must not equal the production role name ${production}.`,
    );
  }
  if (target === other) {
    throw new Error(`${label} "${target}" must differ from the other target.`);
  }
}

/**
 * Rewrites the two production durable-job role names in migration files.
 * The rewrite is exact-token. A production name that survives fails closed.
 * @param files The migration files to rewrite.
 * @param options The review target names and the optional expected counts.
 * @returns The rewritten files, the source counts, and the changed file names.
 * @throws When a target is unsafe, a count differs, or a production name survives.
 */
export function rewriteMigrationRoles(
  files: readonly ReviewMigrationFile[],
  options: ReviewRoleRewriteOptions = {},
): ReviewRoleRewriteResult {
  const auditOwnerTarget =
    options.auditOwnerTarget ?? DEFAULT_AUDIT_OWNER_TARGET;
  const queueRuntimeTarget =
    options.queueRuntimeTarget ?? DEFAULT_QUEUE_RUNTIME_TARGET;
  assertValidTarget("auditOwnerTarget", auditOwnerTarget, queueRuntimeTarget);
  assertValidTarget("queueRuntimeTarget", queueRuntimeTarget, auditOwnerTarget);

  const auditOwnerPattern = exactTokenPattern(PRODUCTION_AUDIT_OWNER);
  const queueRuntimePattern = exactTokenPattern(PRODUCTION_QUEUE_RUNTIME);
  const counts = {
    durableJobAuditOwner: 0,
    durableJobQueueRuntime: 0,
  };
  for (const file of files) {
    counts.durableJobAuditOwner += (
      file.content.match(auditOwnerPattern) ?? []
    ).length;
    counts.durableJobQueueRuntime += (
      file.content.match(queueRuntimePattern) ?? []
    ).length;
  }

  const expected = options.expectedCounts ?? {};
  if (
    expected.durableJobAuditOwner !== undefined &&
    expected.durableJobAuditOwner !== counts.durableJobAuditOwner
  ) {
    throw new Error(
      `Expected ${expected.durableJobAuditOwner} ${PRODUCTION_AUDIT_OWNER} tokens but the source holds ${counts.durableJobAuditOwner}.`,
    );
  }
  if (
    expected.durableJobQueueRuntime !== undefined &&
    expected.durableJobQueueRuntime !== counts.durableJobQueueRuntime
  ) {
    throw new Error(
      `Expected ${expected.durableJobQueueRuntime} ${PRODUCTION_QUEUE_RUNTIME} tokens but the source holds ${counts.durableJobQueueRuntime}.`,
    );
  }

  const rewritten = files.map((file) => ({
    name: file.name,
    content: file.content
      .replace(auditOwnerPattern, auditOwnerTarget)
      .replace(queueRuntimePattern, queueRuntimeTarget),
  }));

  for (const file of rewritten) {
    for (const name of PRODUCTION_ROLE_NAMES) {
      if (file.content.includes(name)) {
        throw new Error(
          `${file.name} still holds the production role name ${name} after the rewrite.`,
        );
      }
    }
  }

  const changedFiles = rewritten
    .filter((file, index) => file.content !== files[index].content)
    .map((file) => file.name);
  return { files: rewritten, counts, changedFiles };
}

/**
 * Lists every file below a directory.
 * @param dir The directory to walk.
 * @param base The directory the returned paths are relative to.
 * @returns The sorted relative file paths, using forward slashes.
 */
function listFiles(dir: string, base: string = dir): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...listFiles(full, base));
    } else if (entry.isFile()) {
      found.push(relative(base, full).split(sep).join("/"));
    }
  }
  return found.sort();
}

/**
 * Copies a migration folder and rewrites the production role names in the copy only.
 * A file without a production role name is copied byte for byte.
 * @param sourceDir The repository migration folder. It is never written.
 * @param targetDir The folder that receives the rewritten copy.
 * @param options The review target names and the optional expected counts.
 * @returns The rewrite result and the target folder.
 * @throws When the source folder is missing or the rewrite fails closed.
 */
export function prepareReviewMigrationFolder(
  sourceDir: string,
  targetDir: string,
  options: ReviewRoleRewriteOptions = {},
): ReviewMigrationFolderResult {
  if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
    throw new Error(`The migration source folder ${sourceDir} does not exist.`);
  }
  const names = listFiles(sourceDir);
  const originals = names.map((name) => readFileSync(join(sourceDir, name)));
  const result = rewriteMigrationRoles(
    names.map((name, index) => ({
      name,
      content: originals[index].toString("utf8"),
    })),
    options,
  );

  const changed = new Set(result.changedFiles);
  result.files.forEach((file, index) => {
    const destination = join(targetDir, file.name);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(
      destination,
      changed.has(file.name) ? file.content : originals[index],
    );
  });
  return { ...result, targetDir };
}

/**
 * The only role names the review job accepts as rewrite targets.
 * The pure rewrite validates any safe name; the job path accepts these two only,
 * and each name only in its own position (see `resolveReviewTargets`).
 */
export const REVIEW_ROLE_ALLOWLIST: readonly string[] = [
  DEFAULT_AUDIT_OWNER_TARGET,
  DEFAULT_QUEUE_RUNTIME_TARGET,
];

/**
 * The approved per-role token counts of `packages/db/drizzle/0052_durable_jobs.sql`
 * and `0054_chunky_dazzler.sql`. A new migration that adds or removes a production
 * role name changes the counts and fails the review job until a review approves them.
 */
export const APPROVED_REVIEW_ROLE_COUNTS: ReviewRoleCounts = {
  durableJobAuditOwner: 13,
  durableJobQueueRuntime: 6,
};

/** The database the review job may migrate. */
export const REVIEW_DATABASE_NAME = "reading_advantage_demo_review";

/** The login the review job may connect as. */
export const REVIEW_DATABASE_USER = "reading_review_runtime";

/** The target names the review job rewrites to. */
export interface ReviewRoleTargets {
  readonly auditOwnerTarget: string;
  readonly queueRuntimeTarget: string;
}

/**
 * Reads the review target names from the environment and checks the allowlist.
 * The check is positional: the audit-owner variable accepts only
 * `review_audit_owner`, and the queue-runtime variable accepts only
 * `review_queue_runtime`. A reversed pair fails.
 * @param env The environment, with the optional override names.
 * @returns The two approved target names.
 * @throws When a configured name is not the approved name for its position.
 */
export function resolveReviewTargets(
  env: Readonly<Record<string, string | undefined>>,
): ReviewRoleTargets {
  const auditOwnerTarget =
    env.REVIEW_AUDIT_OWNER_ROLE ?? DEFAULT_AUDIT_OWNER_TARGET;
  const queueRuntimeTarget =
    env.REVIEW_QUEUE_RUNTIME_ROLE ?? DEFAULT_QUEUE_RUNTIME_TARGET;
  for (const [label, target, approved] of [
    ["REVIEW_AUDIT_OWNER_ROLE", auditOwnerTarget, DEFAULT_AUDIT_OWNER_TARGET],
    [
      "REVIEW_QUEUE_RUNTIME_ROLE",
      queueRuntimeTarget,
      DEFAULT_QUEUE_RUNTIME_TARGET,
    ],
  ] as const) {
    if (target !== approved) {
      throw new Error(
        `${label} "${target}" must be the approved review role ${approved}.`,
      );
    }
  }
  return { auditOwnerTarget, queueRuntimeTarget };
}

/**
 * Checks that the connection points at the review database as the review login.
 * @param identity The `current_database()` and `current_user` values of the connection.
 * @returns Nothing.
 * @throws When the database or the login is not the review one.
 */
export function assertReviewDatabaseIdentity(identity: {
  readonly database: string;
  readonly user: string;
}): void {
  if (identity.database !== REVIEW_DATABASE_NAME) {
    throw new Error(
      `The connection database must be ${REVIEW_DATABASE_NAME}, not ${identity.database}.`,
    );
  }
  if (identity.user !== REVIEW_DATABASE_USER) {
    throw new Error(
      `The connection login must be ${REVIEW_DATABASE_USER}, not ${identity.user}.`,
    );
  }
}
