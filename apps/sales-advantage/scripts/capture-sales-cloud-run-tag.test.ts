// @vitest-environment node
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

import { afterEach, describe, expect, it } from "vitest";

const script = resolve(import.meta.dirname, "capture-sales-cloud-run-tag.sh");
const revisionsScript = resolve(
  import.meta.dirname,
  "verify-sales-release-revisions.sh",
);
const traffic = readFileSync(
  resolve(import.meta.dirname, "../cloudbuild-traffic.yaml"),
  "utf8",
);
const temporaryDirectories: string[] = [];
const digest = `sha256:${"d".repeat(64)}`;
const repository =
  "asia-southeast1-docker.pkg.dev/project/sales-advantage/sales-advantage";

/**
 * Creates a deterministic gcloud executable for two tagged revisions. The legacy revision is
 * older than the candidate, which is the state after one push build.
 * @returns Directory containing the fake gcloud command.
 */
function createFakeGcloud(): string {
  const directory = mkdtempSync(join(tmpdir(), "sales-tag-capture-"));
  temporaryDirectories.push(directory);
  const executable = join(directory, "gcloud");
  writeFileSync(
    executable,
    `#!/usr/bin/env bash
set -euo pipefail
candidate="\${FAKE_CANDIDATE_REVISION:-sales-advantage-00011-new}"
legacy="\${FAKE_LEGACY_REVISION:-sales-advantage-00010-old}"
case "$*" in
  *"tag='candidate'"*".extract(url).flatten())"*) printf %s "https://candidate---sales.example.test" ;;
  *"tag='candidate'"*".extract(revisionName).flatten())"*) printf %s "$candidate" ;;
  *"tag='legacy-rollback'"*".extract(url).flatten())"*) printf %s "https://legacy-rollback---sales.example.test" ;;
  *"tag='legacy-rollback'"*".extract(revisionName).flatten())"*) printf %s "$legacy" ;;
  *"status.latestCreatedRevisionName)"*) printf %s "\${FAKE_LATEST_REVISION:-sales-advantage-00011-new}" ;;
  *"artifacts docker images describe"*) printf %s "${digest}" ;;
  *"run revisions describe $legacy "*"SALES_AUTH_MODE"*) printf %s "\${FAKE_LEGACY_MODE:-legacy-school}" ;;
  *"run revisions describe $candidate "*"SALES_AUTH_MODE"*) printf %s "\${FAKE_CANDIDATE_MODE:-company}" ;;
  *"run revisions describe"*) printf %s "${repository}@\${FAKE_IMAGE_DIGEST:-${digest}}" ;;
  *) echo "unexpected gcloud arguments: $*" >&2; exit 9 ;;
esac
`,
  );
  chmodSync(executable, 0o755);
  return directory;
}

/** Runs one release shell script with the fake gcloud first on PATH. */
function run(
  directory: string,
  file: string,
  args: string[],
  environment: Record<string, string> = {},
) {
  return spawnSync("bash", [file, ...args], {
    env: {
      ...process.env,
      ...environment,
      PATH: `${directory}:${process.env.PATH}`,
    },
    encoding: "utf8",
  });
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("Sales Cloud Run tag capture", () => {
  const image = `${repository}:build-id`;

  it("writes a candidate that binds the latest revision, mode, and release digest", () => {
    const directory = createFakeGcloud();
    const output = join(directory, "candidate");

    const result = run(directory, script, [
      "candidate",
      image,
      output,
      "company",
    ]);

    expect(result.status).toBe(0);
    expect(readFileSync(`${output}.url`, "utf8")).toBe(
      "https://candidate---sales.example.test",
    );
    expect(readFileSync(`${output}.revision`, "utf8")).toBe(
      "sales-advantage-00011-new",
    );
  });

  it("accepts the rollback revision that the same push created before the candidate", () => {
    const directory = createFakeGcloud();
    const output = join(directory, "legacy");

    const result = run(directory, script, [
      "legacy-rollback",
      image,
      output,
      "legacy-school",
    ]);

    expect(result.status).toBe(0);
    expect(readFileSync(`${output}.revision`, "utf8")).toBe(
      "sales-advantage-00010-old",
    );
  });

  it.each([
    ["a prior candidate", { FAKE_LATEST_REVISION: "sales-advantage-00012-x" }],
    ["another image", { FAKE_IMAGE_DIGEST: `sha256:${"e".repeat(64)}` }],
    ["another sign-in mode", { FAKE_CANDIDATE_MODE: "legacy-school" }],
  ])("fails closed for %s", (_label, environment) => {
    const directory = createFakeGcloud();
    const output = join(directory, "candidate");

    const result = run(
      directory,
      script,
      ["candidate", image, output, "company"],
      environment as Record<string, string>,
    );

    expect(result.status).not.toBe(0);
    expect(() => readFileSync(`${output}.url`, "utf8")).toThrow();
  });

  it("verifies two distinct revisions with their intended modes", () => {
    const directory = createFakeGcloud();

    const result = run(directory, revisionsScript, [image, directory]);

    expect(result.status).toBe(0);
    expect(
      readFileSync(join(directory, ".sales-release-candidate.revision"), "utf8"),
    ).toBe("sales-advantage-00011-new");
    expect(
      readFileSync(join(directory, ".sales-release-legacy.revision"), "utf8"),
    ).toBe("sales-advantage-00010-old");
  });

  it.each([
    ["one revision for both tags", { FAKE_LEGACY_REVISION: "sales-advantage-00011-new", FAKE_LEGACY_MODE: "company" }],
    ["a rollback revision in company mode", { FAKE_LEGACY_MODE: "company" }],
    ["a candidate from another image", { FAKE_IMAGE_DIGEST: `sha256:${"e".repeat(64)}` }],
  ])("stops the release for %s", (_label, environment) => {
    const directory = createFakeGcloud();

    const result = run(
      directory,
      revisionsScript,
      [image, directory],
      environment as Record<string, string>,
    );

    expect(result.status).not.toBe(0);
  });

  it("checks both revisions before the first write and rechecks before the move", () => {
    const check = traffic.indexOf("verify-sales-release-revisions.sh");
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(traffic.indexOf('id: "migrate-db"'));
    const recheck = traffic.slice(
      traffic.indexOf('id: "capture-company-candidate"'),
    );
    expect(recheck).toContain('- "company"');
    expect(recheck).toContain("/workspace/.sales-release-candidate.revision");
  });
});
