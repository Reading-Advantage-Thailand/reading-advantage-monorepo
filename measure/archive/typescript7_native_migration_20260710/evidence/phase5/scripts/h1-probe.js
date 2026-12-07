// H1 probe body. Run from the probe directory: node <this file> <member names...>.
// It reads the exports map of the installed typescript package, takes the `.` key and every
// ./unstable/* key, resolves each key from the probe directory (never from the folder of this
// script), and loads it. It prints labeled lines and one MEMBER line for each member name.
const fs = require("fs");
const path = require("path");
const dir = process.cwd();
const pkgDir = path.join(dir, "node_modules", "typescript");
const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
const map = pkg.exports || {};
const keys = Object.keys(map)
  .filter((key) => key === "." || key.indexOf("./unstable/") === 0)
  .sort((left, right) => (left === "." ? -1 : right === "." ? 1 : left < right ? -1 : 1));
const modules = {};
const resolvedOf = {};
const failedKeys = [];
for (const key of keys) {
  const spec = key === "." ? "typescript" : "typescript/" + key.slice(2);
  try {
    const resolved = require.resolve(spec, { paths: [dir] });
    resolvedOf[key] = resolved;
    modules[key] = Object.keys(require(resolved)).sort();
  } catch (error) {
    failedKeys.push(key);
    modules[key] = [];
  }
}
const unstable = keys.filter((key) => key !== ".");
const kind = (key) => (/factory/i.test(key + " " + (resolvedOf[key] || "")) ? "factory" : "module");
console.log("TS_CHOSEN=" + pkg.version);
console.log("RESOLVED_ROOT=" + resolvedOf["."]);
console.log("TS_ROOT_EXPORTS=" + modules["."].join(","));
console.log("UNSTABLE_FILES=" + unstable.length);
console.log("UNSTABLE_LOADED=" + unstable.filter((key) => !failedKeys.includes(key)).length);
console.log("UNSTABLE_FAILED=" + unstable.filter((key) => failedKeys.includes(key)).length);
for (const key of unstable) {
  console.log("UNSTABLE_KEY " + key + " kind=" + kind(key) + " exports=" + modules[key].length);
}
for (const member of process.argv.slice(2)) {
  const where = keys.filter((key) => modules[key].includes(member));
  const usable = where.filter((key) => kind(key) !== "factory");
  const state = usable.length ? "present" : where.length ? "factory-only" : "absent";
  console.log("MEMBER " + member + "=" + state + " providers=" + (where.length ? where.join("|") : "none"));
}
