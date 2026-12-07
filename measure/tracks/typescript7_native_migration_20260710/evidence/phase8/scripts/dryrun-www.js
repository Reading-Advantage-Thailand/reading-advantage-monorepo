#!/usr/bin/env node
/**
 * P7.3 i18n-update proof (test-strategy.md 7c.5 P7.3, decision G7.3). Usage: node dryrun-www.js <control dir> <candidate dir> <label>.
 * It runs `scripts/i18n-update.ts` of each tree with tsx, in a scratch copy of the locale folder (the script reads `src/locales` below its
 * working directory), for one fixed key (`pages.services.hero.title`) with values for en, th, and zh.
 * Scenarios: a dry run, a real run, an unchanged value, a key that does not exist, and a key that is not a string literal.
 * Each scenario runs once for each tree on its own fresh copy. The scratch folder name is replaced by `<scratch>` in the output before the comparison. The outputs and the exit codes must be equal. A dry run must leave the copy unchanged.
 * A real run must give two equal folders that differ from the original.
 * Labels: I18N_DRY_RUN_TREE=, I18N_DRY_RUN_EQUAL=, I18N_DRY_RUN_UNCHANGED=, I18N_REAL_RUN_EQUAL=, I18N_REAL_RUN_CHANGED_FILES=,
 * I18N_CASES=, I18N_CASES_EQUAL=. The exit code is 0 only when every label is 1 and the counts are equal.
 */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const [ctrl, cand, label] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: node dryrun-www.js <control dir> <candidate dir> <label>");
  process.exit(2);
}
const APP = "apps/www-reading-advantage";
const KEY = "pages.services.hero.title";
const VALUES = ["--value.en", 'Services "quoted" \\ done', "--value.th", "บริการ — ใหม่", "--value.zh", "服务（新）"];

function snapshot(directory) {
  const files = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files[path.relative(directory, full)] = fs.readFileSync(full, "utf8");
    }
  };
  walk(directory);
  return files;
}

function runOnce(tree, args) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "p73-i18n-"));
  try {
    fs.cpSync(path.join(ctrl, APP, "src/locales"), path.join(scratch, "src/locales"), { recursive: true });
    const before = snapshot(path.join(scratch, "src/locales"));
    const run = spawnSync(path.join(tree, "node_modules/.bin/tsx"), [path.join(tree, APP, "scripts/i18n-update.ts"), ...args], { cwd: scratch, encoding: "utf8" });
    const after = snapshot(path.join(scratch, "src/locales"));
    const changed = Object.keys(after).filter((name) => after[name] !== before[name]);
    const normalize = (text) => (text || "").split(scratch).join("<scratch>");
    return { stdout: normalize(run.stdout), stderr: normalize(run.stderr), status: run.status, after, changed, unchanged: changed.length === 0 };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

const SCENARIOS = [
  ["dry-run", [KEY, ...VALUES, "--dry-run"]],
  ["real-run", [KEY, ...VALUES]],
  ["unchanged-value", [KEY, "--value.en", "Services", "--dry-run"]],
  ["missing-key", ["pages.services.hero.nope", "--value.en", "x", "--dry-run"]],
  ["not-a-string", ["pages.services.services", "--value.en", "x", "--dry-run"]],
];
let casesEqual = 0;
let dryEqual = 0;
let dryUnchanged = 0;
let realEqual = 0;
let realChanged = 0;
for (const [name, args] of SCENARIOS) {
  const oldRun = runOnce(ctrl, args);
  const newRun = runOnce(cand, args);
  const sameOutput = oldRun.stdout === newRun.stdout && oldRun.status === newRun.status;
  const sameFiles = JSON.stringify(oldRun.after) === JSON.stringify(newRun.after);
  if (sameOutput && sameFiles) casesEqual += 1;
  console.log(`I18N_CASE=${name} STATUS_OLD=${oldRun.status} STATUS_NEW=${newRun.status} OUTPUT_EQUAL=${sameOutput ? 1 : 0} FILES_EQUAL=${sameFiles ? 1 : 0} CHANGED_FILES=${newRun.changed.length}`);
  if (name === "dry-run") {
    dryEqual = sameOutput && sameFiles && oldRun.status === 0 ? 1 : 0;
    dryUnchanged = oldRun.unchanged && newRun.unchanged ? 1 : 0;
    console.log(`I18N_DRY_RUN_OUTPUT_BEGIN\n${label === "candidate" ? newRun.stdout : oldRun.stdout}I18N_DRY_RUN_OUTPUT_END`);
  }
  if (name === "real-run") {
    realEqual = sameOutput && sameFiles ? 1 : 0;
    realChanged = newRun.changed.length;
  }
}
console.log(`I18N_DRY_RUN_TREE=${label === "candidate" ? cand : ctrl}`);
console.log(`I18N_DRY_RUN_EQUAL=${dryEqual && dryUnchanged ? 1 : 0}`);
console.log(`I18N_DRY_RUN_UNCHANGED=${dryUnchanged}`);
console.log(`I18N_REAL_RUN_EQUAL=${realEqual}`);
console.log(`I18N_REAL_RUN_CHANGED_FILES=${realChanged}`);
console.log(`I18N_CASES=${SCENARIOS.length}`);
console.log(`I18N_CASES_EQUAL=${casesEqual}`);
process.exitCode = dryEqual && dryUnchanged && realEqual && realChanged === 1 && casesEqual === SCENARIOS.length ? 0 : 1;
