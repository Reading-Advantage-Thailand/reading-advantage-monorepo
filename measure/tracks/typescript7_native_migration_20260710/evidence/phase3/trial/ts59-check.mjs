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

// The committed tsconfig program is used unchanged: no injected baseUrl and
// no injected typescript path mapping. The only adjustment is process module
// resolution for `import ts from "typescript"`, done through the compiler
// host so the TypeScript 5.9.3 package supplies its own declarations.
console.log("CONTROL_CONFIG=committed");
const declaration = path.join(path.dirname(modulePath), "typescript.d.ts");
const compilerHost = ts.createCompilerHost(parsed.options, true);
const originalResolve = compilerHost.resolveModuleName;
compilerHost.resolveModuleName = (moduleName, containingFile, options, resolutionHost) => {
  if (moduleName === "typescript") {
    return {
      resolvedModule: {
        resolvedFileName: declaration,
        isExternalLibraryImport: true,
      },
    };
  }
  return originalResolve(moduleName, containingFile, options, resolutionHost);
};

const program = ts.createProgram(parsed.fileNames, parsed.options, compilerHost);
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
