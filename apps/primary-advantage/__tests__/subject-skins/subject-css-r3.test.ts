// @vitest-environment node
/**
 * Review round r3 (findings A-F1/C-F4 shapes, A-F2/C-F1 fonts, C-F3 tile contrast, C-F6 tick, C-F6 signs):
 * CSS text tests on `styles/subjects.css`. jsdom reads no stylesheet, so the tests parse the file as text.
 *
 * Contrast rule used here: WCAG 2.x AA. Normal text needs 4.5:1. Large text (24 px and up, or 18.66 px and up
 * in bold) needs 3:1. The tests hold every text colour of the tile to the stricter 4.5:1, also the 96 px hanzi.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { declarationValue, findRuleWithSelector, parseCssRules, parseFontFaces, readSubjectsCss, scanScopeViolations } from "./subjects-css";

const FONT_DIR = path.resolve(__dirname, "../../public/rpg/subjects/zhongwen/fonts");
const SC_FILE = "noto-sans-sc-subset.woff2";
const LATIN_FILE = "noto-sans-latin-subset.woff2";

/** The CSS text without comments; the file must exist. */
function css(): string {
  const text = readSubjectsCss();
  expect(text, "styles/subjects.css exists").not.toBeNull();
  return text ?? "";
}

/**
 * Joins the bodies of every rule whose selector list holds a selector, so a shared rule and its own rule count together.
 * @param selector One selector.
 * @returns The joined declaration text, or undefined when no rule holds the selector.
 */
function bodyOf(selector: string): string | undefined {
  const bodies = parseCssRules(css())
    .filter((rule) => rule.selectors.some((entry) => entry.replace(/\s+/g, " ") === selector))
    .map((rule) => rule.body);
  return bodies.length > 0 ? bodies.join(";\n") : undefined;
}

/**
 * Finds the font-face block that names one font file.
 * @param file The font file name.
 * @returns The declaration text, or undefined.
 */
function faceOf(file: string): string | undefined {
  return parseFontFaces(css()).find((face) => face.body.includes(file))?.body;
}

/**
 * Reads the relative luminance of a `#rrggbb` colour (WCAG 2.x).
 * @param hex The colour.
 * @returns The luminance from 0 to 1.
 */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes the WCAG contrast ratio of two colours.
 * @param a The first colour.
 * @param b The second colour.
 * @returns The ratio, 1 or more.
 */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("the font subsets are loaded (A-F2, C-F1)", () => {
  it.each([
    [SC_FILE, "Subject Noto Sans SC"],
    [LATIN_FILE, "Subject Noto Sans"],
  ])("declares a @font-face for %s with font-display swap and a woff2 source", (file, family) => {
    expect(fs.existsSync(path.join(FONT_DIR, file)), `${file} exists on disk`).toBe(true);
    const body = faceOf(file);
    expect(body, `a @font-face block references ${file}`).toBeDefined();
    expect(declarationValue(body!, "font-display")).toBe("swap");
    expect(declarationValue(body!, "font-family")?.replace(/["']/g, "")).toBe(family);
    expect(declarationValue(body!, "src")).toContain(`url("/rpg/subjects/zhongwen/fonts/${file}") format("woff2")`);
  });

  it("limits the hanzi face to the CJK ranges and the latin face to the latin ranges", () => {
    const sc = declarationValue(faceOf(SC_FILE) ?? "", "unicode-range") ?? "";
    const latin = declarationValue(faceOf(LATIN_FILE) ?? "", "unicode-range") ?? "";
    expect(sc).toContain("U+4E00-9FFF");
    expect(sc).not.toMatch(/U\+0020|U\+0000/);
    expect(latin).toMatch(/U\+0020-007E|U\+0000-00FF/);
    expect(latin).toContain("U+01CD-01DC"); // the pinyin caron vowels
    expect(latin).not.toContain("U+4E00");
  });

  it("applies both faces, then the Fredoka and Thai chain, to the script stack and the word card", () => {
    for (const selector of [".subject-script", ".subject-word-tile"]) {
      const body = bodyOf(selector);
      expect(body, `a rule for ${selector}`).toBeDefined();
      const family = declarationValue(body!, "font-family") ?? "";
      expect(family.replace(/["']/g, "")).toMatch(/^Subject Noto Sans, Subject Noto Sans SC, var\(--cq-font, .*\)$/);
    }
  });

  it("keeps every selector of the file inside the pack scope after the font rules", () => {
    expect(scanScopeViolations(css())).toEqual([]);
  });

  it("control: a stylesheet without the font rules is reported by the helpers", () => {
    expect(parseFontFaces(".subject-script { color: red; }")).toEqual([]);
    expect(findRuleWithSelector(".subject-script { color: red; }", ".subject-word-tile")).toBeUndefined();
  });
});

describe("the four step-family band shapes (A-F1, C-F4)", () => {
  const SHAPES = ["circle", "triangle", "square", "hexagon"] as const;

  it.each(SHAPES)("holds a scoped rule for .subject-band--%s with a size and a shape", (shape) => {
    const body = bodyOf(`.subject-band--${shape}`);
    expect(body, `a rule for .subject-band--${shape}`).toBeDefined();
    expect(declarationValue(body!, "width"), "a width").toBeDefined();
    expect(declarationValue(body!, "height"), "a height").toBeDefined();
    expect(declarationValue(body!, "border-radius") ?? declarationValue(body!, "clip-path"), `a shape declaration for ${shape}`).toBeDefined();
  });

  it("gives the four shapes four different shape declarations", () => {
    const shapeOf = (shape: string) => {
      const body = bodyOf(`.subject-band--${shape}`)!;
      return `${declarationValue(body, "border-radius") ?? ""}|${declarationValue(body, "clip-path") ?? ""}`;
    };
    expect(new Set(SHAPES.map(shapeOf)).size).toBe(4);
  });

  it("draws a circle by a 50% radius, a triangle by 3 points and a hexagon by 6 points", () => {
    const circle = bodyOf(".subject-band--circle")!;
    expect(declarationValue(circle, "border-radius")).toBe("50%");
    const points = (shape: string) => (declarationValue(bodyOf(`.subject-band--${shape}`)!, "clip-path")?.match(/\d+%?\s+\d+%?/g) ?? []).length;
    expect(points("triangle")).toBe(3);
    expect(points("hexagon")).toBe(6);
  });

  it("draws a square with a small radius and no clip path", () => {
    const square = bodyOf(".subject-band--square")!;
    expect(declarationValue(square, "clip-path")).toBeUndefined();
    expect(declarationValue(square, "border-radius")).toMatch(/^\d+(\.\d+)?(px|rem)$/);
  });
});

describe("the word card tile keeps the tone colours legible (C-F3)", () => {
  const TONES = ["1", "2", "3", "4", "neutral"] as const;

  it("holds a cream tile with an explicit dark text colour", () => {
    const body = bodyOf(".subject-word-tile");
    expect(body, "a rule for .subject-word-tile").toBeDefined();
    expect(declarationValue(body!, "background-color")?.toLowerCase()).toBe("#fffbeb");
    expect(declarationValue(body!, "color")).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each(TONES)("keeps tone %s at 4.5:1 or more against the tile", (tone) => {
    const tile = declarationValue(bodyOf(".subject-word-tile")!, "background-color")!;
    const colour = declarationValue(bodyOf(`.subject-tone-${tone}`)!, "color")!;
    expect(contrast(colour, tile)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the tile text colour at 4.5:1 or more against the tile", () => {
    const body = bodyOf(".subject-word-tile")!;
    expect(contrast(declarationValue(body, "color")!, declarationValue(body, "background-color")!)).toBeGreaterThanOrEqual(4.5);
  });

  it("control: a tone colour on a dark scene backdrop fails the same check", () => {
    expect(contrast("#1d4ed8", "#1c1917")).toBeLessThan(4.5);
    expect(contrast("#4b5563", "#1c1917")).toBeLessThan(3);
  });
});

describe("the selected tick and the painted signs are visible (C-F6)", () => {
  it("gives the selected tick a visible rule", () => {
    const body = bodyOf(".subject-tick--selected");
    expect(body, "a rule for .subject-tick--selected").toBeDefined();
    expect(body).toMatch(/font-weight|background|border|outline/);
  });

  it("puts the painted sign on a cream sign with a dark number", () => {
    const body = bodyOf(".subject-painted-sign");
    expect(body, "a rule for .subject-painted-sign").toBeDefined();
    const bg = declarationValue(body!, "background-color")!;
    expect(bg.toLowerCase()).toBe("#fffbeb");
    expect(contrast(declarationValue(body!, "color")!, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
