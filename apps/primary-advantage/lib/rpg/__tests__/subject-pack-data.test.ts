/**
 * Contract for Green (Task 2.2):
 * - Module lib/rpg/subject-packs/step-bands.ts exports:
 *   - BAND_SHAPES: readonly tuple ["circle", "triangle", "square", "hexagon"]
 *   - type BandShape = (typeof BAND_SHAPES)[number]
 * - Module lib/rpg/subject-packs/tones.ts exports:
 *   - TONE_NUMBERS: readonly tuple [1, 2, 3, 4, "neutral"]
 *   - TONE_COLORS: Readonly<Record<Tone, string>> with the five hex values of the spec
 *   - type Tone = 1 | 2 | 3 | 4 | "neutral"
 * - Module lib/rpg/subject-packs/math.ts exports MATH_PACK: Pack.
 * - Module lib/rpg/subject-packs/zhongwen.ts exports ZHONGWEN_PACK: Pack.
 * - Module lib/rpg/subject-packs/schema.ts exports types Band, Pack, PackId.
 * - Each pack has the literal place map, band list, item map, tone list, progress, work surface
 *   and non-empty label map of the spec tables. The band list order is See, Learn, Do, Tell for
 *   Math and Meet, Read, Do, Tell for Zhongwen.
 * - A label value is a full [TH: ...] slot.
 * The test loads the modules with a dynamic import through a variable specifier, so a missing
 * module fails each named test with an assertion.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Band, Pack, PackId } from "../subject-packs/schema";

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
 * Loads the step-band shapes module under test.
 * @returns The step-band module exports.
 */
async function loadStepBands(): Promise<typeof import("../subject-packs/step-bands")> {
  return loadModule<typeof import("../subject-packs/step-bands")>(
    "../subject-packs/step-bands",
    "Red: lib/rpg/subject-packs/step-bands.ts must exist and export BAND_SHAPES and BandShape",
  );
}

/**
 * Loads the tone colours module under test.
 * @returns The tone module exports.
 */
async function loadTones(): Promise<typeof import("../subject-packs/tones")> {
  return loadModule<typeof import("../subject-packs/tones")>(
    "../subject-packs/tones",
    "Red: lib/rpg/subject-packs/tones.ts must exist and export TONE_NUMBERS, TONE_COLORS and Tone",
  );
}

/**
 * Loads the Math pack module under test.
 * @returns The Math pack module exports.
 */
async function loadMath(): Promise<{ MATH_PACK: Pack }> {
  return loadModule<{ MATH_PACK: Pack }>(
    "../subject-packs/math",
    "Red: lib/rpg/subject-packs/math.ts must exist and export MATH_PACK: Pack",
  );
}

/**
 * Loads the Zhongwen pack module under test.
 * @returns The Zhongwen pack module exports.
 */
async function loadZhongwen(): Promise<{ ZHONGWEN_PACK: Pack }> {
  return loadModule<{ ZHONGWEN_PACK: Pack }>(
    "../subject-packs/zhongwen",
    "Red: lib/rpg/subject-packs/zhongwen.ts must exist and export ZHONGWEN_PACK: Pack",
  );
}

/**
 * Finds the band key that covers a base step.
 * @param bands The pack bands.
 * @param step The base step number from 1 to 14.
 * @returns The band key, or null when no band covers the step.
 */
function familyOfStep(bands: Band[], step: number): string | null {
  const band = bands.find((item) => item.steps.includes(step));
  return band ? band.key : null;
}

/**
 * Lists every source file under a folder, skipping tests and test fixtures.
 * @param dir The folder to walk.
 * @param out The files collected so far.
 * @returns The source file paths.
 */
function collectSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "__tests__" || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/** The wave 2 scene names that stay data only (D-26). */
const WAVE_2_SCENES = [
  "tile-works",
  "weigh-pier",
  "clock-tower",
  "tally-hall",
  "tea-house",
  "breakfast-shop",
  "river-pier",
];

/**
 * Finds wave 2 scene names in one source text.
 * @param file The file label for the hit.
 * @param text The source text to scan.
 * @returns One hit per scene name found.
 */
function findWave2SceneNames(file: string, text: string): string[] {
  return WAVE_2_SCENES.filter((name) => text.includes(name)).map((name) => `${file}:${name}`);
}

/** A full [TH: ...] slot. */
const TH_SLOT = /^\[TH: [^\]]+\]$/;

/** The Thai code point range U+0E00 to U+0E7F, written as escapes. */
const THAI_CHAR = /[\u0E00-\u0E7F]/;

/** The Math item ids of FR-1. */
const MATH_ITEMS = [
  "abacus-shield",
  "balance-scale",
  "bead-belt",
  "builders-apron",
  "carpenters-square",
  "drawing-compass",
  "folding-ruler",
  "paper-kite",
  "sand-timer",
  "tally-stick",
];

/** The Zhongwen item ids of FR-1. */
const ZHONGWEN_ITEMS = [
  "abacus-shield",
  "bun-basket",
  "enamel-cup",
  "festival-drum",
  "ink-stone",
  "name-seal",
  "painters-apron",
  "paper-fan",
  "teapot",
  "writing-brush",
];

/**
 * Builds the expected item map of one pack.
 * @param packId The pack id.
 * @param items The item ids.
 * @returns The item id to pack path map.
 */
function itemPaths(packId: PackId, items: string[]): Record<string, string> {
  return Object.fromEntries(items.map((item) => [item, `/rpg/subjects/${packId}/items/${item}.png`]));
}

describe("subject pack data", () => {
  it("the step-band shapes are circle, triangle, square and hexagon", async () => {
    const stepBands = await loadStepBands();
    expect(stepBands.BAND_SHAPES).toEqual(["circle", "triangle", "square", "hexagon"]);
  });

  it("the Math pack has seven base place mappings from seven scenes", async () => {
    const { MATH_PACK } = await loadMath();
    expect(MATH_PACK.id).toBe("math");
    expect(MATH_PACK.places).toEqual({
      "guild-hall": "market-square",
      clearing: "carpenter-yard",
      "wizard-tower": "counting-house",
      archive: "tile-works",
      library: "weigh-pier",
      inn: "clock-tower",
      observatory: "tally-hall",
    });
  });

  it("the Zhongwen pack has seven base place mappings from six scenes", async () => {
    const { ZHONGWEN_PACK } = await loadZhongwen();
    expect(ZHONGWEN_PACK.id).toBe("zhongwen");
    expect(ZHONGWEN_PACK.places).toEqual({
      "guild-hall": "shophouse-lane",
      clearing: "shophouse-lane",
      "wizard-tower": "sign-shop",
      arena: "fresh-market",
      archive: "river-pier",
      library: "tea-house",
      inn: "breakfast-shop",
    });
    expect(Object.keys(ZHONGWEN_PACK.places).length).toBe(7);
    expect(Array.from(new Set(Object.values(ZHONGWEN_PACK.places))).sort()).toEqual([
      "breakfast-shop",
      "fresh-market",
      "river-pier",
      "shophouse-lane",
      "sign-shop",
      "tea-house",
    ]);
  });

  it("the wave 2 places hold a mapping and no page (D-26)", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    expect({
      archive: MATH_PACK.places.archive,
      library: MATH_PACK.places.library,
      inn: MATH_PACK.places.inn,
      observatory: MATH_PACK.places.observatory,
    }).toEqual({
      archive: "tile-works",
      library: "weigh-pier",
      inn: "clock-tower",
      observatory: "tally-hall",
    });
    expect({
      archive: ZHONGWEN_PACK.places.archive,
      library: ZHONGWEN_PACK.places.library,
      inn: ZHONGWEN_PACK.places.inn,
    }).toEqual({
      archive: "river-pier",
      library: "tea-house",
      inn: "breakfast-shop",
    });

    expect(findWave2SceneNames("fake-page.tsx", 'place="tile-works"')).toEqual(["fake-page.tsx:tile-works"]);

    const appRoot = fileURLToPath(new URL("../../..", import.meta.url));
    const files = [
      ...collectSourceFiles(join(appRoot, "app")),
      ...collectSourceFiles(join(appRoot, "components")),
    ];
    expect(files.length).toBeGreaterThan(0);
    const hits: string[] = [];
    for (const file of files) {
      hits.push(...findWave2SceneNames(relative(appRoot, file), readFileSync(file, "utf8")));
    }
    expect(hits).toEqual([]);
  });

  it("every place scene forms the four pack backdrop paths", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    const variants = ["portrait-day", "portrait-night", "landscape-day", "landscape-night"];
    for (const pack of [MATH_PACK, ZHONGWEN_PACK]) {
      const scenes = Array.from(new Set(Object.values(pack.places)));
      expect(scenes.length).toBeGreaterThan(0);
      for (const scene of scenes) {
        expect(scene).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
        for (const variant of variants) {
          const path = `/rpg/subjects/${pack.id}/${scene}-${variant}.webp`;
          expect(path).toMatch(
            new RegExp(`^/rpg/subjects/${pack.id}/[a-z0-9-]+-(portrait|landscape)-(day|night)\\.webp$`),
          );
        }
      }
    }
  });

  it("both packs hold the four band shapes and the eight fill and text pairs", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    const mathBands: Array<Pick<Band, "key" | "name" | "shape" | "fill" | "text">> = [
      { key: "see", name: "See", shape: "circle", fill: "#fed7aa", text: "#7c2d12" },
      { key: "learn", name: "Learn", shape: "triangle", fill: "#dbeafe", text: "#1e3a8a" },
      { key: "do", name: "Do", shape: "square", fill: "#ccfbf1", text: "#134e4a" },
      { key: "tell", name: "Tell", shape: "hexagon", fill: "#ede9fe", text: "#4c1d95" },
    ];
    const zhongwenBands: Array<Pick<Band, "key" | "name" | "shape" | "fill" | "text">> = [
      { key: "meet", name: "Meet", shape: "circle", fill: "#f5d0fe", text: "#701a75" },
      { key: "read", name: "Read", shape: "triangle", fill: "#99f6e4", text: "#134e4a" },
      { key: "do", name: "Do", shape: "square", fill: "#fde68a", text: "#78350f" },
      { key: "tell", name: "Tell", shape: "hexagon", fill: "#e7e5e4", text: "#1c1917" },
    ];
    const mathActual = MATH_PACK.bands.map(({ key, name, shape, fill, text }) => ({
      key,
      name,
      shape,
      fill,
      text,
    }));
    const zhongwenActual = ZHONGWEN_PACK.bands.map(({ key, name, shape, fill, text }) => ({
      key,
      name,
      shape,
      fill,
      text,
    }));
    expect(mathActual).toEqual(mathBands);
    expect(zhongwenActual).toEqual(zhongwenBands);
  });

  it("asserts the family or absence of a family for each of the fourteen base steps", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    const steps = Array.from({ length: 14 }, (_, index) => index + 1);
    expect(steps.map((step) => familyOfStep(MATH_PACK.bands, step))).toEqual([
      "see",
      "see",
      "learn",
      "learn",
      "do",
      "do",
      "tell",
      "tell",
      "do",
      "do",
      "tell",
      "tell",
      null,
      null,
    ]);
    expect(steps.map((step) => familyOfStep(ZHONGWEN_PACK.bands, step))).toEqual([
      "meet",
      "meet",
      "read",
      "do",
      "read",
      "do",
      "read",
      "tell",
      "do",
      "do",
      "do",
      "tell",
      "tell",
      null,
    ]);
  });

  it("every band step is a base step number from 1 to 14", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    for (const pack of [MATH_PACK, ZHONGWEN_PACK]) {
      for (const band of pack.bands) {
        expect(band.steps.length).toBeGreaterThan(0);
        for (const step of band.steps) {
          expect(Number.isInteger(step) && step >= 1 && step <= 14).toBe(true);
        }
      }
    }
  });

  it("each pack holds its ten item ids with the pack item paths", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    expect(Object.keys(MATH_PACK.items).sort()).toEqual([...MATH_ITEMS].sort());
    expect(MATH_PACK.items).toEqual(itemPaths("math", MATH_ITEMS));
    expect(Object.keys(ZHONGWEN_PACK.items).sort()).toEqual([...ZHONGWEN_ITEMS].sort());
    expect(ZHONGWEN_PACK.items).toEqual(itemPaths("zhongwen", ZHONGWEN_ITEMS));
  });

  it("the five tone colours match the tone table", async () => {
    const tones = await loadTones();
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    const expectedTones = [
      { tone: 1, color: "#1d4ed8" },
      { tone: 2, color: "#92400e" },
      { tone: 3, color: "#115e59" },
      { tone: 4, color: "#86198f" },
      { tone: "neutral", color: "#4b5563" },
    ];
    expect(tones.TONE_NUMBERS).toEqual([1, 2, 3, 4, "neutral"]);
    expect(tones.TONE_COLORS).toEqual({
      1: "#1d4ed8",
      2: "#92400e",
      3: "#115e59",
      4: "#86198f",
      neutral: "#4b5563",
    });
    expect(MATH_PACK.tones).toEqual([]);
    expect(ZHONGWEN_PACK.tones).toEqual(expectedTones);
  });

  it("the progress of each pack matches the spec", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    expect(MATH_PACK.progress).toEqual({ kind: "bridge", total: 14 });
    expect(ZHONGWEN_PACK.progress).toEqual({ kind: "painted-signs", total: 14 });
  });

  it("the pack ids, titles and work surface keys match the contract", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    expect(MATH_PACK.title.length).toBeGreaterThan(0);
    expect(ZHONGWEN_PACK.title.length).toBeGreaterThan(0);
    expect(typeof MATH_PACK.workSurface).toBe("string");
    expect(MATH_PACK.workSurface ? MATH_PACK.workSurface.length : 0).toBeGreaterThan(0);
    expect(ZHONGWEN_PACK.workSurface).toBeNull();
  });

  it("every label of each pack is a TH slot with no Thai character", async () => {
    const { MATH_PACK } = await loadMath();
    const { ZHONGWEN_PACK } = await loadZhongwen();
    for (const pack of [MATH_PACK, ZHONGWEN_PACK]) {
      const entries = Object.entries(pack.labels);
      expect(entries.length).toBeGreaterThan(0);
      for (const [key, value] of entries) {
        expect(value, `label ${key}`).toMatch(TH_SLOT);
        expect(THAI_CHAR.test(value), `label ${key} holds a Thai character`).toBe(false);
      }
    }
  });
});
