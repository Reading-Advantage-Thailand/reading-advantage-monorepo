#!/usr/bin/env node
/**
 * P7.1 guard parity (test-strategy.md 7c.4 rule R15, 7c.5 P7.1). Usage: node parity-accounts.js <control dir> <candidate dir>.
 *
 * The script loads the REAL guard source of each tree: the control guard (it uses the `typescript` API, version 5.9.3)
 * and the candidate guard (it uses `oxc-parser`). It cuts the pure helper block from the file (from `const HTTP_METHODS`
 * to the first `describe(`), transpiles it with the control compiler, and runs it. No detector is a copy.
 *
 * Syntax errors: the old guard tolerated a broken route file, and the new guard throws a `syntax error` message.
 * The OLD side reports `syntax-error` when the TypeScript parse has diagnostics. The NEW side reports `syntax-error`
 * when the guard throws that message. The route files of the real tree parse cleanly, so the stricter behavior changes
 * no real verdict (REAL_DIFFS).
 *
 * Output labels: PARITY_FILE=, PARITY_CASE=<id> CLASS=<class> OLD=<verdict> NEW=<verdict>, PARITY_CASES=, PARITY_AGREE=,
 * REAL_FILES=, REAL_DIFFS=, MUTANT_KILLED=. The exit code is 0 only when every case agrees, the real tree has no diff,
 * and the mutant is reported.
 */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createRequire } = require("node:module");

const GUARD_REL = "apps/accounts/lib/server/company-identity-route-bindings.test.ts";
const APP_REL = "apps/accounts/app";
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: node parity-accounts.js <control dir> <candidate dir>");
  process.exit(2);
}

/** Loads the helper block of one tree guard. `side` is `old` (typescript API) or `new` (oxc-parser). */
function loadGuard(tree, side) {
  const requireFrom = createRequire(path.join(tree, "apps/accounts/probe.js"));
  const ts = createRequire(path.join(ctrl, "apps/accounts/probe.js"))("typescript");
  const text = fs.readFileSync(path.join(tree, GUARD_REL), "utf8");
  const start = text.indexOf("const HTTP_METHODS");
  const end = text.indexOf("describe(");
  if (start < 0 || end < 0 || end < start) throw new Error(`guard helper block not found in ${tree}`);
  const block = text.slice(start, end);
  const prelude = [
    'const { readdirSync, readFileSync } = require("node:fs");',
    'const { dirname, join, resolve } = require("node:path");',
    side === "old" ? 'const ts = require("typescript");' : 'const { parseSync } = require("oxc-parser");',
  ].join("\n");
  const exportsLine = "\nmodule.exports = { explicitRouteMethods, routeProvenance, hasRouteHandlerIdentifier, routeSources, sortedRouteMethods };\n";
  const compiled = ts.transpileModule(prelude + "\n" + block + exportsLine, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  const shim = (name) => (name === "typescript" ? requireFrom("typescript") : requireFrom(name));
  new Function("require", "module", compiled)(shim, mod);
  return { api: mod.exports, ts };
}

const oldGuard = loadGuard(ctrl, "old");
const newGuard = loadGuard(cand, "new");

/** The OLD guard needs the control compiler to tell a syntax error from a clean file. */
function oldSyntaxError(source, filePath) {
  const sourceFile = oldGuard.ts.createSourceFile(filePath, source, oldGuard.ts.ScriptTarget.Latest, true, oldGuard.ts.ScriptKind.TS);
  return (sourceFile.parseDiagnostics || []).length > 0;
}

/** Runs one detector on one source and returns a verdict word without spaces. */
function verdict(side, kind, source, filePath) {
  const guard = side === "old" ? oldGuard.api : newGuard.api;
  try {
    if (side === "old" && oldSyntaxError(source, filePath)) return "syntax-error";
    if (kind === "methods") {
      const found = guard.explicitRouteMethods(source, filePath);
      return `methods=${found.length}@${found.length ? found.join("+") : "-"}`;
    }
    if (kind === "ident") return guard.hasRouteHandlerIdentifier(source, filePath) ? "true" : "false";
    const found = [];
    for (const method of METHODS) {
      for (const hit of guard.routeProvenance(source, filePath, method)) found.push(`${method}:${hit.operation}:${hit.capabilityId || "none"}`);
    }
    return `prov=${found.length}@${found.length ? found.join("+") : "-"}`;
  } catch (error) {
    if (side === "new" && /^syntax error/.test(String(error && error.message))) return "syntax-error";
    throw error;
  }
}

// Corpus. A comment, a string, and a template that hold the text `export function GET` are negative forms.
const WIRED = [
  'import { companyIdentityRouteHandlers } from "x";',
  "export async function GET() {",
  "  return companyIdentityRouteHandlers.employeesList(async () => ({ capabilityId: companyIdentityCapabilityIds.listEmployees }));",
  "}",
].join("\n");
const CASES = [
  { id: "pos-function-get", cls: "positive", kind: "methods", source: "export function GET() { return 1; }\n" },
  { id: "pos-const-post", cls: "positive", kind: "methods", source: "export const POST = async () => new Response();\n" },
  { id: "pos-async-delete", cls: "positive", kind: "methods", source: "export async function DELETE() { return 1; }\n" },
  { id: "pos-wired-provenance", cls: "positive", kind: "prov", source: WIRED },
  { id: "pos-wired-identifier", cls: "positive", kind: "ident", source: WIRED },
  { id: "alias-put", cls: "alias", kind: "methods", source: "const handler = () => 1;\nexport { handler as PUT };\n" },
  { id: "default-export", cls: "default", kind: "methods", source: "export default function GET() { return 1; }\n" },
  { id: "comment-get", cls: "comment", kind: "methods", source: "// export function GET() { return 1; }\n" },
  { id: "string-get", cls: "string", kind: "methods", source: 'const text = "export function GET() { return 1; }";\n' },
  { id: "template-get", cls: "template", kind: "methods", source: "const text = `export function GET() { return 1; }`;\n" },
  { id: "comment-identifier", cls: "comment", kind: "ident", source: "// companyIdentityRouteHandlers.employeesList()\n" },
  { id: "string-identifier", cls: "string", kind: "ident", source: 'const text = "companyIdentityRouteHandlers";\n' },
  { id: "syntax-error-get", cls: "syntax-error", kind: "methods", source: "export function GET( {\n" },
];

let agree = 0;
const seenNames = new Set();
console.log(`PARITY_FILE=${GUARD_REL}`);
for (const testCase of CASES) {
  if (seenNames.has(testCase.id)) throw new Error(`duplicate case ${testCase.id}`);
  seenNames.add(testCase.id);
  const filePath = `/scratch/${testCase.id}/route.ts`;
  const oldVerdict = verdict("old", testCase.kind, testCase.source, filePath);
  const newVerdict = verdict("new", testCase.kind, testCase.source, filePath);
  if (oldVerdict === newVerdict) agree += 1;
  console.log(`PARITY_CASE=${testCase.id} CLASS=${testCase.cls} OLD=${oldVerdict} NEW=${newVerdict}`);
}
console.log(`PARITY_CASES=${CASES.length}`);
console.log(`PARITY_AGREE=${agree}`);

/** Lists every route.ts below a folder. */
function routeFiles(directory) {
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...routeFiles(entryPath));
    else if (entry.isFile() && entry.name === "route.ts") found.push(entryPath);
  }
  return found.sort();
}

// Real-tree diff: both detectors run over every real route.ts file, for all three verdict kinds.
const realOld = routeFiles(path.join(ctrl, APP_REL)).map((file) => path.relative(path.join(ctrl, APP_REL), file));
const realNew = routeFiles(path.join(cand, APP_REL)).map((file) => path.relative(path.join(cand, APP_REL), file));
let realDiffs = realOld.length === realNew.length && realOld.every((name, index) => name === realNew[index]) ? 0 : 1;
for (const rel of realNew) {
  const source = fs.readFileSync(path.join(cand, APP_REL, rel), "utf8");
  for (const kind of ["methods", "ident", "prov"]) {
    const oldVerdict = verdict("old", kind, source, path.join(ctrl, APP_REL, rel));
    const newVerdict = verdict("new", kind, source, path.join(cand, APP_REL, rel));
    if (oldVerdict !== newVerdict) {
      realDiffs += 1;
      console.log(`REAL_DIFF=${rel} KIND=${kind} OLD=${oldVerdict} NEW=${newVerdict}`);
    }
  }
}
console.log(`REAL_FILES=${realNew.length}`);
console.log(`REAL_DIFFS=${realDiffs}`);

// Mutation kill: copy the real app routes to a scratch folder, add an unregistered PUT export to one route that has none,
// and require that the migrated detector reports a route list that differs from the real one. The unmodified copy gives no report.
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "p71-mutant-"));
try {
  fs.cpSync(path.join(cand, APP_REL), path.join(scratch, "app"), { recursive: true });
  const listing = (guard, folder) => JSON.stringify(guard.sortedRouteMethods(guard.routeSources(folder)));
  const declared = listing(newGuard.api, path.join(cand, APP_REL));
  const unmodifiedReports = listing(newGuard.api, path.join(scratch, "app")) === declared ? 0 : 1;
  const target = routeFiles(path.join(scratch, "app")).find((file) => !/export (async )?function PUT|export const PUT/.test(fs.readFileSync(file, "utf8")));
  fs.appendFileSync(target, "\nexport const PUT = async () => new Response(null, { status: 204 });\n");
  const mutantReports = listing(newGuard.api, path.join(scratch, "app")) !== declared ? 1 : 0;
  const oldMutantReports = listing(oldGuard.api, path.join(scratch, "app")) !== listing(oldGuard.api, path.join(ctrl, APP_REL)) ? 1 : 0;
  console.log(`MUTANT_TARGET=${path.relative(scratch, target)}`);
  console.log(`MUTANT_UNMODIFIED_REPORTS=${unmodifiedReports}`);
  console.log(`MUTANT_OLD_KILLED=${oldMutantReports}`);
  console.log(`MUTANT_KILLED=${unmodifiedReports === 0 ? mutantReports : 0}`);
  const ok = agree === CASES.length && realDiffs === 0 && unmodifiedReports === 0 && mutantReports === 1 && oldMutantReports === 1;
  process.exitCode = ok ? 0 : 1;
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
