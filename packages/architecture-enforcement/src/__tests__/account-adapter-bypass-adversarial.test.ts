import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  bypassPatternGroups,
  checkAccountAdapterBypass,
  findRepositoryRoot,
  isExcludedPath,
  readAllowList,
  type BypassAllowList,
  type BypassBaseline,
  type BypassHit,
} from "../account-adapter-bypass.js";

/**
 * Phase 4 adversarial rows of the bypass guard (test-strategy 8.7).
 *
 * The rows try to evade the guard: an import that hides the direct call
 * behind another name or a dynamic import, a star re-export, a repository
 * path that only looks like an allow-list entry, and a direct call in a
 * file extension that the grep set does not scan. Each row runs the real
 * helper. Plain vitest, no hash.
 */

/** Code extensions that the grep set of spec section 6.6 does not scan. */
const UNSCANNED_CODE_EXTENSIONS = [".mts", ".cts", ".mjsx", ".cjsx", ".es"] as const;

/**
 * The extensions of the hit files that the scan set does not cover by
 * design: documentation, migration snapshots, data and shell text. The
 * inventory row of this file fails when a hit appears in any other
 * unscanned extension, so a new code extension cannot slip in silently.
 */
const DOCUMENTED_NON_CODE_EXTENSIONS = [
  ".md",
  ".json",
  ".sql",
  ".sh",
  ".html",
  ".css",
  ".txt",
  ".yaml",
  ".yml",
  ".py",
] as const;

/** The extensions that the grep set scans (spec section 6.6). */
const SCANNED_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"] as const;

/** The top-level directories that the grep set covers. */
const INCLUDED_DIRECTORIES = ["apps/", "packages/"] as const;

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
 * Runs `git grep -n -E --untracked -I` with the six pattern groups over given pathspecs.
 * The `-m 1` keeps one matching line per file, so a full-repository scan stays
 * fast and still names every hit file.
 * @param root The repository root.
 * @param pathspecs The pathspecs of the scan.
 * @returns The exit code and the standard output.
 */
function grepPatterns(
  root: string,
  pathspecs: readonly string[],
): { status: number; stdout: string } {
  const args = ["grep", "-n", "-E", "--untracked", "-I", "-m", "1"];
  for (const group of bypassPatternGroups()) args.push("-e", group.pattern);
  args.push("--", ...pathspecs);
  try {
    const stdout = execFileSync("git", args, {
      cwd: root,
      env: cleanGitEnv(),
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, stdout };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string };
    if (failure.status === 1) return { status: 1, stdout: failure.stdout ?? "" };
    throw error;
  }
}

/**
 * Makes a temporary git repository.
 * @returns The absolute path of the repository root.
 */
function makeRepository(): string {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "bypass-adversarial-")));
  temporaryDirectories.push(directory);
  execFileSync("git", ["init", "-q"], { cwd: directory, env: cleanGitEnv(), stdio: "pipe" });
  return directory;
}

/**
 * Writes and tracks one file into a repository.
 * @param root The repository root.
 * @param relativePath The path inside the repository.
 * @param content The file text.
 */
function writeRepositoryFile(root: string, relativePath: string, content: string): void {
  const absolute = join(root, relativePath);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, content);
  execFileSync("git", ["add", "--", relativePath], { cwd: root, env: cleanGitEnv(), stdio: "pipe" });
}

/** An empty baseline. */
const EMPTY_BASELINE: BypassBaseline = { schemaVersion: 1, domain: "account-adapter", entries: [] };

/** The direct call line that every synthetic file below holds. */
const DIRECT_CALL = "await validateSession(token);\n";

/** The timeout of one row that greps the real repository (a full scan). */
const GREP_ROW_TIMEOUT = 60_000;

describe("bypass guard adversarial rows (test-strategy 8.7)", () => {
  describe("evasion by file extension", () => {
    it("S-4: no hit exists in a code extension that the grep set does not scan", () => {
      const root = findRepositoryRoot(process.cwd());
      const pathspecs = UNSCANNED_CODE_EXTENSIONS.flatMap((extension) =>
        INCLUDED_DIRECTORIES.map((directory) => `:(glob)${directory}**/*${extension}`),
      );

      const unscanned = grepPatterns(root, pathspecs);

      expect(unscanned.status, "git grep ran and found no line").toBe(1);
      expect(unscanned.stdout, "no direct call hides in an unscanned code extension").toBe("");
    }, GREP_ROW_TIMEOUT);

    it("S-4 control: the same grep over a scanned extension returns hits, so the row above is not vacuous", () => {
      const root = findRepositoryRoot(process.cwd());
      const pathspecs = SCANNED_EXTENSIONS.flatMap((extension) =>
        INCLUDED_DIRECTORIES.map((directory) => `:(glob)${directory}**/*${extension}`),
      );

      const scanned = grepPatterns(root, pathspecs);

      expect(scanned.status, "git grep ran and found lines").toBe(0);
      expect(scanned.stdout.split("\n").filter(Boolean).length).toBeGreaterThan(0);
    }, GREP_ROW_TIMEOUT);

    it("S-4 inventory: every hit of the unrestricted grep sits in a scanned or documented non-code extension", () => {
      const root = findRepositoryRoot(process.cwd());
      const unscannedHitFiles = new Set<string>();
      for (const directory of INCLUDED_DIRECTORIES) {
        const { status, stdout } = grepPatterns(root, [`:(glob)${directory}**`]);
        expect(status, "the unrestricted grep ran").toBe(0);
        for (const line of stdout.split("\n")) {
          if (!line) continue;
          const sourcePath = line.slice(0, line.indexOf(":"));
          if (isExcludedPath(sourcePath)) continue;
          const extension = sourcePath.slice(sourcePath.lastIndexOf("."));
          if (SCANNED_EXTENSIONS.includes(extension as never)) continue;
          unscannedHitFiles.add(sourcePath);
        }
      }

      const offenders = [...unscannedHitFiles].filter(
        (path) => !DOCUMENTED_NON_CODE_EXTENSIONS.includes(path.slice(path.lastIndexOf(".")) as never),
      );
      expect(
        offenders,
        "a hit in an unscanned extension outside the documented non-code list is guard evasion",
      ).toEqual([]);
      expect(unscannedHitFiles.size, "the inventory row read real hits").toBeGreaterThan(0);
    }, GREP_ROW_TIMEOUT * 2);
  });

  describe("evasion by import shape", () => {
    it("AC-3: an aliased import of a direct call is new-debt", () => {
      const root = makeRepository();
      writeRepositoryFile(
        root,
        "apps/synthetic/aliased.ts",
        'import { validateSession as v } from "@reading-advantage/auth";\nawait v(token);\n',
      );

      const report = checkAccountAdapterBypass({ root, allow: { schemaVersion: 1, paths: [] }, baseline: EMPTY_BASELINE });

      expect(report.newDebt.map((hit) => `${hit.sourcePath}:${hit.line}`)).toEqual([
        "apps/synthetic/aliased.ts:1",
      ]);
    });

    it("AC-3: a dynamic import of a direct call is new-debt", () => {
      const root = makeRepository();
      writeRepositoryFile(
        root,
        "apps/synthetic/dynamic.ts",
        'const { validateSession } = await import("@reading-advantage/auth");\nawait validateSession(token);\n',
      );

      const report = checkAccountAdapterBypass({ root, allow: { schemaVersion: 1, paths: [] }, baseline: EMPTY_BASELINE });

      expect(report.newDebt.map((hit) => `${hit.sourcePath}:${hit.line}`).sort()).toEqual([
        "apps/synthetic/dynamic.ts:1",
        "apps/synthetic/dynamic.ts:2",
      ]);
    });

    it("AC-3: a star re-export alone is no hit, and every caller that names the word hits", () => {
      const root = makeRepository();
      writeRepositoryFile(root, "apps/synthetic/barrel.ts", 'export * from "@reading-advantage/auth";\n');
      writeRepositoryFile(
        root,
        "apps/synthetic/caller.ts",
        'import { validateSession } from "./barrel.js";\nawait validateSession(token);\n',
      );

      const report = checkAccountAdapterBypass({ root, allow: { schemaVersion: 1, paths: [] }, baseline: EMPTY_BASELINE });

      expect(
        report.newDebt.filter((hit) => hit.sourcePath === "apps/synthetic/barrel.ts"),
        "the re-export line names no pattern word",
      ).toEqual([]);
      expect(report.newDebt.filter((hit) => hit.sourcePath === "apps/synthetic/caller.ts").map((hit) => hit.line)).toEqual([1, 2]);
    });
  });

  describe("evasion by allow-list look-alike paths", () => {
    it("AC-3: a path that only looks like an allow-list entry is new-debt against the real allow list", () => {
      const realRoot = findRepositoryRoot(process.cwd());
      const realAllow = readAllowList(realRoot);
      const lookAlikes = [
        "packages/auth/src/account-adapter-evil/x.ts",
        "packages/auth/src/account-adapterx/x.ts",
        "apps/storytime/lib/auth/cookie.tsx",
        "packages/auth/src/server.tsx",
        "apps/evil/storytime/lib/auth/cookie.ts",
      ];
      const root = makeRepository();
      for (const path of lookAlikes) writeRepositoryFile(root, path, DIRECT_CALL);

      const report = checkAccountAdapterBypass({ root, allow: realAllow, baseline: EMPTY_BASELINE });

      expect(report.newDebt.map((hit: BypassHit) => hit.sourcePath).sort()).toEqual([...lookAlikes].sort());
    });

    it("AC-3 control: the real allow list still allows its own entries, so the row above reads it", () => {
      const realRoot = findRepositoryRoot(process.cwd());
      const allow: BypassAllowList = readAllowList(realRoot);
      const root = makeRepository();
      writeRepositoryFile(root, "apps/storytime/lib/auth/cookie.ts", DIRECT_CALL);
      writeRepositoryFile(root, "packages/auth/src/account-adapter/credentials.ts", DIRECT_CALL);

      const report = checkAccountAdapterBypass({ root, allow, baseline: EMPTY_BASELINE });

      expect(report.newDebt).toEqual([]);
      expect(report.hitCount).toBeGreaterThanOrEqual(2);
    });
  });
});
