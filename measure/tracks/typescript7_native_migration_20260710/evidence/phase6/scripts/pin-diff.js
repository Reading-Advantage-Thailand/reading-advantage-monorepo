#!/usr/bin/env node
/**
 * G6.0 scope check after a pin refresh. Usage: node pin-diff.js <tree>
 * It compares the v2 manifest of the working tree with the manifest at HEAD of the tree.
 * Labels: REFRESH_NEW_FIELD=<count of keys that HEAD does not hold>, REFRESH_WIDER_PATHS=<count of arrays that grew>,
 * REFRESH_NEW_HASH=<count of new keys that name a hash, digest, checksum, review, or acceptance>,
 * and one REFRESH_CHANGED_FIELD=<key> line for each changed top-level field.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const tree = process.argv[2];
const rel = "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json";
const head = JSON.parse(execFileSync("git", ["-C", tree, "show", `HEAD:${rel}`], { encoding: "utf8" }));
const work = JSON.parse(fs.readFileSync(path.join(tree, rel), "utf8"));
let newField = 0;
let wider = 0;
let newHash = 0;
for (const key of Object.keys(work)) {
  if (!(key in head)) {
    newField += 1;
    if (/review|accept|hash|digest|checksum|md5|sha/i.test(key)) newHash += 1;
  } else if (Array.isArray(work[key]) && work[key].length > head[key].length) {
    wider += 1;
  }
  if (key in head && JSON.stringify(work[key]) !== JSON.stringify(head[key])) console.log(`REFRESH_CHANGED_FIELD=${key}`);
}
console.log(`REFRESH_NEW_FIELD=${newField}`);
console.log(`REFRESH_WIDER_PATHS=${wider}`);
console.log(`REFRESH_NEW_HASH=${newHash}`);
