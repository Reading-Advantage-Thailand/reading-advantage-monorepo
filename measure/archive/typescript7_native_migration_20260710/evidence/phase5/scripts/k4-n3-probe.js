// N3 candidate replacement probe: esbuild transform against ts.transpileModule of the alias copy typescript5 (5.9.3).
// Run from the repository root of the control tree: node <this file>.
// It reads the real STYLES fixture of sync-print-kit.test.ts and the real guard functions of
// tests/security-upgrade-version-guard.test.ts. It prints labeled lines and exits 0.
const fs = require("fs");
const path = require("path");
const root = process.cwd();
const ts = require(path.join(root, "node_modules", "typescript5"));
const esbuild = require(path.join(root, "node_modules", "esbuild"));
console.log("TS_REFERENCE_VERSION=" + ts.version);
console.log("ESBUILD_VERSION=" + esbuild.version);

// 1. The sync.ts path: CommonJS output, ES2022, evaluated with new Function("exports","require",js).
const testSrc = fs.readFileSync(path.join(root, "packages/domain/src/primary-books/__tests__/sync-print-kit.test.ts"), "utf8");
const raw = testSrc.match(/const STYLES = `([\s\S]*?\n\})`;\n/)[1];
const styles = new Function("return `" + raw + "`")();
const tsJs = ts.transpileModule(styles, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const esJs = esbuild.transformSync(styles, { loader: "ts", format: "cjs", target: "es2022" }).code;
function evalStyles(js, withModule) {
  const exportsObj = {};
  const moduleObj = { exports: exportsObj };
  if (withModule) new Function("exports", "require", "module", js)(exportsObj, () => ({}), moduleObj);
  else new Function("exports", "require", js)(exportsObj, () => ({}));
  const source = withModule ? moduleObj.exports : exportsObj;
  const theme = { primary: "__THEME_PRIMARY__", secondary: "__THEME_SECONDARY__", gradient: "__THEME_GRADIENT__" };
  return [
    source.getPrintStyles(theme, { pageSize: "210mm 297mm", cover: false }),
    source.getPrintStyles(theme, {}),
    source.getPrintStyles(theme, { pageSize: "A4", cover: true }),
  ];
}
// The current evaluator passes only exports and require. State the effect on esbuild output first.
let twoArgEsbuild = "works";
try {
  evalStyles(esJs, false);
} catch (error) {
  twoArgEsbuild = "fails: " + String(error.message);
}
console.log("ESBUILD_TWO_ARG_EVALUATOR=" + twoArgEsbuild);
console.log("TS_TWO_ARG_EVALUATOR=" + (evalStyles(tsJs, false).length === 3 ? "works" : "fails"));
console.log("ESBUILD_NEEDS_MODULE_ARGUMENT=" + (twoArgEsbuild !== "works"));
const a = evalStyles(tsJs, true);
const b = evalStyles(esJs, true);
console.log("PRINT_CSS_CASES=" + a.length);
console.log("PRINT_CSS_EQUAL=" + (JSON.stringify(a) === JSON.stringify(b)));
console.log("PRINT_CSS_NO_COMPILER_CALL=" + (!/\bts\./.test(esJs)));

// 2. The adversarial test path: ESNext output, ES2022, `export {}` removed, evaluated with new Function.
const guardSrc = fs.readFileSync(path.join(root, "tests/security-upgrade-version-guard.test.ts"), "utf8");
function extractBlock(src, header) {
  const at = src.indexOf(header);
  if (at === -1) throw new Error("no block " + header);
  const lineStart = src.lastIndexOf("\n", at) + 1;
  let braceStart = -1;
  const parenAt = src.indexOf("(", at);
  const equalsAt = src.indexOf("=", at);
  if (parenAt !== -1 && (equalsAt === -1 || parenAt < equalsAt)) {
    let depth = 0;
    for (let i = parenAt; i < src.length; i++) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")") {
        depth--;
        if (depth === 0) {
          braceStart = src.indexOf("{", i);
          break;
        }
      }
    }
  } else if (equalsAt !== -1) {
    braceStart = src.indexOf("{", equalsAt);
  }
  let depth = 0;
  for (let i = braceStart; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) return src.slice(lineStart, i + 1);
    }
  }
  throw new Error("no end for " + header);
}
const names = ["compareVersions", "extractPackagesSection", "parseLockedVersions", "parseFlatBlock"];
const code = names.map((name) => extractBlock(guardSrc, "function " + name + "(")).join("\n\n");
const strip = (text) => text.replace(/^\s*export\s*\{\s*\}\s*;?\s*$/m, "");
const tsOut = strip(ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText);
const esOut = strip(esbuild.transformSync(code, { loader: "ts", format: "esm", target: "es2022" }).code);
const load = (js) => new Function(js + "\nreturn { " + names.join(", ") + " };")();
const lock = fs.readFileSync(path.join(root, "pnpm-lock.yaml"), "utf8");
const workspace = fs.readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8");
function run(impl) {
  const section = impl.extractPackagesSection(lock);
  const locked = impl.parseLockedVersions(section);
  return {
    sectionLength: section.length,
    lockedEntries: Array.from(locked.entries()).sort((x, y) => (x[0] < y[0] ? -1 : 1)),
    overrides: impl.parseFlatBlock(workspace, "overrides"),
    compare: [["1.2.3", "1.2.4"], ["2.0.0", "1.9.9"], ["5.9.3", "5.9.3"], ["7.0.2", "5.9.3"]].map(([x, y]) => impl.compareVersions(x, y)),
  };
}
const ra = run(load(tsOut));
const rb = run(load(esOut));
console.log("GUARD_FUNCTIONS=" + names.length);
console.log("GUARD_LOCKED_PACKAGES=" + ra.lockedEntries.length);
console.log("GUARD_RESULTS_EQUAL=" + (JSON.stringify(ra) === JSON.stringify(rb)));
console.log("GUARD_NO_COMPILER_CALL=" + (!/\bts\./.test(esOut)));

// 3. The members of the row that esbuild covers.
console.log("ESBUILD_COVERS_MEMBER=transpileModule via esbuild.transformSync (format cjs or esm, target es2022)");
console.log("ESBUILD_MODULEKIND_SCRIPTTARGET=options of the transform, no import of typescript needed");
process.exit(0);
