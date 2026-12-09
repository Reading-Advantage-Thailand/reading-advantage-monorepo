/**
 * The turn simulation holds one enemy against the avatar for the current item. The student types
 * the item word by word. A wrong word attempt moves the enemy one step nearer, a right word of a
 * sentence moves it one step back, and an enemy at the avatar costs one courage point and then
 * resets. The item stays open after a setback. There is no timer and no game over.
 *
 * The input state has three forms (`TypingInputState`): before the start, in a word, and after the
 * victory. The `dispatch` function picks the form first, then handles the command in that form.
 *
 * Event order per command:
 *   start: itemShown, tileTrayShown
 *   right letter or tile, word open: letterEntered
 *   right letter or tile, sentence word done: letterEntered, wordCompleted, tileTrayShown
 *   right letter or tile, item done: letterEntered, wordCompleted, itemSolved, [comboFired],
 *     enemyDefeated, then itemShown + tileTrayShown or victory
 *   wrong letter or tile: attemptFailed, [setback, enemyReset, [rest]], tileTrayShown
 *   backspace: letterRemoved
 *   setMode: modeChanged
 *   a command that the form does not accept: rejected
 *   tick(): no events, always
 */
import { createRng, deepCopy, type Rng, type Simulation } from '@reading-advantage/advantage-play-kit-3d/sim';
import { enemyKindOf, itemsOf, type TypingDuelInput } from './content.js';
import { expectedLettersOf, makeLetterTray } from './input.js';
import {
  TUNING,
  type CurrentItem,
  type Tile,
  type TargetItem,
  type TypingDuelCommand,
  type TypingDuelEvent,
  type TypingDuelState,
  type TypingInputState,
  type TypingMode,
} from './types.js';

// `TUNING` lives in `types.ts` so that `content.ts` and `sim.ts` import each other in no cycle.
export { TUNING } from './types.js';

export interface TypingDuelOptions {
  seed: number;
  /** The mode before the start; the default is `keyboard`. */
  mode?: TypingMode;
}

export type TypingDuelSimulation = Simulation<TypingDuelState, TypingDuelCommand, TypingDuelEvent>;

/** The form of the input state: the victory phase first, then the round not started, then the open word. */
function inputKindOf(state: TypingDuelState): TypingInputState['kind'] {
  if (state.phase === 'victory' || !state.current) return 'afterVictory';
  return state.started ? 'inWord' : 'beforeStart';
}

/** The index of the first token from `from` on that holds a typable letter, or -1. */
const typableTokenFrom = (item: TargetItem, from: number): number =>
  item.tokens.findIndex((token, i) => i >= from && expectedLettersOf(token).length > 0);

const copyTray = (tray: readonly Tile[]): Tile[] => tray.map((t) => ({ ...t }));

/**
 * A min-heap of tray positions. A position holds at most one entry (the `queued` flags), so the
 * heap never holds more entries than its letter has positions. An entry whose tile changed its used
 * flag is stale: it stays until it reaches the top (lazy deletion), and it is valid again if the
 * tile changes back before that.
 */
interface PositionHeap {
  push(position: number): void;
  peek(): number | undefined;
  pop(): void;
}

/** The array must be sorted ascending: a sorted array is already a heap. `queued` marks its positions. */
function createHeap(queued: Uint8Array, sorted: number[]): PositionHeap {
  const a = sorted;
  for (const position of a) queued[position] = 1;
  return {
    push(position) {
      if (queued[position]) return;
      queued[position] = 1;
      let i = a.push(position) - 1;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (a[parent]! <= position) break;
        a[i] = a[parent]!;
        i = parent;
      }
      a[i] = position;
    },
    peek: () => a[0],
    pop() {
      const top = a[0];
      if (top === undefined) return;
      queued[top] = 0;
      const last = a.pop()!;
      if (a.length === 0) return;
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= a.length) break;
        if (child + 1 < a.length && a[child + 1]! < a[child]!) child += 1;
        if (a[child]! >= last) break;
        a[i] = a[child]!;
        i = child;
      }
      a[i] = last;
    },
  };
}

/**
 * The lookups of one tray, so that a command costs no scan of the tray: the position of a tile id,
 * and for each letter the first unused tile and the first used tile in tray order. It is not state.
 */
interface TrayIndex {
  position: Map<string, number>;
  free: Map<string, PositionHeap>;
  taken: Map<string, PositionHeap>;
  /** Which positions sit in a `free` heap and in a `taken` heap (one entry for each position). */
  freeQueued: Uint8Array;
  takenQueued: Uint8Array;
  /** The positions of the used tiles, so that a reset costs the used tiles only. */
  used: Set<number>;
}

function indexTray(tray: readonly Tile[]): TrayIndex {
  const position = new Map<string, number>();
  const positions = new Map<string, number[]>();
  tray.forEach((tile, i) => {
    position.set(tile.id, i);
    const list = positions.get(tile.letter);
    if (list) list.push(i);
    else positions.set(tile.letter, [i]);
  });
  const freeQueued = new Uint8Array(tray.length);
  const free = new Map<string, PositionHeap>();
  for (const [letter, list] of positions) free.set(letter, createHeap(freeQueued, list));
  return { position, free, taken: new Map(), freeQueued, takenQueued: new Uint8Array(tray.length), used: new Set() };
}

const heapOf = (heaps: Map<string, PositionHeap>, queued: Uint8Array, letter: string): PositionHeap => {
  let heap = heaps.get(letter);
  if (!heap) {
    heap = createHeap(queued, []);
    heaps.set(letter, heap);
  }
  return heap;
};

/** The first position on the heap whose tile has the wanted used flag; stale entries go. */
function firstWith(heap: PositionHeap | undefined, tray: readonly Tile[], used: boolean): number | undefined {
  if (!heap) return undefined;
  for (let position = heap.peek(); position !== undefined; position = heap.peek()) {
    if (tray[position]!.used === used) return position;
    heap.pop();
  }
  return undefined;
}

/** The name of a command for a `rejected` event; a payload outside the contract gets a plain name. */
const commandName = (command: unknown): string => {
  const type = (command as { type?: unknown } | null | undefined)?.type;
  return typeof type === 'string' ? type : 'unknown';
};

export function createTypingDuel(input: TypingDuelInput, options: TypingDuelOptions): TypingDuelSimulation {
  const rng: Rng = createRng(options.seed);
  const items = itemsOf(input);

  const state: TypingDuelState = {
    phase: items.length > 0 ? 'playing' : 'victory',
    started: false,
    items,
    itemIndex: 0,
    current: null,
    mode: options.mode === 'touch' ? 'touch' : 'keyboard',
    records: [],
    enemyKind: enemyKindOf(0),
    enemyDistance: TUNING.enemyStartDistance,
    courage: TUNING.courageStart,
    maxCourage: TUNING.courageMax,
    streak: 0,
    bestStreak: 0,
    score: 0,
    comboFiredCount: 0,
  };

  /** The lookups of the tray of `state.current`; they change with it. */
  let index: TrayIndex = indexTray([]);

  /** The current item of a playing state; the forms of the machine guarantee it. */
  const itemOf = (): TargetItem => state.items[state.itemIndex]!;

  const openToken = (item: TargetItem, tokenIndex: number): CurrentItem => {
    const expectedLetters = expectedLettersOf(item.tokens[tokenIndex]!);
    const current: CurrentItem = {
      itemId: item.id,
      kind: item.kind,
      tokenIndex,
      tokenCount: item.tokens.length,
      tokenText: item.tokens[tokenIndex]!,
      expectedLetters,
      prefix: '',
      tray: makeLetterTray(expectedLetters, rng),
    };
    index = indexTray(current.tray);
    return current;
  };

  const consume = (current: CurrentItem, position: number): void => {
    const tile = current.tray[position]!;
    tile.used = true;
    index.used.add(position);
    heapOf(index.taken, index.takenQueued, tile.letter).push(position);
  };

  const free = (current: CurrentItem, position: number): void => {
    const tile = current.tray[position]!;
    tile.used = false;
    index.used.delete(position);
    heapOf(index.free, index.freeQueued, tile.letter).push(position);
  };

  // Prepare the first item before the start, so that a caller can read it.
  if (items.length > 0) state.current = openToken(items[0]!, typableTokenFrom(items[0]!, 0));

  const trayShown = (current: CurrentItem): TypingDuelEvent => ({
    type: 'tileTrayShown',
    tokenIndex: current.tokenIndex,
    tray: copyTray(current.tray),
  });

  const itemShown = (): TypingDuelEvent => {
    const item = itemOf();
    return {
      type: 'itemShown',
      itemIndex: state.itemIndex,
      itemId: item.id,
      kind: item.kind,
      label: item.label,
      translation: item.translation,
      tokenCount: item.tokens.length,
    };
  };

  const reject = (command: unknown): TypingDuelEvent[] => [{ type: 'rejected', command: commandName(command) }];

  const recordItemStart = (): void => {
    state.records.push({ itemId: itemOf().id, cueKind: 'fallback', mode: state.mode });
  };

  // ------------------------------------------------------------ the form `beforeStart`

  const start = (): TypingDuelEvent[] => {
    state.started = true;
    recordItemStart();
    return [itemShown(), trayShown(state.current!)];
  };

  // ------------------------------------------------------------ the form `inWord`

  /** The enemy is defeated: the next item starts, or the run ends in victory. */
  const solveItem = (events: TypingDuelEvent[]): void => {
    const item = itemOf();
    item.solved = true;
    item.correctFirstTry = item.wrongAttempts === 0 && item.attempts > 0;
    state.score += TUNING.scorePerItem + (item.correctFirstTry ? TUNING.scoreFirstTryBonus : 0);
    state.streak = item.correctFirstTry ? state.streak + 1 : 0;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    events.push({
      type: 'itemSolved',
      itemId: item.id,
      attempts: item.attempts,
      correctFirstTry: item.correctFirstTry,
      score: state.score,
      streak: state.streak,
    });
    if (item.correctFirstTry && state.streak % TUNING.comboStreak === 0) {
      state.comboFiredCount += 1;
      events.push({ type: 'comboFired', streak: state.streak });
    }
    events.push({ type: 'enemyDefeated', enemyId: `e-${state.itemIndex}-${state.enemyKind}`, kind: state.enemyKind, itemId: item.id });

    if (state.itemIndex + 1 >= state.items.length) {
      state.phase = 'victory';
      state.current = null;
      events.push({ type: 'victory' });
      return;
    }
    state.itemIndex += 1;
    const next = itemOf();
    state.enemyKind = enemyKindOf(state.itemIndex);
    state.enemyDistance = TUNING.enemyStartDistance;
    state.current = openToken(next, typableTokenFrom(next, 0));
    recordItemStart();
    events.push(itemShown(), trayShown(state.current));
  };

  /** A right letter, from the keyboard (`position` is the first unused tile) or from a tap. */
  const enter = (current: CurrentItem, position: number | undefined): TypingDuelEvent[] => {
    const letter = current.expectedLetters[current.prefix.length]!;
    if (position !== undefined) consume(current, position);
    current.prefix += letter;
    const events: TypingDuelEvent[] = [
      { type: 'letterEntered', letter, prefix: current.prefix, tileId: position === undefined ? null : current.tray[position]!.id },
    ];
    if (current.prefix.length < current.expectedLetters.length) return events;

    const item = itemOf();
    item.attempts += 1;
    const nextToken = typableTokenFrom(item, current.tokenIndex + 1);
    if (nextToken < 0) {
      events.push({ type: 'wordCompleted', tokenIndex: current.tokenIndex, attempts: item.attempts, enemyDistance: state.enemyDistance });
      solveItem(events);
      return events;
    }
    state.enemyDistance = Math.min(TUNING.enemyStartDistance, state.enemyDistance + 1);
    events.push({ type: 'wordCompleted', tokenIndex: current.tokenIndex, attempts: item.attempts, enemyDistance: state.enemyDistance });
    state.current = openToken(item, nextToken);
    events.push(trayShown(state.current));
    return events;
  };

  /** A wrong letter or tile: the attempt ends, the prefix clears, and the tray resets in order. */
  const fail = (current: CurrentItem, entered: string): TypingDuelEvent[] => {
    const item = itemOf();
    item.attempts += 1;
    item.wrongAttempts += 1;
    const courageBefore = state.courage;
    state.enemyDistance -= 1;
    const events: TypingDuelEvent[] = [
      {
        type: 'attemptFailed',
        entered,
        expected: current.expectedLetters[current.prefix.length]!,
        attempts: item.attempts,
        enemyDistance: state.enemyDistance,
        courage: courageBefore,
      },
    ];
    if (state.enemyDistance <= 0) {
      state.courage -= 1;
      state.enemyDistance = TUNING.enemyStartDistance;
      events.push({ type: 'setback', courage: state.courage }, { type: 'enemyReset', distance: state.enemyDistance });
      if (state.courage <= 0) {
        state.courage = TUNING.courageRest;
        events.push({ type: 'rest', courage: state.courage });
      }
    }
    current.prefix = '';
    for (const position of [...index.used]) free(current, position);
    events.push(trayShown(current));
    return events;
  };

  const inWord = (command: TypingDuelCommand): TypingDuelEvent[] => {
    const current = state.current!;
    const expected = current.expectedLetters[current.prefix.length]!;
    switch (command.type) {
      case 'letter': {
        const letter = command.letter;
        if (typeof letter !== 'string' || !/^[a-z]$/.test(letter)) return reject(command);
        if (letter !== expected) return fail(current, letter);
        return enter(current, firstWith(index.free.get(letter), current.tray, false));
      }
      case 'tile': {
        const position = index.position.get(command.tileId);
        if (position === undefined || current.tray[position]!.used) return reject(command);
        const letter = current.tray[position]!.letter;
        return letter === expected ? enter(current, position) : fail(current, letter);
      }
      case 'backspace': {
        if (current.prefix.length === 0) return reject(command);
        const letter = current.expectedLetters[current.prefix.length - 1]!;
        current.prefix = current.prefix.slice(0, -1);
        const freed = firstWith(index.taken.get(letter), current.tray, true);
        if (freed !== undefined) free(current, freed);
        return [{ type: 'letterRemoved', prefix: current.prefix }];
      }
      case 'setMode': {
        const mode = command.mode;
        if ((mode !== 'keyboard' && mode !== 'touch') || mode === state.mode) return reject(command);
        state.mode = mode;
        return [{ type: 'modeChanged', mode }];
      }
      default:
        return reject(command);
    }
  };

  return {
    get state() {
      return state;
    },
    dispatch(command) {
      if (typeof command !== 'object' || command === null) return reject(command);
      switch (inputKindOf(state)) {
        case 'beforeStart':
          return commandName(command) === 'start' ? start() : reject(command);
        case 'inWord':
          return inWord(command);
        case 'afterVictory':
          return reject(command);
      }
    },
    tick: () => [],
    snapshot: () => deepCopy(state),
  };
}
