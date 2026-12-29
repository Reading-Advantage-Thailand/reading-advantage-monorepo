// @vitest-environment node
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const appRoot = resolve(import.meta.dirname, "..");
const manifestScript = resolve(
  appRoot,
  "scripts/release-source-manifest.mjs",
);
const archiveScript = resolve(
  appRoot,
  "scripts/create-sales-release-archive.sh",
);
const temporaryRoots: string[] = [];

/**
 * Runs the archive helper bytes from the exact reviewed commit.
 * @param root Temporary repository root.
 * @param commit Exact commit being archived.
 * @param archive Empty destination for the release archive.
 * @returns Completed Bash process result.
 */
function createArchiveFromCommit(root: string, commit: string, archive: string) {
  return spawnSync(
    "bash",
    [
      "-o",
      "pipefail",
      "-c",
      'git show "$1:apps/sales-advantage/scripts/create-sales-release-archive.sh" | bash -s -- "$1" "$2"',
      "sales-release-source-test",
      commit,
      archive,
    ],
    { cwd: root, encoding: "utf8" },
  );
}

/** Creates one tracked temporary Sales release repository. */
function createReleaseRepository() {
  const root = mkdtempSync(join(tmpdir(), "sales-release-source-"));
  temporaryRoots.push(root);
  for (const path of [
    "apps/sales-advantage/scripts",
    "measure/archive/sales_advantage_golive_20260701",
    "packages/example",
    "scripts/ci",
  ]) {
    mkdirSync(join(root, path), { recursive: true });
  }
  copyFileSync(
    resolve(appRoot, "../../.gcloudignore"),
    join(root, ".gcloudignore"),
  );
  for (const path of [
    ".pnpmfile.cjs",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "turbo.json",
    "apps/sales-advantage/cloudbuild.yaml",
    "measure/archive/sales_advantage_golive_20260701/curriculum-approval.json",
    "measure/archive/sales_advantage_golive_20260701/plan.md",
    "apps/sales-advantage/.env.example",
    "packages/example/.gitignore",
    "packages/example/index.ts",
    "scripts/ci/ensure-traffic.sh",
    "scripts/ci/traffic-hold.txt",
  ]) {
    writeFileSync(join(root, path), `committed:${path}\n`);
  }
  copyFileSync(
    manifestScript,
    join(root, "apps/sales-advantage/scripts/release-source-manifest.mjs"),
  );
  copyFileSync(
    archiveScript,
    join(root, "apps/sales-advantage/scripts/create-sales-release-archive.sh"),
  );
  chmodSync(
    join(root, "apps/sales-advantage/scripts/release-source-manifest.mjs"),
    0o755,
  );
  chmodSync(
    join(root, "apps/sales-advantage/scripts/create-sales-release-archive.sh"),
    0o755,
  );
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["config", "user.email", "sales-test@example.com"], {
    cwd: root,
  });
  execFileSync("git", ["config", "user.name", "Sales Test"], { cwd: root });
  execFileSync("git", ["add", "."], { cwd: root });
  execFileSync("git", ["commit", "-q", "-m", "release fixture"], { cwd: root });
  const commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  return { root, commit };
}

afterEach(() => {
  for (const root of temporaryRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("Sales exact release source archive", () => {
  it("archives committed bytes and verifies the exhaustive manifest", () => {
    const { root, commit } = createReleaseRepository();
    const archive = join(root, "archive");
    writeFileSync(join(root, "package.json"), "dirty working bytes\n");
    writeFileSync(
      join(root, "apps/sales-advantage/scripts/create-sales-release-archive.sh"),
      "exit 91\n",
    );
    const created = createArchiveFromCommit(root, commit, archive);
    expect(created.status).toBe(0);
    expect(readFileSync(join(archive, "package.json"), "utf8")).toBe(
      "committed:package.json\n",
    );
    expect(readFileSync(
      join(
        archive,
        "apps/sales-advantage/scripts/create-sales-release-archive.sh",
      ),
      "utf8",
    )).not.toContain("exit 91");
    const manifestPath = join(
      archive,
      "apps/sales-advantage/release-source.json",
    );
    const manifestBytes = readFileSync(manifestPath, "utf8");
    const manifest = JSON.parse(manifestBytes) as {
      commit: string;
      files: Array<{ path: string; mode: string }>;
    };
    expect(manifest.commit).toBe(commit);
    const manifestPaths = manifest.files.map((file) => file.path);
    expect(manifestPaths).toEqual(expect.arrayContaining([
      ".gcloudignore",
      ".pnpmfile.cjs",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      "turbo.json",
      "apps/sales-advantage/cloudbuild.yaml",
      "apps/sales-advantage/scripts/create-sales-release-archive.sh",
      "apps/sales-advantage/scripts/release-source-manifest.mjs",
      "measure/archive/sales_advantage_golive_20260701/curriculum-approval.json",
      "packages/example/index.ts",
    ]));
    expect(manifestPaths).not.toContain(
      "apps/sales-advantage/release-source.json",
    );
    expect(manifest.files.find((file) =>
      file.path.endsWith("release-source-manifest.mjs"))?.mode).toBe("100755");

    const sha = created.stdout.trim();
    expect(spawnSync(process.execPath, [
      join(archive, "apps/sales-advantage/scripts/release-source-manifest.mjs"),
      "verify",
      commit,
      archive,
      manifestPath,
      sha,
    ], { encoding: "utf8" }).status).toBe(0);

    writeFileSync(join(archive, "packages/example/index.ts"), "tampered\n");
    expect(spawnSync(process.execPath, [
      join(archive, "apps/sales-advantage/scripts/release-source-manifest.mjs"),
      "verify",
      commit,
      archive,
      manifestPath,
      sha,
    ], { encoding: "utf8" }).status).not.toBe(0);
  });

  it("holds exactly the files that the documented upload keeps", () => {
    const { root, commit } = createReleaseRepository();
    const archive = join(root, "archive");
    expect(createArchiveFromCommit(root, commit, archive).status).toBe(0);
    const paths = readdirSync(archive, { recursive: true, withFileTypes: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) => relative(archive, join(entry.parentPath, entry.name)));
    // An ignore check in an empty repository reads only the upload rules.
    const empty = mkdtempSync(join(tmpdir(), "sales-upload-rules-"));
    temporaryRoots.push(empty);
    execFileSync("git", ["init", "-q"], { cwd: empty });
    const ignored = spawnSync(
      "git",
      [
        "-c",
        `core.excludesFile=${join(archive, ".gcloudignore")}`,
        "check-ignore",
        "--no-index",
        "--stdin",
      ],
      { cwd: empty, input: paths.join("\n"), encoding: "utf8" },
    );
    expect(ignored.stdout).toBe("");
    expect(paths).toEqual(
      expect.arrayContaining([
        "scripts/ci/ensure-traffic.sh",
        "scripts/ci/traffic-hold.txt",
        "measure/archive/sales_advantage_golive_20260701/curriculum-approval.json",
      ]),
    );
    expect(paths).not.toContain("apps/sales-advantage/.env.example");
    expect(paths).not.toContain(
      "measure/archive/sales_advantage_golive_20260701/plan.md",
    );
  });

  it("rejects a manifest SHA or release commit mismatch", () => {
    const { root, commit } = createReleaseRepository();
    const archive = join(root, "archive");
    const created = createArchiveFromCommit(root, commit, archive);
    expect(created.status).toBe(0);
    const archivedManifestScript = join(
      archive,
      "apps/sales-advantage/scripts/release-source-manifest.mjs",
    );
    const manifestPath = join(
      archive,
      "apps/sales-advantage/release-source.json",
    );
    expect(spawnSync(process.execPath, [
      archivedManifestScript,
      "verify",
      commit,
      archive,
      manifestPath,
      "0".repeat(64),
    ]).status).not.toBe(0);
    expect(spawnSync(process.execPath, [
      archivedManifestScript,
      "verify",
      "b".repeat(40),
      archive,
      manifestPath,
      created.stdout.trim(),
    ]).status).not.toBe(0);
  });
});
