/**
 * Tests that each Docker `turbo prune` output keeps a complete lockfile.
 *
 * Track: `typescript7_native_migration_20260710`, Phase 9 follow-up 10
 * (post-merge). The CD workflow `cd-apps` run failed on the storytime
 * matrix row. The Cloud Build docker step exited 1. The `deps` stage ran
 * `pnpm install --frozen-lockfile` and failed with
 * `[ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY] Broken lockfile: no entry for
 * 'typescript-eslint@8.61.0(eslint@9.39.4(jiti@2.7.0))(typescript@5.9.3)'`.
 *
 * Cause: `pnpm-workspace.yaml` holds selector overrides for
 * `@reading-advantage/config` (`typescript` 5.9.3 and `typescript-eslint`
 * 8.61.0). The override gives a peer-suffixed `typescript-eslint`
 * snapshot. `turbo prune` drops that snapshot from the pruned lockfile.
 * The pruned lockfile still lists the dependency in the `packages/config`
 * importer. No `packages/` or `snapshots/` entry matches it.
 *
 * The fix seam (Green): edit the root manifests, the lockfile, or the
 * Dockerfiles so each pruned lockfile keeps every `snapshots/` entry its
 * importers name. This test edits no production file.
 *
 * Method: the test parses the pruned `pnpm-lock.yaml` and checks that
 * every importer dependency version resolves to a `snapshots/` key. It
 * does not run a real `pnpm install` in the pruned copy. A real install
 * needs the package store and reads network metadata. One local probe
 * took 85 s for reading-advantage and still fetched attestation data.
 * The parse check takes seconds and needs no network. It checks the
 * same relation that pnpm reports in
 * `ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`. A manual probe confirmed that
 * both pruned lockfiles fail the real frozen install with that message.
 *
 * The test runs the repo-local turbo (`pnpm exec turbo`), not
 * `pnpm dlx`. The local turbo version is 2.9.18. The storytime
 * Dockerfile pins `turbo@2.9.18`. The reading-advantage Dockerfile pins
 * no version. The local binary keeps the test network-free.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { afterEach, describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const scratch = [];

/**
 * Make a scratch directory that the test removes at the end.
 *
 * @returns {string} The absolute path of the directory.
 */
function makeScratch() {
  const dir = mkdtempSync(join(tmpdir(), "docker-prune-frozen-"));
  scratch.push(dir);
  return dir;
}

/**
 * Find each app Dockerfile that runs `turbo prune`.
 *
 * @returns {Array<{app: string, dockerfile: string, pinnedTurbo: string}>} The prune targets.
 */
function findPruneTargets() {
  const appsDir = join(REPO_ROOT, "apps");
  const targets = [];
  for (const entry of readdirSync(appsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dockerfile = join(appsDir, entry.name, "Dockerfile");
    if (!existsSync(dockerfile)) continue;
    const text = readFileSync(dockerfile, "utf8");
    const match = text.match(/turbo(?:@([^\s]+))?\s+prune\s+([A-Za-z0-9._-]+)\s+--docker/);
    if (!match) continue;
    targets.push({
      app: match[2],
      dockerfile: `apps/${entry.name}/Dockerfile`,
      pinnedTurbo: match[1] ?? "",
    });
  }
  return targets.sort((a, b) => a.app.localeCompare(b.app));
}

/**
 * Run the repo-local `turbo prune` for one app into a scratch folder.
 *
 * @param {string} app The workspace app name from the Dockerfile.
 * @param {string} outDir The scratch output folder.
 * @returns {string} The stdout and stderr text of the prune run.
 */
function runPrune(app, outDir) {
  const result = spawnSync(
    "pnpm",
    ["exec", "turbo", "prune", app, "--docker", "--out-dir", outDir],
    { cwd: REPO_ROOT, encoding: "utf8", timeout: 280000, maxBuffer: 32 * 1024 * 1024 },
  );
  const text = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  expect(result.error, text).toBeUndefined();
  expect(result.status, text).toBe(0);
  return text;
}

/**
 * List importer dependencies with no matching `snapshots/` entry.
 *
 * @param {Object} lockfile The parsed pruned lockfile.
 * @returns {string[]} One `importer: name@version` line per missing entry.
 */
function missingSnapshotEntries(lockfile) {
  const snapshots = lockfile?.snapshots ?? {};
  const missing = [];
  for (const [importer, sections] of Object.entries(lockfile?.importers ?? {})) {
    for (const section of ["dependencies", "devDependencies", "optionalDependencies"]) {
      for (const [name, entry] of Object.entries(sections?.[section] ?? {})) {
        const version = String(entry?.version ?? "");
        if (version === "") continue;
        if (version.startsWith("link:") || version.startsWith("file:")) continue;
        if (version.includes("://")) continue;
        const base = version.split("(")[0];
        const aliased = /^(@[^/@]+\/[^/@]+|[^/@]+)@/.test(base) && !/^\d/.test(base);
        const key = aliased ? version : `${name}@${version}`;
        if (!(key in snapshots)) missing.push(`${importer}: ${key}`);
      }
    }
  }
  return missing;
}

/**
 * Parse lockfile text and list its missing snapshot entries.
 *
 * @param {string} text The lockfile YAML text.
 * @returns {string[]} One line per missing entry.
 */
function missingFromText(text) {
  return missingSnapshotEntries(parse(text));
}

const COMPLETE_FIXTURE = `
lockfileVersion: '9.0'
importers:
  packages/config:
    devDependencies:
      typescript-eslint:
        specifier: 8.61.0
        version: 8.61.0(eslint@9.39.4(jiti@2.7.0))(typescript@5.9.3)
      typescript5:
        specifier: 'npm:typescript@5.9.3'
        version: typescript@5.9.3
      '@reading-advantage/db':
        specifier: workspace:*
        version: link:packages/db
snapshots:
  'typescript-eslint@8.61.0(eslint@9.39.4(jiti@2.7.0))(typescript@5.9.3)':
    dependencies:
      eslint: 9.39.4(jiti@2.7.0)
  'typescript@5.9.3': {}
`;

const BROKEN_FIXTURE = `
lockfileVersion: '9.0'
importers:
  packages/config:
    devDependencies:
      typescript-eslint:
        specifier: 8.61.0
        version: 8.61.0(eslint@9.39.4(jiti@2.7.0))(typescript@5.9.3)
snapshots:
  'typescript@5.9.3': {}
`;

afterEach(() => {
  while (scratch.length > 0) rmSync(scratch.pop(), { recursive: true, force: true });
});

describe("the negative controls", () => {
  it("accepts a fixture lockfile with a complete snapshots entry", () => {
    expect(missingFromText(COMPLETE_FIXTURE)).toEqual([]);
  });

  it("flags a fixture lockfile with a missing snapshots entry", () => {
    expect(missingFromText(BROKEN_FIXTURE)).toEqual([
      "packages/config: typescript-eslint@8.61.0(eslint@9.39.4(jiti@2.7.0))(typescript@5.9.3)",
    ]);
  });
});

describe("the covered Dockerfiles", () => {
  it("finds the storytime and reading-advantage prune Dockerfiles", () => {
    const apps = findPruneTargets().map((target) => target.app);
    expect(apps).toContain("storytime");
    expect(apps).toContain("reading-advantage");
  });
});

for (const target of findPruneTargets()) {
  describe(`the ${target.dockerfile} prune output`, () => {
    it(
      `keeps a snapshots entry for every importer dependency of ${target.app}`,
      { timeout: 600000 },
      () => {
        const outDir = join(makeScratch(), "prune");
        runPrune(target.app, outDir);
        const lockfilePath = join(outDir, "json", "pnpm-lock.yaml");
        expect(existsSync(lockfilePath), `no pruned lockfile at ${lockfilePath}`).toBe(true);
        const missing = missingFromText(readFileSync(lockfilePath, "utf8"));
        expect(
          missing,
          `${target.dockerfile} (${target.pinnedTurbo ? `turbo@${target.pinnedTurbo}` : "unpinned turbo"}) pruned lockfile misses snapshots entries: ${missing.join(", ")}`,
        ).toEqual([]);
      },
    );
  });
}
