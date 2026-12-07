// N6 option parity (F5). Usage: node n6-compare.js <control showConfig text> <candidate showConfig text> <label>
// It reads the jsConfig compiler options of the first transform entry in each file, replaces the tree path,
// and prints the missing keys, the extra keys, and the keys with unequal values. Exit 1 when any list is not empty.
const fs = require("fs");
function options(file) {
  const text = fs.readFileSync(file, "utf8");
  const data = JSON.parse(text);
  const raw = data.configs[0].transform[0][2].jsConfig.compilerOptions;
  const root = data.configs[0].cwd.replace(/\/apps\/[^/]+$/, "");
  return JSON.parse(JSON.stringify(raw).split(root).join("<TREE>"));
}
const control = options(process.argv[2]);
const candidate = options(process.argv[3]);
const label = process.argv[4];
const missing = Object.keys(control).filter((key) => !(key in candidate));
const extra = Object.keys(candidate).filter((key) => !(key in control));
const unequal = Object.keys(control).filter((key) => key in candidate && JSON.stringify(control[key]) !== JSON.stringify(candidate[key]));
console.log(`JEST_OPTION_KEYS_${label}=control ${Object.keys(control).length} candidate ${Object.keys(candidate).length}`);
console.log(`JEST_OPTIONS_MISSING_${label}=${missing.join(",")}`);
console.log(`JEST_OPTIONS_EXTRA_${label}=${extra.join(",")}`);
console.log(`JEST_OPTIONS_UNEQUAL_${label}=${unequal.join(",")}`);
const equal = missing.length === 0 && extra.length === 0 && unequal.length === 0;
console.log(`JEST_OPTIONS_EQUAL_${label}=${equal}`);
process.exit(equal ? 0 : 1);
