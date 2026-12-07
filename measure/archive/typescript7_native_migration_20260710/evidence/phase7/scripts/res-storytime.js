#!/usr/bin/env node
/**
 * P7.2-res probe (test-strategy.md 7c.6). Usage: node res-storytime.js <tree>.
 * It resolves `typescript` and `oxc-parser` from apps/storytime and prints RESOLVED_<spec>_storytime=<version>,
 * RESOLVED_PATH_<spec>=<path>, RESOLVED_INSIDE_TREE_<spec>=<0|1>, and TS_COPY_BELOW_APP=<n> (a typescript copy in apps/storytime/node_modules).
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const tree = process.argv[2];
const app = path.join(tree, "apps/storytime");
const req = createRequire(path.join(app, "probe.js"));
let bad = 0;
for (const spec of ["typescript", "oxc-parser"]) {
  let resolved = "";
  let version = "unresolved";
  try {
    resolved = req.resolve(`${spec}/package.json`);
    version = JSON.parse(fs.readFileSync(resolved, "utf8")).version;
  } catch (error) {
    version = `unresolved(${error.code})`;
    bad += 1;
  }
  const inside = resolved.startsWith(tree + path.sep) ? 1 : 0;
  if (!inside) bad += 1;
  console.log(`RESOLVED_${spec}_storytime=${version}`);
  console.log(`RESOLVED_PATH_${spec}=${resolved}`);
  console.log(`RESOLVED_INSIDE_TREE_${spec}=${inside}`);
}
const below = fs.existsSync(path.join(app, "node_modules/typescript")) ? 1 : 0;
console.log(`TS_COPY_BELOW_APP=${below}`);
process.exit(bad === 0 && below === 0 ? 0 : 1);
