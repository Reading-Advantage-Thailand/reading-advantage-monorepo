/**
 * The places of the Chibi Quest skin (docs/primary-rpg-skin.md §3): one Forge scene per page.
 * The backdrops are shipped under /rpg/backdrops as `<place>-p.webp` (1080x1920) and
 * `<place>-d.webp` (1920x1080).
 */
export const PLACES = [
  "guild-hall",
  "shrine",
  "treasure-vault",
  "armory",
  "boss-arena",
  "arena",
  "library",
  "clearing",
  "wizard-tower",
  "archive",
  "inn",
  "observatory",
  "gatehouse",
] as const;

/** A place of the skin. */
export type Place = (typeof PLACES)[number];

/** The Forge pictorials the chrome uses, by key. */
export const ART = {
  coin: "/rpg/kit/icons/coin.webp",
  purse: "/rpg/kit/icons/purse.webp",
  gem: "/rpg/kit/icons/gem.webp",
  chest: "/rpg/kit/icons/chest.webp",
  lockedChest: "/rpg/kit/icons/locked-chest.webp",
  scroll: "/rpg/kit/icons/scroll.webp",
  banner: "/rpg/kit/icons/banner.webp",
  campfire: "/rpg/kit/icons/campfire.webp",
  noticeBoard: "/rpg/kit/icons/notice-board.webp",
  shield: "/rpg/kit/relics/shield.webp",
  sharpBlade: "/rpg/kit/relics/sharp-blade.webp",
  rallyHorn: "/rpg/kit/relics/rally-horn.webp",
} as const;

/**
 * The icon of an avatar slot.
 * @param slot The slot id.
 * @returns The WebP path.
 */
export const slotArt = (slot: string): string => `/rpg/kit/icons/slot-${slot}.webp`;

/**
 * The Forge view of a catalog piece (the Forge build writes `/rpg/items/<id>.webp`); the item
 * icon falls back to the slot icon while the file is missing.
 * @param itemId The catalog id.
 * @returns The path under the public root.
 */
export const itemArt = (itemId: string): string => `/rpg/items/${itemId}.webp`;
