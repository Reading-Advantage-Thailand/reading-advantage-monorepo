#!/usr/bin/env node
/**
 * Parity corpus for the P6.4 migration of the activity-react boundary guard (test-strategy.md 7b R6).
 * Usage: node parity-activity-react.js <control tree> <candidate tree>
 *
 * The guard file is packages/activity-react/src/__tests__/package-boundaries.test.ts. The script loads the actual guard of each
 * tree through guard-loader.js and calls the callbacks of its two boundary tests ("keeps recursive production imports ... neutral"
 * and "documents every exported declaration ..."). Each case writes one fixture file into a scratch package folder and points
 * the guard at that folder (import.meta.url), so the guard scans the fixture with its own code. OLD is the guard of the control
 * tree (TypeScript 5.9.3 compiler API). NEW is the guard of the candidate tree (oxc-parser). The script keeps no copy of a detector.
 * One case line: PARITY_CASE=<id> CLASS=<class> OLD=<verdict> NEW=<verdict>.
 * A verdict is `forbidden=<n>@<specifiers>;undoc=<n>@<lines>`, or `syntax-error`. The numbers come from the failed assertion of the guard
 * (the value that the guard compared with an empty list); a passing test gives 0.
 * The candidate guard throws on a file with a syntax error. The old compiler recovers. The script reads the compiler parse diagnostics of
 * the control tree as the equal signal and gives the verdict `syntax-error` to both sides.
 * The corpus holds positive cases (forbidden import, undocumented export), negative cases (comment, string, template), a TSX case,
 * a syntax error, six JSDoc classes, and the class jsdoc-trailing-block: `const a=1; /* x\n *\/ /** doc *\/ export function f() {}`,
 * where the JSDoc follows a block comment that opened on the line of the previous statement and TypeScript 5.9.3 reports it undocumented.
 * Totals: PARITY_CASES=<n>, PARITY_AGREE=<n>, PARITY_HITS=<n>, PARITY_CLEAN=<n>. The real-tree lines run both guards on the production
 * files of packages/activity-react in each tree.
 */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createRequire } = require("node:module");
const { pathToFileURL } = require("node:url");
const { loadGuard } = require("./guard-loader.js");

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: parity-activity-react.js <control tree> <candidate tree>");
  process.exit(2);
}
const GUARD_REL = "packages/activity-react/src/__tests__/package-boundaries.test.ts";
const IMPORT_TITLE = "keeps recursive production imports framework, server, database, and provider neutral";
const DOC_TITLE = "documents every exported declaration at the package boundary";
const ts = createRequire(path.join(ctrl, "packages/activity-react/package.json"))("typescript");

function linesOf(items) {
  return items.map((item) => String(item).split(":").pop());
}
async function outcome(tree, sourceRoot) {
  const url = pathToFileURL(path.join(sourceRoot, "__tests__", "package-boundaries.test.ts")).href;
  const { tests } = loadGuard(tree, GUARD_REL, { importMetaUrl: url });
  const result = { forbidden: [], undoc: [] };
  for (const [key, title] of [["forbidden", IMPORT_TITLE], ["undoc", DOC_TITLE]]) {
    try {
      await tests.get(title)();
    } catch (error) {
      if (error && error.code === "ERR_ASSERTION") result[key] = error.actual;
      else if (/syntax error/.test(String(error && error.message))) return "syntax-error";
      else throw error;
    }
  }
  const fmt = (list, mapper) => `${list.length}@${list.length ? mapper(list).join(",") : "-"}`;
  return `forbidden=${fmt(result.forbidden, (l) => l)};undoc=${fmt(result.undoc, linesOf)}`;
}
async function runCase(tree, fileName, text, tsRecovers) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "p6-ar-parity-"));
  try {
    fs.writeFileSync(path.join(scratch, fileName), text);
    if (tsRecovers) {
      const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
      if (source.parseDiagnostics && source.parseDiagnostics.length > 0) return "syntax-error";
    }
    return await outcome(tree, scratch);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

const CASES = [
  ["p1", "positive", "fixture.ts", 'import { x } from "next/server";\nimport y from "./y";\n'],
  ["p2", "positive", "fixture.ts", "export function undocumented() {}\n"],
  ["p3", "positive", "fixture.ts", 'import type { T } from "drizzle-orm";\nimport "side-effect";\n/** ok */\nexport interface A {}\nexport type B = string;\nexport class C {}\n'],
  ["c1", "comment", "fixture.ts", '// import x from "next"\n/* import y from "vinext" */\nconst a = 1;\n'],
  ["s1", "string", "fixture.ts", 'const s = "import x from \\"next\\"";\nconst t = \'export function f() {}\';\n'],
  ["t1", "template", "fixture.ts", "const text = `import x from \"next\"\nexport function f() {}`;\n"],
  ["x1", "tsx", "fixture.tsx", 'import React from "react";\nexport function View() { return <div>{"x"}</div>; }\n/** Documented. */\nexport const Doc = () => <p />;\n'],
  ["e1", "syntax-error", "fixture.ts", 'import x from "next";\nexport function = ;\n'],
  ["j1", "jsdoc-documented", "fixture.ts", "/** Documented function. */\nexport function f() {}\n/** Documented class. */\nexport class K {}\n"],
  ["j2", "jsdoc-undocumented", "fixture.ts", "export function f() {}\nexport interface I {}\nexport type T = number;\nexport class K {}\n"],
  ["j3", "jsdoc-plain-block", "fixture.ts", "/* plain block */\nexport function f() {}\n/**/\nexport class K {}\n"],
  ["j4", "jsdoc-line", "fixture.ts", "// line comment\nexport function f() {}\n/// triple slash\nexport interface I {}\n"],
  ["j5", "jsdoc-separated", "fixture.ts", "/** Detached doc. */\nconst x = 1;\nexport function f() {}\n"],
  ["j6", "jsdoc-default", "fixture.ts", "/** Default doc. */\nexport default function main() {}\n"],
  ["j7", "jsdoc-default", "fixture.ts", "export default function main() {}\n"],
  ["j8", "jsdoc-documented", "fixture.ts", "export const k = 1; /** same line as the previous statement */ export function f() {}\n"],
  ["j9", "jsdoc-documented", "fixture.ts", "/** Header doc. */\n// then a line comment\nexport function f() {}\n/** Overload. */\nexport function g(a: string): void;\nexport function g(a: number): void;\nexport function g(a: unknown): void {}\n"],
  ["j10", "jsdoc-trailing-block", "fixture.ts", "const a=1; /* x\n */ /** doc */ export function f() {}"],
  ["j11", "jsdoc-trailing-block", "fixture.ts", "const a=1; /* x\n */\n/** doc */ export function f() {}"],
  ["j12", "jsdoc-trailing-block", "fixture.ts", "const a=1; /* x */ /** doc */ export function f() {}"],
  ["j13", "jsdoc-trailing-block", "fixture.ts", "const a=1; // note\n/** doc */ export function f() {}"],
];

function realTree(tree, tsRecovers) {
  const root = path.join(tree, "packages/activity-react/src");
  return outcome(tree, root);
}

(async () => {
  let agree = 0;
  let hits = 0;
  let clean = 0;
  console.log(`PARITY_OLD_COMPILER=${ts.version}`);
  for (const [id, cls, name, text] of CASES) {
    const o = await runCase(ctrl, name, text, true);
    const n = await runCase(cand, name, text, false);
    if (o === n) agree += 1;
    if (/=([1-9][0-9]*)@/.test(o)) hits += 1;
    if (/^forbidden=0@-;undoc=0@-$/.test(o)) clean += 1;
    console.log(`PARITY_CASE=${id} CLASS=${cls} OLD=${o} NEW=${n}`);
  }
  console.log(`PARITY_CASES=${CASES.length}`);
  console.log(`PARITY_AGREE=${agree}`);
  console.log(`PARITY_HITS=${hits}`);
  console.log(`PARITY_CLEAN=${clean}`);
  const a = await realTree(ctrl);
  const b = await realTree(cand);
  console.log(`REAL_TREE_OLD=${a}`);
  console.log(`REAL_TREE_NEW=${b}`);
  const files = (tree) => fs.readdirSync(path.join(tree, "packages/activity-react/src"), { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__")).length;
  console.log(`REAL_TREE_FILES_OLD=${files(ctrl)}`);
  console.log(`REAL_TREE_FILES_NEW=${files(cand)}`);
  console.log(`REAL_TREE_DIFFS=${a === b ? 0 : 1}`);
  process.exit(agree === CASES.length && hits > 0 && clean > 0 && a === b ? 0 : 1);
})();
