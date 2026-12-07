#!/usr/bin/env node
/**
 * P7.4 guard parity (test-strategy.md 7c.4 rule R15, 7c.5 P7.4). Usage: node parity-marketing.js <control dir> <candidate dir>.
 *
 * The guard is `apps/marketing/app/__tests__/helpers/route-handler-inventory.ts`. The script cuts the real declarations out of the guard source of
 * each tree (by their names), transpiles them with the control compiler (5.9.3), and runs them: `extractExportedRouteMethods`, `discoverRouteHandlers`,
 * and `assertExactRouteHandlerInventory`. The control guard runs with the real `typescript` package. The candidate guard runs with the `ts` adapter of the
 * candidate guard itself (its inline `ts` object, backed by `oxc-parser`). No detector is a copy. A syntax error gives `syntax-error`: the old guard tolerated it, the new
 * guard throws, so the OLD side asks the control parser for diagnostics. A wildcard re-export makes both guards throw: the verdict names the throw.
 *
 * Output labels: PARITY_FILE=, PARITY_CASE=<id> CLASS=<class> OLD=<verdict> NEW=<verdict>, PARITY_CASES=, PARITY_AGREE=, REAL_FILES=, REAL_DIFFS=,
 * MUTANT_KILLED=. The real tree is `apps/marketing/app`: every route.ts file goes to both detectors, and both discoverers run over the tree.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const GUARD_REL = "apps/marketing/app/__tests__/helpers/route-handler-inventory.ts";
const REAL_REL = "apps/marketing/app";

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: node parity-marketing.js <control dir> <candidate dir>");
  process.exit(2);
}
const compiler = createRequire(path.join(ctrl, "apps/marketing/probe.js"))("typescript");

function transpile(code, fileName) {
  return compiler.transpileModule(code, { compilerOptions: { module: compiler.ModuleKind.CommonJS, target: compiler.ScriptTarget.ES2022 }, fileName }).outputText;
}

/** Cuts one top-level `function` or `const` declaration out of a source text. */
function extractDecl(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => new RegExp(`^(export )?(function|const) ${name}\\b`).test(line));
  if (start < 0) throw new Error(`declaration ${name} not found`);
  const isFunction = /^(export )?function /.test(lines[start]);
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index];
    const next = lines[index + 1];
    if (isFunction ? line === "}" : line.endsWith(";") && (next === undefined || next === "" || !/^\s/.test(next))) return lines.slice(start, index + 1).join("\n").replace(/^export /, "");
  }
  throw new Error(`declaration ${name} never closes`);
}

function loadGuard(tree, side) {
  const text = fs.readFileSync(path.join(tree, GUARD_REL), "utf8");
  const names = side === "old"
    ? ["ROUTE_HANDLER_METHODS", "isExported", "isRouteHandlerMethod", "extractExportedRouteMethods", "discoverRouteHandlers", "assertExactRouteHandlerInventory"]
    : ["ROUTE_HANDLER_METHODS", "isAstNode", "ts", "isRouteHandlerMethod", "extractExportedRouteMethods", "discoverRouteHandlers", "assertExactRouteHandlerInventory"];
  const code = names.map((name) => extractDecl(text, name)).join("\n\n");
  const js = transpile(`${code}\nreturn { extractExportedRouteMethods, discoverRouteHandlers, assertExactRouteHandlerInventory };`, "guard.ts");
  const env = { readFileSync: fs.readFileSync, readdirSync: fs.readdirSync, relative: path.relative, resolve: path.resolve, sep: path.sep };
  if (side === "old") env.ts = compiler;
  else env.parseSync = createRequire(path.join(tree, "apps/marketing/probe.js"))("oxc-parser").parseSync;
  const names2 = Object.keys(env);
  return new Function(...names2, js)(...names2.map((name) => env[name]));
}

const oldGuard = loadGuard(ctrl, "old");
const newGuard = loadGuard(cand, "new");

function run(side, source) {
  const guard = side === "old" ? oldGuard : newGuard;
  try {
    if (side === "old" && (compiler.createSourceFile("route.ts", source, compiler.ScriptTarget.Latest, true, compiler.ScriptKind.TS).parseDiagnostics || []).length > 0) return "syntax-error";
    const methods = [...guard.extractExportedRouteMethods(source)].sort();
    return `hits=${methods.length}@${methods.length ? methods.join("+") : "-"}`;
  } catch (error) {
    const message = String(error && error.message);
    if (side === "new" && /^syntax error/.test(message)) return "syntax-error";
    if (/^Wildcard route re-exports/.test(message)) return "hits=0@throws-wildcard";
    throw error;
  }
}

// Corpus. A comment, a string, and a template that hold export text are negative forms. Every verdict is the sorted method set.
const CASES = [
  ["pos-function", "positive", "export function GET() { return 1; }\n"],
  ["pos-async-function", "positive", "export async function POST() { return 1; }\n"],
  ["pos-const", "positive", "export const DELETE = async () => new Response();\n"],
  ["pos-named-list", "positive", "const handler = () => 1;\nexport { handler as PUT, handler as PATCH };\n"],
  ["pos-reexport-from", "positive", 'export { GET, HEAD } from "./other";\n'],
  ["pos-default-function", "positive", "export default function OPTIONS() { return 1; }\n"],
  ["pos-overload", "positive", "export function GET(): void;\nexport function GET() { return 1; }\n"],
  ["type-only-export", "clean", "type X = 1;\nexport type { X };\nexport { type GET } from \"./t\";\n"],
  ["other-names", "clean", "export function helper() { return 1; }\nexport const TRACE = 1;\n"],
  ["not-exported", "clean", "function GET() { return 1; }\nconst POST = 1;\n"],
  ["export-default-value", "default", "const GET = () => 1;\nexport default GET;\n"],
  ["no-initializer", "clean", "export declare const GET: () => void;\n"],
  ["namespace-reexport", "clean", 'export * as routes from "./routes";\n'],
  ["wildcard-reexport", "throws", 'export * from "./routes";\n'],
  ["comment", "comment", "// export function GET() {}\nexport const x = 1;\n"],
  ["string", "string", "const s = 'export function GET() {}';\n"],
  ["template", "template", "const s = `export const POST = 1`;\n"],
  ["syntax-error", "syntax-error", "export function GET( {\n"],
];

let agree = 0;
console.log(`PARITY_FILE=${GUARD_REL}`);
for (const [id, cls, source] of CASES) {
  const oldVerdict = run("old", source);
  const newVerdict = run("new", source);
  if (oldVerdict === newVerdict) agree += 1;
  console.log(`PARITY_CASE=${id} CLASS=${cls} OLD=${oldVerdict} NEW=${newVerdict}`);
}
console.log(`PARITY_CASES=${CASES.length}`);
console.log(`PARITY_AGREE=${agree}`);

// Real-tree diff: every route.ts of apps/marketing/app of the control tree goes to both detectors, and both discoverers run over the tree.
function routeFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...routeFiles(full));
    else if (entry.isFile() && entry.name === "route.ts") files.push(full);
  }
  return files.sort();
}
const files = routeFiles(path.join(ctrl, REAL_REL));
let realDiffs = 0;
let withMethods = 0;
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const oldVerdict = run("old", text);
  const newVerdict = run("new", text);
  if (/^hits=[1-9]/.test(oldVerdict)) withMethods += 1;
  if (oldVerdict !== newVerdict) {
    realDiffs += 1;
    console.log(`REAL_DIFF=${path.relative(ctrl, file)} OLD=${oldVerdict} NEW=${newVerdict}`);
  }
}
const oldFound = [...oldGuard.discoverRouteHandlers(path.join(ctrl, REAL_REL))].sort();
const newFound = [...newGuard.discoverRouteHandlers(path.join(ctrl, REAL_REL))].sort();
if (JSON.stringify(oldFound) !== JSON.stringify(newFound)) {
  realDiffs += 1;
  console.log("REAL_DIFF=discoverRouteHandlers differs");
}
console.log(`REAL_FILES=${files.length}`);
console.log(`REAL_FILES_WITH_METHODS=${withMethods}`);
console.log(`REAL_HANDLERS=${newFound.length}`);
console.log(`REAL_DIFFS=${realDiffs}`);

// Mutation kill: the exact-inventory check must pass for the real inventory and report a scratch inventory with one protected handler removed.
function reports(guard, discovered, inventoried) {
  try {
    guard.assertExactRouteHandlerInventory(discovered, inventoried);
    return 0;
  } catch (error) {
    return /Uninventoried route handlers/.test(String(error && error.message)) ? 1 : 0;
  }
}
const discovered = newGuard.discoverRouteHandlers(path.join(cand, REAL_REL));
const full = new Set(discovered);
const scratch = new Set(discovered);
const removed = [...discovered].sort()[0];
scratch.delete(removed);
const unmodified = reports(newGuard, discovered, full);
const killed = reports(newGuard, discovered, scratch);
const oldKilled = reports(oldGuard, oldGuard.discoverRouteHandlers(path.join(ctrl, REAL_REL)), (() => { const s = new Set(oldGuard.discoverRouteHandlers(path.join(ctrl, REAL_REL))); s.delete(removed); return s; })());
console.log(`MUTANT_REMOVED=${removed}`);
console.log(`MUTANT_UNMODIFIED_REPORTS=${unmodified}`);
console.log(`MUTANT_OLD_KILLED=${oldKilled}`);
console.log(`MUTANT_KILLED=${unmodified === 0 ? killed : 0}`);
process.exitCode = agree === CASES.length && realDiffs === 0 && unmodified === 0 && killed === 1 ? 0 : 1;
