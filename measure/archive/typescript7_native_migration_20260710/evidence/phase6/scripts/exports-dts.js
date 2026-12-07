#!/usr/bin/env node
/**
 * P6.5 declaration export check (test-strategy.md 7b.5, test_at_exports_equal). Usage: node exports-dts.js <control tree> <candidate tree>
 * It reads dist/checker.d.ts and dist/index.d.ts of activity-tutorial in each tree with the TypeScript compiler of the control tree,
 * follows `export * from` and `export { ... } from`, and compares the exported name sets.
 * Labels: DTS_EXPORTS_<file>_<side>=<count>, DTS_EXPORTS_EQUAL=<1|0>. The exit code is 0 when both files match.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: exports-dts.js <control tree> <candidate tree>");
  process.exit(2);
}
const ts = createRequire(path.join(ctrl, "packages/activity-tutorial/package.json"))("typescript");

function names(file, seen = new Set()) {
  const key = path.resolve(file);
  if (seen.has(key) || !fs.existsSync(key)) return new Set();
  seen.add(key);
  const source = ts.createSourceFile(key, fs.readFileSync(key, "utf8"), ts.ScriptTarget.Latest, true);
  const out = new Set();
  for (const statement of source.statements) {
    const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
    const exported = modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (exported) {
      if (ts.isVariableStatement(statement)) {
        for (const d of statement.declarationList.declarations) if (ts.isIdentifier(d.name)) out.add(d.name.text);
      } else if (statement.name) {
        out.add(statement.name.text);
      }
    }
    if (ts.isExportDeclaration(statement)) {
      if (statement.exportClause && ts.isNamedExports(statement.exportClause)) for (const e of statement.exportClause.elements) out.add(e.name.text);
      else if (!statement.exportClause && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
        const target = path.resolve(path.dirname(key), statement.moduleSpecifier.text.replace(/\.js$/, ".d.ts"));
        for (const n of names(target, seen)) out.add(n);
      }
    }
  }
  return out;
}

let equal = 1;
for (const name of ["checker", "index"]) {
  const a = names(path.join(ctrl, "packages/activity-tutorial/dist", `${name}.d.ts`));
  const b = names(path.join(cand, "packages/activity-tutorial/dist", `${name}.d.ts`));
  console.log(`DTS_EXPORTS_${name}_control=${a.size}`);
  console.log(`DTS_EXPORTS_${name}_candidate=${b.size}`);
  const same = a.size > 0 && a.size === b.size && [...a].every((n) => b.has(n));
  if (!same) { equal = 0; console.log(`DTS_EXPORTS_DIFF_${name}=${[...a].filter((n) => !b.has(n)).concat([...b].filter((n) => !a.has(n))).join(",")}`); }
}
console.log(`DTS_EXPORTS_EQUAL=${equal}`);
process.exit(equal === 1 ? 0 : 1);
