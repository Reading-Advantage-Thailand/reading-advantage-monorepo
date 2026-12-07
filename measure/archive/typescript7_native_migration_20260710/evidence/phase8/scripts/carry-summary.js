#!/usr/bin/env node
/**
 * P8 carry-over summary (test-strategy.md 8c.6). Usage: node carry-summary.js <json report>
 * It prints TESTS_PASSED=, TESTS_FAILED=, and one `FAIL <file> :: <name> :: <first line>` line for each failed test.
 */
"use strict";
const fs = require("node:fs");
const report = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
let passed = 0;
const failed = [];
for (const result of report.testResults || []) {
  const file = String(result.name || "").split("/").pop();
  for (const item of result.assertionResults || []) {
    const titles = (item.ancestorTitles || []).filter(Boolean).map(String);
    titles.push(String(item.title || ""));
    if (item.status === "passed") passed += 1;
    else if (item.status === "failed") {
      const messages = (item.failureMessages || []).filter((m) => String(m).trim());
      const line = messages.length ? String(messages[0]).trim().split("\n")[0] : "";
      failed.push([file, titles.join(" > "), line]);
    }
  }
}
console.log(`TESTS_PASSED=${passed}`);
console.log(`TESTS_FAILED=${failed.length}`);
for (const [file, name, line] of failed) console.log(`FAIL ${file} :: ${name} :: ${line}`);
