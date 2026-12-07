#!/usr/bin/env node
/**
 * P8 tests log summary (test-strategy.md 8c.4). Usage: node tests-summary.js <json report> <workspace>
 * It prints TESTS_PASSED=, TESTS_FAILED=, one `FAIL <file> :: <name> :: <first line>` for each failed test,
 * and the labeled `Tests` line. The file name is relative to the row workspace.
 */
"use strict";
const fs = require("node:fs");
const [file, workspace] = process.argv.slice(2);
const report = JSON.parse(fs.readFileSync(file, "utf8"));
let passed = 0;
const failed = [];
for (const result of report.testResults || []) {
  let fileName = String(result.name || "");
  if (workspace && fileName.includes(`${workspace}/`)) {
    fileName = fileName.split(`${workspace}/`)[1];
  }
  for (const item of result.assertionResults || []) {
    const titles = (item.ancestorTitles || []).filter(Boolean).map(String);
    titles.push(String(item.title || ""));
    if (item.status === "passed") {
      passed += 1;
    } else if (item.status === "failed") {
      const messages = (item.failureMessages || []).filter((message) => String(message).trim());
      const line = messages.length ? String(messages[0]).trim().split("\n")[0] : "";
      failed.push([fileName, titles.join(" > "), line]);
    }
  }
}
console.log(`TESTS_PASSED=${passed}`);
console.log(`TESTS_FAILED=${failed.length}`);
for (const [fileName, titles, line] of failed) {
  console.log(`FAIL ${fileName} :: ${titles} :: ${line}`);
}
const total = passed + failed.length;
if (failed.length > 0) {
  console.log(`Tests  ${failed.length} failed | ${passed} passed (${total})`);
} else {
  console.log(`Tests  ${passed} passed (${total})`);
}
