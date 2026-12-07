/**
 * Red (TS7 follow-up 8, real CI run 47791190858 on draft PR #11):
 * `packages/sales-knowledge` must declare `@reading-advantage/db`.
 *
 * The sales-knowledge tests import
 * `apps/sales-advantage/scripts/static-seed.ts`. That file imports
 * `@reading-advantage/db/client`. The db exports map points to `dist`.
 * Turbo never builds db before the sales-knowledge test task. The
 * dependency is missing in the package file and in the lockfile importer.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The dependency name that sales-knowledge must declare. */
const DB_DEPENDENCY = "@reading-advantage/db";

/**
 * Report whether a package file text declares the db dependency.
 * @param {string} text The `package.json` text.
 * @returns {boolean} True when deps or devDeps list the dependency.
 */
function declaresDbDependency(text) {
  const parsed = JSON.parse(text);
  return Boolean(
    parsed?.dependencies?.[DB_DEPENDENCY] ||
      parsed?.devDependencies?.[DB_DEPENDENCY],
  );
}

/**
 * Extract the sales-knowledge importer block from a lockfile text.
 * @param {string} text The `pnpm-lock.yaml` text.
 * @returns {string} The importer block, or an empty string.
 */
function salesKnowledgeImporterBlock(text) {
  const marker = "\n  packages/sales-knowledge:\n";
  const start = text.indexOf(marker);
  if (start === -1) return "";
  const rest = text.slice(start + marker.length);
  const next = rest.search(/\n  \S[^:\n]*:\n/);
  return next === -1 ? rest : rest.slice(0, next);
}

/**
 * Report whether a lockfile text lists db in the sales-knowledge importer.
 * @param {string} text The `pnpm-lock.yaml` text.
 * @returns {boolean} True when the importer block names the dependency.
 */
function lockfileDeclaresDb(text) {
  return salesKnowledgeImporterBlock(text).includes(`'${DB_DEPENDENCY}':`);
}

describe("sales-knowledge declares the db dependency", () => {
  it("negative control: the parsers pass a declared dependency and flag its absence", () => {
    const goodPkg = `{"dependencies":{"@reading-advantage/db":"workspace:*"}}`;
    expect(declaresDbDependency(goodPkg)).toBe(true);
    const goodDev = `{"devDependencies":{"@reading-advantage/db":"workspace:*"}}`;
    expect(declaresDbDependency(goodDev)).toBe(true);
    const badPkg = `{"dependencies":{"zod":"^4.1.12"}}`;
    expect(declaresDbDependency(badPkg)).toBe(false);
    const goodLock = `importers:\n  packages/sales-knowledge:\n    dependencies:\n      '@reading-advantage/db':\n        specifier: workspace:*\n  packages/srs-engine:\n    dependencies:\n      zod:\n`;
    expect(lockfileDeclaresDb(goodLock)).toBe(true);
    const badLock = `importers:\n  packages/sales-knowledge:\n    dependencies:\n      zod:\n  packages/srs-engine:\n    dependencies:\n      '@reading-advantage/db':\n`;
    expect(lockfileDeclaresDb(badLock)).toBe(false);
  });

  it("RED: packages/sales-knowledge/package.json lists @reading-advantage/db", () => {
    const text = readFileSync(
      join(REPO_ROOT, "packages/sales-knowledge/package.json"),
      "utf8",
    );
    expect(
      declaresDbDependency(text),
      "packages/sales-knowledge/package.json must list @reading-advantage/db in dependencies or devDependencies",
    ).toBe(true);
  });

  it("RED: pnpm-lock.yaml sales-knowledge importer lists @reading-advantage/db", () => {
    const text = readFileSync(join(REPO_ROOT, "pnpm-lock.yaml"), "utf8");
    expect(
      lockfileDeclaresDb(text),
      "pnpm-lock.yaml packages/sales-knowledge importer must list @reading-advantage/db",
    ).toBe(true);
  });
});
