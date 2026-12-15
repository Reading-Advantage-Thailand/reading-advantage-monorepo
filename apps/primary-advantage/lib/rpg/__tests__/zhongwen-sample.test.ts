/**
 * Contract for Green (Task 2.5):
 * - Module lib/rpg/subject-packs/zhongwen-sample.ts exports:
 *   - type SampleSyllable = { hanzi: string; pinyin: string; tone: 1 | 2 | 3 | 4 | "neutral"; gloss: string }
 *   - type ZhongwenSample = { syllables: SampleSyllable[]; gloss: string }
 *   - ZHONGWEN_SAMPLE: ZhongwenSample, one unreviewed fixture sentence.
 * - Each syllable holds a non-empty hanzi, a non-empty NFC pinyin, a tone of 1, 2, 3, 4 or
 *   "neutral", and a gloss that is a full [TH: ...] slot.
 * - The sentence gloss is a full [TH: ...] slot.
 * - A pinyin carries the mark of its tone: 1 macron U+0304, 2 acute U+0301, 3 caron U+030C,
 *   4 grave U+0300, neutral no tone mark.
 * - The leading header comment contains the text "unreviewed fixture text" and a Source line
 *   that names one of probe, Workbooks, zhongwen-yct1-2-knowledge-space.json or
 *   zhongwen_advantage_program_20261006/sources.md.
 * - The fixture source holds no character from U+0E00 to U+0E7F.
 * The test loads the module with a dynamic import through a variable specifier, so a missing
 * module fails each named test with an assertion.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { SampleSyllable, ZhongwenSample } from "../subject-packs/zhongwen-sample";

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
 * Loads the sample sentence fixture under test.
 * @returns The fixture module exports.
 */
async function loadSample(): Promise<typeof import("../subject-packs/zhongwen-sample")> {
  return loadModule<typeof import("../subject-packs/zhongwen-sample")>(
    "../subject-packs/zhongwen-sample",
    "Red: lib/rpg/subject-packs/zhongwen-sample.ts must exist and export ZHONGWEN_SAMPLE, SampleSyllable and ZhongwenSample",
  );
}

/**
 * Reads the fixture source text.
 * @returns The source path and text.
 */
function readFixtureSource(): { path: string; source: string } {
  const path = fileURLToPath(new URL("../subject-packs/zhongwen-sample.ts", import.meta.url));
  return { path, source: readFileSync(path, "utf8") };
}

/**
 * Returns the leading comment header of a source text.
 * @param source The source text.
 * @returns The leading block comment or leading line comments.
 */
function headerOf(source: string): string {
  const trimmed = source.trimStart();
  const block = /^\/\*[\s\S]*?\*\//.exec(trimmed);
  if (block) return block[0];
  const lines: string[] = [];
  for (const line of trimmed.split("\n")) {
    if (/^\s*\/\//.test(line)) lines.push(line);
    else break;
  }
  return lines.join("\n");
}

/** A full [TH: ...] slot. */
const TH_SLOT = /^\[TH: [^\]]+\]$/;

/** The Thai code point range U+0E00 to U+0E7F, written as escapes. */
const THAI_CHAR = /[\u0E00-\u0E7F]/;

/** The combining tone marks in NFD order. */
const TONE_MARKS = {
  1: "\u0304",
  2: "\u0301",
  3: "\u030C",
  4: "\u0300",
} as const;

describe("zhongwen sample sentence", () => {
  it("holds one sentence with a non-empty syllable list and a TH slot gloss", async () => {
    const fixture = await loadSample();
    const sample: ZhongwenSample = fixture.ZHONGWEN_SAMPLE;
    expect(sample).toBeTruthy();
    expect(Array.isArray(sample.syllables)).toBe(true);
    expect(sample.syllables.length).toBeGreaterThan(0);
    expect(sample.gloss).toMatch(TH_SLOT);
    expect(THAI_CHAR.test(sample.gloss)).toBe(false);
  });

  it("every syllable holds hanzi, pinyin, an allowed tone and a TH slot gloss", async () => {
    const fixture = await loadSample();
    const sample: ZhongwenSample = fixture.ZHONGWEN_SAMPLE;
    const syllables: SampleSyllable[] = sample.syllables;
    const allowedTones = [1, 2, 3, 4, "neutral"];
    expect(syllables.length).toBeGreaterThan(0);
    for (const syllable of syllables) {
      expect(typeof syllable.hanzi, "hanzi type").toBe("string");
      expect(syllable.hanzi.trim().length, `hanzi of ${syllable.pinyin}`).toBeGreaterThan(0);
      expect(typeof syllable.pinyin, "pinyin type").toBe("string");
      expect(syllable.pinyin.trim().length, `pinyin of ${syllable.hanzi}`).toBeGreaterThan(0);
      expect(allowedTones, `tone of ${syllable.hanzi}`).toContain(syllable.tone);
      expect(syllable.gloss, `gloss of ${syllable.hanzi}`).toMatch(TH_SLOT);
      expect(THAI_CHAR.test(syllable.gloss), `gloss of ${syllable.hanzi}`).toBe(false);
    }
  });

  it("every pinyin is NFC and carries the mark of its tone", async () => {
    const fixture = await loadSample();
    const sample: ZhongwenSample = fixture.ZHONGWEN_SAMPLE;
    expect(sample.syllables.length).toBeGreaterThan(0);
    for (const syllable of sample.syllables) {
      expect(syllable.pinyin.normalize("NFC"), `NFC pinyin ${syllable.pinyin}`).toBe(syllable.pinyin);
      const nfd = syllable.pinyin.normalize("NFD");
      if (syllable.tone === "neutral") {
        for (const mark of Object.values(TONE_MARKS)) {
          expect(nfd.includes(mark), `neutral pinyin ${syllable.pinyin} has no tone mark`).toBe(false);
        }
      } else {
        const expectedMark = TONE_MARKS[syllable.tone];
        expect(nfd.includes(expectedMark), `tone ${syllable.tone} mark on ${syllable.pinyin}`).toBe(true);
        for (const [otherTone, otherMark] of Object.entries(TONE_MARKS)) {
          if (otherTone !== String(syllable.tone)) {
            expect(
              nfd.includes(otherMark),
              `tone ${syllable.tone} pinyin ${syllable.pinyin} holds no tone ${otherTone} mark`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it("the fixture header names its source and marks the text unreviewed", async () => {
    const fixture = await loadSample();
    expect(typeof fixture.ZHONGWEN_SAMPLE).toBe("object");
    const { source } = readFixtureSource();
    const header = headerOf(source);
    expect(headerOf("// Source: probe\nconst value = 1;")).toBe("// Source: probe");
    expect(header.length).toBeGreaterThan(0);
    expect(header).toMatch(/unreviewed fixture text/i);
    expect(header).toMatch(/Source:/i);
    expect(header).toMatch(
      /probe|Workbooks|zhongwen-yct1-2-knowledge-space\.json|zhongwen_advantage_program_20261006\/sources\.md/i,
    );
  });

  it("the fixture source holds no character from U+0E00 to U+0E7F", async () => {
    const fixture = await loadSample();
    expect(typeof fixture.ZHONGWEN_SAMPLE).toBe("object");
    const { source } = readFixtureSource();
    expect(source.length).toBeGreaterThan(0);
    expect(THAI_CHAR.test(source)).toBe(false);
    expect(THAI_CHAR.test("plain ascii")).toBe(false);
    expect(THAI_CHAR.test("a\u0E01b")).toBe(true);
  });
});
