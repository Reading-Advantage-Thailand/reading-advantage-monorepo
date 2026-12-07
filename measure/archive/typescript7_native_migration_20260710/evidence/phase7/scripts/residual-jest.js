#!/usr/bin/env node
/**
 * P7.0-jest probe (test-strategy.md 7c.5, P7.0). Usage: node residual-jest.js <tree> <app dir under the tree> <label>
 * It runs `jest --showConfig` in the app folder and resolves typescript5/package.json from that folder.
 * Labels: JEST_SHOWCONFIG_EXIT=<n>, RESOLVED_typescript5_<label>=<version>, RESOLVED_PATH_<label>=<path>,
 * RESOLVED_INSIDE_TREE_<label>=<0|1>. The exit code is 0 only when the config prints and the alias resolves 5.9.3 inside the tree.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");

const [tree, app, label] = process.argv.slice(2);
if (!tree || !app || !label) {
  console.error("usage: node residual-jest.js <tree> <app dir> <label>");
  process.exit(2);
}
const dir = path.join(tree, app);
const run = spawnSync("corepack", ["pnpm@11.8.0", "exec", "jest", "--showConfig"], { cwd: dir, encoding: "utf8", env: { ...process.env, CI: "1" } });
console.log(`JEST_SHOWCONFIG_LINES=${(run.stdout || "").split("\n").length}`);
console.log(`JEST_SHOWCONFIG_EXIT=${run.status}`);
let version = "unresolved";
let resolved = "";
try {
  resolved = createRequire(path.join(dir, "probe.js")).resolve("typescript5/package.json");
  version = JSON.parse(fs.readFileSync(resolved, "utf8")).version;
} catch (error) {
  version = `unresolved(${error.code})`;
}
const inside = resolved.startsWith(tree + path.sep) ? 1 : 0;
console.log(`RESOLVED_typescript5_${label}=${version}`);
console.log(`RESOLVED_PATH_${label}=${resolved}`);
console.log(`RESOLVED_INSIDE_TREE_${label}=${inside}`);
process.exit(run.status === 0 && version === "5.9.3" && inside === 1 ? 0 : 1);
