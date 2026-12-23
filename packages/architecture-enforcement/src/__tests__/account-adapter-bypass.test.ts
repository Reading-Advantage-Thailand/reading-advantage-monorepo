import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  BypassToolError,
  bypassPatternGroups,
  checkAccountAdapterBypass,
  collectBypassHits,
  findRepositoryRoot,
  isAllowListed,
  isExcludedPath,
  readAllowList,
  readBaseline,
  type BypassAllowList,
  type BypassBaseline,
  type BypassHit,
} from "../account-adapter-bypass.js";
import { compareStableStrings } from "../stable-order.js";

/**
 * Phase 4 guard tests (FR-13, spec section 7, test-strategy 8.1).
 *
 * The helper `account-adapter-bypass.ts` runs the `git grep -n -E` set of spec
 * section 6.6 and compares the hits with an allow list and a shrinking
 * baseline. The first commit holds only the AC-3, `new-debt` and
 * `baseline-reduction-required` tests and their neighbours. The AC-4 test is
 * not here (D33): it enters in Phase 4 task 7, after the baseline is empty.
 *
 * Plain vitest. No hash. A temporary git repository holds each synthetic call,
 * and the helper takes the repository root as a parameter.
 */

/** The pattern groups of spec section 6.6, in the order of the spec. */
const SPEC_PATTERNS = [
  "validateSession|createSession|deleteSession|revokeAllUserSessions",
  "SESSION_COOKIE_NAME|session_token",
  "hashPassword|verifyPassword|rehashOnLogin|adoptLegacyPassword|createCredentialAccount",
  "checkRateLimit|recordFailure|resetLimit|consumeRateLimit|configurePostgresRateLimiter",
  "recordAuditEvent",
  "from\\((accounts|sessions)\\)|insert\\((accounts|sessions)\\)|delete\\((sessions)\\)|update\\((accounts|sessions)\\)",
] as const;

/** One synthetic direct call for each pattern group. Each line matches its own group only. */
const SYNTHETIC_LINES = [
  "await validateSession(token);",
  "const name = SESSION_COOKIE_NAME;",
  "const hash = await hashPassword(password);",
  "await checkRateLimit(key);",
  "await recordAuditEvent(event);",
  "await db.insert(accounts).values(row);",
] as const;

/**
 * The seed and script files of spec sections 6.1 to 6.3 (D28). The list is
 * copied from the spec rows. None of these files is on the allow list.
 */
const SEED_AND_SCRIPT_FILES = [
  "apps/primary-advantage/scripts/issue-temporary-passwords.ts",
  "apps/primary-advantage/scripts/seed-demo.ts",
  "apps/primary-advantage/scripts/seed-host-proof-session.ts",
  "apps/reading-advantage/scripts/create-smoke-user.ts",
  "apps/reading-advantage/scripts/create-system-accounts.ts",
  "apps/reading-advantage/scripts/seed-host-proof-session.ts",
  "apps/reading-advantage/scripts/seed/create-test-session.ts",
  "apps/reading-advantage/scripts/seed/demo-seed.ts",
  "apps/sales-advantage/scripts/verify-legacy-rollback.ts",
  "apps/science-advantage/scripts/create-test-users.ts",
  "apps/science-advantage/scripts/seed-demo-users.ts",
  "apps/science-advantage/scripts/seed/seed-activity-data.ts",
  "apps/science-advantage/scripts/seed/seed-demo-data.ts",
  "packages/db/src/seed/codecamp-users-seed.ts",
  "packages/db/src/seed/primary-qa-seed.ts",
] as const;

/** The temporary directories of one test. */
const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/**
 * Builds the environment of a `git` child process without the variables that a git hook sets.
 * @returns The environment.
 */
function cleanGitEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_PREFIX", "GIT_COMMON_DIR"]) {
    delete env[key];
  }
  return env;
}

/**
 * Runs `git` in a directory.
 * @param cwd The directory.
 * @param args The `git` arguments.
 */
function git(cwd: string, args: string[]): void {
  execFileSync("git", args, { cwd, env: cleanGitEnv(), stdio: "pipe" });
}

/**
 * Makes an empty temporary directory that the test removes after it ends.
 * @returns The absolute path of the directory.
 */
function makeTemporaryDirectory(): string {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "account-adapter-bypass-")));
  temporaryDirectories.push(directory);
  return directory;
}

/**
 * Makes a temporary git repository.
 * @returns The absolute path of the repository root.
 */
function makeRepository(): string {
  const root = makeTemporaryDirectory();
  git(root, ["init", "-q"]);
  return root;
}

/**
 * Writes one file into a repository. The file stays untracked unless `track` is true.
 * @param root The repository root.
 * @param relativePath The path inside the repository.
 * @param content The file text.
 * @param track True to add the file to the index.
 */
function writeRepositoryFile(root: string, relativePath: string, content: string, track = true): void {
  const absolute = join(root, relativePath);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, content);
  if (track) git(root, ["add", "--", relativePath]);
}

/** An allow list with the given paths. */
function allowOf(paths: string[]): BypassAllowList {
  return { schemaVersion: 1, paths };
}

/** A baseline with the given entries. */
function baselineOf(entries: BypassHit[]): BypassBaseline {
  return { schemaVersion: 1, domain: "account-adapter", entries };
}

/** The empty baseline. */
const EMPTY_BASELINE: BypassBaseline = baselineOf([]);

/**
 * Collects every key of a JSON value at every depth.
 * @param value The JSON value.
 * @returns The keys.
 */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value !== null && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => [key, ...keysOf(child)]);
  }
  return [];
}

describe("account adapter bypass guard (FR-13, spec section 7)", () => {
  describe("pattern groups", () => {
    it("the helper holds the six pattern groups of spec section 6.6", () => {
      const groups = bypassPatternGroups();

      expect(groups.map((group) => group.pattern)).toEqual([...SPEC_PATTERNS]);
    });
  });

  describe("AC-3: a direct call outside the allow list and the baseline fails the guard", () => {
    it("AC-3: a synthetic direct call returns new-debt", () => {
      const root = makeRepository();
      SYNTHETIC_LINES.forEach((line, index) => {
        writeRepositoryFile(root, `apps/synthetic/group-${index}.ts`, `${line}\n`);
      });

      const report = checkAccountAdapterBypass({ root, allow: allowOf([]), baseline: EMPTY_BASELINE });

      expect(report.baselineReductionRequired, "no baseline entry exists, so none is stale").toEqual([]);
      expect(report.hitCount, "hitCount counts one hit for each synthetic file").toBe(SYNTHETIC_LINES.length);
      SYNTHETIC_LINES.forEach((_line, index) => {
        expect(
          report.newDebt.filter((hit) => hit.sourcePath === `apps/synthetic/group-${index}.ts`),
          `group ${index} is reported once at line 1 with the pattern of its group`,
        ).toEqual([{ sourcePath: `apps/synthetic/group-${index}.ts`, line: 1, pattern: SPEC_PATTERNS[index] }]);
      });
    });

    it("AC-3: a synthetic direct call in an untracked file returns new-debt", () => {
      const root = makeRepository();
      writeRepositoryFile(root, "apps/synthetic/untracked.ts", "await validateSession(token);\n", false);

      const report = checkAccountAdapterBypass({ root, allow: allowOf([]), baseline: EMPTY_BASELINE });

      expect(report.newDebt.map((hit) => hit.sourcePath)).toEqual(["apps/synthetic/untracked.ts"]);
      expect(report.baselineReductionRequired).toEqual([]);
    });
  });

  describe("new-debt and baseline-reduction-required", () => {
    it("new-debt: a hit outside the allow list with no baseline entry is reported", () => {
      const root = makeRepository();
      writeRepositoryFile(root, "apps/allowed/direct.ts", "await validateSession(token);\n");
      writeRepositoryFile(root, "apps/baselined/direct.ts", "await validateSession(token);\n");
      writeRepositoryFile(root, "apps/fresh/direct.ts", "await validateSession(token);\n");
      const baselinedHit = collectBypassHits(root).filter((hit) => hit.sourcePath === "apps/baselined/direct.ts");

      const report = checkAccountAdapterBypass({
        root,
        allow: allowOf(["apps/allowed/**"]),
        baseline: baselineOf(baselinedHit),
      });

      expect(baselinedHit, "the fixture holds one baselined hit").toHaveLength(1);
      expect(report.newDebt.map((hit) => hit.sourcePath)).toEqual(["apps/fresh/direct.ts"]);
      expect(report.baselineReductionRequired).toEqual([]);
    });

    it("baseline-reduction-required: a baseline entry with no current hit is reported", () => {
      const root = makeRepository();
      writeRepositoryFile(root, "apps/clean/direct.ts", "export const value = 1;\n");
      writeRepositoryFile(root, "apps/drift/direct.ts", "\n\nawait validateSession(token);\n");
      writeRepositoryFile(root, "apps/pattern/direct.ts", "await validateSession(token);\n");
      const goneEntry: BypassHit = { sourcePath: "apps/clean/direct.ts", line: 1, pattern: SPEC_PATTERNS[0] };
      const driftEntry: BypassHit = { sourcePath: "apps/drift/direct.ts", line: 1, pattern: SPEC_PATTERNS[0] };
      const patternEntry: BypassHit = { sourcePath: "apps/pattern/direct.ts", line: 1, pattern: SPEC_PATTERNS[1] };

      const report = checkAccountAdapterBypass({
        root,
        allow: allowOf([]),
        baseline: baselineOf([goneEntry, driftEntry, patternEntry]),
      });

      expect(
        [...report.baselineReductionRequired].sort((left, right) => compareStableStrings(left.sourcePath, right.sourcePath)),
        "an entry with no hit, an entry at a moved line and an entry of another group are all stale",
      ).toEqual([goneEntry, driftEntry, patternEntry]);
      expect(
        report.newDebt.map((hit) => `${hit.sourcePath}:${hit.line}`).sort(),
        "the moved hit and the hit of the other group have no matching entry, so each is new debt",
      ).toEqual(["apps/drift/direct.ts:3", "apps/pattern/direct.ts:1"]);
    });

    it("repository state: the real repository returns no new-debt and no baseline-reduction-required", () => {
      const root = findRepositoryRoot(process.cwd());

      const report = checkAccountAdapterBypass({
        root,
        allow: readAllowList(root),
        baseline: readBaseline(root),
      });

      expect(report.hitCount, "the grep ran and found hits").toBeGreaterThan(0);
      expect(report.newDebt, "every hit is allow-listed or baselined").toEqual([]);
      expect(report.baselineReductionRequired, "every baseline entry still has a hit").toEqual([]);
    }, 30_000);
  });

  describe("allow list matching", () => {
    it("allow list: a directory entry dir/** allows dir/x.ts and does not allow dir-evil/x.ts or dirx/x.ts", () => {
      const allow = ["dir/**"];

      expect(isAllowListed("dir/x.ts", allow)).toBe(true);
      expect(isAllowListed("dir/sub/x.ts", allow)).toBe(true);
      expect(isAllowListed("dir-evil/x.ts", allow)).toBe(false);
      expect(isAllowListed("dirx/x.ts", allow)).toBe(false);
      expect(isAllowListed("other/dir/x.ts", allow)).toBe(false);
    });

    it("allow list: an exact entry allows that path only", () => {
      const allow = ["apps/a/file.ts"];

      expect(isAllowListed("apps/a/file.ts", allow)).toBe(true);
      expect(isAllowListed("apps/a/file.tsx", allow)).toBe(false);
      expect(isAllowListed("apps/a/file.ts.bak", allow)).toBe(false);
      expect(isAllowListed("other/apps/a/file.ts", allow)).toBe(false);
      expect(isAllowListed("apps/a/file", allow)).toBe(false);
    });
  });

  describe("exclusion matching", () => {
    it("exclusion: a hit under __tests__, *.test.*, *.spec.*, *.draft, dist, node_modules, .next or measure is not reported", () => {
      const excluded = [
        "apps/x/__tests__/y.ts",
        "packages/x/src/__tests__/deep/y.ts",
        "apps/x/y.test.ts",
        "apps/x/y.spec.tsx",
        "apps/x/y.draft",
        "packages/x/dist/y.js",
        "apps/x/node_modules/y/index.js",
        "apps/x/.next/server/y.js",
        "apps/x/measure/y.ts",
      ];
      const root = makeRepository();
      for (const path of excluded) writeRepositoryFile(root, path, "await validateSession(token);\n");
      writeRepositoryFile(root, "apps/x/kept.ts", "await validateSession(token);\n");

      const hits = collectBypassHits(root);

      expect(
        excluded.map((path) => isExcludedPath(path)),
        "isExcludedPath is true for every excluded shape",
      ).toEqual(excluded.map(() => true));
      expect(hits.map((hit) => hit.sourcePath), "only the file that no exclusion covers is reported").toEqual([
        "apps/x/kept.ts",
      ]);
    });

    it("exclusion: a hit in apps/x/lib/measure-utils/y.ts or apps/x/lib/testing/y.ts is reported", () => {
      const reported = [
        "apps/x/lib/measure-utils/y.ts",
        "apps/x/lib/testing/y.ts",
        "apps/x/lib/distribution/y.ts",
        "apps/x/lib/test-helpers/y.ts",
      ];
      const root = makeRepository();
      for (const path of reported) writeRepositoryFile(root, path, "await validateSession(token);\n");

      const hits = collectBypassHits(root);

      expect(
        reported.map((path) => isExcludedPath(path)),
        "the exclusions match path segments, not words",
      ).toEqual(reported.map(() => false));
      expect(hits.map((hit) => hit.sourcePath).sort()).toEqual([...reported].sort());
    });

    it("scope: a hit outside apps/ and packages/ or in another extension is not reported", () => {
      const root = makeRepository();
      writeRepositoryFile(root, "tools/direct.ts", "await validateSession(token);\n");
      writeRepositoryFile(root, "apps/x/notes.md", "await validateSession(token);\n");
      writeRepositoryFile(root, "apps/x/kept.mjs", "await validateSession(token);\n");

      const hits = collectBypassHits(root);

      expect(hits.map((hit) => hit.sourcePath)).toEqual(["apps/x/kept.mjs"]);
    });
  });

  describe("file shape", () => {
    it("file shape: the baseline has the keys schemaVersion, domain and entries and nothing else", () => {
      const root = findRepositoryRoot(process.cwd());

      const baseline = readBaseline(root);

      expect(Object.keys(baseline).sort()).toEqual(["domain", "entries", "schemaVersion"]);
      expect(baseline.schemaVersion).toBe(1);
      expect(baseline.domain).toBe("account-adapter");
      expect(Array.isArray(baseline.entries)).toBe(true);
    });

    it("file shape: the allow list has the keys schemaVersion and paths and nothing else", () => {
      const root = findRepositoryRoot(process.cwd());

      const allow = readAllowList(root);

      expect(Object.keys(allow).sort()).toEqual(["paths", "schemaVersion"]);
      expect(allow.schemaVersion).toBe(1);
      expect(allow.paths.length, "allowPaths is not empty").toBeGreaterThan(0);
    });

    it("file shape: each entry has sourcePath, line and pattern only, and the entries are sorted", () => {
      const root = findRepositoryRoot(process.cwd());

      const { entries } = readBaseline(root);

      for (const entry of entries) {
        expect(Object.keys(entry).sort(), `entry ${entry.sourcePath}:${entry.line}`).toEqual([
          "line",
          "pattern",
          "sourcePath",
        ]);
        expect(typeof entry.sourcePath).toBe("string");
        expect(Number.isInteger(entry.line)).toBe(true);
        expect(typeof entry.pattern).toBe("string");
      }
      const sorted = [...entries].sort(
        (left, right) =>
          compareStableStrings(left.sourcePath, right.sourcePath) ||
          left.line - right.line ||
          compareStableStrings(left.pattern, right.pattern),
      );
      expect(entries, "the entries are sorted by sourcePath, line and pattern").toEqual(sorted);
    });

    it("file shape: no key of the baseline or the allow list matches hash, sha, checksum or digest", () => {
      const root = findRepositoryRoot(process.cwd());

      const keys = [...keysOf(readBaseline(root)), ...keysOf(readAllowList(root))];

      expect(keys.length, "keyCount is above zero, so the check reads real keys").toBeGreaterThan(0);
      expect(keys.filter((key) => /hash|sha|checksum|digest/i.test(key))).toEqual([]);
    });
  });

  describe("seed and script rule (D28)", () => {
    it("seed and script rule: no seed or script file of spec sections 6.1 to 6.3 is on the allow list", () => {
      const root = findRepositoryRoot(process.cwd());

      const { paths } = readAllowList(root);

      expect(paths.length, "allowPaths is not empty").toBeGreaterThan(0);
      expect(
        isAllowListed("packages/auth/src/account-adapter/index.ts", paths),
        "control: a file of group 1 of spec section 7 is allowed, so the list is read",
      ).toBe(true);
      expect(SEED_AND_SCRIPT_FILES.filter((path) => isAllowListed(path, paths))).toEqual([]);
    });
  });

  describe("tool failure and repository root", () => {
    it("tool failure: a git grep exit code of 2 or more fails the test", () => {
      const notARepository = makeTemporaryDirectory();

      let thrown: unknown = null;
      try {
        collectBypassHits(notARepository);
      } catch (error) {
        thrown = error;
      }

      expect(thrown, "a failed git grep must throw, never read as no hits").toBeInstanceOf(BypassToolError);
      expect((thrown as BypassToolError).exitCode).toBeGreaterThanOrEqual(2);
    });

    it("tool failure: the helper finds the repository root with git rev-parse --show-toplevel and not process.cwd()", () => {
      const root = makeRepository();
      writeRepositoryFile(root, "apps/deep/nested/direct.ts", "await validateSession(token);\n");
      const nested = join(root, "apps", "deep", "nested");

      const found = findRepositoryRoot(nested);

      expect(realpathSync(found), "a nested directory resolves to the repository root").toBe(root);
      expect(
        existsSync(join(findRepositoryRoot(process.cwd()), "packages", "architecture-enforcement", "package.json")),
        "from the package folder, the root is the repository root and not the package folder",
      ).toBe(true);
      expect(collectBypassHits(found).map((hit) => hit.sourcePath)).toEqual(["apps/deep/nested/direct.ts"]);
    });
  });
});
