/**
 * Contract for Green (Task 2.1):
 * - Module lib/rpg/subject-packs/schema.ts exports:
 *   - PACK_ID_VALUES: readonly tuple ["math", "zhongwen"]
 *   - packSchema: a Zod schema of a pack with safeParse(input: unknown) and parse(input: unknown)
 *   - type PackId = "math" | "zhongwen"
 *   - type Band (the band shape, fill, text colour and base steps)
 *   - type Pack (the parsed pack contract)
 * - The pack fields are: id, title, places, items, bands, progress, tones, workSurface, labels.
 * - places keys are the 13 base places of lib/rpg/places.ts.
 * - A band requires key, name, shape, fill, text and steps.
 * - A band shape is circle, triangle, square or hexagon.
 * - A band fill and text colour are hex colours; a band needs both.
 * - A tone entry has tone one of 1, 2, 3, 4, "neutral" and a colour from the five tone hex values.
 * - Labels are [TH: ...] slots.
 * - Module lib/rpg/subject-packs/math.ts exports MATH_PACK: Pack.
 * - Module lib/rpg/subject-packs/zhongwen.ts exports ZHONGWEN_PACK: Pack.
 * The test loads the modules with a dynamic import through a variable specifier, so a missing
 * module fails each named test with an assertion.
 */
import { describe, expect, it } from "vitest";
import type { Pack, PackId } from "../subject-packs/schema";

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
 * Loads the schema module under test.
 * @returns The schema module exports.
 */
async function loadSchema(): Promise<typeof import("../subject-packs/schema")> {
  return loadModule<typeof import("../subject-packs/schema")>(
    "../subject-packs/schema",
    "Red: lib/rpg/subject-packs/schema.ts must exist and export PACK_ID_VALUES, packSchema, PackId, Band and Pack",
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
 * Builds one valid pack literal from the spec tables.
 * @returns A fresh pack object that the schema must accept.
 */
function validPack(): Record<string, unknown> {
  return {
    id: "zhongwen",
    title: "Fixture Pack",
    places: { "guild-hall": "shophouse-lane" },
    items: { "ink-stone": "/rpg/subjects/zhongwen/items/ink-stone.png" },
    bands: [
      { key: "meet", name: "Meet", shape: "circle", fill: "#f5d0fe", text: "#701a75", steps: [1, 2] },
      { key: "read", name: "Read", shape: "triangle", fill: "#99f6e4", text: "#134e4a", steps: [3, 5, 7] },
      { key: "do", name: "Do", shape: "square", fill: "#fde68a", text: "#78350f", steps: [4, 6, 9, 10, 11] },
      { key: "tell", name: "Tell", shape: "hexagon", fill: "#e7e5e4", text: "#1c1917", steps: [8, 12, 13] },
    ],
    progress: { kind: "painted-signs", total: 14 },
    tones: [
      { tone: 1, color: "#1d4ed8" },
      { tone: 2, color: "#92400e" },
      { tone: 3, color: "#115e59" },
      { tone: 4, color: "#86198f" },
      { tone: "neutral", color: "#4b5563" },
    ],
    workSurface: null,
    labels: { "home.lessonReady": "[TH: lesson N is ready]" },
  };
}

describe("subject pack schema", () => {
  it("the pack ids are math and zhongwen", async () => {
    const schema = await loadSchema();
    const expectedIds: readonly PackId[] = ["math", "zhongwen"];
    expect(schema.PACK_ID_VALUES).toEqual(expectedIds);
  });

  it("accepts the valid fixture pack", async () => {
    const schema = await loadSchema();
    expect(schema.packSchema.safeParse(validPack()).success).toBe(true);
  });

  it("rejects a pack with an unknown place", async () => {
    const schema = await loadSchema();
    const pack = validPack();
    pack.places = { ...(validPack().places as Record<string, string>), nowhere: "shophouse-lane" };
    expect(schema.packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejects a tone colour outside the tone table", async () => {
    const schema = await loadSchema();
    const pack = validPack();
    pack.tones = [
      { tone: 1, color: "#000000" },
      { tone: 2, color: "#92400e" },
      { tone: 3, color: "#115e59" },
      { tone: 4, color: "#86198f" },
      { tone: "neutral", color: "#4b5563" },
    ];
    expect(schema.packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejects a pack with a band of an unknown shape", async () => {
    const schema = await loadSchema();
    const pack = validPack();
    const bands = pack.bands as Array<Record<string, unknown>>;
    pack.bands = [{ ...bands[0], shape: "star" }, ...bands.slice(1)];
    expect(schema.packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejects a pack with a band that has a fill and no text colour", async () => {
    const schema = await loadSchema();
    const pack = validPack();
    const bands = pack.bands as Array<Record<string, unknown>>;
    const band = { ...bands[0] };
    delete band.text;
    pack.bands = [band, ...bands.slice(1)];
    expect(schema.packSchema.safeParse(pack).success).toBe(false);
  });

  it("rejects a pack with a missing field", async () => {
    const schema = await loadSchema();
    const fields = ["id", "title", "places", "items", "bands", "progress", "tones", "workSurface", "labels"];
    for (const field of fields) {
      const pack = validPack();
      delete pack[field];
      expect(schema.packSchema.safeParse(pack).success, `missing ${field}`).toBe(false);
    }
  });

  it("parses both real packs", async () => {
    const schema = await loadSchema();
    const math = await loadMath();
    const zhongwen = await loadZhongwen();
    const mathPack: Pack = math.MATH_PACK;
    const zhongwenPack: Pack = zhongwen.ZHONGWEN_PACK;
    expect(schema.packSchema.safeParse(mathPack).success).toBe(true);
    expect(schema.packSchema.safeParse(zhongwenPack).success).toBe(true);
  });
});
