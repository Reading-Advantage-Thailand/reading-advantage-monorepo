/**
 * Typing Duel rules core: state, commands, and events (design: docs/game-typing-duel.md).
 * The view reads the state after every call and animates the events in order; every event
 * carries ids and plain values, never object references.
 */

/** The enemies of the duel; the enemy kind cycles with the item index. */
export const ENEMY_KINDS = ['skeleton', 'goblin-warrior', 'slime'] as const;

export type EnemyKind = (typeof ENEMY_KINDS)[number];

export type TypingMode = 'keyboard' | 'touch';

/** Stage 1 has one cue: the saved text fields of the item. */
export type CueKind = 'fallback';

/** Every tuning number of the game. */
export const TUNING = {
  /** The most words and sentences of a round. */
  wordLimit: 10,
  sentenceLimit: 8,
  /** Steps between a new enemy and the avatar. */
  enemyStartDistance: 6,
  hitsPerEnemy: 1,
  /** A cosmetic combo fires at each multiple of this streak. */
  comboStreak: 3,
  courageStart: 5,
  courageMax: 5,
  /** The courage after a rest at courage 0. */
  courageRest: 3,
  scorePerItem: 10,
  scoreFirstTryBonus: 5,
} as const;

/** One item of the round: a saved word, or a saved sentence typed word by word. */
export interface TargetItem {
  /** The input id (the evidence `itemId`). */
  id: string;
  kind: 'word' | 'sentence';
  /** The `term` of a word, or the `text` of a sentence. */
  label: string;
  /** One token for a word, the sentence words for a sentence. */
  tokens: string[];
  translation: string;
  definition?: string;
  /** Word attempts: right and wrong. */
  attempts: number;
  wrongAttempts: number;
  /** True when the item was solved with no wrong word attempt. */
  correctFirstTry: boolean;
  solved: boolean;
}

/** One letter tile of the tray. */
export interface Tile {
  id: string;
  letter: string;
  used: boolean;
}

/** The token that the student types now. */
export interface CurrentItem {
  itemId: string;
  kind: 'word' | 'sentence';
  tokenIndex: number;
  tokenCount: number;
  tokenText: string;
  expectedLetters: string[];
  prefix: string;
  tray: Tile[];
}

/** The game-local record of an item: the cue and the mode at the item start. The evidence never reads it. */
export interface TypingItemRecord {
  itemId: string;
  cueKind: CueKind;
  mode: TypingMode;
}

/** The input phase of the sim. It adds no state field. */
export type TypingInputState =
  | { kind: 'beforeStart' }
  | { kind: 'inWord'; tokenIndex: number; prefix: string; usedTileIds: string[]; attempts: number }
  | { kind: 'afterVictory' };

export interface TypingDuelState {
  phase: 'playing' | 'victory';
  /** After the `start` command. */
  started: boolean;
  /** Every item of the round, in round order. */
  items: TargetItem[];
  itemIndex: number;
  /** The token in play; null once the run is won. */
  current: CurrentItem | null;
  mode: TypingMode;
  records: TypingItemRecord[];
  enemyKind: EnemyKind;
  /** Steps between the enemy and the avatar, 1 to the start distance while playing. */
  enemyDistance: number;
  courage: number;
  maxCourage: number;
  /** Items solved with no wrong attempt in a row. */
  streak: number;
  bestStreak: number;
  score: number;
  comboFiredCount: number;
}

// ---------------------------------------------------------------- commands

export type TypingDuelCommand =
  /** Once, when the stage is ready. */
  | { type: 'start' }
  /** One lowercase letter `a` to `z`, from `classifyKey`. */
  | { type: 'letter'; letter: string }
  /** Tap one tile of the tray. */
  | { type: 'tile'; tileId: string }
  | { type: 'backspace' }
  | { type: 'setMode'; mode: TypingMode };

// ---------------------------------------------------------------- events

export type TypingDuelEvent =
  | { type: 'itemShown'; itemIndex: number; itemId: string; kind: 'word' | 'sentence'; label: string; translation: string; tokenCount: number }
  | { type: 'tileTrayShown'; tokenIndex: number; tray: Tile[] }
  /** `tileId` is the consumed tile, or null when no unused tile holds the letter. */
  | { type: 'letterEntered'; letter: string; prefix: string; tileId: string | null }
  | { type: 'letterRemoved'; prefix: string }
  | { type: 'wordCompleted'; tokenIndex: number; attempts: number; enemyDistance: number }
  | { type: 'attemptFailed'; entered: string; expected: string; attempts: number; enemyDistance: number; courage: number }
  | { type: 'setback'; courage: number }
  | { type: 'enemyReset'; distance: number }
  | { type: 'rest'; courage: number }
  | { type: 'itemSolved'; itemId: string; attempts: number; correctFirstTry: boolean; score: number; streak: number }
  /** Cosmetic only. */
  | { type: 'comboFired'; streak: number }
  | { type: 'enemyDefeated'; enemyId: string; kind: EnemyKind; itemId: string }
  | { type: 'modeChanged'; mode: TypingMode }
  | { type: 'rejected'; command: string }
  | { type: 'victory' };

export type TypingDuelEventType = TypingDuelEvent['type'];

/** Every event type the core emits; there is no game over. */
export const TYPING_DUEL_EVENT_TYPES: readonly TypingDuelEventType[] = [
  'itemShown',
  'tileTrayShown',
  'letterEntered',
  'letterRemoved',
  'wordCompleted',
  'attemptFailed',
  'setback',
  'enemyReset',
  'rest',
  'itemSolved',
  'comboFired',
  'enemyDefeated',
  'modeChanged',
  'rejected',
  'victory',
];
