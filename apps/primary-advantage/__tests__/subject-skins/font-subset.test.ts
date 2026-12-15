/**
 * Task 3.15: the font subset test (FR-4, D-7, AC-9, font test F38).
 * Contract for Green, read by this test:
 * - Folder `apps/primary-advantage/public/rpg/subjects/zhongwen/fonts/` holds exactly four files:
 *   `noto-sans-sc-subset.woff2` at most 256000 bytes, `noto-sans-latin-subset.woff2` at most 61440
 *   bytes, `OFL-noto-sans-sc.txt` and `OFL-noto-sans.txt`. Both OFL files hold the SIL Open Font
 *   License text. Both subset files are non-empty.
 * - No pack manifest (`public/rpg/subjects/math/pack-manifest.json` and
 *   `public/rpg/subjects/zhongwen/pack-manifest.json`) names a font file: no entry path or source
 *   ends with `.woff2`, `.woff`, `.ttf` or `.otf`, and no entry holds `/fonts/`.
 * - The track document `font-subset.md` (read through `resolveTrackDir`) exists and names the two
 *   source files (`NotoSansCJK-Regular.ttc` and `NotoSans-Regular.ttf`), the weight `400`, the licence
 *   `SIL Open Font License 1.1`, and the subset command with `.venv/bin/python` and `fontTools.subset`.
 * - `font-subset.md` holds the labeled line `Missing pinyin letters: 0`.
 * - `font-subset.md` holds a labeled line that starts with `Hanzi codepoints:` and lists the codepoint
 *   tokens in the form `U+XXXX` (separated by spaces or commas). Every hanzi of the sample sentence
 *   `ZHONGWEN_SAMPLE` sits in that codepoint list.
 * - This test uses no Python and no cache folder. It reads only repository files.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ZHONGWEN_SAMPLE } from "@/lib/rpg/subject-packs/zhongwen-sample";
import { resolveTrackDir, SUBJECT_SKIN_TRACK_ID } from "./render-pages";

const APP_ROOT = path.resolve(__dirname, "../..");
const PACK_TREE_ROOT = path.join(APP_ROOT, "public/rpg/subjects");
const FONT_DIR = path.join(PACK_TREE_ROOT, "zhongwen/fonts");

const HANZI_FONT = "noto-sans-sc-subset.woff2";
const LATIN_FONT = "noto-sans-latin-subset.woff2";
const HANZI_OFL = "OFL-noto-sans-sc.txt";
const LATIN_OFL = "OFL-noto-sans.txt";

const HANZI_BUDGET_BYTES = 256000;
const LATIN_BUDGET_BYTES = 61440;

/** The exact four file names of the font folder. */
const FONT_FILES = [HANZI_FONT, LATIN_FONT, HANZI_OFL, LATIN_OFL] as const;

/**
 * Asserts the font folder exists and returns its path.
 * @returns The font folder path.
 */
function assertFontDir(): string {
  expect(
    fs.existsSync(FONT_DIR),
    "Red: apps/primary-advantage/public/rpg/subjects/zhongwen/fonts must exist (Task 3.15)",
  ).toBe(true);
  expect(fs.statSync(FONT_DIR).isDirectory(), "the font path is a directory").toBe(true);
  return FONT_DIR;
}

/**
 * Reads the track font-subset document.
 * @returns The markdown text.
 */
function readFontSubsetDoc(): string {
  const trackDir = resolveTrackDir(SUBJECT_SKIN_TRACK_ID);
  const docPath = path.join(trackDir, "font-subset.md");
  expect(fs.existsSync(docPath), "Red: the track font-subset.md must exist (Task 3.15)").toBe(true);
  return fs.readFileSync(docPath, "utf8");
}

/**
 * Parses the labeled Missing pinyin letters line.
 * @param markdown The document text.
 * @returns The parsed integer, or null when the labeled line is absent.
 */
function parseMissingPinyinLetters(markdown: string): number | null {
  const match = markdown.match(/^Missing pinyin letters:[ \t]*([0-9]+)$/m);
  return match ? Number.parseInt(match[1] ?? "", 10) : null;
}

/**
 * Parses the Hanzi codepoints labeled line into codepoint numbers.
 * @param markdown The document text.
 * @returns The codepoints, or null when the labeled line is absent.
 */
function parseHanziCodepoints(markdown: string): number[] | null {
  const line = markdown.match(/^Hanzi codepoints:(.*)$/m);
  if (!line) return null;
  const codepoints: number[] = [];
  for (const token of (line[1] ?? "").matchAll(/U\+([0-9A-Fa-f]{4,6})/g)) {
    codepoints.push(Number.parseInt(token[1] ?? "", 16));
  }
  return codepoints;
}

/**
 * Lists every key of every object in a parsed pack manifest.
 * @param value The parsed JSON value.
 * @param keys The collected keys.
 * @returns The object keys.
 */
function collectKeys(value: unknown, keys: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      keys.push(key);
      collectKeys(child, keys);
    }
  }
  return keys;
}

describe("the two font subsets and their OFL files (FR-4, AC-9)", () => {
  it("the two subset files exist and stay within their byte budgets", () => {
    assertFontDir();
    const hanziPath = path.join(FONT_DIR, HANZI_FONT);
    const latinPath = path.join(FONT_DIR, LATIN_FONT);
    expect(fs.existsSync(hanziPath), "Red: the hanzi subset file must exist").toBe(true);
    expect(fs.existsSync(latinPath), "Red: the latin subset file must exist").toBe(true);
    const hanziSize = fs.statSync(hanziPath).size;
    const latinSize = fs.statSync(latinPath).size;
    expect(hanziSize, "the hanzi subset is non-empty").toBeGreaterThan(0);
    expect(latinSize, "the latin subset is non-empty").toBeGreaterThan(0);
    expect(hanziSize, `hanzi subset bytes ${hanziSize} is at most ${HANZI_BUDGET_BYTES}`).toBeLessThanOrEqual(
      HANZI_BUDGET_BYTES,
    );
    expect(latinSize, `latin subset bytes ${latinSize} is at most ${LATIN_BUDGET_BYTES}`).toBeLessThanOrEqual(
      LATIN_BUDGET_BYTES,
    );
  });

  it("the two OFL text files sit beside the subset files and the folder holds the four files only", () => {
    const dir = assertFontDir();
    const names = fs.readdirSync(dir).sort();
    expect(names, "the font folder holds the two subsets and their two OFL files").toEqual([...FONT_FILES].sort());
    for (const name of [HANZI_OFL, LATIN_OFL]) {
      const full = path.join(dir, name);
      expect(fs.existsSync(full), `Red: ${name} must exist`).toBe(true);
      const text = fs.readFileSync(full, "utf8");
      expect(text.length, `${name} is non-empty`).toBeGreaterThan(0);
      expect(/open font license/i.test(text), `${name} holds the SIL Open Font License text`).toBe(true);
      expect(/\b1\.1\b/.test(text), `${name} holds licence version 1.1`).toBe(true);
    }
  });

  it("no font file sits in a pack manifest", () => {
    for (const subject of ["math", "zhongwen"]) {
      const manifestPath = path.join(PACK_TREE_ROOT, subject, "pack-manifest.json");
      expect(fs.existsSync(manifestPath), `Red: ${subject}/pack-manifest.json must exist (Task 3.13)`).toBe(true);
      const text = fs.readFileSync(manifestPath, "utf8");
      expect(text.includes(".woff2"), `${subject} pack manifest holds no woff2 file`).toBe(false);
      const manifest = JSON.parse(text) as { files?: { kind?: string; path?: string; source?: string }[] };
      expect(manifest.files?.length ?? 0, `${subject} pack manifest is non-empty`).toBeGreaterThan(0);
      const bad: string[] = [];
      for (const entry of manifest.files ?? []) {
        const label = `${entry.path ?? ""} ${entry.source ?? ""}`;
        if (/\.(woff2?|ttf|otf)\b/i.test(label) || label.includes("/fonts/")) bad.push(label);
      }
      expect(bad, `font entries in the ${subject} pack manifest: ${bad.join("; ")}`).toEqual([]);
      expect(collectKeys(manifest).filter((key) => /font/i.test(key)), `${subject} manifest holds no font key`).toEqual(
        [],
      );
    }
  });
});

describe("the font-subset record (FR-4, AC-9, F38)", () => {
  it("names the source files, the weight, the licence and the subset command", () => {
    const doc = readFontSubsetDoc();
    expect(doc.length, "font-subset.md is non-empty").toBeGreaterThan(0);
    expect(doc, "names the Noto Sans CJK SC source file").toContain("NotoSansCJK-Regular.ttc");
    expect(doc, "names the Noto Sans latin source file").toContain("NotoSans-Regular.ttf");
    expect(doc, "names the weight 400").toMatch(/\b400\b/);
    expect(doc, "names the weight field").toMatch(/weight/i);
    expect(doc, "names the licence").toMatch(/SIL Open Font License/i);
    expect(doc, "names licence version 1.1").toMatch(/\b1\.1\b/);
    expect(doc, "names the venv Python command").toContain(".venv/bin/python");
    expect(doc, "names fontTools.subset").toContain("fontTools.subset");
  });

  it("holds the labeled line Missing pinyin letters: 0", () => {
    const doc = readFontSubsetDoc();
    const parsed = parseMissingPinyinLetters(doc);
    expect(parsed, "the labeled line Missing pinyin letters: 0 exists").not.toBeNull();
    expect(parsed, "the labeled integer is 0").toBe(0);
  });

  it("every hanzi of the sample sentence sits in the codepoint list of font-subset.md", () => {
    const doc = readFontSubsetDoc();
    const codepoints = parseHanziCodepoints(doc);
    expect(codepoints, "font-subset.md holds the labeled Hanzi codepoints line").not.toBeNull();
    const list = new Set(codepoints ?? []);
    expect(list.size, "the Hanzi codepoint list is non-empty").toBeGreaterThan(0);
    const sampleHanzi = ZHONGWEN_SAMPLE.syllables.map((syllable) => syllable.hanzi).join("");
    expect(sampleHanzi.length, "the sample sentence holds hanzi").toBeGreaterThan(0);
    const missing: string[] = [];
    for (const character of sampleHanzi) {
      const codepoint = character.codePointAt(0) ?? 0;
      if (!list.has(codepoint)) {
        missing.push(`U+${codepoint.toString(16).toUpperCase().padStart(4, "0")}`);
      }
    }
    expect(missing, `sample hanzi outside the codepoint list: ${missing.join(", ")}`).toEqual([]);
  });
});
