#!/usr/bin/env node
/**
 * P6.3-res probe (test-strategy.md 7b.6). Usage: node res-domain.js <tree>
 * It resolves typescript and esbuild from packages/domain and prints RESOLVED_<label>=<version>.
 * It also lists any typescript copy below packages/domain/node_modules (a second compiler).
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: res-domain.js <tree>");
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
const dir = path.join(tree, "packages/domain");
console.log(`RESOLVED_typescript_domain=${version(dir, "typescript")}`);
console.log(`RESOLVED_esbuild_domain=${version(dir, "esbuild")}`);
const local = path.join(dir, "node_modules/typescript/package.json");
console.log(`DOMAIN_LOCAL_TYPESCRIPT=${fs.existsSync(local) ? JSON.parse(fs.readFileSync(local, "utf8")).version : "none"}`);
