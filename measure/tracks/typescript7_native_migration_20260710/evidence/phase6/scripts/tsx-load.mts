/**
 * P6.6-tsx-load probe (test-strategy.md 7b.5, P6.6). Usage: tsx tsx-load.mts <tree>
 * It loads packages/architecture-enforcement/src/analyzer.ts of the tree through tsx, from the package root,
 * and reports which compiler module the analyzer imports and its version.
 * Labels: ANALYZER_LOAD_OK=<0|1>, ANALYZER_IMPORT=<specifier>, ANALYZER_COMPILER_VERSION=<version>.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const tree = process.argv[2];
if (!tree) {
  console.error("usage: tsx tsx-load.mts <tree>");
  process.exit(2);
}
const analyzer = resolve(tree, "packages/architecture-enforcement/src/analyzer.ts");
const match = readFileSync(analyzer, "utf8").match(/^import\s+ts\s+from\s*["']([^"']+)["']/m);
const specifier = match ? match[1] : "none";
console.log(`ANALYZER_IMPORT=${specifier}`);
let ok = 0;
try {
  const mod = (await import(pathToFileURL(analyzer).href)) as Record<string, unknown>;
  ok = typeof mod.analyzeArchitectureSources === "function" ? 1 : 0;
} catch (error) {
  console.log(`ANALYZER_LOAD_ERROR=${String((error as Error).message).split("\n")[0]}`);
}
const pkg = createRequire(analyzer)(`${specifier}/package.json`) as { version: string };
console.log(`ANALYZER_COMPILER_VERSION=${pkg.version}`);
console.log(`ANALYZER_LOAD_OK=${ok}`);
process.exit(ok === 1 ? 0 : 1);
