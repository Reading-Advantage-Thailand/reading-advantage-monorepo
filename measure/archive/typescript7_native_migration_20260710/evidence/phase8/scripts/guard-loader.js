/**
 * Loads an actual guard test file for the parity scripts (remediation of Review A F2 and adversarial F1).
 * It transforms the guard source of one tree with the esbuild of that tree and runs it in this process with a
 * minimal vitest stub, so the parity scripts call the guard code itself and keep no copy of its detectors.
 *
 * loadGuard(tree, rel, { importMetaUrl, exportNames }) returns { guard, tests }:
 *   guard  the functions named in exportNames, taken from the module scope of the guard (a statement appended
 *          to the transformed code reads them; the guard file stays unchanged);
 *   tests  a Map from `it` title to its callback, to call a test body directly.
 * importMetaUrl replaces import.meta.url, so a guard that scans its own package can scan a scratch folder instead.
 * The stub keeps describe and it as registrars and gives expect().toEqual(). Another matcher throws.
 */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { pathToFileURL } = require("node:url");

function loadGuard(tree, rel, options = {}) {
  const guardPath = path.join(tree, rel);
  const esbuild = createRequire(path.join(tree, "package.json"))("esbuild");
  const url = options.importMetaUrl ?? pathToFileURL(guardPath).href;
  const names = options.exportNames ?? [];
  const transformed = esbuild.transformSync(fs.readFileSync(guardPath, "utf8"), {
    loader: "ts",
    format: "cjs",
    target: "node20",
    sourcefile: guardPath,
    define: { "import.meta.url": JSON.stringify(url) },
  }).code;
  const code = `${transformed}\nmodule.exports.__guard = { ${names.join(", ")} };\n`;
  const tests = new Map();
  const stub = {
    describe: (_name, body) => body(),
    it: (name, a, b) => tests.set(name, typeof a === "function" ? a : b),
    expect: (value, message) => ({
      toEqual: (expected) => assert.deepStrictEqual(value, expected, message),
    }),
  };
  const nodeRequire = createRequire(guardPath);
  const guardRequire = (id) => (id === "vitest" ? stub : nodeRequire(id));
  const mod = { exports: {} };
  const run = vm.compileFunction(code, ["exports", "require", "module"], { filename: guardPath });
  run(mod.exports, guardRequire, mod);
  return { guard: mod.exports.__guard, tests };
}

module.exports = { loadGuard };
