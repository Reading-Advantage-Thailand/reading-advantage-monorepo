import { PLACES, backdropFiles, type Place } from "../places";
import { MATH_PACK } from "./math";
import type { Pack, PackId } from "./schema";
import { ZHONGWEN_PACK } from "./zhongwen";

/** The four backdrop files of one pack scene: portrait and landscape, day and night. */
export type PackBackdropFiles = {
  portraitDay: string;
  portraitNight: string;
  landscapeDay: string;
  landscapeNight: string;
};

/** The two backdrop files of a base place of the shared skin. */
export type BaseBackdropFiles = { phone: string; desktop: string };

/**
 * The backdrop of one place. The place stays the base place and the pack stays the requested value.
 * A place with no mapping in the pack, or the pack `off`, resolves to the base pair.
 */
export type ResolvedBackdrop =
  | { kind: "pack"; place: Place; pack: PackId; scene: string; files: PackBackdropFiles }
  | { kind: "base"; place: Place; pack: PackId | "off"; files: BaseBackdropFiles };

/** The packs by id. */
const PACKS: Readonly<Record<PackId, Pack>> = { math: MATH_PACK, zhongwen: ZHONGWEN_PACK };

/**
 * Resolves the backdrop of a base place for a pack, with the fallback to the shared place.
 * @param place The base place of the skin.
 * @param pack The pack id from the preview flag, or `off`.
 * @returns The four pack files of a mapped place, or the base pair of the place.
 * @throws When the place is not a place of the skin.
 */
export function resolvePlaceBackdrop(place: Place, pack: PackId | "off"): ResolvedBackdrop {
  if (!PLACES.includes(place)) throw new Error(`Unknown place: ${String(place)}`);
  const scene = pack === "off" ? undefined : PACKS[pack].places[place];
  if (pack === "off" || scene === undefined) {
    return { kind: "base", place, pack, files: backdropFiles(place) };
  }
  const base = `/rpg/subjects/${pack}/${scene}`;
  return {
    kind: "pack",
    place,
    pack,
    scene,
    files: {
      portraitDay: `${base}-portrait-day.webp`,
      portraitNight: `${base}-portrait-night.webp`,
      landscapeDay: `${base}-landscape-day.webp`,
      landscapeNight: `${base}-landscape-night.webp`,
    },
  };
}
