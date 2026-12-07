#!/usr/bin/env node
/**
 * Phase 6 closeout resolution probe (test-strategy.md 7b.6, item 4). Usage: node closeout-resolution.js <tree>
 * It repeats the three Phase 5 pin rows of evidence/phase5/candidate-record.json (resolution) and the workspace compiler check:
 *   RESOLVE tool=<tool> dir=<dir> specifier=<spec> version=<v>
 *   CHECK_TYPES_WORKSPACE dir=<dir> typescript=<v>
 * and prints PIN_ROWS_HOLD=<0|1>, from the Phase 5 expected values (typescript 5.9.3 for the three rows; 7.0.2 for each other workspace).
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const tree = process.argv[2];
function version(dir, spec) {
  let target;
  try {
    target = createRequire(path.join(tree, dir, "probe.js")).resolve(`${spec}/package.json`);
  } catch (error) {
    return `unresolved(${error.code})`;
  }
  return JSON.parse(fs.readFileSync(target, "utf8")).version;
}
let hold = 1;
const rows = [
  ["typescript-eslint", "packages/config", "typescript"],
  ["architecture-enforcement-analyzer", "packages/architecture-enforcement", "typescript5"],
  ["marketing-phase-7-i18n-checker", "apps/marketing", "typescript5"],
];
for (const [tool, dir, spec] of rows) {
  const v = version(dir, spec);
  console.log(`RESOLVE tool=${tool} dir=${dir} specifier=${spec} version=${v}`);
  if (v !== "5.9.3") hold = 0;
}
const dirs = ["."];
for (const group of ["apps", "packages", "services"]) {
  const base = path.join(tree, group);
  if (!fs.existsSync(base)) continue;
  for (const name of fs.readdirSync(base).sort()) {
    if (fs.existsSync(path.join(base, name, "package.json"))) dirs.push(`${group}/${name}`);
  }
}
const exempt = new Set(["packages/config"]);
for (const dir of dirs) {
  const v = version(dir, "typescript");
  console.log(`CHECK_TYPES_WORKSPACE dir=${dir} typescript=${v}`);
  if (!exempt.has(dir) && v !== "7.0.2") hold = 0;
}
console.log(`PIN_ROWS_HOLD=${hold}`);
process.exit(hold === 1 ? 0 : 1);
