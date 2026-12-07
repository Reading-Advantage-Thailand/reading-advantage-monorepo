#!/usr/bin/env node
/**
 * P6.2-seeded probe (test-strategy.md 7b.5, P6.2). Usage: node seeded-ai.js <tree>
 * It runs the lookup of the Task 4 test of packages/ai (typescript/package.json, then bin.tsc) from
 * <tree>/packages/ai/src/__tests__, with the same execFile call and `--noEmit`, on a scratch tsconfig
 * outside the repository. The scratch file holds one type error. The probe exits 0 only when the
 * compiler exits non-zero on it (a compiler call that passes on an error file is vacuous).
 * Labels: AI_TSC_VERSION=Version <v>, SEEDED_TSC_EXIT=<n>.
 */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: seeded-ai.js <tree>");
  process.exit(2);
}
const packageRequire = createRequire(path.join(tree, "packages/ai/package.json"));
const manifestPath = packageRequire.resolve("typescript/package.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const compiler = path.resolve(path.dirname(manifestPath), manifest.bin.tsc);
const version = execFileSync(process.execPath, [compiler, "--version"], { encoding: "utf8" }).trim();
console.log(`AI_TSC_COMPILER=${compiler}`);
console.log(`AI_TSC_VERSION=${version}`);
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "p62-seeded-"));
try {
  fs.writeFileSync(path.join(scratch, "tsconfig.json"),
    '{"compilerOptions": {"noEmit": true, "strict": true}, "include": ["bad.ts"]}\n');
  fs.writeFileSync(path.join(scratch, "bad.ts"), "const answer: number = 'not a number';\nconsole.log(answer);\n");
  const run = spawnSync(process.execPath, [compiler, "--noEmit"], { cwd: scratch, encoding: "utf8" });
  process.stdout.write(run.stdout ?? "");
  console.log(`SEEDED_TSC_EXIT=${run.status}`);
  process.exitCode = run.status === 0 || run.status === null ? 1 : 0;
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
