#!/usr/bin/env bash
# P8.0 and P8.5 resolution gate (test-strategy.md 8c.7, Q7). Usage: res.sh <tree>
# One node subprocess from the folder of each of the 29 distinct row workspaces prints
# RESOLVED_typescript_<tag>=, RESOLVED_INSIDE_TREE_<tag>=, and the two closed exceptions. No copy below a
# row workspace (the packages/config host copy excepted) may change a bare `typescript` resolution.
TREE="$1"
PNPM="corepack pnpm@11.8.0"
cd "$TREE" || exit 97
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
node - "$TREE" <<''NODE
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const tree = process.argv[2];
const workspaces = [
  "packages/config","packages/ai","packages/domain","packages/activity-react",
  "packages/activity-tutorial","packages/architecture-enforcement","apps/accounts",
  "apps/storytime","apps/www-reading-advantage","apps/marketing",
  "packages/advantage-play-kit","packages/advantage-play-kit-3d","packages/auth",
  "packages/auth-client","packages/codecamp-knowledge","packages/db",
  "packages/game-cartridges","packages/game-contracts","packages/integrations/github",
  "packages/mastery-runtime-compat","packages/sales-knowledge","packages/types",
  "packages/webhooks","services/worker","apps/activity-vinext-fixture",
  "apps/sales-advantage","apps/science-advantage","apps/workbooks","packages/backend"
].filter((ws) => fs.existsSync(path.join(tree, ws, "package.json")));
const apps = ["apps/accounts","apps/storytime","apps/www-reading-advantage","apps/marketing"];
const owners = ["packages/architecture-enforcement","apps/marketing","apps/reading-advantage","apps/advantage-games"];
const tag = (value) => value.replace(/[^0-9A-Za-z]/g, "_");
function resolveFrom(dir, spec) {
  const req = createRequire(path.join(tree, dir, "probe.js"));
  try {
    const resolved = req.resolve(`${spec}/package.json`);
    const version = JSON.parse(fs.readFileSync(resolved, "utf8")).version;
    return { version, resolved };
  } catch (error) {
    return { version: `unresolved(${error.code})`, resolved: "" };
  }
}
for (const ws of workspaces) {
  const out = resolveFrom(ws, "typescript");
  console.log(`RESOLVED_typescript_${tag(ws)}=${out.version}`);
  console.log(`RESOLVED_INSIDE_TREE_${tag(ws)}=${out.resolved.startsWith(tree + path.sep) ? 1 : 0}`);
}
console.log(`RESOLVED_typescript_packages_config=${resolveFrom("packages/config", "typescript").version}`);
for (const app of apps) {
  const out = resolveFrom(app, "typescript");
  console.log(`RESOLVED_typescript_${tag(app)}=${out.version}`);
  console.log(`RESOLVED_INSIDE_TREE_${tag(app)}=${out.resolved.startsWith(tree + path.sep) ? 1 : 0}`);
}
for (const owner of owners) {
  const out = resolveFrom(owner, "typescript5");
  console.log(`RESOLVED_typescript5_${tag(owner)}=${out.version}`);
}
let copies = 0;
for (const ws of workspaces) {
  if (ws === "packages/config") continue;
  if (fs.existsSync(path.join(tree, ws, "node_modules", "typescript", "package.json"))) copies += 1;
}
console.log(`TS_COPY_BELOW_WS=${copies}`);
process.exit(0);
NODE
