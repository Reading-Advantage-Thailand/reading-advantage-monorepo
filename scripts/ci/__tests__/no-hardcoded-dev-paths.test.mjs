/**
 * Red (TS7 follow-up 7, real CI run 47775144959 on draft PR #11): test
 * files must not hardcode the dev-machine scratch path. A scratch
 * location must come from `os.tmpdir()`.
 *
 * Finding C: `apps/www-reading-advantage/src/lib/__tests__/primary-page-images.test.ts:428`
 * calls `mkdtempSync(join("/tmp/opencode", ...))`. That path exists on
 * the dev machine. It does not exist in CI. The test fails with ENOENT.
 *
 * The guard scans every `__tests__` folder under `apps/` and
 * `packages/`. It skips `node_modules` and `dist`. It fails with the
 * file and line of each hit.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The hardcoded dev-machine scratch path. Tests must not name it. */
const DEV_PATH = "/tmp/opencode";

/** Text extensions that the scan reads. Other files stay unscanned. */
const TEXT_EXTS = new Set([".cjs", ".cts", ".js", ".jsx", ".mjs", ".mts", ".ts", ".tsx"]);

/** Folder names that the scan never enters. */
const SKIP_DIRS = new Set([".next", "dist", "node_modules"]);

/**
 * Collect every `__tests__` folder under one root folder.
 * @param {string} dir The folder to walk.
 * @param {string[]} out The collected folders.
 * @returns {void}
 */
function collectTestDirs(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.name === "__tests__") out.push(full);
    collectTestDirs(full, out);
  }
}

/**
 * Read one file and return the line numbers that name the dev path.
 * @param {string} file The absolute file path.
 * @returns {number[]} The 1-based line numbers with a hit.
 */
function devPathLines(file) {
  const lines = [];
  const text = readFileSync(file, "utf8");
  const rows = text.split("\n");
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].includes(DEV_PATH)) lines.push(i + 1);
  }
  return lines;
}

/**
 * Scan one `__tests__` folder for the dev path.
 * @param {string} root The scan root, for relative hit paths.
 * @param {string} dir The `__tests__` folder.
 * @param {string[]} hits The collected `path:line` hits.
 * @returns {void}
 */
function scanTestDir(root, dir, hits) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) scanTestDir(root, join(dir, entry.name), hits);
      continue;
    }
    if (!entry.isFile() || !TEXT_EXTS.has(extname(entry.name))) continue;
    const full = join(dir, entry.name);
    for (const line of devPathLines(full)) {
      hits.push(`${relative(root, full)}:${line}`);
    }
  }
}

/**
 * Scan a tree for the dev path in test files.
 * The scan covers `apps/**` and `packages/**` test folders.
 * @param {string} root The tree root.
 * @returns {string[]} Sorted `path:line` hits, relative to the root.
 */
function scanTree(root) {
  const dirs = [];
  collectTestDirs(join(root, "apps"), dirs);
  collectTestDirs(join(root, "packages"), dirs);
  const hits = [];
  for (const dir of dirs) scanTestDir(root, dir, hits);
  hits.sort();
  return hits;
}

/**
 * Write a fixture file and its parent folders.
 * @param {string} root The scratch root.
 * @param {string} rel The file path under the root.
 * @param {string} text The file text.
 * @returns {void}
 */
function writeFixture(root, rel, text) {
  const full = join(root, rel);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, text);
}

describe("no hardcoded dev-machine scratch path in test files", () => {
  it("negative control: the scanner flags the literal path and passes tmpdir forms", () => {
    const scratch = mkdtempSync(join(tmpdir(), "no-hardcoded-dev-paths-"));
    try {
      writeFixture(
        scratch,
        "apps/demo/__tests__/bad.test.ts",
        `const root = mkdtempSync(join("/tmp/opencode", "x-"));\n`,
      );
      writeFixture(
        scratch,
        "apps/demo/__tests__/good.test.ts",
        `import { tmpdir } from "node:os";\nconst root = mkdtempSync(join(tmpdir(), "x-"));\n`,
      );
      writeFixture(
        scratch,
        "apps/demo/__tests__/node_modules/bad.test.ts",
        `const root = "/tmp/opencode/x-";\n`,
      );
      writeFixture(
        scratch,
        "packages/demo/src/__tests__/nested/bad2.ts",
        `// line one\n// line two\nconst root = "/tmp/opencode/y-";\n`,
      );
      writeFixture(
        scratch,
        "packages/demo/src/__tests__/dist/bad3.ts",
        `const root = "/tmp/opencode/z-";\n`,
      );
      expect(scanTree(scratch)).toEqual([
        "apps/demo/__tests__/bad.test.ts:1",
        "packages/demo/src/__tests__/nested/bad2.ts:3",
      ]);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });

  it("RED: no test file under apps/ or packages/ names the dev-machine scratch path", () => {
    const hits = scanTree(REPO_ROOT);
    expect(hits, hits.join("\n")).toEqual([]);
  });
});
