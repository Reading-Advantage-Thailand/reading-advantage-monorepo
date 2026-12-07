import fs from "node:fs";
import path from "node:path";
const [role, candidate] = process.argv.slice(2);
const TREES = ["packages/knowledge-space-core", "packages/knowledge-space-practice", "packages/srs-engine", "packages/practice-core"];
const SKIP = new Set(["__tests__", "test", "tests", "fixtures", "examples"]);
const FROM = /^\s*(?:import|export)\b[^'"]*?\bfrom\s*['"]([^'"]+)['"]/;
const SIDE = /^\s*import\s*['"]([^'"]+)['"]/;
function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP.has(entry.name)) continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
}
function specifiers(root, relative) {
  const set = new Set();
  const dir = path.join(root, relative);
  if (!fs.existsSync(dir)) return set;
  const files = [];
  walk(dir, files);
  for (const file of files.sort()) {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = FROM.exec(line) || SIDE.exec(line);
      if (match) set.add(match[1]);
    }
  }
  return set;
}
const oldSet = new Set();
const newSet = new Set();
for (const tree of TREES) {
  for (const value of specifiers(role, tree)) oldSet.add(value);
  for (const value of specifiers(candidate, tree)) newSet.add(value);
}
const equal = oldSet.size === newSet.size && [...oldSet].every((value) => newSet.has(value));
console.log(`PARITY_SPECIFIERS=${oldSet.size}`);
console.log(`PARITY_AGREE=${equal ? 1 : 0}`);
if (!equal) {
  for (const value of oldSet) if (!newSet.has(value)) console.log(`PARITY_ONLY_ROLE=${value}`);
  for (const value of newSet) if (!oldSet.has(value)) console.log(`PARITY_ONLY_CAND=${value}`);
}
process.exit(equal && oldSet.size > 0 ? 0 : 1);
