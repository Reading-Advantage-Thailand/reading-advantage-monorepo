// Preload for the N6 probe: make `ts-node` impossible to load, and report each attempt.
// Use: NODE_OPTIONS="--import <this file>". It blocks import() and require() of ts-node.
import { register, createRequire } from "node:module";
import Module from "node:module";

const hooks = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "ts-node" || specifier.startsWith("ts-node/")) {
    process.stderr.write("TSNODE_LOAD_BLOCKED_ESM=" + specifier + "\\n");
    const error = new Error("ts-node is blocked by the Phase 5 probe");
    error.code = "ERR_MODULE_NOT_FOUND";
    throw error;
  }
  return nextResolve(specifier, context);
}
`;
register("data:text/javascript," + encodeURIComponent(hooks));

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === "ts-node" || request.startsWith("ts-node/")) {
    process.stderr.write("TSNODE_LOAD_BLOCKED_CJS=" + request + "\n");
    const error = new Error("ts-node is blocked by the Phase 5 probe");
    error.code = "MODULE_NOT_FOUND";
    throw error;
  }
  return originalResolve.call(this, request, ...rest);
};
void createRequire;
