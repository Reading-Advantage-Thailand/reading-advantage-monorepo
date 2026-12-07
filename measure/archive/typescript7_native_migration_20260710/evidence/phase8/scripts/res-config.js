#!/usr/bin/env node
/**
 * P6.1-res probe (test-strategy.md 7b.6). Usage: node res-config.js <tree>
 * It resolves a bare specifier from each recorded origin directory and prints RESOLVED_<label>=<version>.
 * The probe never resolves from the repository root.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: res-config.js <tree>");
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
const probes = [
  ["config_eslint", "packages/config/eslint", "typescript"],
  ["tseslint_config_eslint", "packages/config/eslint", "typescript-eslint"],
  ["config_tests", "packages/config/src/__tests__", "typescript"],
  ["oxc_parser_config_tests", "packages/config/src/__tests__", "oxc-parser"],
  ["typescript_science", "apps/science-advantage", "typescript"],
];
for (const [label, rel, spec] of probes) {
  console.log(`RESOLVED_${label}=${version(path.join(tree, rel), spec)}`);
}
