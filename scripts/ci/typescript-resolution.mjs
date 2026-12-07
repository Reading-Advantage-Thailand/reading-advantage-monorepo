#!/usr/bin/env node
/**
 * Exact per-scope TypeScript resolution gate (track
 * typescript7_native_migration_20260710, Phase 9, section 9c.8).
 *
 * It reads the root manifest, `pnpm-workspace.yaml`, and each workspace
 * manifest. It resolves `typescript/package.json` from the folder of every
 * `check-types` workspace and from the five named exception scopes. The
 * `typescript5` alias owner set must equal the four named owners. Each
 * `check-types` script must select the default compiler. The physical scan
 * follows symbolic links and finds no copy outside the allowed set. It has no
 * network call, no install, and no write.
 *
 * Usage: node scripts/ci/typescript-resolution.mjs [--mode gate] [--workspace <dir>]
 */
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ROOT_PIN = "7.0.2";
const CONTROL_PIN = "5.9.3";
const CONFIG_HOST = "packages/config";
const CONFIG_HOST_SCRIPT = "@reading-advantage/config";
const ALIAS_NAME = "typescript5";
const DEFAULT_COMPILER = "tsc";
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
const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];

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

/** Returns the real path of a path, or the path itself when it is missing. */
function realPath(path) {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/** Returns true when a path is a folder, following a symbolic link. */
function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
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

/** Resolves the real folder of a package from a folder, or null. */
function resolveFolder(folder, packageName) {
  try {
    const require = createRequire(join(ROOT, folder, "package.json"));
    return realPath(dirname(require.resolve(`${packageName}/package.json`)));
  } catch {
    return null;
  }
}

/**
 * Lists the physical TypeScript copies below the workspace node_modules trees.
 *
 * The scan follows every symbolic link to its real path. One copy that many
 * links reach counts once, and a copy that only a link reaches still counts.
 * The result holds one row per physical copy.
 */
function physicalTypescriptCopies(workspaces) {
  const found = new Map();
  const seen = new Set();

  const record = (folder, name) => {
    const target = realPath(folder);
    if (found.has(target)) return;
    const manifest = readJson(join(target, "package.json"));
    if (typeof manifest.version !== "string") return;
    found.set(target, { path: target, version: manifest.version, name });
  };

  const handlePackage = (folder) => {
    const target = realPath(folder);
    if (seen.has(target)) return;
    seen.add(target);
    let names;
    try {
      names = readdirSync(folder);
    } catch {
      return;
    }
    for (const name of names) {
      if (name === "typescript" || name === ALIAS_NAME) record(join(folder, name), name);
    }
    const nested = join(folder, "node_modules");
    if (isDirectory(nested)) walkPackages(nested);
  };

  const walkPackages = (nodeModules) => {
    let names;
    try {
      names = readdirSync(nodeModules);
    } catch {
      return;
    }
    for (const name of names) {
      const child = join(nodeModules, name);
      if (name === "typescript" || name === ALIAS_NAME) {
        record(child, name);
        continue;
      }
      if (!isDirectory(child)) continue;
      if (!name.startsWith("@")) {
        handlePackage(child);
        continue;
      }
      let scopedNames;
      try {
        scopedNames = readdirSync(child);
      } catch {
        continue;
      }
      for (const scopedName of scopedNames) {
        const scoped = join(child, scopedName);
        if (isDirectory(scoped)) handlePackage(scoped);
      }
    }
  };

  for (const manifestPath of workspaces) {
    const workspace = dirname(manifestPath).split(sep).join("/");
    const nodeModules = join(ROOT, workspace, "node_modules");
    if (isDirectory(nodeModules)) walkPackages(nodeModules);
  }
  return [...found.values()];
}

/**
 * Returns the compiler names that a command selects.
 *
 * A name counts when it is a whole token or a whole path segment. A path
 * such as `node_modules/typescript5/bin/tsc` selects the alias name.
 */
function selectedCompilers(command) {
  const names = new Set();
  for (const token of command.split(/\s+/)) {
    const cleaned = token.replace(/^["']|["']$/g, "");
    if (!cleaned) continue;
    for (const segment of cleaned.split("/")) {
      const base = segment.replace(/\.(cmd|exe|ps1)$/i, "");
      if (base) names.add(base);
    }
  }
  return names;
}

const failures = [];
const fail = (message) => failures.push(message);

const overridesMap = overrides();
const rootManifest = readJson(join(ROOT, "package.json"));
const rootDev = rootManifest.devDependencies || {};
const workspaces = manifestPaths();
const checkTypes = [];
const declared = [];
const aliasOwners = new Set();

for (const relativePath of workspaces) {
  const manifest = readJson(join(ROOT, relativePath));
  const workspace = dirname(relativePath).split(sep).join("/");
  const spec = typescriptSpec(manifest);
  if (spec !== null) declared.push(workspace);
  const scripts = manifest.scripts && typeof manifest.scripts === "object" ? manifest.scripts : {};
  if (Object.prototype.hasOwnProperty.call(scripts, "check-types")) checkTypes.push(workspace);
  for (const section of DEPENDENCY_SECTIONS) {
    const block = manifest[section];
    if (block && typeof block === "object" && typeof block[ALIAS_NAME] === "string") {
      aliasOwners.add(workspace);
    }
  }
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

// Rule four: every check-types script selects the default compiler.
for (const workspace of checkTypes) {
  const manifest = readJson(join(ROOT, workspace, "package.json"));
  const scripts = manifest.scripts && typeof manifest.scripts === "object" ? manifest.scripts : {};
  const command = String(scripts["check-types"] ?? "");
  const compilers = selectedCompilers(command);
  if (compilers.has(ALIAS_NAME)) fail(`${workspace} check-types selects ${ALIAS_NAME}`);
  if (!compilers.has(DEFAULT_COMPILER)) fail(`${workspace} check-types selects no ${DEFAULT_COMPILER}`);
}

// Rule five: the config host and the four alias owners.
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

// Rule five: the alias owners are exactly the four named owners.
for (const owner of aliasOwners) {
  if (!ALIAS_OWNERS.includes(owner)) fail(`${owner} is another ${ALIAS_NAME} alias owner`);
}
label("TS_ALIAS_OWNERS", aliasOwners.size);

// Rule six: no other physical TypeScript copy sits below a workspace.
const allowed = new Set();
const rootCopy = resolveFolder("", "typescript");
if (rootCopy) allowed.add(rootCopy);
const configCopy = resolveFolder(CONFIG_HOST, "typescript");
if (configCopy) allowed.add(configCopy);
for (const owner of ALIAS_OWNERS) {
  const aliasCopy = resolveFolder(owner, ALIAS_NAME);
  if (aliasCopy) allowed.add(aliasCopy);
}
const copies = physicalTypescriptCopies(workspaces);
let copiesBelow = 0;
for (const copy of copies) {
  if (allowed.has(copy.path)) continue;
  copiesBelow += 1;
  fail(`a physical ${copy.name} ${copy.version} copy sits at ${copy.path}`);
}

// The alias owners are a scoped tool context, so their 5.9.3 copies are allowed.
const exceptions = new Set([CONFIG_HOST, ...ALIAS_OWNERS]);

label("TS_CHECK_TYPES_WORKSPACES", checkTypes.length);
label("TS_DEFAULT_MATCH", defaultMatch);
label("TS_SECOND_DEFAULT", checkTypes.length - defaultMatch);
label("TS_COPY_BELOW_WS", copiesBelow);

if (checkTypes.length === 0) fail(`no check-types workspace found`);
if (exceptions.size !== 5) fail(`the exception set holds ${exceptions.size} rows`);

if (failures.length > 0) {
  for (const failure of failures) console.error(`RESOLUTION_FAILURE=${failure}`);
  process.exit(1);
}
process.exit(0);
