/**
 * P7 build preload (test-strategy.md 7c.4, rule R11). A gate adds it to NODE_OPTIONS with `--require`.
 * It runs in the build process and in every node child that inherits NODE_OPTIONS. Each record is one JSON line in the file
 * named by P7_PROBE_OUT:
 *   {"kind":"spawn","argv1":<script path>,"version":<typescript package version>}   a process whose script path ends in tsc.js or tsc
 *   {"kind":"request","request":<specifier>,"resolved":<path>,"version":<version>,"differs":<bool>}   a request for `typescript`
 * `differs` is true when the version differs from the root compiler of the tree (P7_PROBE_ROOT_VERSION).
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");

const out = process.env.P7_PROBE_OUT;
const rootVersion = process.env.P7_PROBE_ROOT_VERSION || "";

function packageVersion(file) {
  let dir;
  try {
    dir = path.dirname(fs.realpathSync(file));
  } catch {
    return null;
  }
  for (;;) {
    const manifest = path.join(dir, "package.json");
    if (fs.existsSync(manifest)) {
      try {
        const data = JSON.parse(fs.readFileSync(manifest, "utf8"));
        if (data.name === "typescript") return data.version;
      } catch {
        return null;
      }
    }
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

function record(entry) {
  if (out) fs.appendFileSync(out, JSON.stringify({ pid: process.pid, ...entry }) + "\n");
}

const argv1 = process.argv[1];
if (argv1 && /(^|[\\/])tsc(\.js)?$/.test(argv1)) {
  record({ kind: "spawn", argv1, version: packageVersion(argv1) });
}

const original = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  const resolved = original.call(this, request, ...rest);
  if (request === "typescript" || (typeof request === "string" && request.startsWith("typescript/"))) {
    const version = packageVersion(resolved);
    record({ kind: "request", request, resolved, version, differs: version !== null && rootVersion !== "" && version !== rootVersion });
  }
  return resolved;
};
