#!/usr/bin/env node
/**
 * Prints the R11 labels from a build-probe.js record file. Usage: node build-summary.js <record file> <tree> <app dir>.
 * Labels: BUILD_TSC_SPAWNS=, BUILD_TSC_ARGV1=, BUILD_TSC_PKG_VERSION=, BUILD_TS_API_REQUESTS=, BUILD_BUILDINFO_VERSION=.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const [file, tree, app] = process.argv.slice(2);
const lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
const spawns = lines.filter((entry) => entry.kind === "spawn");
const differing = lines.filter((entry) => entry.kind === "request" && entry.differs);
console.log(`BUILD_TSC_SPAWNS=${spawns.length}`);
console.log(`BUILD_TSC_ARGV1=${spawns.length ? spawns[0].argv1 : "none"}`);
console.log(`BUILD_TSC_PKG_VERSION=${spawns.length ? spawns[0].version : "none"}`);
console.log(`BUILD_TS_API_REQUESTS=${differing.length}`);
console.log(`BUILD_TS_REQUESTS_TOTAL=${lines.filter((entry) => entry.kind === "request").length}`);
const info = path.join(tree, app, ".next/cache/.tsbuildinfo");
let version = "none";
if (fs.existsSync(info)) {
  try {
    version = JSON.parse(fs.readFileSync(info, "utf8")).version || "none";
  } catch {
    version = "unreadable";
  }
}
console.log(`BUILD_BUILDINFO_VERSION=${version}`);
