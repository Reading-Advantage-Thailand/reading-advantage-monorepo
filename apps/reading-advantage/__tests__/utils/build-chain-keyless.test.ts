/**
 * Reading build-chain keyless guard Red tests
 * (credential_rotation_20261206, task 1.2b).
 *
 * Proves the Reading build chain carries no service-account key
 * variables: none of `FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL`,
 * or `SERVICE_ACCOUNT_KEY` appears in `apps/reading-advantage/Dockerfile`
 * or in any `apps/reading-advantage/cloudbuild*.yaml` file (comments
 * included). The code reads none of the three names, so the build chain
 * must stop carrying them.
 *
 * Base-commit note: at `e78375bd6` there is no
 * `apps/reading-advantage/cloudbuild.yaml`. The carrier file is
 * `cloudbuild.legacy.yaml` (retired; its build args at lines 29, 37, and
 * 39 and its deploy env vars at line 95 hold the three names), while
 * `cloudbuild-web.yaml`, `cloudbuild-review.yaml`, and the `Dockerfile`
 * are already clean. This guard covers every build file that exists so
 * it fails on the legacy carrier now and passes when the names leave
 * every file.
 *
 * Falsification: at the base commit the `cloudbuild.legacy.yaml` case
 * fails and names the three variables it still carries. The clean-file
 * cases and the fixture control pass as characterization. Re-adding any
 * of the three names to a listed file turns that file's case red again.
 *
 * The `scripts/ci/__tests__/cloudbuild-files.test.mjs` pin does not name
 * the three variables, so this task changes nothing there.
 *
 * @jest-environment node
 */

import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

const REPO_ROOT = resolve(__dirname, "../../../..");

/** Service-account key variable names the build chain must not carry. */
const BANNED_NAMES = [
  "FIREBASE_PRIVATE_KEY",
  "FIREBASE_CLIENT_EMAIL",
  "SERVICE_ACCOUNT_KEY",
] as const;

/** Reading build files that make up the build chain. */
const BUILD_FILES = [
  "apps/reading-advantage/Dockerfile",
  "apps/reading-advantage/cloudbuild-web.yaml",
  "apps/reading-advantage/cloudbuild-review.yaml",
  "apps/reading-advantage/cloudbuild.legacy.yaml",
];

/**
 * List the banned names that appear in one text.
 * @param text The file text to scan, comments included.
 * @returns The banned names present in the text, in list order.
 */
function bannedNamesIn(text: string): string[] {
  return BANNED_NAMES.filter((name) => text.includes(name));
}

/**
 * Read one build file from the repository root.
 * @param relativePath The repository-relative build file path.
 * @returns The build file text.
 */
function readBuildFile(relativePath: string): string {
  return readFileSync(resolve(REPO_ROOT, relativePath), "utf-8");
}

describe("reading build chain carries no service-account key variables (Red)", () => {
  it("the scan finds a banned name in dirty text and none in clean text", () => {
    const cleanFixture = "FROM node:22-alpine\nENV NODE_ENV=production\n";
    const dirtyFixture =
      "FIREBASE_PRIVATE_KEY=x SERVICE_ACCOUNT_KEY=y FIREBASE_CLIENT_EMAIL=z\n";
    expect(bannedNamesIn(cleanFixture)).toEqual([]);
    expect(bannedNamesIn(dirtyFixture)).toEqual([
      "FIREBASE_PRIVATE_KEY",
      "FIREBASE_CLIENT_EMAIL",
      "SERVICE_ACCOUNT_KEY",
    ]);
  });

  for (const relativePath of BUILD_FILES) {
    it(`${relativePath} exists and holds none of the three key variable names`, () => {
      const absolutePath = resolve(REPO_ROOT, relativePath);
      expect(existsSync(absolutePath)).toBe(true);
      const hits = bannedNamesIn(readBuildFile(relativePath));
      expect({
        "banned names in file": hits,
        file: relativePath,
      }).toEqual({
        "banned names in file": [],
        file: relativePath,
      });
    });
  }
});
