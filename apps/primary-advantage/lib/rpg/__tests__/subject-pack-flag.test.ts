/**
 * Contract for Green (Task 2.4):
 * - Module lib/rpg/subject-pack-flag.ts exports:
 *   - PACK_FLAG_VALUES: readonly tuple ["off", "math", "zhongwen"]
 *   - type PackFlag = (typeof PACK_FLAG_VALUES)[number]
 *   - subjectSkinPackFromEnv(env?: Record<string, string | undefined>): PackFlag
 *     The env parameter defaults to process.env and is read at the key SUBJECT_SKIN_PACK.
 * - An unset SUBJECT_SKIN_PACK reads as "off".
 * - Only the exact values "off", "math" and "zhongwen" are accepted.
 * - Every other value reads as "off": "Math", "math ", "", "bogus" and the like.
 * - The module source holds no NEXT_PUBLIC_ prefix.
 * The test loads the module with a dynamic import through a variable specifier, so a missing
 * module fails each named test with an assertion.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { PackFlag } from "../subject-pack-flag";

/**
 * Loads a module through a variable specifier and fails an assertion when the module is absent.
 * @param specifier The module path relative to this test file.
 * @param requirement The contract message shown when the module is absent.
 * @returns The loaded module.
 */
async function loadModule<T>(specifier: string, requirement: string): Promise<T> {
  try {
    return (await import(/* @vite-ignore */ specifier)) as T;
  } catch (error) {
    expect(error, requirement).toBeUndefined();
    throw error;
  }
}

/**
 * Loads the preview flag module under test.
 * @returns The flag module exports.
 */
async function loadFlag(): Promise<typeof import("../subject-pack-flag")> {
  const flag = await loadModule<typeof import("../subject-pack-flag")>(
    "../subject-pack-flag",
    "Red: lib/rpg/subject-pack-flag.ts must exist and export PACK_FLAG_VALUES, PackFlag and subjectSkinPackFromEnv",
  );
  expect(typeof flag.subjectSkinPackFromEnv).toBe("function");
  return flag;
}

/**
 * Reports whether a source text names a NEXT_PUBLIC_ environment value.
 * @param source The source text to scan.
 * @returns True when the prefix is present.
 */
function hasNextPublicPrefix(source: string): boolean {
  return source.includes("NEXT_PUBLIC_");
}

describe("subject pack preview flag", () => {
  it("an unset SUBJECT_SKIN_PACK reads as off", async () => {
    const flag = await loadFlag();
    expect(flag.PACK_FLAG_VALUES).toEqual(["off", "math", "zhongwen"]);
    const unset: PackFlag = flag.subjectSkinPackFromEnv({});
    expect(unset).toBe("off");
    expect(flag.subjectSkinPackFromEnv({ SUBJECT_SKIN_PACK: undefined })).toBe("off");
  });

  it("off, math and zhongwen are the only accepted values", async () => {
    const flag = await loadFlag();
    const expected: readonly PackFlag[] = ["off", "math", "zhongwen"];
    expect(flag.PACK_FLAG_VALUES).toEqual(expected);
    expect(flag.subjectSkinPackFromEnv({ SUBJECT_SKIN_PACK: "off" })).toBe("off");
    expect(flag.subjectSkinPackFromEnv({ SUBJECT_SKIN_PACK: "math" })).toBe("math");
    expect(flag.subjectSkinPackFromEnv({ SUBJECT_SKIN_PACK: "zhongwen" })).toBe("zhongwen");
  });

  it("unknown values read as off", async () => {
    const flag = await loadFlag();
    const unknownValues = ["Math", "math ", "", "bogus", "zhongwen ", "OFF"];
    for (const value of unknownValues) {
      expect(
        flag.subjectSkinPackFromEnv({ SUBJECT_SKIN_PACK: value }),
        `value ${JSON.stringify(value)}`,
      ).toBe("off");
    }
  });

  it("the flag module has no NEXT_PUBLIC_ prefix", async () => {
    const flag = await loadFlag();
    expect(typeof flag.subjectSkinPackFromEnv).toBe("function");
    const source = readFileSync(fileURLToPath(new URL("../subject-pack-flag.ts", import.meta.url)), "utf8");
    expect(source.length).toBeGreaterThan(0);
    expect(source).toContain("SUBJECT_SKIN_PACK");
    expect(hasNextPublicPrefix(source)).toBe(false);
    expect(hasNextPublicPrefix("process.env.NEXT_PUBLIC_SUBJECT_SKIN_PACK")).toBe(true);
  });
});
