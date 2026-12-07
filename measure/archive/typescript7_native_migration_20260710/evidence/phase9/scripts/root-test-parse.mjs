import fs from "node:fs";
import path from "node:path";
const [jsonPath, tree] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
for (const file of data.testResults || []) {
  const rel = path.relative(tree, file.name).split(path.sep).join("/");
  for (const test of file.assertionResults || []) {
    if (test.status !== "failed") continue;
    const name = test.fullName || [...(test.ancestorTitles || []), test.title].join(" > ");
    const message =
      ((test.failureMessages && test.failureMessages[0]) || "")
        .split("\n")
        .map((line) => line.trim())
        .find((line) => line.length > 0) || "failed";
    console.log(`FAIL ${rel} :: ${name} :: ${message}`);
  }
}
console.log(`Tests  ${data.numPassedTests || 0} passed`);
