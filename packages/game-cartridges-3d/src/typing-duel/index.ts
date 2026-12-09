/** The Typing Duel cartridge: what the host loads (lazily) to play the game, in 3D or in 2D. */
import type { Cartridge } from '@reading-advantage/advantage-play-kit-3d/factory';
import { briefing, modeSwitch } from './briefing.js';
import { manifest } from './manifest.js';
import strings from './strings.en.js';
import { createGame } from './view/game.js';
import { createGameConfig } from './view2d/game.js';

/**
 * A phone on its side (landscape under 380 CSS px high) shows the kit turn cover, as Rune Match does.
 * At 844 x 390 the height is 390 px, so no cover shows and the tile tray fits the width. The 2D view
 * uses the same 380 CSS px line in `view2d/turn-cover.ts`.
 */
export const cartridge: Cartridge = {
  manifest,
  strings,
  briefing,
  createGame,
  createGameConfig,
  turnCoverBelow: 380,
  modeSwitch,
};
