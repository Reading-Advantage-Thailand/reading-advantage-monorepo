// Type-check one committed tsconfig with the TypeScript 5.9.3 compiler.
// One process prints the compiler proof and runs the type-check. The committed
// program is unchanged: no injected baseUrl and no injected paths mapping.

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const TRIAL = "/home/daniebo/Desktop/rama-worktrees/ts7-trial";
const TS59 = path.join(TRIAL, ".ts59");
const configArg = process.argv[2];
if (!configArg) {
  console.error("ts59-check.mjs: missing tsconfig path");
  process.exit(64);
}

const configPath = path.resolve(process.cwd(), configArg);
const workspace = path.dirname(configPath);
const localDir = path.join(workspace, "node_modules");
const localLink = path.join(localDir, "typescript");
const ts59Package = path.join(TS59, "node_modules", "typescript");
const createdLink = !fs.existsSync(localLink);
if (createdLink) {
  fs.mkdirSync(localDir, { recursive: true });
  fs.symlinkSync(ts59Package, localLink, "dir");
}

async function check() {
  const { createRequire } = await import("node:module");
  const requireFrom59 = createRequire(path.join(TS59, "package.json"));
  const modulePath = requireFrom59.resolve("typescript");
  const ts = requireFrom59("typescript");
  console.log(`TS_MODULE=${modulePath} VERSION=${ts.version}`);
  if (ts.version !== "5.9.3") {
    console.error(`ts59-check.mjs: unexpected compiler ${ts.version}`);
    return 65;
  }
  console.log("CONTROL_CONFIG=committed");

  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  if (configFile.error) {
    console.error(ts.flattenDiagnosticMessageText(configFile.error.messageText, "\n"));
    return 2;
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
    return 2;
  }

  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  const host = {
    getCanonicalFileName: (name) => name,
    getCurrentDirectory: () => workspace,
    getNewLine: () => "\n",
  };
  if (diagnostics.length) {
    console.log(ts.formatDiagnostics(diagnostics, host));
    return 1;
  }
  return 0;
}

let exitCode;
try {
  exitCode = await check();
} finally {
  if (createdLink) {
    fs.rmSync(localLink, { force: true });
    if (fs.readdirSync(localDir).length === 0) {
      fs.rmdirSync(localDir);
    }
  }
}
process.exit(exitCode);
