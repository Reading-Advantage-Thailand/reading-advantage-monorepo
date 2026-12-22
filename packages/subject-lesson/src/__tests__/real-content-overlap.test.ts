import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The overlap module is loaded inside each row with a dynamic import whose
 * specifier is a variable. A literal specifier is resolved during the
 * transform, and a missing module would then fail the whole file as one unit,
 * so no row could report its own reason.
 */
type OverlapModule = typeof import("../overlap");
const OVERLAP_SPECIFIER = "../overlap";

/** Loads `src/overlap.ts`, or fails this row with the load error. */
async function overlap(): Promise<OverlapModule> {
  try {
    return (await import(/* @vite-ignore */ OVERLAP_SPECIFIER)) as OverlapModule;
  } catch (error) {
    throw new Error(
      `src/overlap.ts did not load (the Red state has no overlap check): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** The private lesson path of a local run; empty when the variable is absent. */
const realLessonPath = process.env.REAL_LESSON_PATH ?? "";
const realLessonPresent =
  realLessonPath !== "" && existsSync(realLessonPath) && statSync(realLessonPath).isFile();

describe("S4 real content overlap", () => {
  it("ignores short phrases below the threshold", async () => {
    const { isCountable, MIN_WORDS, MIN_CHARS } = await overlap();
    expect(MIN_WORDS).toBe(5);
    expect(MIN_CHARS).toBe(32);

    // Four words, above the character threshold: false.
    const fourWords = "FIXTURE-aaaa FIXTURE-bbbb FIXTURE-cccc FIXTURE-dddd";
    expect(fourWords.split(/\s+/)).toHaveLength(4);
    expect(fourWords.length).toBeGreaterThanOrEqual(32);
    expect(isCountable(fourWords)).toBe(false);

    // Five words, 31 characters: false.
    const thirtyOneChars = "aaaa bbbb cccc dddd eeeeeeeeeee";
    expect(thirtyOneChars.split(/\s+/)).toHaveLength(5);
    expect(thirtyOneChars).toHaveLength(31);
    expect(isCountable(thirtyOneChars)).toBe(false);

    // Five words, 32 characters: true.
    const thirtyTwoChars = "aaaa bbbb cccc dddd eeeeeeeeeeee";
    expect(thirtyTwoChars.split(/\s+/)).toHaveLength(5);
    expect(thirtyTwoChars).toHaveLength(32);
    expect(isCountable(thirtyTwoChars)).toBe(true);

    const fiveWordsLong = "FIXTURE-a FIXTURE-b FIXTURE-c FIXTURE-d FIXTURE-e";
    expect(isCountable(fiveWordsLong)).toBe(true);
    expect(isCountable("")).toBe(false);
    expect(isCountable("   ")).toBe(false);
  });

  it("the overlap exclusion filter holds path tokens only", async () => {
    const { EXCLUDED_PATH_TOKENS } = await overlap();
    expect(Array.isArray(EXCLUDED_PATH_TOKENS)).toBe(true);
    expect(EXCLUDED_PATH_TOKENS.length).toBeGreaterThan(0);
    for (const token of EXCLUDED_PATH_TOKENS) {
      // A7: a token with a space is an over-broad filter; a bare English word
      // has no path character.
      expect(token).toMatch(/^[\w./*-]+$/);
      expect(token).toMatch(/[./*]/);
    }
  });

  it("reports not run when the private file is absent", async () => {
    const { runOverlapCheck } = await overlap();
    const repoRoot = process.cwd();
    const absent = runOverlapCheck({ lessonPath: undefined, repoRoot });
    expect(absent.status).toBe("not_run");
    expect(absent.line).toBe("real-content-overlap: not run (private lesson file absent)");
    console.log(absent.line);

    const missingPath = resolve(repoRoot, "FIXTURE-no-such-lesson.json");
    const missing = runOverlapCheck({ lessonPath: missingPath, repoRoot });
    expect(missing.status).toBe("not_run");
    expect(missing.line).toBe("real-content-overlap: not run (private lesson file absent)");
  });

  it.skipIf(!realLessonPresent)(
    "finds no overlap when the private file is present",
    async () => {
      const { runOverlapCheck } = await overlap();
      const report = runOverlapCheck({ lessonPath: realLessonPath, repoRoot: process.cwd() });
      expect(report.status).toBe("ran");
      if (report.status !== "ran") return;
      console.log(report.line);
      const match = report.line.match(
        /^strings checked: (\d+), tracked files scanned: (\d+), hits: (\d+)$/,
      );
      expect(match).not.toBeNull();
      if (!match) return;
      const stringsChecked = Number.parseInt(match[1], 10);
      const trackedFilesScanned = Number.parseInt(match[2], 10);
      const hits = Number.parseInt(match[3], 10);
      expect(stringsChecked).toBeGreaterThan(0);
      expect(trackedFilesScanned).toBeGreaterThan(0);
      if (hits !== 0) {
        throw new Error(`real content overlap hits: ${hits}`);
      }
      expect(hits).toBe(0);
    },
    120_000,
  );
});
