// N7 parity check. Run from packages/game-contracts of the control tree: node <this file> <control d.ts> <ts7 d.ts>.
// It reads the exported names of two declaration entry files with the control compiler (5.9.3)
// and compares the two sets. It prints labeled lines and exits 0.
const path = require("path");
const root = process.argv[4];
const ts = require(path.join(root, "node_modules", "typescript"));
function exportedNames(file) {
  const program = ts.createProgram([path.resolve(file)], { noEmit: true, skipLibCheck: true, moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(path.resolve(file));
  const symbol = checker.getSymbolAtLocation(source);
  return checker.getExportsOfModule(symbol).map((item) => item.getName()).sort();
}
const control = exportedNames(process.argv[2]);
const candidate = exportedNames(process.argv[3]);
const onlyControl = control.filter((name) => !candidate.includes(name));
const onlyCandidate = candidate.filter((name) => !control.includes(name));
console.log("CONTROL_COMPILER=" + ts.version);
console.log("DTS_EXPORTS_TSUP=" + control.length);
console.log("DTS_EXPORTS_TSC7=" + candidate.length);
console.log("DTS_ONLY_TSUP=" + onlyControl.join(",") + " (" + onlyControl.length + ")");
console.log("DTS_ONLY_TSC7=" + onlyCandidate.join(",") + " (" + onlyCandidate.length + ")");
console.log("DTS_EXPORT_SETS_EQUAL=" + (onlyControl.length === 0 && onlyCandidate.length === 0 && control.length > 0));
process.exit(0);
