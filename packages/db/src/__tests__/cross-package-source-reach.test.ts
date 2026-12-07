/**
 * Red (TS7 follow-up 4, real CI on draft PR #11): the db check-types program
 * must not reach another workspace package's `src/` through a string-literal
 * module specifier.
 *
 * Finding A: in a fresh checkout (no `dist/`), `packages/db` check-types
 * fails because the tsc program pulls `packages/auth` source through a
 * literal dynamic import in `scripts/legacy-reading-transform.ts:74`
 * (`await import("../../auth/src/password.js")`), and `password.ts` imports
 * `@reading-advantage/db`, which needs the `dist/` build. Holding the
 * specifier in a variable keeps tsc from resolving it (repo precedent:
 * `packages/auth/src/__tests__/no-google-signin.test.ts`).
 *
 * The guard scans `packages/db/src` and `packages/db/scripts` for
 * string-literal specifiers (`import()`, `import ... from`, `export ...
 * from`, `require()`, side-effect `import`) that resolve into another
 * package's `src/` directory. Files excluded by `packages/db/tsconfig.json`
 * (the two seed scripts that import the auth hasher by path) are out of the
 * check-types program and out of scope. Comments and plain message strings
 * do not count; a variable-held specifier does not count.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const SELF_FILE = resolve(HERE, "cross-package-source-reach.test.ts");
const PACKAGE_ROOT = resolve(HERE, "../..");
const SELF_PKG = "db";

/** Read the tsconfig `exclude` list of packages/db (files outside the program). */
function tsconfigExcludes(): string[] {
  const path = join(PACKAGE_ROOT, "tsconfig.json");
  if (!existsSync(path)) return [];
  const parsed = JSON.parse(readFileSync(path, "utf8")) as { exclude?: string[] };
  return (parsed.exclude ?? []).map((entry) => resolve(PACKAGE_ROOT, entry));
}

function excluded(file: string, excludes: string[]): boolean {
  return excludes.some((dir) => file === dir || file.startsWith(dir + sep));
}

/** Walk a directory tree for script-like source files. */
function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx|js|mjs|cjs)$/.test(name)) out.push(path);
  }
}

const SPECIFIER_RE =
  /\bimport\s*\(\s*(["'])([^"']+)\1|\bfrom\s*(["'])([^"']+)\3|\brequire\s*\(\s*(["'])([^"']+)\5|\bimport\s+(["'])([^"']+)\7/g;

/**
 * Whether a literal specifier, resolved from the importing file, reaches a
 * different workspace package's `src/` directory.
 * @param spec The literal module specifier text.
 * @param fromFile Absolute path of the importing file.
 * @returns True when the specifier crosses into another package's `src/`.
 */
function isCrossPackageSrc(spec: string, fromFile: string): boolean {
  const bare = spec.match(/^@reading-advantage\/([^/]+)\/src\//);
  if (bare) return bare[1] !== SELF_PKG;
  if (!spec.startsWith(".")) return false;
  const resolved = resolve(dirname(fromFile), spec);
  const match = resolved.match(/[/\\](?:packages|apps)[/\\]([^/\\]+)[/\\]src[/\\]/);
  return Boolean(match && match[1] !== SELF_PKG);
}

/**
 * Find cross-package source-reach specifiers on one source line.
 * Comment-only lines are skipped by the caller.
 * @param line The source line text.
 * @param fromFile Absolute path of the file the line came from.
 * @returns The offending specifier strings on that line.
 */
function lineOffenders(line: string, fromFile: string): string[] {
  const hits: string[] = [];
  SPECIFIER_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SPECIFIER_RE.exec(line)) !== null) {
    const spec = m[2] ?? m[4] ?? m[6] ?? m[8];
    if (spec && isCrossPackageSrc(spec, fromFile)) hits.push(spec);
  }
  return hits;
}

/**
 * Scan one file's text for cross-package source reach, line by line.
 * Comment-only lines and lines inside block comments do not count.
 * @param text The file text.
 * @param fromFile Absolute path used to resolve relative specifiers.
 * @returns `line:spec` strings for every offender.
 */
function scanText(text: string, fromFile: string): string[] {
  const hits: string[] = [];
  let inBlockComment = false;
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    let line = raw;
    if (inBlockComment) {
      const end = line.indexOf("*/");
      if (end === -1) continue;
      inBlockComment = false;
      line = line.slice(end + 2);
    }
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
    line = line.replace(/\/\*.*?\*\//g, "");
    const blockStart = line.indexOf("/*");
    if (blockStart !== -1 && !line.slice(blockStart + 2).includes("*/")) {
      line = line.slice(0, blockStart);
      inBlockComment = true;
    }
    for (const spec of lineOffenders(line, fromFile)) hits.push(`${i + 1}:${spec}`);
  }
  return hits;
}

const TESTS_FIXTURE = join(PACKAGE_ROOT, "src", "__tests__", "fixture.ts");
const SCRIPTS_FIXTURE = join(PACKAGE_ROOT, "scripts", "fixture.ts");

describe("db has no string-literal reach into another package src/", () => {
  it("negative control: the scanner flags literal reaches and passes variable, comment, and message forms", () => {
    const flagged: Array<[string, string]> = [
      [`await import("../../auth/src/password.js")`, SCRIPTS_FIXTURE],
      [`import { x } from "../../../packages/auth/src/y.js"`, TESTS_FIXTURE],
      [`import { x } from "@reading-advantage/auth/src/y.js"`, TESTS_FIXTURE],
      [`export { x } from "../../auth/src/y.js"`, SCRIPTS_FIXTURE],
      [`const y = require("../../auth/src/y.js")`, SCRIPTS_FIXTURE],
    ];
    for (const [src, from] of flagged) {
      expect(scanText(src, from).length, src).toBe(1);
    }
    const clean = [
      `await import(file)`,
      `// await import("../../auth/src/password.js")`,
      `throw new Error("the auth hasher lives at ../../auth/src/password.js")`,
      `import { x } from "../../scripts/legacy-reading-transform.js"`,
      `import { x } from "@reading-advantage/db/schema"`,
    ];
    for (const src of clean) {
      expect(scanText(src, TESTS_FIXTURE).length, src).toBe(0);
    }
  });

  it("RED: no db source or script reaches another package src/ by literal specifier", () => {
    const excludes = tsconfigExcludes();
    const files: string[] = [];
    walk(join(PACKAGE_ROOT, "src"), files);
    walk(join(PACKAGE_ROOT, "scripts"), files);
    const offenders: string[] = [];
    for (const file of files) {
      if (file === SELF_FILE || excluded(file, excludes)) continue;
      const text = readFileSync(file, "utf8");
      for (const hit of scanText(text, file)) {
        offenders.push(`${relative(PACKAGE_ROOT, file)}:${hit}`);
      }
    }
    expect(
      `cross_package_src_reach_count=${offenders.length} (${offenders.join(", ")})`,
    ).toBe("cross_package_src_reach_count=0 ()");
  });
});
