// @vitest-environment node
/**
 * Adversarial pass on the pack data and the pack stylesheet against the tables of the spec
 * (FR-1, FR-2, FR-5, AC-2).
 *
 * The tests of Task 2.2 and of Task 3.5 read hand-written tables of the expected values. This file
 * reads the tables of `measure/tracks/subject_skin_packs_20261215/spec.md` itself, so a change of
 * the spec table and a change of the data cannot drift apart without a failure.
 *
 * The checks are:
 * - The family of every one of the fourteen base steps of both packs, read from the FR-2 step table.
 *   A step whose cell reads `none` holds no band in that pack.
 * - The eight fill, text and shape pairs of both packs, read from the FR-2 colour table.
 * - The five tone colours, read from the FR-5 tone table, against the tone table of the pack data
 *   and against the rules of `styles/subjects.css`.
 * - The ten item ids of each pack, read from the FR-1 sentences, against the items of the pack data.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { MATH_PACK } from "@/lib/rpg/subject-packs/math";
import { TONE_COLORS } from "@/lib/rpg/subject-packs/tones";
import { ZHONGWEN_PACK } from "@/lib/rpg/subject-packs/zhongwen";

const APP_ROOT = path.resolve(__dirname, "../..");
const REPO_ROOT = path.resolve(APP_ROOT, "../..");
const SPEC_PATH = path.join(REPO_ROOT, "measure/tracks/subject_skin_packs_20261215/spec.md");
const CSS_PATH = path.join(APP_ROOT, "styles/subjects.css");

/**
 * Reads the spec text.
 * @returns The spec text.
 */
function spec(): string {
  return fs.readFileSync(SPEC_PATH, "utf8");
}

/**
 * Reads the cells of every row of the table whose header row is the given text.
 * @param header The header row text, without the outer pipes.
 * @returns The rows, each an array of cell texts.
 */
function tableRows(header: string): string[][] {
  const lines = spec().split("\n");
  const start = lines.findIndex((line) => line.trim().replace(/^\||\|$/g, "").trim() === header);
  expect(start, `the spec holds the table "${header}"`).toBeGreaterThan(-1);
  const rows: string[][] = [];
  for (let index = start + 2; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (!line.trim().startsWith("|")) break;
    rows.push(
      line
        .trim()
        .replace(/^\||\|$/g, "")
        .split("|")
        .map((cell) => cell.trim()),
    );
  }
  return rows;
}

/**
 * Reads the backticked identifiers of the spec sentence that starts with the given text.
 * The sentence ends at the first full stop after the colon that opens the list.
 * @param start The first words of the sentence.
 * @returns The identifiers.
 */
function paragraphIds(start: string): string[] {
  const block = spec()
    .split("\n\n")
    .find((candidate) => candidate.includes(start));
  expect(block, `the spec holds the sentence "${start}"`).toBeDefined();
  const rest = (block ?? "").slice((block ?? "").indexOf(start));
  const candidates = [rest.indexOf("`:"), rest.indexOf(": `")].filter((index) => index > -1);
  expect(candidates.length, `the sentence "${start}" opens a list with a colon`).toBeGreaterThan(0);
  const colon = Math.min(...candidates);
  const end = rest.indexOf(". ", colon);
  const sentence = rest.slice(colon + 2, end === -1 ? rest.length : end);
  const ids = [...sentence.matchAll(/`([^`]+)`/g)]
    .map((match) => match[1] ?? "")
    .filter((token) => /^[a-z][a-z0-9-]*$/.test(token));
  return ids;
}

/**
 * Reads the colour of one tone rule of the pack stylesheet.
 * @param tone The tone key, such as `1` or `neutral`.
 * @returns The colour text of the rule.
 */
function cssToneColor(tone: string): string | null {
  const css = fs.readFileSync(CSS_PATH, "utf8");
  const match = new RegExp(`\\.subject-tone-${tone}\\s*\\{[^}]*color:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  return match ? (match[1] ?? null) : null;
}

/**
 * Reads the family of a base step in a pack.
 * @param pack The pack.
 * @param step The base step number.
 * @returns The family key, or null when the step holds no band.
 */
function familyOfStep(
  pack: { bands: { key: string; steps: number[] }[] },
  step: number,
): string | null {
  return pack.bands.find((band) => band.steps.includes(step))?.key ?? null;
}

describe("the family of every base step against the FR-2 table of the spec", () => {
  it("gives both packs the family of the spec table for the fourteen base steps", () => {
    const rows = tableRows("Base step | Base name | Math theme step | Math family | Zhongwen theme step | Zhongwen family");
    expect(rows.length, "the FR-2 table holds fourteen rows").toBe(14);
    for (const row of rows) {
      const step = Number(row[0]);
      const mathFamily = (row[3] ?? "").toLowerCase();
      const zhongwenFamily = (row[5] ?? "").toLowerCase();
      expect(familyOfStep(MATH_PACK, step), `math step ${step} holds the family of the spec`).toBe(
        mathFamily === "none" ? null : mathFamily,
      );
      expect(familyOfStep(ZHONGWEN_PACK, step), `zhongwen step ${step} holds the family of the spec`).toBe(
        zhongwenFamily === "none" ? null : zhongwenFamily,
      );
    }
  });
});

describe("the eight fill and text pairs against the FR-2 colour table of the spec", () => {
  it("gives both packs the shape, the fill and the text colour of the spec table", () => {
    const rows = tableRows("Pack | Family | Shape | Fill | Text");
    expect(rows.length, "the FR-2 colour table holds eight rows").toBe(8);
    for (const row of rows) {
      const packName = (row[0] ?? "").toLowerCase();
      const family = (row[1] ?? "").toLowerCase();
      const shape = row[2] ?? "";
      const fill = (row[3] ?? "").replace(/`/g, "");
      const text = (row[4] ?? "").replace(/`/g, "");
      const pack = packName === "math" ? MATH_PACK : ZHONGWEN_PACK;
      const band = pack.bands.find((entry) => entry.key === family);
      expect(band, `the ${packName} pack holds the band ${family}`).toBeDefined();
      expect(band!.shape, `the ${packName} band ${family} holds the shape of the spec`).toBe(shape);
      expect(band!.fill, `the ${packName} band ${family} holds the fill of the spec`).toBe(fill);
      expect(band!.text, `the ${packName} band ${family} holds the text colour of the spec`).toBe(text);
    }
  });

  it("gives every pack the four shapes of the spec", () => {
    const shapes = new Set([...MATH_PACK.bands, ...ZHONGWEN_PACK.bands].map((band) => band.shape));
    expect([...shapes].sort(), "the packs hold the four shapes of FR-2").toEqual([
      "circle",
      "hexagon",
      "square",
      "triangle",
    ]);
  });
});

describe("the five tone colours against the FR-5 table of the spec", () => {
  it("gives the tone table and the stylesheet the colour of the spec table", () => {
    const rows = tableRows("Tone | Colour | Hex");
    expect(rows.length, "the FR-5 tone table holds five rows").toBe(5);
    for (const row of rows) {
      const tone = row[0] ?? "";
      const hex = (row[2] ?? "").replace(/`/g, "");
      const key = tone === "Neutral" ? "neutral" : tone;
      expect(TONE_COLORS[key as keyof typeof TONE_COLORS], `the tone ${tone} holds the colour of the spec`).toBe(hex);
      expect(cssToneColor(key), `the stylesheet rule of tone ${tone} holds the colour of the spec`).toBe(hex);
    }
    expect(ZHONGWEN_PACK.tones.length, "the zhongwen pack holds the five tones").toBe(5);
    expect(MATH_PACK.tones.length, "the math pack holds no tone").toBe(0);
  });
});

describe("the item ids against the FR-1 sentences of the spec", () => {
  it("gives the math pack the ten item ids of the spec", () => {
    const ids = paragraphIds("The Math pack holds these ten item ids");
    expect(ids.length, "the FR-1 sentence names ten math item ids").toBe(10);
    expect(Object.keys(MATH_PACK.items).sort(), "the math pack holds the item ids of the spec").toEqual([...ids].sort());
  });

  it("gives the zhongwen pack the ten item ids of the spec", () => {
    const ids = paragraphIds("The Zhongwen pack holds these ten under the same path shape");
    expect(ids.length, "the FR-1 sentence names ten zhongwen item ids").toBe(10);
    expect(Object.keys(ZHONGWEN_PACK.items).sort(), "the zhongwen pack holds the item ids of the spec").toEqual(
      [...ids].sort(),
    );
  });

  it("points every item path at the pack tree of its own pack", () => {
    for (const [id, itemPath] of Object.entries(MATH_PACK.items)) {
      expect(itemPath, `the math item ${id} sits in the math pack tree`).toBe(`/rpg/subjects/math/items/${id}.png`);
    }
    for (const [id, itemPath] of Object.entries(ZHONGWEN_PACK.items)) {
      expect(itemPath, `the zhongwen item ${id} sits in the zhongwen pack tree`).toBe(
        `/rpg/subjects/zhongwen/items/${id}.png`,
      );
    }
  });
});
