#!/usr/bin/env node
/**
 * P6.4-res probe (test-strategy.md 7b.6). Usage: node res-activity-react.js <tree>
 * It resolves oxc-parser and typescript from packages/activity-react and prints RESOLVED_<spec>_activity-react=<version>.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: res-activity-react.js <tree>");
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
const dir = path.join(tree, "packages/activity-react/src/__tests__");
for (const spec of ["oxc-parser", "typescript"]) {
  console.log(`RESOLVED_${spec}_activity-react=${version(dir, spec)}`);
}
