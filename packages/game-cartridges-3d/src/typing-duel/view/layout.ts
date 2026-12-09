/**
 * One layout spec for Typing Duel, shared by the three.js view and the Phaser view.
 *
 * This module is pure geometry. It reads no DOM and starts no game loop. Both renderers give it the
 * viewport and the tile count of the current word, and use the three returned rectangles: the top
 * panel (the cue text), the scene between the panel and the tray, and the letter tile tray at the
 * bottom. Tiles keep a minimum size of 40 CSS px (orchestrator decision 2026-12-07).
 */
import { TILE_ROW_MAX } from '../core/index.js';

/** A landscape viewport shorter than this shows the kit turn cover instead of play. */
export const TURN_COVER_BELOW_CSS_PX = 380;

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface TrayLayout {
  tray: Rect;
  panel: Rect;
  scene: Rect;
  tilePx: number;
  gapPx: number;
  paddingPx: number;
  perRow: number;
  rows: number;
}

/** The tray width at which tiles grow from the 40 CSS px minimum to 44 CSS px. */
const WIDE_TRAY_PX = 436;
const MIN_TILE_PX = 40;
const MIN_GAP_PX = 6;
const WIDE_TILE_PX = 44;
const WIDE_GAP_PX = 8;
const PADDING_PX = 14;
/** The share of the viewport height that the cue panel takes in portrait and in landscape. */
const PANEL_SHARE_PORTRAIT = 0.2;
const PANEL_SHARE_LANDSCAPE = 0.27;
/** In portrait the tray top stays at this share of the height or lower. */
const PORTRAIT_TRAY_TOP = 0.55;
/** In landscape the scene keeps this share of the height or more. */
const LANDSCAPE_SCENE_SHARE = 0.4;

const finite = (value: number): number => (Number.isFinite(value) ? Math.max(0, value) : 0);

/**
 * The panel, scene, and tray rectangles for a viewport and the tile count of the current word.
 * A row holds at most `TILE_ROW_MAX` tiles, and fewer on a narrow screen: the row count follows the
 * computed `perRow`, so the tray height fits the wrapped grid. A long tray stops at its share of the height and the
 * HUD scrolls it, so the three rectangles never overlap and never leave the viewport.
 */
export function tileTrayLayout(widthCssPx: number, heightCssPx: number, tileCount: number): TrayLayout {
  const width = finite(widthCssPx);
  const height = finite(heightCssPx);
  const count = Math.floor(finite(tileCount));
  const wide = width >= WIDE_TRAY_PX;
  const tilePx = wide ? WIDE_TILE_PX : MIN_TILE_PX;
  const gapPx = wide ? WIDE_GAP_PX : MIN_GAP_PX;
  const paddingPx = PADDING_PX;
  const fit = Math.floor((width - 2 * paddingPx + gapPx) / (tilePx + gapPx));
  const perRow = Math.max(1, Math.min(TILE_ROW_MAX, fit));
  const rows = count <= 0 ? 0 : Math.ceil(count / perRow);

  const trayWidth = Math.min(width, perRow * tilePx + (perRow - 1) * gapPx + 2 * paddingPx);
  const needed = Math.max(1, rows) * tilePx + Math.max(0, rows - 1) * gapPx + 2 * paddingPx;
  const portrait = width <= height;
  const panelHeight = Math.round(height * (portrait ? PANEL_SHARE_PORTRAIT : PANEL_SHARE_LANDSCAPE));
  const trayMax = portrait
    ? height * (1 - PORTRAIT_TRAY_TOP)
    : Math.max(0, height * (1 - LANDSCAPE_SCENE_SHARE) - panelHeight);
  const trayHeight = Math.min(needed, trayMax);

  const trayLeft = (width - trayWidth) / 2;
  const trayTop = height - trayHeight;
  return {
    tray: { left: trayLeft, top: trayTop, right: trayLeft + trayWidth, bottom: height },
    panel: { left: 0, top: 0, right: width, bottom: panelHeight },
    scene: { left: 0, top: panelHeight, right: width, bottom: trayTop },
    tilePx,
    gapPx,
    paddingPx,
    perRow,
    rows,
  };
}
