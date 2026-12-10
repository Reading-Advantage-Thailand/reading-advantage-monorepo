/**
 * The pure input module of Typing Duel: the key classes, the expected letters of a token, the
 * letter tray, and the mode after a key. It holds every input rule except the listener wiring.
 * The `event.code` of a key never decides anything.
 */
import type { Rng } from '@reading-advantage/advantage-play-kit-3d/sim';
import type { Tile, TypingMode } from './types.js';

export const DISTRACTOR_COUNT = 3;
export const TILE_ROW_MAX = 8;

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

export interface KeyEventLike {
  key: string;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** True when the event came from an input, a textarea, a select, or an editable element. */
  targetEditable?: boolean;
}

export type KeyClass =
  | { kind: 'letter'; letter: string }
  | { kind: 'backspace' }
  | { kind: 'nonLatin' }
  | { kind: 'ignore' };

const LATIN_KEY = /^[a-zA-Z]$/;

/** The class of one key event: a flag, then Backspace, then the length of the key. */
export function classifyKey(event: KeyEventLike): KeyClass {
  if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.targetEditable) {
    return { kind: 'ignore' };
  }
  const key = event.key;
  if (typeof key !== 'string') return { kind: 'ignore' };
  if (key === 'Backspace') return { kind: 'backspace' };
  if (key.length !== 1 || key === ' ') return { kind: 'ignore' };
  if (LATIN_KEY.test(key)) return { kind: 'letter', letter: key.toLowerCase() };
  return { kind: 'nonLatin' };
}

/** The lowercase `a` to `z` characters of a token, in order. */
export function expectedLettersOf(token: string): string[] {
  return token.match(/[a-z]/g) ?? [];
}

/**
 * The tray of one token: one tile for each expected letter, plus up to `DISTRACTOR_COUNT` distinct
 * letters outside the expected set, shuffled with the seeded RNG. Tile ids follow the tray order.
 */
export function makeLetterTray(expected: readonly string[], rng: Rng): Tile[] {
  const inWord = new Set(expected);
  const outside = ALPHABET.filter((letter) => !inWord.has(letter));
  const distractors = rng.sample(outside, Math.min(DISTRACTOR_COUNT, outside.length));
  return rng.shuffle([...expected, ...distractors]).map((letter, i) => ({ id: `t-${i}`, letter, used: false }));
}

/** The rows of a tray that wraps at `TILE_ROW_MAX` tiles. */
export function trayRows(tileCount: number): number {
  return tileCount <= 0 ? 0 : Math.ceil(tileCount / TILE_ROW_MAX);
}

/** A letter or Backspace key switches touch to keyboard; every other class keeps the mode. */
export function modeAfterKey(mode: TypingMode, classification: KeyClass): TypingMode {
  return classification.kind === 'letter' || classification.kind === 'backspace' ? 'keyboard' : mode;
}

/** A letter that differs from `expected` (the QC and the test helpers use it). */
export function wrongLetterFor(expected: string): string {
  return expected === 'z' ? 'q' : 'z';
}
