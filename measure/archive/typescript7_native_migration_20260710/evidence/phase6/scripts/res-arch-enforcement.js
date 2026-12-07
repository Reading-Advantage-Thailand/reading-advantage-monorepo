#!/usr/bin/env node
/**
 * P6.6-res probe (test-strategy.md 7b.6). Usage: node res-arch-enforcement.js <tree>
 * It resolves typescript and typescript5 from packages/architecture-enforcement and prints
 * RESOLVED_<spec>_arch-enforcement=<version>, plus any compiler copy below the package.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: res-arch-enforcement.js <tree>");
  process.exit(2);
}
const dir = path.join(tree, "packages/architecture-enforcement");
function version(spec) {
  let target;
  try {
    target = createRequire(path.join(dir, "probe.js")).resolve(`${spec}/package.json`);
  } catch (error) {
    return `unresolved(${error.code})`;
  }
  return JSON.parse(fs.readFileSync(target, "utf8")).version + "";
}
for (const spec of ["typescript", "typescript5"]) {
  console.log(`RESOLVED_${spec}_arch-enforcement=${version(spec)}`);
}
for (const name of ["typescript", "typescript5"]) {
  const local = path.join(dir, "node_modules", name, "package.json");
  console.log(`ARCH_LOCAL_${name.toUpperCase()}=${fs.existsSync(local) ? JSON.parse(fs.readFileSync(local, "utf8")).version : "none"}`);
}
