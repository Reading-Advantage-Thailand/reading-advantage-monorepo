#!/usr/bin/env node
/**
 * P7.2 resolve probe for decision G7.1 (test-strategy.md 7c.5). Usage: node resolve-storytime.js <control dir> <candidate dir> <scan tree>.
 * It scans every source file of apps/storytime and apps/primary-advantage in <scan tree>, takes every literal module specifier,
 * and resolves it twice with the resolver of the boundary guard: the control logic on typescript 5.9.3 (ts.resolveModuleName with the
 * options of ts.readConfigFile and ts.parseJsonConfigFileContent) and the candidate logic (unrs-resolver behind the same four members).
 * One case is one (file, specifier, direction) triple. A case agrees when both sides give the same boundary verdict
 * (crossesBoundary) and the resolved files are compatible: the same file, a type package and its runtime package in node_modules,
 * or an asset file (css, svg, image, audio) that only the resolver finds, because a compiler does not resolve assets. Labels: RESOLVE_CASES=, RESOLVE_AGREE=, RESOLVE_VERDICT_CROSSING=,
 * RESOLVE_PATH_SAME=, RESOLVE_PATH_OTHER=, RESOLVE_ONLY_OLD=, RESOLVE_ONLY_NEW=, and one RESOLVE_DISAGREE= line for each disagreement.
 * The exit code is 0 only when the counts are equal and at least one case exists.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { loadAll } = require("./storytime-loader.js");

const [ctrl, cand, tree] = process.argv.slice(2);
if (!ctrl || !cand || !tree) {
  console.error("usage: node resolve-storytime.js <control dir> <candidate dir> <scan tree>");
  process.exit(2);
}
const { oldSide, newSide } = loadAll(ctrl, cand);
const OLD = oldSide["phase1-boundary.test.ts"];
const NEW = newSide["phase1-boundary.test.ts"];

function sourceFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(full));
    else if (/\.[cm]?[jt]sx?$/.test(entry.name)) files.push(full);
  }
  return files.sort();
}

let cases = 0;
let agree = 0;
let crossing = 0;
let same = 0;
let other = 0;
let onlyOld = 0;
let onlyNew = 0;
const kinds = {};
const ASSET = /\.(css|svg|webp|png|jpe?g|gif|ico|avif|woff2?|ttf|mp3|mp4|m4a|ogg|wav|webm|md|txt)$/i;
for (const [from, to] of [["storytime", "primary-advantage"], ["primary-advantage", "storytime"]]) {
  const directory = path.join(tree, "apps", from);
  const otherDir = path.join(tree, "apps", to);
  const configPath = path.join(directory, "tsconfig.json");
  const oldOptions = OLD("options", configPath, "x.ts", {});
  const newOptions = NEW("options", configPath, "x.ts", {});
  for (const file of sourceFiles(directory)) {
    const text = fs.readFileSync(file, "utf8");
    const specifiers = [...new Set(OLD("imports", text, file))];
    for (const specifier of specifiers) {
      cases += 1;
      const base = { from: file, root: tree, other: otherDir, packageName: to };
      const oldCross = OLD("crosses", specifier, file, { ...base, options: oldOptions });
      const newCross = NEW("crosses", specifier, file, { ...base, options: newOptions });
      const oldPath = OLD("resolve", specifier, file, { from: file, options: oldOptions });
      const newPath = NEW("resolve", specifier, file, { from: file, options: newOptions });
      if (oldCross) crossing += 1;
      let pathOk = true;
      let note = "";
      if (oldPath !== undefined && newPath !== undefined) {
        const oldReal = fs.realpathSync(oldPath);
        const newReal = fs.realpathSync(newPath);
        if (oldReal === newReal) same += 1;
        else {
          other += 1;
          const strip = (p) => p.replace(/(\.d)?\.[cm]?[jt]sx?$/, "");
          const inModules = (p) => p.split(path.sep).includes("node_modules");
          const sameStem = strip(oldReal) === strip(newReal);
          if (sameStem) kinds["same-stem"] = (kinds["same-stem"] || 0) + 1;
          else if (inModules(oldReal) && inModules(newReal)) kinds["type-package-vs-runtime-package"] = (kinds["type-package-vs-runtime-package"] || 0) + 1;
          else {
            pathOk = false;
            note = " (two different files outside node_modules)";
          }
        }
      } else if (oldPath !== undefined) {
        onlyOld += 1;
        pathOk = false;
        note = " (only the control resolves)";
      } else if (newPath !== undefined) {
        onlyNew += 1;
        if (ASSET.test(newPath)) kinds["asset-file-only-the-resolver-finds"] = (kinds["asset-file-only-the-resolver-finds"] || 0) + 1;
        else {
          pathOk = false;
          note = " (only the candidate resolves a code file)";
        }
      }
      if (oldCross === newCross && pathOk) agree += 1;
      else console.log(`RESOLVE_DISAGREE=${path.relative(tree, file)} ${specifier} OLD=${oldCross}:${oldPath} NEW=${newCross}:${newPath}${note}`);
    }
  }
}
// The compilers and parsers that resolve from the app folder of the scan tree (the same labels as the P7.2-res gate).
{
  const { createRequire } = require("node:module");
  const req = createRequire(path.join(tree, "apps/storytime/probe.js"));
  for (const spec of ["typescript", "oxc-parser"]) {
    console.log(`RESOLVED_${spec}_storytime=${JSON.parse(fs.readFileSync(req.resolve(`${spec}/package.json`), "utf8")).version}`);
  }
}
console.log(`RESOLVE_CASES=${cases}`);
console.log(`RESOLVE_AGREE=${agree}`);
console.log(`RESOLVE_VERDICT_CROSSING=${crossing}`);
console.log(`RESOLVE_PATH_SAME=${same}`);
console.log(`RESOLVE_PATH_OTHER=${other}`);
console.log(`RESOLVE_ONLY_OLD=${onlyOld}`);
console.log(`RESOLVE_ONLY_NEW=${onlyNew}`);
for (const [kind, count] of Object.entries(kinds)) console.log(`RESOLVE_NOTE_${kind.replace(/-/g, "_")}=${count}`);
process.exit(cases >= 1 && agree === cases ? 0 : 1);
