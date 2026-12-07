#!/usr/bin/env node
/**
 * P7.3 guard parity (test-strategy.md 7c.4 rule R15, 7c.5 P7.3). Usage: node parity-www.js <control dir> <candidate dir>.
 *
 * The guard is `apps/www-reading-advantage/src/__tests__/phase-3-group-b-types.test.ts`. The script cuts the real function
 * `findUnsafeAssertions` out of the guard source of each tree (by its declaration name), transpiles it with the control compiler (5.9.3),
 * and runs it. The control guard runs with the real `typescript` package. The candidate guard runs with the `ts` adapter of the candidate tree
 * (`scripts/oxc-ts.ts`, backed by `oxc-parser`). No detector is a copy. A syntax error gives `syntax-error`: the old guard tolerated it, the new
 * guard throws, so the OLD side asks the control parser for diagnostics.
 *
 * Output labels: PARITY_FILE=, PARITY_CASE=<id> CLASS=<class> OLD=<verdict> NEW=<verdict>, PARITY_CASES=, PARITY_AGREE=, REAL_FILES=,
 * REAL_DIFFS=, MUTANT_KILLED=. The real tree is `apps/www-reading-advantage/src` of the control tree; each file goes to both detectors.
 */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createRequire } = require("node:module");

const GUARD_REL = "apps/www-reading-advantage/src/__tests__/phase-3-group-b-types.test.ts";
const ADAPTER_REL = "apps/www-reading-advantage/scripts/oxc-ts.ts";
const REAL_REL = "apps/www-reading-advantage/src";

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: node parity-www.js <control dir> <candidate dir>");
  process.exit(2);
}
const ctrlRequire = createRequire(path.join(ctrl, "apps/www-reading-advantage/probe.js"));
const compiler = ctrlRequire("typescript");

function transpile(code, fileName) {
  return compiler.transpileModule(code, { compilerOptions: { module: compiler.ModuleKind.CommonJS, target: compiler.ScriptTarget.ES2022 }, fileName }).outputText;
}

/** Cuts one top-level function out of a source text. */
function extractFunction(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => new RegExp(`^(export )?function ${name}\\b`).test(line));
  if (start < 0) throw new Error(`function ${name} not found`);
  const end = lines.findIndex((line, index) => index > start && line === "}");
  return lines.slice(start, end + 1).join("\n");
}

/** Loads findUnsafeAssertions of one tree. The `ts` binding is the real compiler (old) or the adapter module (new). */
function loadDetector(tree, side) {
  const text = fs.readFileSync(path.join(tree, GUARD_REL), "utf8");
  let tsBinding;
  if (side === "old") tsBinding = compiler;
  else {
    const mod = { exports: {} };
    const adapterRequire = createRequire(path.join(tree, ADAPTER_REL));
    new Function("require", "module", "exports", transpile(fs.readFileSync(path.join(tree, ADAPTER_REL), "utf8"), "oxc-ts.ts"))(adapterRequire, mod, mod.exports);
    tsBinding = mod.exports;
  }
  const js = transpile(`${extractFunction(text, "findUnsafeAssertions")}\nreturn findUnsafeAssertions;`, "guard.ts");
  return new Function("ts", js)(tsBinding);
}

const oldDetector = loadDetector(ctrl, "old");
const newDetector = loadDetector(cand, "new");

function verdictOf(issues) {
  return `hits=${issues.length}@${issues.length ? issues.map((issue) => issue.kind).join("+") : "-"}`;
}

function run(side, source, fileName) {
  try {
    if (side === "old") {
      const kind = fileName.endsWith(".tsx") ? compiler.ScriptKind.TSX : compiler.ScriptKind.TS;
      if ((compiler.createSourceFile(fileName, source, compiler.ScriptTarget.Latest, true, kind).parseDiagnostics || []).length > 0) return "syntax-error";
    }
    return verdictOf((side === "old" ? oldDetector : newDetector)(source, fileName));
  } catch (error) {
    if (side === "new" && /^syntax error/.test(String(error && error.message))) return "syntax-error";
    throw error;
  }
}

// Corpus. A comment, a string, and a template that hold assertion text are negative forms.
const CASES = [
  ["pos-value-assertion", "positive", 'const key = "services.4.name" as ServicesKey; t(key);', "a.ts"],
  ["pos-direct-assertion", "positive", 't("products.unknown.title" as ProductKey);', "b.ts"],
  ["pos-chained-assertions", "positive", 't(("services.4.name" as ServicesKey) as OtherKey);', "c.ts"],
  ["pos-type-assertion", "positive", 't(<ProductKey>"products.unknown.title");', "d.ts"],
  ["pos-non-null", "positive", "t(key!);", "e.ts"],
  ["pos-satisfies", "positive", 'const key = "products.unknown.title" satisfies ProductKey; t(key);', "f.ts"],
  ["pos-alias-bypass", "positive", 'type K = ServicesKey; const key = "services.4.name" as K; t(key);', "g.ts"],
  ["pos-tsx-assertion", "tsx", "export const v = <div>{x as Foo}</div>;", "h.tsx"],
  ["as-const", "clean", 'const key = "services.0.name" as const; t(key);', "i.ts"],
  ["clean-call", "clean", 't("services.0.name");', "j.ts"],
  ["comment", "comment", '// t("x" as Foo); key!; <Foo>x\nconst a = 1;', "k.ts"],
  ["string", "string", "const s = 't(\"x\" as Foo)';", "l.ts"],
  ["template", "template", "const s = `t(\"x\" as Foo) and key!`;", "m.ts"],
  ["syntax-error", "syntax-error", 'const key = "x" as ;', "n.ts"],
];

let agree = 0;
console.log(`PARITY_FILE=${GUARD_REL}`);
for (const [id, cls, source, fileName] of CASES) {
  const oldVerdict = run("old", source, fileName);
  const newVerdict = run("new", source, fileName);
  if (oldVerdict === newVerdict) agree += 1;
  console.log(`PARITY_CASE=${id} CLASS=${cls} OLD=${oldVerdict} NEW=${newVerdict}`);
}
console.log(`PARITY_CASES=${CASES.length}`);
console.log(`PARITY_AGREE=${agree}`);

// Real-tree diff: every .ts and .tsx file of apps/www-reading-advantage/src of the control tree goes to both detectors.
function sourceFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files.sort();
}
const realFiles = sourceFiles(path.join(ctrl, REAL_REL));
let realDiffs = 0;
let withHits = 0;
for (const file of realFiles) {
  const text = fs.readFileSync(file, "utf8");
  const oldVerdict = run("old", text, file);
  const newVerdict = run("new", text, file);
  if (/^hits=[1-9]/.test(oldVerdict)) withHits += 1;
  if (oldVerdict !== newVerdict) {
    realDiffs += 1;
    console.log(`REAL_DIFF=${path.relative(ctrl, file)} OLD=${oldVerdict} NEW=${newVerdict}`);
  }
}
console.log(`REAL_FILES=${realFiles.length}`);
console.log(`REAL_FILES_WITH_HITS=${withHits}`);
console.log(`REAL_DIFFS=${realDiffs}`);

// Mutation kill: a scratch copy of a real file gains an assertion bypass. The migrated guard must report one more issue; the unmodified copy gives no change.
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "p73-mutant-"));
let killed = 0;
let unmodified = 0;
try {
  const target = realFiles.find((file) => /^hits=0@/.test(run("new", fs.readFileSync(file, "utf8"), file))) || realFiles[0];
  const scratchFile = path.join(scratch, path.basename(target));
  fs.copyFileSync(target, scratchFile);
  const countOf = (side, file) => Number((run(side, fs.readFileSync(file, "utf8"), file).match(/^hits=(\d+)@/) || [])[1]);
  const before = countOf("new", scratchFile);
  unmodified = countOf("new", scratchFile) - before;
  fs.appendFileSync(scratchFile, '\nconst bypass = "services.4.name" as ServicesKey;\n');
  if (countOf("new", scratchFile) > before) killed += 1;
  console.log(`MUTANT_TARGET=${path.relative(ctrl, target)}`);
  console.log(`MUTANT_OLD_KILLED=${countOf("old", scratchFile) > before ? 1 : 0}`);
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
console.log(`MUTANT_UNMODIFIED_REPORTS=${unmodified}`);
console.log(`MUTANT_KILLED=${unmodified === 0 ? killed : 0}`);
process.exitCode = agree === CASES.length && realDiffs === 0 && unmodified === 0 && killed === 1 ? 0 : 1;
