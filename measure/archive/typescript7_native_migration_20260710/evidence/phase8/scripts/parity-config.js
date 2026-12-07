#!/usr/bin/env node
/**
 * Parity corpus for the P6.1 migration of the wave2 observability guard (test-strategy.md 7b R6).
 * Usage: node parity-config.js <control tree> <candidate tree>
 *
 * The guard file is packages/config/src/__tests__/wave2-observability-provider-guard.test.ts. The script loads the
 * actual guard of each tree through guard-loader.js and calls its own findHits. OLD is the guard of the control tree
 * (TypeScript 5.9.3 compiler API). NEW is the guard of the candidate tree (oxc-parser). The script keeps no copy of a detector.
 * One case line: PARITY_CASE=<id> CLASS=<class> OLD=<verdict> NEW=<verdict>.
 * A verdict is `console=<n>@<lines>|sentry=<n>@<lines>`, or `syntax-error`.
 * The candidate guard throws on a file with a syntax error. The old compiler recovers and still counts hits. The script reads the
 * compiler parse diagnostics of the control tree as the equal signal and gives the verdict `syntax-error` to both sides.
 * The corpus holds positive cases (hits), negative cases (comment, string, template, lookalike), a TSX case, and syntax errors.
 * Totals: PARITY_CASES=<n>, PARITY_AGREE=<n>, PARITY_HITS=<n> (cases whose old verdict holds a hit), PARITY_CLEAN=<n>.
 * The real-tree lines run the loaded findHits on the scanned files of each tree and compare hit counts per file.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const { loadGuard } = require("./guard-loader.js");

const [ctrl, cand] = process.argv.slice(2);
if (!ctrl || !cand) {
  console.error("usage: parity-config.js <control tree> <candidate tree>");
  process.exit(2);
}
const GUARD_REL = "packages/config/src/__tests__/wave2-observability-provider-guard.test.ts";
const oldGuard = loadGuard(ctrl, GUARD_REL, { exportNames: ["findHits"] }).guard;
const newGuard = loadGuard(cand, GUARD_REL, { exportNames: ["findHits"] }).guard;
const ts = createRequire(path.join(ctrl, "packages/config/package.json"))("typescript");

function verdict(hits) {
  const fmt = (list) => `${list.length}@${list.length ? list.map((h) => h.line).join(",") : "-"}`;
  return `console=${fmt(hits.console)}|sentry=${fmt(hits.sentry)}`;
}
function run(guard, text, fileName, tsRecovers) {
  if (tsRecovers) {
    const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
    if (source.parseDiagnostics && source.parseDiagnostics.length > 0) return "syntax-error";
  }
  try {
    return verdict({ console: guard.findHits(text, fileName, "console"), sentry: guard.findHits(text, fileName, "sentry") });
  } catch (error) {
    if (/syntax error/.test(String(error && error.message))) return "syntax-error";
    throw error;
  }
}

const CASES = [
  ["p1", "positive", "fixture.ts", "console.error(x);\n"],
  ["p2", "positive", "fixture.ts", "function f() {\n  console.error?.(x);\n}\n"],
  ["p3", "positive", "fixture.ts", "const a = 1;\nconsole?.error('optional member');\nSentry.captureException(err);\nSentry.captureMessage('m');\n"],
  ["p4", "positive", "fixture.ts", "const run = async () => {\n  try { await go(); } catch (e) { console.error(e); }\n};\n"],
  ["p5", "positive", "fixture.ts", "const t = `value ${console.error(x)}`;\n"],
  ["p6", "positive", "fixture.ts", "console['error'](x);\nconsole.log(x);\nlogger.error(x);\nthis.console.error(x);\n(console).error(x);\nSentry.captureEvent(x);\nconsole.error(y);\n"],
  ["p7", "positive", "fixture.ts", "const a=1; /* x\n */ console.error(z);\n"],
  ["p8", "positive", "fixture.ts", "/* lead\n */\nSentry.captureMessage(m);\n"],
  ["c1", "comment", "fixture.ts", "/* console.error('comment') */\n// console.error(x)\nSentry.captureException;\n"],
  ["c2", "comment", "fixture.ts", "/** Sentry.captureMessage(x) */\nconst v = 1;\n"],
  ["c3", "comment", "fixture.ts", "const a=1; /* x\n console.error(y) */ const b = 2;\n"],
  ["s1", "string", "fixture.ts", "const s = \"console.error(x)\";\nconst u = 'Sentry.captureException(e)';\n"],
  ["t1", "template", "fixture.ts", "const text = `Sentry.captureException(error)`;\nconst more = `console.error(x)`;\n"],
  ["x1", "tsx", "fixture.tsx", "export const A = () => <button onClick={() => console.error(e)}>console.error(x)</button>;\n"],
  ["x2", "tsx", "fixture.tsx", "export const B = () => <p>{'console.error(x)'}</p>;\n"],
  ["e1", "syntax-error", "fixture.ts", "const = ;\nconsole.error('x');\n"],
  ["e2", "syntax-error", "fixture.ts", "console.error('a');\nfoo(;\n"],
];

function realTree(root, guard, tsRecovers) {
  const SCAN = ["apps/*/app/api", "apps/*/server", "apps/*/actions", "apps/*/lib", "apps/*/utils",
    "packages/domain", "packages/api", "packages/webhooks"];
  const IGNORED = new Set(["node_modules", ".next", ".turbo", "dist", "build", "coverage", ".git", ".vercel",
    ".swc", "playwright-report", "test-results", "out", ".cache", "__tests__", "__mocks__"]);
  const TEST_RE = /\.(test|integration\.test|spec)\.(tsx?|jsx?|mjs|cjs)$/;
  const SRC_RE = /\.(tsx?|jsx?|mjs|cjs)$/;
  const dirs = [];
  const expand = (base, parts) => {
    if (parts.length === 0) { dirs.push(base); return; }
    if (parts[0] === "*") {
      let entries;
      try { entries = fs.readdirSync(base, { withFileTypes: true }); } catch { return; }
      for (const e of entries) if (e.isDirectory() && !e.name.startsWith(".")) expand(path.join(base, e.name), parts.slice(1));
    } else expand(path.join(base, parts[0]), parts.slice(1));
  };
  for (const p of SCAN) expand(root, p.split("/"));
  const walk = (dir, acc) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
    for (const e of entries) {
      if (e.name.startsWith(".") || IGNORED.has(e.name)) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, acc);
      else if (SRC_RE.test(e.name) && !TEST_RE.test(e.name)) acc.push(full);
    }
    return acc;
  };
  const files = dirs.flatMap((d) => walk(d, []));
  const out = new Map();
  for (const f of files) {
    const text = fs.readFileSync(f, "utf8");
    if (!/console|Sentry|\\u/.test(text)) continue;
    out.set(path.relative(root, f), run(guard, text, f, tsRecovers));
  }
  return { files: files.length, out };
}

let agree = 0;
let hits = 0;
let clean = 0;
console.log(`PARITY_OLD_COMPILER=${ts.version}`);
for (const [id, cls, name, text] of CASES) {
  const o = run(oldGuard, text, name, true);
  const n = run(newGuard, text, name, false);
  if (o === n) agree += 1;
  if (/=([1-9][0-9]*)@/.test(o)) hits += 1;
  if (/^console=0@-\|sentry=0@-$/.test(o)) clean += 1;
  console.log(`PARITY_CASE=${id} CLASS=${cls} OLD=${o} NEW=${n}`);
}
console.log(`PARITY_CASES=${CASES.length}`);
console.log(`PARITY_AGREE=${agree}`);
console.log(`PARITY_HITS=${hits}`);
console.log(`PARITY_CLEAN=${clean}`);
const a = realTree(ctrl, oldGuard, true);
const b = realTree(cand, newGuard, false);
let differ = 0;
const counts = (v) => (v === undefined ? "missing" : v.replace(/@[^|]*/g, ""));
for (const [k, v] of a.out) if (counts(b.out.get(k)) !== counts(v)) { differ += 1; console.log(`REAL_TREE_DIFF=${k} OLD=${v} NEW=${b.out.get(k)}`); }
for (const k of b.out.keys()) if (!a.out.has(k)) { differ += 1; console.log(`REAL_TREE_DIFF=${k} OLD=missing NEW=${b.out.get(k)}`); }
console.log(`REAL_TREE_FILES_OLD=${a.files}`);
console.log(`REAL_TREE_FILES_NEW=${b.files}`);
console.log(`REAL_TREE_PREFILTERED=${a.out.size}`);
console.log(`REAL_TREE_SYNTAX_ERRORS_NEW=${[...b.out.values()].filter((v) => v === "syntax-error").length}`);
console.log(`REAL_TREE_DIFFS=${differ}`);
process.exit(agree === CASES.length && hits > 0 && clean > 0 && differ === 0 ? 0 : 1);
