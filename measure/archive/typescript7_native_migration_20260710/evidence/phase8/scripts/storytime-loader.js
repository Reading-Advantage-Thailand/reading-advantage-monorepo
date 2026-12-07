/**
 * P7.2 guard loader (test-strategy.md 7c.4 rule R15, 7c.5 P7.2). It loads the REAL guard code of the seven Storytime tests
 * from each tree and returns one detector for each guard. No detector is a copy: the loader cuts the named top-level
 * declarations (or the body of one test) out of the guard source text, transpiles them with the control compiler (5.9.3),
 * and runs them. The control side runs with the real `typescript` package. The candidate side runs with the `oxc-parser`
 * helper of the candidate tree and, for the boundary guard, with `unrs-resolver`.
 *
 * Usage: `const { loadAll } = require("./storytime-loader.js"); const { oldSide, newSide } = loadAll(ctrlDir, candDir);`
 * Each side maps a guard file name to `{ run(kind, input, fileName) }`. A syntax error gives the verdict `syntax-error`:
 * the old guard was tolerant, so the OLD side asks the control parser for diagnostics; the NEW guard throws `syntax error`.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const TESTS_REL = "apps/storytime/__tests__";
const STEMS = [
  "look-frame.test.tsx",
  "look-2d-sound.test.ts",
  "look-reduced-motion.test.ts",
  "look-brand-chrome.test.ts",
  "phase2-shared-package.test.ts",
  "phase2-program.test.ts",
  "phase1-boundary.test.ts",
];

function controlTs(ctrl) {
  return createRequire(path.join(ctrl, "apps/storytime/probe.js"))("typescript");
}

/** Cuts one top-level `function` or `const` declaration out of a source text. */
function extractDecl(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => new RegExp(`^(export )?(async )?(function|const) ${name}\\b`).test(line));
  if (start < 0) throw new Error(`declaration ${name} not found`);
  const isFunction = /^(export )?(async )?function /.test(lines[start]);
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index];
    const next = lines[index + 1];
    const closes = isFunction ? line === "}" : line.endsWith(";") && (next === undefined || next === "" || !/^\s/.test(next));
    if (closes) return lines.slice(start, index + 1).join("\n");
  }
  throw new Error(`declaration ${name} never closes`);
}

/** Cuts the body of one `it(...)` test by the start of its title. */
function extractItBody(text, titleStart) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.startsWith(`  it("${titleStart}`));
  if (start < 0) throw new Error(`test ${titleStart} not found`);
  const end = lines.findIndex((line, index) => index > start && line === "  });");
  return lines.slice(start + 1, end).join("\n");
}

/** A recorder for `expect(value, message).matcher(...)`. It keeps each value and returns a chainable proxy. */
function makeRecorder(sink) {
  const chain = () => new Proxy(() => chain(), { get: () => chain(), apply: () => chain() });
  return (value) => {
    sink.push(value);
    return chain();
  };
}

function loadModuleFile(ts, file, requireFrom) {
  const out = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: file,
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", out)(requireFrom, mod, mod.exports);
  return mod.exports;
}

function compile(ts, parts, returns, env) {
  const code = `${parts.join("\n\n")}\nreturn { ${returns.join(", ")} };`;
  const js = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022 }, fileName: "guard.ts", reportDiagnostics: false }).outputText;
  const names = Object.keys(env);
  return new Function(...names, js)(...names.map((name) => env[name]));
}

function loadSide(tree, side, ctrl, rootForSample) {
  const ts = controlTs(ctrl);
  const requireFrom = createRequire(path.join(tree, "apps/storytime/probe.js"));
  const guardText = (stem) => fs.readFileSync(path.join(tree, TESTS_REL, stem), "utf8");
  const base = {
    readFileSync: fs.readFileSync,
    existsSync: fs.existsSync,
    readdirSync: fs.readdirSync,
    dirname: path.dirname,
    join: path.join,
    resolve: path.resolve,
    relative: path.relative,
    isAbsolute: path.isAbsolute,
  };
  if (side === "old") base.ts = ts;
  else base.oxc = loadModuleFile(ts, path.join(tree, TESTS_REL, "helpers/oxc-ast.ts"), requireFrom);
  const sample = { corpus: "", root: rootForSample };

  const detectors = {};
  const parts = (stem, names) => names.map((name) => extractDecl(guardText(stem), name));

  const sound = compile(ts, parts("look-2d-sound.test.ts", ["BANNED_MODULES", "BANNED_IDENTIFIERS", "WEBGL_CONTEXTS", "scanSource"]), ["scanSource"], base);
  detectors["look-2d-sound.test.ts"] = (kind, input, file) => sound.scanSource(file, input);

  const motion = compile(ts, parts("look-reduced-motion.test.ts", ["checkSourceMotion"]), ["checkSourceMotion"], base);
  detectors["look-reduced-motion.test.ts"] = (kind, input) => motion.checkSourceMotion(input);

  const brand = compile(ts, parts("look-brand-chrome.test.ts", ["classSitesOf"]), ["classSitesOf"], base);
  detectors["look-brand-chrome.test.ts"] = (kind, input, file) => brand.classSitesOf(file, input);

  const shared = compile(ts, parts("phase2-shared-package.test.ts", ["imports"]), ["imports"], base);
  detectors["phase2-shared-package.test.ts"] = (kind, input, file) => shared.imports(input, file);

  const programEnv = { ...base, expect: makeRecorder([]), root: sample.root };
  const program = {};
  detectors["phase2-program.test.ts"] = (kind, input) => {
    const env = { ...programEnv, readFileSync: () => input, existsSync: () => true };
    const run = compile(ts, parts("phase2-program.test.ts", ["programNames"]), ["programNames"], env);
    return run.programNames();
  };
  void program;

  const frameBody = extractItBody(guardText("look-frame.test.tsx"), "F5 page.tsx renders Frame");
  detectors["look-frame.test.tsx"] = (kind, input) => {
    const seen = [];
    const env = { ...base, expect: makeRecorder(seen), readFileSync: () => input, existsSync: () => true, pagePath: "page.tsx" };
    const names = Object.keys(env);
    const js = ts.transpileModule(`(function () {\n${frameBody}\n})();`, { compilerOptions: { target: ts.ScriptTarget.ES2022 }, fileName: "frame.ts" }).outputText;
    new Function(...names, js)(...names.map((name) => env[name]));
    return seen;
  };

  const boundaryNames = side === "old" ? ["inside", "imports", "crossesBoundary"] : ["resolvers", "resolverFor", "ts", "inside", "imports", "crossesBoundary"];
  const bEnv = { ...base };
  if (side === "new") bEnv.ResolverFactory = requireFrom("unrs-resolver").ResolverFactory;
  const boundary = compile(ts, parts("phase1-boundary.test.ts", boundaryNames), side === "old" ? ["imports", "crossesBoundary"] : ["imports", "crossesBoundary", "ts"], bEnv);
  // The compiler-like object of the boundary guard: the real `typescript` on the old side, the resolver-backed object on the new side.
  const compilerLike = side === "old" ? ts : boundary.ts;
  detectors["phase1-boundary.test.ts"] = (kind, input, file, extra) => {
    if (kind === "crosses") return boundary.crossesBoundary(input, extra.from, extra.options ?? {}, extra.root, extra.other, extra.packageName);
    if (kind === "resolve") return compilerLike.resolveModuleName(input, extra.from, extra.options ?? {}, compilerLike.sys).resolvedModule?.resolvedFileName;
    if (kind === "options") {
      // The same three calls as the scan: read the tsconfig, then parse it into options.
      const config = compilerLike.readConfigFile(input, compilerLike.sys.readFile);
      if (config.error) throw new Error(`tsconfig unreadable: ${input}`);
      return compilerLike.parseJsonConfigFileContent(config.config, compilerLike.sys, path.dirname(input)).options;
    }
    return boundary.imports(input, file);
  };

  return { detectors, ts };
}

/**
 * Loads both sides.
 * @param {string} ctrl The control tree.
 * @param {string} cand The candidate tree.
 * @returns {{ oldSide: object, newSide: object, ts: object }} The detectors of each side.
 */
function loadAll(ctrl, cand) {
  const oldSide = loadSide(ctrl, "old", ctrl, ctrl);
  const newSide = loadSide(cand, "new", ctrl, ctrl);
  return { oldSide: oldSide.detectors, newSide: newSide.detectors, ts: oldSide.ts };
}

module.exports = { loadAll, STEMS, TESTS_REL };
