#!/usr/bin/env node
/**
 * P6.5-res probe (test-strategy.md 7b.6). Usage: node res-activity-tutorial.js <tree>
 * It resolves oxc-parser and typescript from packages/activity-tutorial and prints RESOLVED_<spec>_activity-tutorial=<version>.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: res-activity-tutorial.js <tree>");
  process.exit(2);
}
function version(dir, spec) {
  let target;
  try {
    target = createRequire(path.join(dir, "probe.js")).resolve(spec);
  } catch (error) {
    return `unresolved(${error.code})`;
  }
  for (let d = path.dirname(target); d !== path.dirname(d); d = path.dirname(d)) {
    const manifest = path.join(d, "package.json");
    if (fs.existsSync(manifest)) {
      const data = JSON.parse(fs.readFileSync(manifest, "utf8"));
      if (data.name === spec) return data.version;
    }
  }
  return "unknown";
}
const dir = path.join(tree, "packages/activity-tutorial");
for (const spec of ["oxc-parser", "typescript"]) {
  console.log(`RESOLVED_${spec}_activity-tutorial=${version(dir, spec)}`);
}
const local = path.join(dir, "node_modules/typescript/package.json");
console.log(`ACTIVITY_TUTORIAL_LOCAL_TYPESCRIPT=${fs.existsSync(local) ? JSON.parse(fs.readFileSync(local, "utf8")).version : "none"}`);
