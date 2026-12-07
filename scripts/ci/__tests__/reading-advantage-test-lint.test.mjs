/**
 * Red (TS7 follow-up 7, real CI run 47775144959 on draft PR #11): the
 * listed Reading Advantage test files must pass the app lint with zero
 * warnings.
 *
 * Finding B: test files that the Reading track added fail lint. The
 * files are the demo-refresh files, the P5.10 cutover files, the
 * system-accounts file, the P5.9 google-removal files, and the other
 * test files added since `1ac18ad6c` that the lint run names. The lint
 * run at the base commit names these rule violations:
 * `@typescript-eslint/no-require-imports` and
 * `@typescript-eslint/no-explicit-any`, with
 * `@typescript-eslint/no-unused-vars` in the CI log.
 *
 * The guard runs the repo lint command as a subprocess:
 * `pnpm --filter reading-advantage exec eslint --max-warnings=0 <files>`.
 * It names the files. A clean control file proves the harness can pass.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/**
 * The listed test files, relative to the app root.
 * The prompt-named files come first. The since-`1ac18ad6c` offenders
 * follow. The base lint run names warnings in six of these files.
 */
const FILES = [
  "__tests__/api/demo-refresh.test.ts",
  "__tests__/services/demo-refresh-service.test.ts",
  "__tests__/cutover/p510-content-checks-green.test.ts",
  "__tests__/cutover/p510-content-only-docs.test.ts",
  "__tests__/scripts/create-system-accounts.test.ts",
  "__tests__/signin-parity/p59-google-removal.test.ts",
  "__tests__/signin-parity/p59-google-removal-docs.test.ts",
  "__tests__/scripts/create-smoke-user.test.ts",
  "__tests__/actions/submit-rating-xp-red.test.ts",
  "__tests__/xp-authority/p5-6d-rating-clamp-red.test.ts",
  "__tests__/xp-authority/xp-activity-log-canonical-id-red.test.ts",
];

/** One listed file with no lint warnings at the base commit. */
const CLEAN_FILE = "__tests__/cutover/p510-content-checks-green.test.ts";

/**
 * Run the app eslint command on the given files.
 * @param {string[]} files Files, relative to the app root.
 * @returns {{status: number, output: string}} The exit code and output.
 */
function runEslint(files) {
  const result = spawnSync(
    "pnpm",
    ["--filter", "reading-advantage", "exec", "eslint", "--max-warnings=0", ...files],
    { cwd: REPO_ROOT, encoding: "utf8", timeout: 240000 },
  );
  return {
    status: result.status ?? -1,
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`,
  };
}

describe("listed Reading Advantage test files pass lint with zero warnings", () => {
  it("negative control: eslint passes on a clean listed file", () => {
    const run = runEslint([CLEAN_FILE]);
    expect(run.status, run.output).toBe(0);
  }, 300000);

  it("RED: eslint --max-warnings=0 passes on the listed test files", () => {
    const run = runEslint(FILES);
    expect(run.status, run.output).toBe(0);
  }, 300000);
});
