/**
 * Red (TS7 follow-up 8, real CI run 47791190858 on draft PR #11): the
 * `check-types` edge order must place `^check-types` first.
 *
 * Guard D requires both `^build` and `^check-types` in `dependsOn`. The
 * science gate regex in
 * `apps/science-advantage/lib/ci-gates/phase-10-monorepo-root-ci-paths-filter.test.ts`
 * requires `^check-types` as the first entry. The current order is
 * `["^build","^check-types"]`. The science gate therefore fails.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The exact `check-types` edge order that both guards accept. */
const REQUIRED_ORDER = ["^check-types", "^build"];

/**
 * The science gate regex, copied from the science test file.
 * The test file stays unchanged in this round.
 */
const SCIENCE_GATE_REGEX =
  /"check-types"\s*:\s*\{[\s\S]{0,500}?"dependsOn"\s*:\s*\[\s*"\^check-types"/u;

/**
 * Read the `check-types` dependsOn list from a turbo file text.
 * @param {string} text The `turbo.json` text.
 * @returns {unknown} The dependsOn value, or undefined.
 */
function checkTypesDependsOn(text) {
  const parsed = JSON.parse(text);
  return parsed?.tasks?.["check-types"]?.dependsOn;
}

/**
 * Report whether a turbo text matches the science gate regex.
 * @param {string} text The `turbo.json` text.
 * @returns {boolean} True when the regex matches.
 */
function matchesScienceGate(text) {
  return SCIENCE_GATE_REGEX.test(text);
}

describe("turbo check-types dependsOn order", () => {
  it("negative control: the reversed order does not match the science gate regex", () => {
    const reversed = `{"tasks":{"check-types":{"dependsOn":["^build","^check-types"]}}}`;
    expect(checkTypesDependsOn(reversed)).toEqual(["^build", "^check-types"]);
    expect(matchesScienceGate(reversed)).toBe(false);
    const correct = `{"tasks":{"check-types":{"dependsOn":["^check-types","^build"]}}}`;
    expect(checkTypesDependsOn(correct)).toEqual(REQUIRED_ORDER);
    expect(matchesScienceGate(correct)).toBe(true);
  });

  it("RED: turbo.json check-types dependsOn is exactly [\"^check-types\",\"^build\"]", () => {
    const text = readFileSync(join(REPO_ROOT, "turbo.json"), "utf8");
    const deps = checkTypesDependsOn(text);
    expect(
      deps,
      `turbo.json check-types dependsOn must be exactly ${JSON.stringify(REQUIRED_ORDER)}, got ${JSON.stringify(deps)}`,
    ).toEqual(REQUIRED_ORDER);
  });

  it("RED: the science gate regex matches the real turbo.json text", () => {
    const text = readFileSync(join(REPO_ROOT, "turbo.json"), "utf8");
    expect(
      matchesScienceGate(text),
      "science gate regex must match turbo.json; ^check-types must be the first dependsOn entry",
    ).toBe(true);
  });
});
