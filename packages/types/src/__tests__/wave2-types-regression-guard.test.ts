import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

/**
 * Wave 2 Phase 3 — @reading-advantage/types regression guard.
 *
 * Wave 0 made @reading-advantage/types test-bearing (4 files / 88 tests).
 * This test protects that outcome from regression; it is NOT a new Red.
 *
 * It re-runs the peer test files (excluding this guard) with Vitest's JSON
 * reporter and asserts the counted suites/tests stay above the Wave 0
 * baseline.
 *
 * Anti-pattern coverage:
 *   A3: labeled integer counts from Vitest JSON output, not digit-only regex.
 *   A4: fails if zero test files were scanned.
 */

const TESTS_DIR = __dirname;
const PACKAGE_ROOT = resolve(TESTS_DIR, "../..");
const SELF_FILE = "wave2-types-regression-guard.test.ts";
const packageRequire = createRequire(resolve(PACKAGE_ROOT, "package.json"));
const VITEST_ENTRY = resolve(
  packageRequire.resolve("vitest/package.json"),
  "..",
  "vitest.mjs",
);

function listPeerTestFiles(): string[] {
  return readdirSync(TESTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => name.endsWith(".test.ts"))
    .filter((name) => name !== SELF_FILE)
    .map((name) => resolve(TESTS_DIR, name));
}

interface VitestJsonSummary {
  numTotalTestSuites: number;
  numTotalTests: number;
  success: boolean;
}

function runPeerSuite(files: string[]): VitestJsonSummary {
  // Vitest 5 writes the JSON reporter to a file, not to stdout.
  const outputDir = mkdtempSync(resolve(tmpdir(), "types-guard-"));
  const outputFile = resolve(outputDir, "result.json");
  try {
    const result = spawnSync(
      process.execPath,
      [
        VITEST_ENTRY,
        "run",
        "--reporter=json",
        `--outputFile.json=${outputFile}`,
        ...files,
      ],
      {
        cwd: PACKAGE_ROOT,
        encoding: "utf8",
        env: { ...process.env, CI: "true" },
      },
    );
    if (result.error || result.signal || result.status !== 0) {
      throw new Error(
        `Vitest failed with status ${result.status} and signal ${result.signal}. ` +
          `error: ${result.error?.message ?? "none"}\n` +
          `stdout:\n${result.stdout ?? ""}\nstderr:\n${result.stderr ?? ""}`,
      );
    }
    return JSON.parse(readFileSync(outputFile, "utf8")) as VitestJsonSummary;
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
}

describe("Wave 2 Phase 3 — @reading-advantage/types regression guard", () => {
  it("remains test-bearing with at least 4 test files (A4 guard)", () => {
    const files = listPeerTestFiles();
    expect(
      files.length,
      `Types test file count: ${files.length}`,
    ).toBeGreaterThanOrEqual(4);
  });

  it("remains test-bearing with at least 88 test cases", () => {
    const files = listPeerTestFiles();
    expect(
      files.length,
      "Cannot count tests when no peer test files exist (A4 guard)",
    ).toBeGreaterThanOrEqual(1);

    const summary = runPeerSuite(files);
    expect(
      summary.numTotalTests,
      `Types test count: ${summary.numTotalTests}`,
    ).toBeGreaterThanOrEqual(88);
  }, 30000);
});
