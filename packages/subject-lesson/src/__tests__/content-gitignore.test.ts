import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Privacy rule 1: no lesson JSON and no content folder is tracked by git under
 * the Science, Math and Zhongwen apps or the shared package.
 *
 * The test prints only a labelled count of content files, never a content path
 * or lesson text.
 */

const REPO_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const TRACKED_ROOTS = [
  "apps/science",
  "apps/math",
  "apps/zhongwen",
  "packages/subject-lesson",
] as const;

/**
 * Path-context exclusions only: config files and the UI message folder. No bare
 * English word sits in this list (anti-pattern A7). The `messages/` project
 * holds UI labels such as Thai button text, not lesson content.
 */
const EXCLUSION_TOKENS = [
  "package.json",
  "tsconfig.json",
  "tsconfig.build.json",
  "tsconfig.*.json",
  "messages/",
] as const;

/** True when a path segment of `relativePath` matches one exclusion token. */
function tokenMatches(relativePath: string, token: string): boolean {
  const segments = relativePath.split("/");
  if (token.endsWith("/")) {
    return segments.includes(token.slice(0, -1));
  }
  if (token.includes("*")) {
    const pattern = new RegExp(
      `^${token
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")}$`,
    );
    return segments.some((segment) => pattern.test(segment));
  }
  return segments.includes(token);
}

/** True when a tracked path under a root is lesson content or a content folder. */
function isContentPath(relativePath: string): boolean {
  if (EXCLUSION_TOKENS.some((token) => tokenMatches(relativePath, token))) {
    return false;
  }
  const segments = relativePath.split("/");
  const directorySegments = segments.slice(0, -1);
  if (directorySegments.includes("content")) {
    return true;
  }
  return relativePath.endsWith(".json");
}

type RootScan = {
  root: string;
  status: "absent" | "present";
  contentFiles: string[];
};

/** Scans the tracked files under one repo-relative root. */
function scanRoot(repoRoot: string, root: string): RootScan {
  if (!existsSync(join(repoRoot, root))) {
    return { root, status: "absent", contentFiles: [] };
  }
  const output = execFileSync(
    "git",
    ["-C", repoRoot, "ls-files", "-z", "--", root],
    { encoding: "utf8" },
  );
  const tracked = output.split("\0").filter((line) => line.length > 0);
  return {
    root,
    status: "present",
    contentFiles: tracked.filter(isContentPath),
  };
}

describe("S3 content gitignore", () => {
  it("no lesson JSON or content folder is tracked under the four roots", () => {
    // The scan itself must recognise a content path and allow a config path, so
    // an empty result is not a hollow pass.
    expect(isContentPath("apps/science/content/p3-b1/s01.json")).toBe(true);
    expect(isContentPath("apps/math/p3-b1/m01.json")).toBe(true);
    expect(isContentPath("packages/subject-lesson/package.json")).toBe(false);
    expect(isContentPath("apps/science/messages/th.json")).toBe(false);

    const scans = TRACKED_ROOTS.map((root) => scanRoot(REPO_ROOT, root));
    const hits = scans.flatMap((scan) => scan.contentFiles);
    const report = `tracked content files: ${hits.length}`;
    console.log(report);
    const parsed = Number(/^tracked content files: (\d+)$/.exec(report)?.[1] ?? "NaN");
    expect(parsed).toBe(0);
  });

  it("the gitignore holds the apps content pattern", () => {
    const gitignore = readFileSync(join(REPO_ROOT, ".gitignore"), "utf8");
    const lines = gitignore.split(/\r?\n/).map((line) => line.trim());
    expect(lines).toContain("apps/*/content/");
  });

  it("an absent app directory counts as absent and passes", () => {
    const absentRoot =
      TRACKED_ROOTS.find((root) => !existsSync(join(REPO_ROOT, root))) ??
      "apps/zhongwen-absent-probe";
    const scan = scanRoot(REPO_ROOT, absentRoot);
    console.log(`absent root: ${absentRoot} (status: ${scan.status})`);
    expect(scan.status).toBe("absent");
    expect(scan.contentFiles).toEqual([]);
  });

  it("the tracked-file scan excludes only path contexts", () => {
    const pathToken = /^[\w./*-]+$/;
    expect(EXCLUSION_TOKENS.length).toBeGreaterThan(0);
    for (const token of EXCLUSION_TOKENS) {
      expect(token).toMatch(pathToken);
    }
    // A bare English phrase with a space must fail the rule.
    expect("never do not").not.toMatch(pathToken);
  });
});
