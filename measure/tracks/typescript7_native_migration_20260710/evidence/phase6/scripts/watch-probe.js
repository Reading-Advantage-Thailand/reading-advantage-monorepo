#!/usr/bin/env node
/**
 * P6.7-probe (test-strategy.md 7b.5, P6.7). Usage: node watch-probe.js <tree>
 * For packages/utils and packages/ui of the tree it:
 *   1. deletes dist, starts `pnpm run dev` in its own process group, and waits for dist/index.js and dist/index.d.ts;
 *   2. records the declaration mtime, appends one comment line to src/index.ts, and waits for the declaration mtime to advance;
 *   3. stops the process group, restores src/index.ts to its original bytes, and checks that no process is left.
 * Each wait is bounded (WAIT_MS). The probe never leaves a child running: it kills the group in a finally block.
 * Labels: WATCH_DECL_utils=<0|1>, WATCH_DECL_ui=<0|1>, WATCH_LEFTOVER_<pkg>=<count>, WATCH_FOLD_OK=<0|1>.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { spawn, execFileSync } = require("node:child_process");

const tree = process.argv[2];
if (!tree) {
  console.error("usage: node watch-probe.js <tree>");
  process.exit(2);
}
const WAIT_MS = 90_000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const mtime = (file) => {
  try {
    return fs.statSync(file).mtimeMs;
  } catch {
    return null;
  }
};
async function waitFor(predicate, label) {
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await sleep(250);
  }
  console.log(`WATCH_TIMEOUT=${label}`);
  return false;
}
function groupAlive(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function probe(pkg) {
  const dir = path.join(tree, "packages", pkg);
  const dist = path.join(dir, "dist");
  const source = path.join(dir, "src/index.ts");
  const original = fs.readFileSync(source);
  fs.rmSync(dist, { recursive: true, force: true });
  const out = fs.openSync(path.join(require("node:os").tmpdir(), `p67-${pkg}-dev.log`), "w");
  const child = spawn("corepack", ["pnpm@11.8.0", "run", "dev"], { cwd: dir, detached: true, stdio: ["ignore", out, out], env: { ...process.env, CI: "1" } });
  let emitted = 0;
  try {
    const ready = await waitFor(() => mtime(path.join(dist, "index.js")) !== null && mtime(path.join(dist, "index.d.ts")) !== null, `${pkg}-initial`);
    console.log(`WATCH_INITIAL_${pkg}=${ready ? 1 : 0}`);
    if (ready) {
      await sleep(1500);
      const before = mtime(path.join(dist, "index.d.ts"));
      fs.writeFileSync(source, Buffer.concat([original, Buffer.from("\n// p6.7 watch probe\n")]));
      emitted = (await waitFor(() => mtime(path.join(dist, "index.d.ts")) > before, `${pkg}-declaration-after-change`)) ? 1 : 0;
    }
  } finally {
    fs.writeFileSync(source, original);
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {}
    await sleep(1500);
    if (groupAlive(child.pid)) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
      await sleep(500);
    }
    fs.closeSync(out);
  }
  const left = groupAlive(child.pid) ? 1 : 0;
  console.log(`WATCH_LEFTOVER_${pkg}=${left}`);
  console.log(`WATCH_DECL_${pkg}=${emitted}`);
  return emitted === 1 && left === 0;
}

(async () => {
  const utils = await probe("utils");
  const ui = await probe("ui");
  for (const pkg of ["utils", "ui"]) {
    const manifest = JSON.parse(fs.readFileSync(path.join(tree, "packages", pkg, "package.json"), "utf8"));
    console.log(`WATCH_DEV_SCRIPT_${pkg}=${manifest.scripts.dev}`);
    console.log(`WATCH_HAS_DEV_DTS_${pkg}=${"dev:dts" in manifest.scripts ? 1 : 0}`);
  }
  const status = execFileSync("git", ["-C", tree, "status", "--porcelain", "--", "packages/utils/src", "packages/ui/src"], { encoding: "utf8" }).trim();
  console.log(`WATCH_SOURCE_RESTORED=${status === "" ? 1 : 0}`);
  const ok = utils && ui && status === "" ? 1 : 0;
  console.log(`WATCH_FOLD_OK=${ok}`);
  process.exit(ok === 1 ? 0 : 1);
})();
