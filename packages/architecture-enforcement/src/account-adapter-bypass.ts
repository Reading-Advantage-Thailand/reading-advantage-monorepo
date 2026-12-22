import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compareStableStrings } from "./stable-order.js";

/**
 * The bypass guard of the account adapter (FR-13, spec section 7).
 *
 * The helper runs the `git grep -n -E` set of spec section 6.6 from the
 * repository root. It compares each hit with an allow list and a shrinking
 * baseline. A hit outside the allow list with no baseline entry is new debt. A
 * baseline entry with no hit needs a baseline reduction. The guard adds no
 * hash (D26).
 */

/** One pattern group of the grep set. */
export interface BypassPatternGroup {
  /** A short name of the group. */
  id: string;
  /** The extended regular expression of the group. */
  pattern: string;
}

/** One direct call that the grep set returned. */
export interface BypassHit {
  /** The repository path of the file. */
  sourcePath: string;
  /** The 1-based line of the call. */
  line: number;
  /** The pattern text of the group that matched. */
  pattern: string;
}

/** The allow list file `account-adapter-bypass.allow.v1.json`. */
export interface BypassAllowList {
  /** The schema version, 1. */
  schemaVersion: number;
  /** Exact repository paths and directory paths that end with `/**`. */
  paths: string[];
}

/** The baseline list file `baselines/account-adapter-bypass.v1.json`. */
export interface BypassBaseline {
  /** The schema version, 1. */
  schemaVersion: number;
  /** The domain name, `account-adapter`. */
  domain: string;
  /** The known hits, sorted by source path, line and pattern. */
  entries: BypassHit[];
}

/** The result of one guard check. */
export interface BypassReport {
  /** The number of hits that the grep set returned. */
  hitCount: number;
  /** The hits outside the allow list with no baseline entry. */
  newDebt: BypassHit[];
  /** The baseline entries with no current hit. */
  baselineReductionRequired: BypassHit[];
}

/** The input of one guard check. */
export interface AccountAdapterBypassInput {
  /** The repository root. */
  root: string;
  /** The parsed allow list. */
  allow: BypassAllowList;
  /** The parsed baseline. */
  baseline: BypassBaseline;
}

/** A failure of the `git` tool, never a read as no hits. */
export class BypassToolError extends Error {
  /** The exit code of the failed command. */
  readonly exitCode: number;

  /**
   * Creates one tool failure.
   * @param message What failed.
   * @param exitCode The exit code of the failed command.
   */
  constructor(message: string, exitCode: number) {
    super(message);
    this.name = "BypassToolError";
    this.exitCode = exitCode;
  }
}

/** The six pattern groups of spec section 6.6, in the order of the spec. */
const PATTERN_GROUPS: readonly BypassPatternGroup[] = [
  { id: "session", pattern: "validateSession|createSession|deleteSession|revokeAllUserSessions" },
  { id: "cookie", pattern: "SESSION_COOKIE_NAME|session_token" },
  {
    id: "credential",
    pattern: "hashPassword|verifyPassword|rehashOnLogin|adoptLegacyPassword|createCredentialAccount",
  },
  {
    id: "rate-limit",
    pattern: "checkRateLimit|recordFailure|resetLimit|consumeRateLimit|configurePostgresRateLimiter",
  },
  { id: "audit", pattern: "recordAuditEvent" },
  {
    id: "account-store",
    pattern:
      "from\\((accounts|sessions)\\)|insert\\((accounts|sessions)\\)|delete\\((sessions)\\)|update\\((accounts|sessions)\\)",
  },
];

/** The repository path of the allow list file. */
const ALLOW_LIST_PATH = "packages/architecture-enforcement/src/config/account-adapter-bypass.allow.v1.json";

/** The repository path of the baseline file. */
const BASELINE_PATH = "packages/architecture-enforcement/src/config/baselines/account-adapter-bypass.v1.json";

/** The top-level directories that the grep set covers. */
const INCLUDED_DIRECTORIES: readonly string[] = ["apps/", "packages/"];

/** The file extensions that the grep set covers. */
const SCANNED_EXTENSIONS: readonly string[] = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];

/** The path segments that the exclusions remove (spec section 6.6). */
const EXCLUDED_SEGMENTS: readonly string[] = ["__tests__", "dist", "node_modules", ".next", "measure"];

/** The pathspecs of the grep set: the scanned extensions under the included directories. */
const GREP_PATHSPECS: readonly string[] = INCLUDED_DIRECTORIES.flatMap((directory) =>
  SCANNED_EXTENSIONS.map((extension) => `:(glob)${directory}**/*${extension}`),
);

/**
 * Returns the six pattern groups of spec section 6.6.
 * @returns A copy of the pattern groups, in the order of the spec.
 */
export function bypassPatternGroups(): BypassPatternGroup[] {
  return PATTERN_GROUPS.map((group) => ({ ...group }));
}

/**
 * Builds the environment of a `git` child process without the variables that a git hook sets.
 * @returns The environment of the child process.
 */
function cleanGitEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_PREFIX", "GIT_COMMON_DIR"]) {
    delete env[key];
  }
  return env;
}

/**
 * Runs one `git` command in a directory.
 *
 * Exit code 1 is a normal result for `git grep`: no line matched. Every other
 * non-zero exit code throws, so a failed tool is never read as no hits.
 * @param cwd The directory of the command.
 * @param args The `git` arguments.
 * @returns The exit code and the standard output.
 * @throws BypassToolError When `git` exits with a code of 2 or more.
 */
function runGit(cwd: string, args: string[]): { status: number; stdout: string } {
  try {
    const stdout = execFileSync("git", args, {
      cwd,
      env: cleanGitEnv(),
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, stdout };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    const status = typeof failure.status === "number" ? failure.status : 1;
    if (failure.status === 1) return { status, stdout: failure.stdout ?? "" };
    const detail = (failure.stderr ?? "").trim();
    throw new BypassToolError(
      `git ${args.join(" ")} failed with exit code ${status}${detail ? `: ${detail}` : ""}`,
      status,
    );
  }
}

/**
 * Finds the repository root of a directory with `git rev-parse --show-toplevel`.
 * The helper never uses `process.cwd()` as the root: under `pnpm turbo run test`
 * the working directory is the package folder.
 * @param start The directory to start from.
 * @returns The absolute path of the repository root.
 * @throws BypassToolError When `git` cannot report the root.
 */
export function findRepositoryRoot(start: string = process.cwd()): string {
  const { stdout } = runGit(start, ["rev-parse", "--show-toplevel"]);
  const root = stdout.trim();
  if (!root) throw new BypassToolError("git rev-parse --show-toplevel returned no path", 128);
  return root;
}

/**
 * Tells whether a path is on the allow list.
 *
 * A directory entry ends with `/**` and matches only paths under that
 * directory: `dir/**` matches `dir/x.ts` and `dir/sub/x.ts`, and not
 * `dir-evil/x.ts` or `dirx/x.ts`. An exact entry matches that path only.
 * @param path The repository path.
 * @param allowPaths The entries of the allow list.
 * @returns True when an entry allows the path.
 */
export function isAllowListed(path: string, allowPaths: readonly string[]): boolean {
  return allowPaths.some((entry) => {
    if (entry.endsWith("/**")) {
      const prefix = entry.slice(0, -2);
      return path.startsWith(prefix) && path.length > prefix.length;
    }
    return path === entry;
  });
}

/**
 * Tells whether a path is excluded from the grep set (spec section 6.6).
 *
 * The exclusions match path segments, not words: `dist` excludes
 * `packages/x/dist/y.js` and not `apps/x/lib/distribution/y.ts`.
 * @param path The repository path.
 * @returns True when the path is excluded.
 */
export function isExcludedPath(path: string): boolean {
  return path.split("/").some(
    (segment) =>
      EXCLUDED_SEGMENTS.includes(segment) ||
      /\.test\./.test(segment) ||
      /\.spec\./.test(segment) ||
      segment.endsWith(".draft"),
  );
}

/**
 * Tells whether a path is inside the scope of the grep set.
 * @param path The repository path.
 * @returns True for a path under `apps/` or `packages/` with a scanned extension.
 */
function isInScope(path: string): boolean {
  return (
    INCLUDED_DIRECTORIES.some((directory) => path.startsWith(directory)) &&
    SCANNED_EXTENSIONS.some((extension) => path.endsWith(extension))
  );
}

/**
 * Orders two hits by source path, line and pattern.
 * @param left The first hit.
 * @param right The second hit.
 * @returns The order result.
 */
function compareHits(left: BypassHit, right: BypassHit): number {
  return (
    compareStableStrings(left.sourcePath, right.sourcePath) ||
    left.line - right.line ||
    compareStableStrings(left.pattern, right.pattern)
  );
}

/** The compiled regular expressions of the pattern groups, to attribute a matched line. */
const PATTERN_REGEXPS: readonly RegExp[] = PATTERN_GROUPS.map((group) => new RegExp(group.pattern));

/**
 * Collects the hits of the grep set in a repository.
 *
 * The helper runs one `git grep -n -E --untracked` for the six pattern groups
 * from the repository root. The pathspecs limit the scan to the scanned
 * extensions under `apps/` and `packages/`. It removes the excluded paths. It
 * attributes each matched line to the pattern groups whose expression matches
 * the line.
 * @param root The repository root.
 * @returns The hits, sorted by source path, line and pattern.
 * @throws BypassToolError When `git` exits with a code of 2 or more.
 */
export function collectBypassHits(root: string): BypassHit[] {
  const args = ["grep", "-n", "-E", "--untracked", "-I"];
  for (const group of PATTERN_GROUPS) args.push("-e", group.pattern);
  args.push("--", ...GREP_PATHSPECS);
  const { stdout } = runGit(root, args);
  const hits: BypassHit[] = [];
  for (const rawLine of stdout.split("\n")) {
    if (!rawLine) continue;
    const firstColon = rawLine.indexOf(":");
    const secondColon = rawLine.indexOf(":", firstColon + 1);
    if (firstColon <= 0 || secondColon < 0) continue;
    const sourcePath = rawLine.slice(0, firstColon);
    const line = Number(rawLine.slice(firstColon + 1, secondColon));
    if (!Number.isInteger(line)) continue;
    if (!isInScope(sourcePath) || isExcludedPath(sourcePath)) continue;
    const content = rawLine.slice(secondColon + 1);
    PATTERN_GROUPS.forEach((group, index) => {
      if (PATTERN_REGEXPS[index].test(content)) hits.push({ sourcePath, line, pattern: group.pattern });
    });
  }
  hits.sort(compareHits);
  return hits;
}

/**
 * Reads the allow list file of a repository.
 * @param root The repository root.
 * @returns The parsed allow list, with no key removed.
 */
export function readAllowList(root: string): BypassAllowList {
  const parsed = JSON.parse(readFileSync(join(root, ALLOW_LIST_PATH), "utf8")) as BypassAllowList;
  return parsed;
}

/**
 * Reads the baseline file of a repository.
 * @param root The repository root.
 * @returns The parsed baseline, with no key removed.
 */
export function readBaseline(root: string): BypassBaseline {
  const parsed = JSON.parse(readFileSync(join(root, BASELINE_PATH), "utf8")) as BypassBaseline;
  return parsed;
}

/**
 * Tells whether two hits name the same file, line and pattern.
 * @param left The first hit.
 * @param right The second hit.
 * @returns True when every compared field is equal.
 */
function sameHit(left: BypassHit, right: BypassHit): boolean {
  return left.sourcePath === right.sourcePath && left.line === right.line && left.pattern === right.pattern;
}

/**
 * Runs the guard over one repository.
 *
 * A hit outside the allow list that has no baseline entry is new debt. A
 * baseline entry with no current hit needs a baseline reduction. Each migration
 * commit removes its own entries, so the baseline shrinks.
 * @param input The repository root and the parsed lists.
 * @returns The hit count, the new debt and the required reductions.
 * @throws BypassToolError When `git` exits with a code of 2 or more.
 */
export function checkAccountAdapterBypass(input: AccountAdapterBypassInput): BypassReport {
  const hits = collectBypassHits(input.root);
  const remaining = [...input.baseline.entries];
  const newDebt: BypassHit[] = [];
  for (const hit of hits) {
    if (isAllowListed(hit.sourcePath, input.allow.paths)) continue;
    const index = remaining.findIndex((entry) => sameHit(entry, hit));
    if (index >= 0) remaining.splice(index, 1);
    else newDebt.push(hit);
  }
  newDebt.sort(compareHits);
  remaining.sort(compareHits);
  return { hitCount: hits.length, newDebt, baselineReductionRequired: remaining };
}
