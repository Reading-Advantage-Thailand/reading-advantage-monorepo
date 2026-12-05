#!/usr/bin/env node
/**
 * Exact per-scope TypeScript resolution gate (track
 * typescript7_native_migration_20260710, Phase 9, section 9c.8).
 *
 * It reads the root manifest, `pnpm-workspace.yaml`, and each workspace
 * manifest. It resolves `typescript/package.json` from the folder of every
 * `check-types` workspace and from the five named exception scopes. It has no
 * network call, no install, and no write.
 *
 * Usage: node scripts/ci/typescript-resolution.mjs [--mode gate] [--workspace <dir>]
 */
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ROOT_PIN = "7.0.2";
const CONTROL_PIN = "5.9.3";
const CONFIG_HOST = "packages/config";
const CONFIG_HOST_SCRIPT = "@reading-advantage/config";
const ALIAS_NAME = "typescript5";
const ALIAS_OWNERS = [
  "packages/architecture-enforcement",
  "apps/marketing",
  "apps/reading-advantage",
  "apps/advantage-games",
];
const SCOPED_KEYS = {
  [`${CONFIG_HOST_SCRIPT}>typescript`]: CONTROL_PIN,
  [`${CONFIG_HOST_SCRIPT}>typescript-eslint`]: "8.61.0",
};

/** Prints one labeled line. */
function label(name, value) {
  console.log(`${name}=${value}`);
}

/** Reads a JSON file and returns an object, or an empty object. */
function readJson(path) {
  try {
    const value = JSON.parse(readFileSync(path, "utf8"));
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

/** Reads the manifest paths of the repository, in the same order as the pytest guard. */
function manifestPaths() {
  const paths = [];
  const patterns = [
    ["apps", ""],
    ["packages", ""],
    ["packages/integrations", ""],
    ["services", ""],
  ];
  for (const [base] of patterns) {
    const directory = join(ROOT, base);
    if (!existsSync(directory)) continue;
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
      if (!entry.isDirectory()) continue;
      const manifest = join(directory, entry.name, "package.json");
      if (existsSync(manifest)) paths.push(join(base, entry.name, "package.json"));
    }
  }
  return paths.sort();
}

/** Reads the override map of the workspace file. */
function overrides() {
  const text = readFileSync(join(ROOT, "pnpm-workspace.yaml"), "utf8");
  const result = {};
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^overrides:\s*$/.test(line)) {
      inside = true;
      continue;
    }
    if (!inside) continue;
    if (!line.trim()) continue;
    if (!/^[ \t]/.test(line)) break;
    const stripped = line.trim();
    if (stripped.startsWith("#")) continue;
    const match = /^(?:"([^"]+)"|([^:]+)):\s*(\S+)\s*$/.exec(stripped);
    if (match) result[(match[1] || match[2]).trim()] = match[3].trim();
  }
  return result;
}

/** Reads the declared TypeScript spec of a manifest. */
function typescriptSpec(manifest) {
  for (const section of ["dependencies", "devDependencies"]) {
    const block = manifest[section];
    if (block && typeof block === "object" && typeof block.typescript === "string") {
      return block.typescript;
    }
  }
  return null;
}

/** Resolves a package version from a folder, or null. */
function resolveVersion(folder, packageName) {
  try {
    const require = createRequire(join(ROOT, folder, "package.json"));
    const manifest = require(`${packageName}/package.json`);
    return manifest && typeof manifest.version === "string" ? manifest.version : null;
  } catch {
    return null;
  }
}

/** Lists the `typescript` package folders below a workspace node_modules tree. */
function nestedTypescriptVersions(workspace) {
  const start = join(ROOT, workspace, "node_modules");
  const found = [];
  if (!existsSync(start)) return found;
  const walk = (directory, depth) => {
    if (depth > 4) return;
    let entries;
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === ".pnpm") continue;
      const child = join(directory, entry.name);
      if (entry.name === "typescript") {
        const manifest = readJson(join(child, "package.json"));
        if (typeof manifest.version === "string") found.push(manifest.version);
        continue;
      }
      walk(child, depth + 1);
    }
  };
  walk(start, 0);
  return found;
}

const failures = [];
const fail = (message) => failures.push(message);

const overridesMap = overrides();
const rootManifest = readJson(join(ROOT, "package.json"));
const rootDev = rootManifest.devDependencies || {};
const workspaces = manifestPaths();
const checkTypes = [];
const declared = [];

for (const relativePath of workspaces) {
  const manifest = readJson(join(ROOT, relativePath));
  const workspace = dirname(relativePath).split(sep).join("/");
  const spec = typescriptSpec(manifest);
  if (spec !== null) declared.push(workspace);
  const scripts = manifest.scripts && typeof manifest.scripts === "object" ? manifest.scripts : {};
  if (Object.prototype.hasOwnProperty.call(scripts, "check-types")) checkTypes.push(workspace);
}

// Rule one: the root override and devDependency are exactly the root pin.
if (overridesMap.typescript !== ROOT_PIN) fail(`root override is ${overridesMap.typescript ?? "missing"}`);
if (rootDev.typescript !== ROOT_PIN) fail(`root devDependency is ${rootDev.typescript ?? "missing"}`);

// Rule two: the two scoped keys are exact, and no blanket form exists.
for (const [key, value] of Object.entries(SCOPED_KEYS)) {
  if (overridesMap[key] !== value) fail(`scoped key ${key} is ${overridesMap[key] ?? "missing"}`);
}
for (const [key, value] of Object.entries(overridesMap)) {
  if (value.startsWith("npm:")) fail(`override ${key} holds a registry alias`);
  if (value.includes("typescript@")) fail(`override ${key} holds a typescript selector`);
  if (value === "catalog:typescript") fail(`override ${key} holds the catalog typescript key`);
}

const scopedKeys = Object.keys(overridesMap).filter((key) => key.startsWith(`${CONFIG_HOST_SCRIPT}>`));
if (scopedKeys.length !== Object.keys(SCOPED_KEYS).length) {
  fail(`the workspace file holds ${scopedKeys.length} scoped keys`);
}

// Rule three: every check-types workspace declares and resolves the root pin.
let defaultMatch = 0;
for (const workspace of checkTypes) {
  const manifest = readJson(join(ROOT, workspace, "package.json"));
  if (typescriptSpec(manifest) !== ROOT_PIN) {
    fail(`${workspace} declares ${typescriptSpec(manifest) ?? "no typescript"}`);
  }
  const version = resolveVersion(workspace, "typescript");
  label(`RESOLVED_typescript_${workspace}`, version ?? "missing");
  if (version === ROOT_PIN) defaultMatch += 1;
  else fail(`${workspace} resolves ${version ?? "missing"}`);
}
for (const workspace of declared) {
  if (checkTypes.includes(workspace)) continue;
  const expected = workspace === CONFIG_HOST ? CONTROL_PIN : ROOT_PIN;
  const manifest = readJson(join(ROOT, workspace, "package.json"));
  if (typescriptSpec(manifest) !== expected) {
    fail(`${workspace} declares ${typescriptSpec(manifest) ?? "no typescript"}`);
  }
}

// Rule four: the config host and the four alias owners.
label(`RESOLVED_typescript_${CONFIG_HOST}`, resolveVersion(CONFIG_HOST, "typescript") ?? "missing");
const configManifest = readJson(join(ROOT, CONFIG_HOST, "package.json"));
const configScripts = configManifest.scripts && typeof configManifest.scripts === "object" ? configManifest.scripts : {};
if (Object.prototype.hasOwnProperty.call(configScripts, "check-types")) {
  fail(`${CONFIG_HOST} holds a check-types script`);
}
if (resolveVersion(CONFIG_HOST, "typescript") !== CONTROL_PIN) {
  fail(`${CONFIG_HOST} resolves ${resolveVersion(CONFIG_HOST, "typescript") ?? "missing"}`);
}
for (const owner of ALIAS_OWNERS) {
  label(`RESOLVED_${ALIAS_NAME}_${owner}`, resolveVersion(owner, ALIAS_NAME) ?? "missing");
  label(`RESOLVED_typescript_${owner}`, resolveVersion(owner, "typescript") ?? "missing");
  const manifest = readJson(join(ROOT, owner, "package.json"));
  const aliasSpec = (manifest.dependencies && manifest.dependencies[ALIAS_NAME]) || (manifest.devDependencies && manifest.devDependencies[ALIAS_NAME]);
  if (aliasSpec !== "npm:typescript@5.9.3") fail(`${owner} holds alias ${aliasSpec ?? "missing"}`);
  if (resolveVersion(owner, ALIAS_NAME) !== CONTROL_PIN) fail(`${owner} alias resolves another version`);
  if (resolveVersion(owner, "typescript") !== ROOT_PIN) fail(`${owner} typescript resolves another version`);
}

// Rule five: no typescript 5.x copy sits below a check-types workspace.
let copiesBelow = 0;
for (const workspace of checkTypes) {
  for (const version of nestedTypescriptVersions(workspace)) {
    if (version.startsWith("5.")) copiesBelow += 1;
  }
}

// The alias owners are a scoped tool context, so their 5.9.3 copies are allowed.
const exceptions = new Set([CONFIG_HOST, ...ALIAS_OWNERS]);

label("TS_CHECK_TYPES_WORKSPACES", checkTypes.length);
label("TS_DEFAULT_MATCH", defaultMatch);
label("TS_SECOND_DEFAULT", checkTypes.length - defaultMatch);
label("TS_COPY_BELOW_WS", copiesBelow);

if (copiesBelow !== 0) fail(`a 5.x copy sits below a check-types workspace`);
if (checkTypes.length === 0) fail(`no check-types workspace found`);
if (exceptions.size !== 5) fail(`the exception set holds ${exceptions.size} rows`);

if (failures.length > 0) {
  for (const failure of failures) console.error(`RESOLUTION_FAILURE=${failure}`);
  process.exit(1);
}
process.exit(0);
