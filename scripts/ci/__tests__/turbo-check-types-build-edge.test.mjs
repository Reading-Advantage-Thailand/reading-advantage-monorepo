/**
 * Red (TS7 follow-up 7b, real CI run 47775144959 on draft PR #11): the
 * turbo graph must carry two build edges.
 *
 * Guard D: the `check-types` task in `turbo.json` must list `^build` in
 * `dependsOn`. It must also list `^check-types`. A fresh checkout has no
 * `dist` folder. A type check that imports a workspace package must wait
 * for the build of that package. The task now lists `^check-types` only.
 *
 * Guard E: `apps/accounts/package.json` must list
 * `@reading-advantage/domain` in `devDependencies`. The accounts test
 * tsconfig pulls `../codecamp-advantage/lib/company-oidc.ts` and
 * `../sales-advantage/lib/company-oidc.ts`. Both files import
 * `@reading-advantage/domain`. Without the dependency, turbo never runs
 * the build of the domain package for accounts.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The turbo edges that the `check-types` task must list. */
const REQUIRED_EDGES = ["^build", "^check-types"];

/**
 * Find the required turbo edges that a turbo file does not list.
 * @param {string} text The `turbo.json` text.
 * @returns {string[]} The missing edges.
 */
function missingCheckTypesEdges(text) {
  const parsed = JSON.parse(text);
  const deps = parsed?.tasks?.["check-types"]?.dependsOn ?? [];
  return REQUIRED_EDGES.filter((edge) => !deps.includes(edge));
}

/**
 * Find the accounts dependency that a package file does not list.
 * @param {string} text The `apps/accounts/package.json` text.
 * @returns {string[]} The missing dependency names.
 */
function missingAccountsDomain(text) {
  const parsed = JSON.parse(text);
  const dev = parsed?.devDependencies ?? {};
  return dev["@reading-advantage/domain"] ? [] : ["@reading-advantage/domain (devDependencies)"];
}

describe("turbo check-types task waits for dependency builds", () => {
  it("negative control: the parser passes a full edge list and flags a missing build edge", () => {
    const good = `{"tasks":{"check-types":{"dependsOn":["^build","^check-types"]}}}`;
    expect(missingCheckTypesEdges(good)).toEqual([]);
    const bad = `{"tasks":{"check-types":{"dependsOn":["^check-types"]}}}`;
    expect(missingCheckTypesEdges(bad)).toEqual(["^build"]);
    const none = `{"tasks":{}}`;
    expect(missingCheckTypesEdges(none)).toEqual(["^build", "^check-types"]);
  });

  it("RED: turbo.json check-types dependsOn lists ^build and ^check-types", () => {
    const text = readFileSync(join(REPO_ROOT, "turbo.json"), "utf8");
    const missing = missingCheckTypesEdges(text);
    expect(missing, `missing check-types dependsOn edges: ${missing.join(", ")}`).toEqual([]);
  });
});

describe("accounts declares the domain dev dependency", () => {
  it("negative control: the parser passes a devDependency and flags its absence", () => {
    const good = `{"devDependencies":{"@reading-advantage/domain":"workspace:*"}}`;
    expect(missingAccountsDomain(good)).toEqual([]);
    const absent = `{"devDependencies":{}}`;
    expect(missingAccountsDomain(absent)).toEqual(["@reading-advantage/domain (devDependencies)"]);
    const depsOnly = `{"dependencies":{"@reading-advantage/domain":"workspace:*"},"devDependencies":{}}`;
    expect(missingAccountsDomain(depsOnly)).toEqual(["@reading-advantage/domain (devDependencies)"]);
  });

  it("RED: apps/accounts/package.json lists @reading-advantage/domain in devDependencies", () => {
    const text = readFileSync(join(REPO_ROOT, "apps/accounts/package.json"), "utf8");
    const missing = missingAccountsDomain(text);
    expect(missing, `missing accounts dependencies: ${missing.join(", ")}`).toEqual([]);
  });
});
