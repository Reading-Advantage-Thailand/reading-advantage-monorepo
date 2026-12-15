/**
 * Contract for Green (Task 2.3):
 * - Module lib/rpg/subject-packs/loader.ts exports:
 *   - type PackBackdropFiles = { portraitDay: string; portraitNight: string; landscapeDay: string; landscapeNight: string }
 *   - type BaseBackdropFiles = { phone: string; desktop: string }
 *   - type ResolvedBackdrop =
 *       { kind: "pack"; place: Place; pack: PackId; scene: string; files: PackBackdropFiles }
 *     | { kind: "base"; place: Place; pack: PackId | "off"; files: BaseBackdropFiles }
 *   - resolvePlaceBackdrop(place: Place, pack: PackId | "off"): ResolvedBackdrop
 * - A mapped place returns kind "pack" with the four pack files under
 *   /rpg/subjects/<pack>/<scene>-(portrait|landscape)-(day|night).webp.
 * - A place without a mapping returns kind "base" with the base pair
 *   /rpg/backdrops/<place>-p.webp and /rpg/backdrops/<place>-d.webp.
 * - The pack key "off" always returns the base pair.
 * - The result keeps the base place id and the requested pack id.
 * - An unknown place throws.
 * The test loads the module with a dynamic import through a variable specifier, so a missing
 * module fails each named test with an assertion.
 */
import { describe, expect, it } from "vitest";
import type { Place } from "../places";
import type { BaseBackdropFiles, PackBackdropFiles, ResolvedBackdrop } from "../subject-packs/loader";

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
 * Loads the place backdrop resolver under test.
 * @returns The resolver function.
 */
async function loadResolver(): Promise<typeof import("../subject-packs/loader").resolvePlaceBackdrop> {
  const loader = await loadModule<typeof import("../subject-packs/loader")>(
    "../subject-packs/loader",
    "Red: lib/rpg/subject-packs/loader.ts must exist and export resolvePlaceBackdrop, PackBackdropFiles, BaseBackdropFiles and ResolvedBackdrop",
  );
  expect(typeof loader.resolvePlaceBackdrop).toBe("function");
  return loader.resolvePlaceBackdrop;
}

const SHRINE_BASE: BaseBackdropFiles = {
  phone: "/rpg/backdrops/shrine-p.webp",
  desktop: "/rpg/backdrops/shrine-d.webp",
};

const ARENA_BASE: BaseBackdropFiles = {
  phone: "/rpg/backdrops/arena-p.webp",
  desktop: "/rpg/backdrops/arena-d.webp",
};

const GUILD_HALL_BASE: BaseBackdropFiles = {
  phone: "/rpg/backdrops/guild-hall-p.webp",
  desktop: "/rpg/backdrops/guild-hall-d.webp",
};

describe("subject pack loader", () => {
  it("resolves a pack without a mapping for shrine to the base shrine backdrop pair", async () => {
    const resolvePlaceBackdrop = await loadResolver();
    expect(resolvePlaceBackdrop("shrine", "math")).toEqual({
      kind: "base",
      place: "shrine",
      pack: "math",
      files: SHRINE_BASE,
    } satisfies ResolvedBackdrop);
    expect(resolvePlaceBackdrop("shrine", "zhongwen")).toEqual({
      kind: "base",
      place: "shrine",
      pack: "zhongwen",
      files: SHRINE_BASE,
    } satisfies ResolvedBackdrop);
    expect(resolvePlaceBackdrop("arena", "math")).toEqual({
      kind: "base",
      place: "arena",
      pack: "math",
      files: ARENA_BASE,
    } satisfies ResolvedBackdrop);
  });

  it("resolves a mapped place to the four pack files", async () => {
    const resolvePlaceBackdrop = await loadResolver();
    const mathFiles: PackBackdropFiles = {
      portraitDay: "/rpg/subjects/math/market-square-portrait-day.webp",
      portraitNight: "/rpg/subjects/math/market-square-portrait-night.webp",
      landscapeDay: "/rpg/subjects/math/market-square-landscape-day.webp",
      landscapeNight: "/rpg/subjects/math/market-square-landscape-night.webp",
    };
    expect(resolvePlaceBackdrop("guild-hall", "math")).toEqual({
      kind: "pack",
      place: "guild-hall",
      pack: "math",
      scene: "market-square",
      files: mathFiles,
    } satisfies ResolvedBackdrop);
    expect(resolvePlaceBackdrop("clearing", "zhongwen")).toEqual({
      kind: "pack",
      place: "clearing",
      pack: "zhongwen",
      scene: "shophouse-lane",
      files: {
        portraitDay: "/rpg/subjects/zhongwen/shophouse-lane-portrait-day.webp",
        portraitNight: "/rpg/subjects/zhongwen/shophouse-lane-portrait-night.webp",
        landscapeDay: "/rpg/subjects/zhongwen/shophouse-lane-landscape-day.webp",
        landscapeNight: "/rpg/subjects/zhongwen/shophouse-lane-landscape-night.webp",
      } satisfies PackBackdropFiles,
    } satisfies ResolvedBackdrop);
  });

  it("returns the base place with the pack id and the flag off uses the base pair", async () => {
    const resolvePlaceBackdrop = await loadResolver();
    const mapped = resolvePlaceBackdrop("guild-hall", "math");
    expect(mapped.place).toBe("guild-hall");
    expect(mapped.pack).toBe("math");
    const fallback = resolvePlaceBackdrop("shrine", "zhongwen");
    expect(fallback.place).toBe("shrine");
    expect(fallback.pack).toBe("zhongwen");
    expect(resolvePlaceBackdrop("guild-hall", "off")).toEqual({
      kind: "base",
      place: "guild-hall",
      pack: "off",
      files: GUILD_HALL_BASE,
    } satisfies ResolvedBackdrop);
  });

  it("rejects an unknown place", async () => {
    const resolvePlaceBackdrop = await loadResolver();
    expect(() => resolvePlaceBackdrop("nowhere" as unknown as Place, "math")).toThrow();
    expect(() => resolvePlaceBackdrop("nowhere" as unknown as Place, "off")).toThrow();
  });
});
