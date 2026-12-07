#!/usr/bin/env node
/**
 * P7.2 guard parity (test-strategy.md 7c.4 rule R15, 7c.5 P7.2). Usage: node parity-storytime.js <control dir> <candidate dir>.
 *
 * The seven guards are look-frame.test.tsx, look-2d-sound.test.ts, look-reduced-motion.test.ts, look-brand-chrome.test.ts,
 * phase2-shared-package.test.ts, phase2-program.test.ts, and phase1-boundary.test.ts. The loader (storytime-loader.js) runs the
 * real guard code of each tree: the control guard with `typescript` 5.9.3, the candidate guard with `oxc-parser` (and `unrs-resolver`).
 * A syntax error gives `syntax-error`: the old guard tolerated it, and the new guard throws, so the OLD side asks the control parser.
 *
 * Corpus: each guard has at least 8 cases with 3 positive cases, a comment, a string, a template, and a syntax error.
 * Case ids are `<guard file>:<name>`. Output labels: PARITY_FILE=, PARITY_CASE=<id> CLASS=<class> OLD=<verdict> NEW=<verdict>,
 * PARITY_CASES=, PARITY_AGREE=, REAL_FILES=, REAL_DIFFS=, MUTANT_KILLED=. A real file is read from the control tree and goes to both detectors.
 */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadAll, STEMS } = require("./storytime-loader.js");

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: node parity-storytime.js <control dir> <candidate dir>");
  process.exit(2);
}
const { oldSide, newSide, ts } = loadAll(ctrl, cand);

/** Builds a verdict word without spaces: `hits=<n>@<detail>`. */
function verdictOf(count, detail) {
  const text = detail.length ? detail.join("+") : "-";
  return `hits=${count}@${text}`.replace(/\s+/g, "_").slice(0, 200);
}

/** Turns the output of one detector into a verdict. */
function summarize(stem, output) {
  if (stem === "look-frame.test.tsx") {
    const values = output.slice(1).map((value) => String(value));
    const counts = values.filter((value) => /^(frame_uses|main_with_place)=\d+$/.test(value)).map((value) => Number(value.split("=")[1]));
    return verdictOf(counts.reduce((total, value) => total + value, 0), [values.join("/")]);
  }
  if (stem === "look-brand-chrome.test.ts") {
    return verdictOf(output.length, output.map((site) => `${site.tag}:${site.className.replace(/\s+/g, ".")}:${site.input ? "input" : "other"}`));
  }
  if (typeof output === "boolean") return output ? "true" : "false";
  return verdictOf(output.length, output.map(String));
}

/** Runs one side on one input. */
function run(side, stem, kind, input, file, extra) {
  const detector = (side === "old" ? oldSide : newSide)[stem];
  try {
    if (side === "old") {
      const scriptKind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
      if (kind !== "crosses") {
        const sourceFile = ts.createSourceFile(file, input, ts.ScriptTarget.Latest, true, scriptKind);
        if ((sourceFile.parseDiagnostics || []).length > 0) return "syntax-error";
      }
    }
    const output = detector(kind, input, file, extra);
    return typeof output === "boolean" ? String(output) : summarize(stem, output);
  } catch (error) {
    if (side === "new" && /^syntax error/.test(String(error && error.message))) return "syntax-error";
    throw error;
  }
}

const CASES = [];
function add(stem, name, cls, kind, input, file, extra) {
  CASES.push({ id: `${stem}:${name}`, stem, cls, kind, input, file, extra });
}

// look-2d-sound: scanSource(fileName, text). The comment, string, and template cases hold the banned words as text only.
{
  const s = "look-2d-sound.test.ts";
  add(s, "pos-webgl", "positive", "scan", 'canvas.getContext("webgl");', "a.ts");
  add(s, "pos-audio", "positive", "scan", "const tone = new AudioContext();", "c.ts");
  add(s, "pos-three", "positive", "scan", 'import { Scene } from "three";', "d.ts");
  add(s, "pos-reexport", "positive", "scan", 'export * from "phaser";', "g.ts");
  add(s, "pos-canvas-tsx", "tsx", "scan", "export const view = <canvas />;", "e.tsx");
  add(s, "pos-jsx-name", "positive", "scan", "export const view = <AudioContext />;", "h.tsx");
  add(s, "dynamic-import", "dynamic", "scan", 'const m = import("three");', "i.ts");
  add(s, "comment", "comment", "scan", '// canvas.getContext("webgl") and new AudioContext()\n/* speechSynthesis */\nconst x = 1;', "b.ts");
  add(s, "string", "string", "scan", 'const text = "getContext(webgl) AudioContext";', "f.ts");
  add(s, "template", "template", "scan", "const text = `new AudioContext() and speechSynthesis`;", "j.ts");
  add(s, "clean", "clean", "scan", "export const answer = 42;", "k.ts");
  add(s, "syntax-error", "syntax-error", "scan", "const = ;(", "l.ts");
}

// look-reduced-motion: checkSourceMotion(source).
{
  const s = "look-reduced-motion.test.ts";
  add(s, "pos-animate", "positive", "scan", '<div className="animate-bounce" />', "source.tsx");
  add(s, "pos-transition", "positive", "scan", '<div className="transition-colors" />', "source.tsx");
  add(s, "pos-library", "positive", "scan", 'import { motion } from "framer-motion";', "source.tsx");
  add(s, "pos-jsx-text", "positive", "scan", "<p>animate-spin</p>", "source.tsx");
  add(s, "pos-template-middle", "positive", "scan", "const c = `a ${x} animate-spin ${y} b`;", "source.tsx");
  add(s, "guarded", "clean", "scan", '<div className="motion-safe:animate-bounce motion-safe:transition" />', "source.tsx");
  add(s, "comment", "comment", "scan", '// the animate-bounce class stays off\nexport const a = <div className="p-2" />;', "source.tsx");
  add(s, "string", "string", "scan", 'const label = "animate is a word";', "source.tsx");
  add(s, "template", "template", "scan", "const note = `transitions words only`;", "source.tsx");
  add(s, "syntax-error", "syntax-error", "scan", '<div className="a" ', "source.tsx");
}

// look-brand-chrome: classSitesOf(file, source).
{
  const s = "look-brand-chrome.test.ts";
  add(s, "pos-literal", "positive", "scan", '<div className="sq-card p-2" />', "a.tsx");
  add(s, "pos-braces", "positive", "scan", '<button className={"sq-btn"} />', "a.tsx");
  add(s, "pos-constant", "positive", "scan", 'const C = "sq-x";\nexport const a = <a className={C} />;', "a.tsx");
  add(s, "pos-constant-twice", "positive", "scan", 'const C = "sq-x";\nexport const a = <><a className={C} /><b className={C} /></>;', "a.tsx");
  add(s, "pos-input", "positive", "scan", '<input className="sq-in" />', "a.tsx");
  add(s, "no-class", "clean", "scan", '<div id="x" />', "a.tsx");
  add(s, "computed-class", "clean", "scan", "<div className={cls} />", "a.tsx");
  add(s, "comment", "comment", "scan", '// <div className="sq-card" />\nconst a = 1;', "a.tsx");
  add(s, "string", "string", "scan", "const s = '<div className=\"sq-card\" />';", "a.tsx");
  add(s, "template", "template", "scan", 'const s = `<div className="sq-card" />`;', "a.tsx");
  add(s, "syntax-error", "syntax-error", "scan", '<div className="a" ', "a.tsx");
}

// imports(source, file): the module references. The shared-package guard and the boundary guard share this corpus shape.
const IMPORT_CORPUS = [
  ["pos-static", "positive", 'import value from "static";'],
  ["pos-reexport", "positive", 'export { value } from "reexport";'],
  ["pos-dynamic", "positive", 'const a = import("dynamic");'],
  ["pos-require", "positive", 'const b = require("commonjs");'],
  ["pos-equals", "positive", 'import c = require("equals");'],
  ["pos-export-all", "positive", 'export * from "all";'],
  ["pos-side-effect", "positive", 'import "side-effect";'],
  ["clean-local", "clean", "export const a = 1;\nexport { a as b };"],
  ["default-export", "default", "export default function f() {}"],
  ["comment", "comment", '// import ignored from "comment";\nconst a = 1;'],
  ["string", "string", "const s = 'import x from \"in-string\"';"],
  ["template", "template", 'const s = `import x from "in-template"`;'],
  ["syntax-error", "syntax-error", 'import from ;\nconst = ('],
];
for (const s of ["phase2-shared-package.test.ts", "phase1-boundary.test.ts"]) {
  for (const [name, cls, input] of IMPORT_CORPUS) add(s, name, cls, "imports", input, "source.ts");
}

// crossesBoundary(specifier, fromFile, options, root, other, packageName): the resolver part of the boundary guard.
{
  const s = "phase1-boundary.test.ts";
  const other = path.join(ctrl, "apps/primary-advantage");
  const extra = { from: path.join(ctrl, "apps/storytime/app/page.tsx"), options: {}, root: ctrl, other, packageName: "primary-advantage" };
  const crosses = (name, cls, specifier) => add(s, `crosses-${name}`, cls, "crosses", specifier, "x.ts", extra);
  crosses("package-name", "positive", "primary-advantage");
  crosses("package-subpath", "positive", "primary-advantage/lib/x");
  crosses("relative-into-other", "positive", "../../primary-advantage/lib/x");
  crosses("root-relative-into-other", "positive", "apps/primary-advantage/lib/x");
  crosses("other-package", "clean", "reading-advantage");
  crosses("react", "clean", "react");
  crosses("relative-local", "clean", "./local");
  crosses("workspace-package", "clean", "@reading-advantage/read-along");
}

// phase2-program: programNames() reads packages/types/src/index.ts; the loader hands it the corpus text.
{
  const s = "phase2-program.test.ts";
  add(s, "pos-two", "positive", "program", 'export const programSchema = z.enum(["reading", "storytime"]);', "index.ts");
  add(s, "pos-one", "positive", "program", 'export const programSchema = z.enum(["storytime"]);', "index.ts");
  add(s, "pos-single-quote", "positive", "program", "export const programSchema = z.enum(['a', 'b', 'c']);", "index.ts");
  add(s, "other-name", "clean", "program", 'export const other = z.enum(["a"]);', "index.ts");
  add(s, "not-a-call", "clean", "program", "export const programSchema = z.string();", "index.ts");
  add(s, "template-element", "clean", "program", "export const programSchema = z.enum([`storytime`]);", "index.ts");
  add(s, "comment", "comment", "program", '// export const programSchema = z.enum(["storytime"]);\nconst a = 1;', "index.ts");
  add(s, "string", "string", "program", "const s = 'programSchema = z.enum([\"storytime\"])';", "index.ts");
  add(s, "template", "template", "program", 'const s = `programSchema = z.enum(["storytime"])`;', "index.ts");
  add(s, "syntax-error", "syntax-error", "program", "export const programSchema = z.enum([", "index.ts");
}

// look-frame: the F5 test body reads page.tsx; the loader hands it the corpus text and records each expect value.
{
  const s = "look-frame.test.tsx";
  const page = (inner) => `export default function P() { return ${inner}; }`;
  add(s, "pos-frame-variant", "positive", "page", page('<Frame variant="cover"><main data-place={placeFor(null)}>{x ? "cover" : "band"}</main></Frame>'), "page.tsx");
  add(s, "pos-two-frames", "positive", "page", page('<><Frame variant="a" /><Frame /></>'), "page.tsx");
  add(s, "pos-main-place", "positive", "page", page('<main data-place="x" />'), "page.tsx");
  add(s, "tsx-self-closing", "tsx", "page", 'const v = <Frame variant="band" />;', "page.tsx");
  add(s, "clean", "clean", "page", page("<div />"), "page.tsx");
  add(s, "comment", "comment", "page", '// <Frame variant="cover" />\nexport const a = 1;', "page.tsx");
  add(s, "string", "string", "page", "const s = '<Frame variant=\"cover\" />';", "page.tsx");
  add(s, "template", "template", "page", 'const s = `<Frame variant="band" />`;', "page.tsx");
  add(s, "syntax-error", "syntax-error", "page", "export default function P( {", "page.tsx");
}

let agree = 0;
const seen = new Set();
for (const stem of STEMS) console.log(`PARITY_FILE=${stem}`);
for (const testCase of CASES) {
  if (seen.has(testCase.id)) throw new Error(`duplicate case ${testCase.id}`);
  seen.add(testCase.id);
  const oldVerdict = run("old", testCase.stem, testCase.kind, testCase.input, testCase.file, testCase.extra);
  const newVerdict = run("new", testCase.stem, testCase.kind, testCase.input, testCase.file, testCase.extra);
  if (oldVerdict === newVerdict) agree += 1;
  const word = (value) => value.replace(/\s+/g, "_");
  console.log(`PARITY_CASE=${testCase.id} CLASS=${testCase.cls} OLD=${word(oldVerdict)} NEW=${word(newVerdict)}`);
}
console.log(`PARITY_CASES=${CASES.length}`);
console.log(`PARITY_AGREE=${agree}`);

// Real-tree diff: real files of the control tree go to both detectors.
function sourceFiles(directory, filter) {
  const files = [];
  if (!fs.existsSync(directory)) return files;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "__tests__") continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(full, filter));
    else if (filter.test(entry.name) && !/\.test\.[cm]?[jt]sx?$/.test(entry.name)) files.push(full);
  }
  return files.sort();
}
const storytime = path.join(ctrl, "apps/storytime");
const real = new Set();
let realDiffs = 0;
function compareReal(stem, kind, file, input, extra) {
  real.add(`${stem}|${file}`);
  const oldVerdict = run("old", stem, kind, input, file, extra);
  const newVerdict = run("new", stem, kind, input, file, extra);
  if (oldVerdict !== newVerdict) {
    realDiffs += 1;
    console.log(`REAL_DIFF=${stem} FILE=${path.relative(ctrl, file)} OLD=${oldVerdict.replace(/\s+/g, "_")} NEW=${newVerdict.replace(/\s+/g, "_")}`);
  }
}
const allSources = [...sourceFiles(storytime, /\.[cm]?[jt]sx?$/), ...sourceFiles(path.join(ctrl, "apps/primary-advantage"), /\.[cm]?[jt]sx?$/)];
for (const file of allSources) {
  const text = fs.readFileSync(file, "utf8");
  compareReal("phase2-shared-package.test.ts", "imports", file, text);
  compareReal("phase1-boundary.test.ts", "imports", file, text);
}
const appFiles = [...sourceFiles(path.join(storytime, "app"), /\.(ts|tsx)$/), ...sourceFiles(path.join(storytime, "lib"), /\.(ts|tsx)$/), ...sourceFiles(path.join(ctrl, "packages/read-along"), /\.(ts|tsx)$/)];
for (const file of appFiles) compareReal("look-2d-sound.test.ts", "scan", file, fs.readFileSync(file, "utf8"));
for (const file of sourceFiles(path.join(storytime, "app"), /\.tsx$/)) {
  compareReal("look-reduced-motion.test.ts", "scan", file, fs.readFileSync(file, "utf8"));
  compareReal("look-brand-chrome.test.ts", "scan", file, fs.readFileSync(file, "utf8"));
}
const programFile = path.join(ctrl, "packages/types/src/index.ts");
compareReal("phase2-program.test.ts", "program", programFile, fs.readFileSync(programFile, "utf8"));
const pageFile = path.join(storytime, "app/[locale]/st/[level]/[week]/page.tsx");
compareReal("look-frame.test.tsx", "page", pageFile, fs.readFileSync(pageFile, "utf8"));
console.log(`REAL_FILES=${real.size}`);
console.log(`REAL_DIFFS=${realDiffs}`);

// Mutation kill (three mutants, each on a scratch input). The unmodified input gives no report.
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "p72-mutant-"));
let killed = 0;
let unmodifiedReports = 0;
try {
  // 1. Boundary: a scratch Storytime file imports into apps/primary-advantage.
  const otherDir = path.join(scratch, "apps/primary-advantage");
  const fromFile = path.join(scratch, "apps/storytime/app/scratch.ts");
  fs.mkdirSync(otherDir, { recursive: true });
  fs.mkdirSync(path.dirname(fromFile), { recursive: true });
  const boundary = (side) => (side === "old" ? oldSide : newSide)["phase1-boundary.test.ts"];
  const crossing = { from: fromFile, options: {}, root: scratch, other: otherDir, packageName: "primary-advantage" };
  const reports = (source, side) =>
    boundary(side)("imports", source, fromFile).filter((specifier) => boundary(side)("crosses", specifier, "x.ts", crossing) === true).length;
  const clean = 'import { a } from "./local";';
  const mutant = `${clean}\nimport { b } from "../../primary-advantage/lib/b";`;
  unmodifiedReports += reports(clean, "new");
  if (reports(mutant, "new") >= 1) killed += 1;
  console.log(`MUTANT_BOUNDARY_OLD=${reports(mutant, "old")}`);
  // 2. 2D sound: a real source copy gains a WebGL call.
  const realApp = appFiles.find((file) => file.endsWith(".tsx")) || appFiles[0];
  const realText = fs.readFileSync(realApp, "utf8");
  unmodifiedReports += newSide["look-2d-sound.test.ts"]("scan", realText, "real.tsx").length;
  if (newSide["look-2d-sound.test.ts"]("scan", `${realText}\nconst tone = new AudioContext();\n`, "real.tsx").length >= 1) killed += 1;
  // 3. Reduced motion: a real component copy gains an unguarded animate class.
  const frameFile = path.join(storytime, "app/[locale]/frame.tsx");
  const frameText = fs.readFileSync(frameFile, "utf8");
  unmodifiedReports += newSide["look-reduced-motion.test.ts"]("scan", frameText, "frame.tsx").length;
  if (newSide["look-reduced-motion.test.ts"]("scan", `${frameText}\nexport const m = <div className="animate-bounce" />;\n`, "frame.tsx").length >= 1) killed += 1;
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
console.log(`MUTANT_UNMODIFIED_REPORTS=${unmodifiedReports}`);
console.log(`MUTANT_KILLED=${unmodifiedReports === 0 ? killed : 0}`);
process.exitCode = agree === CASES.length && realDiffs === 0 && unmodifiedReports === 0 && killed === 3 ? 0 : 1;
