// Type-check one tsconfig with the TypeScript 5.9.3 compiler in .ts59.
// One process prints the compiler proof and runs the type-check.

import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";

const TRIAL = "/home/daniebo/Desktop/rama-worktrees/ts7-trial";
const TS59 = path.join(TRIAL, ".ts59");
const configArg = process.argv[2];
if (!configArg) {
  console.error("ts59-check.mjs: missing tsconfig path");
  process.exit(64);
}

const requireFrom59 = createRequire(path.join(TS59, "package.json"));
const modulePath = requireFrom59.resolve("typescript");
const ts = requireFrom59("typescript");
console.log(`TS_MODULE=${modulePath} VERSION=${ts.version}`);
if (ts.version !== "5.9.3") {
  console.error(`ts59-check.mjs: unexpected compiler ${ts.version}`);
  process.exit(65);
}

const configPath = path.resolve(process.cwd(), configArg);
const workspace = path.dirname(configPath);
const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
if (configFile.error) {
  console.error(ts.flattenDiagnosticMessageText(configFile.error.messageText, "\n"));
  process.exit(2);
}
const parsed = ts.parseJsonConfigFileContent(
  configFile.config,
  ts.sys,
  workspace,
  undefined,
  configPath,
);
if (parsed.errors.length) {
  for (const d of parsed.errors) {
    console.error(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  }
  process.exit(2);
}

// The control compiler must resolve `import ts from "typescript"` to its own
// package, not to the TypeScript 7 stub in the trial root.
parsed.options.baseUrl = workspace;
parsed.options.paths = {
  ...(parsed.options.paths ?? {}),
  typescript: [path.dirname(path.dirname(modulePath))],
};
parsed.options.noEmit = true;

const program = ts.createProgram(parsed.fileNames, parsed.options);
const diagnostics = ts.getPreEmitDiagnostics(program);
const host = {
  getCanonicalFileName: (name) => name,
  getCurrentDirectory: () => workspace,
  getNewLine: () => "\n",
};
if (diagnostics.length) {
  console.log(ts.formatDiagnostics(diagnostics, host));
  process.exit(1);
}
process.exit(0);
