/**
 * Shared helpers of the Typing Duel core tests (test strategy Part B, sections 18 and 20).
 * Production modules load through the guarded dynamic imports of loadCore and loadBot, so a missing
 * module fails each row with TD-MODULE-MISSING and never crashes a file at collection.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';
import { parsePracticeInput, type PracticeInput } from '@reading-advantage/advantage-play-kit-3d/contracts';
import type { StoryGameEvidence } from '@reading-advantage/advantage-play-kit-3d/contracts';
import type { GameResults } from '@reading-advantage/advantage-play-kit-3d/contracts';
import type { Rng } from '@reading-advantage/advantage-play-kit-3d/sim';

// ---------------------------------------------------------------- structural types of the spec

export type TypingMode = 'keyboard' | 'touch';
export type EnemyKind = 'skeleton' | 'goblin-warrior' | 'slime';

export interface Tile {
  id: string;
  letter: string;
  used: boolean;
}

export interface TargetItem {
  id: string;
  kind: 'word' | 'sentence';
  label: string;
  tokens: string[];
  translation: string;
  definition?: string;
  attempts: number;
  wrongAttempts: number;
  correctFirstTry: boolean;
  solved: boolean;
}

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

export interface TypingItemRecord {
  itemId: string;
  cueKind: 'fallback';
  mode: TypingMode;
}

export interface TypingState {
  phase: 'playing' | 'victory';
  started: boolean;
  items: TargetItem[];
  itemIndex: number;
  current: CurrentItem | null;
  mode: TypingMode;
  records: TypingItemRecord[];
  enemyKind: EnemyKind;
  enemyDistance: number;
  courage: number;
  maxCourage: number;
  streak: number;
  bestStreak: number;
  score: number;
  comboFiredCount: number;
}

export type TypingCommand =
  | { type: 'start' }
  | { type: 'letter'; letter: string }
  | { type: 'tile'; tileId: string }
  | { type: 'backspace' }
  | { type: 'setMode'; mode: TypingMode };

export type TypingEvent =
  | { type: 'itemShown'; itemIndex: number; itemId: string; kind: 'word' | 'sentence'; label: string; translation: string; tokenCount: number }
  | { type: 'tileTrayShown'; tokenIndex: number; tray: Tile[] }
  | { type: 'letterEntered'; letter: string; prefix: string; tileId: string | null }
  | { type: 'letterRemoved'; prefix: string }
  | { type: 'wordCompleted'; tokenIndex: number; attempts: number; enemyDistance: number }
  | { type: 'attemptFailed'; entered: string; expected: string; attempts: number; enemyDistance: number; courage: number }
  | { type: 'setback'; courage: number }
  | { type: 'enemyReset'; distance: number }
  | { type: 'rest'; courage: number }
  | { type: 'itemSolved'; itemId: string; attempts: number; correctFirstTry: boolean; score: number; streak: number }
  | { type: 'comboFired'; streak: number }
  | { type: 'enemyDefeated'; enemyId: string; kind: EnemyKind; itemId: string }
  | { type: 'modeChanged'; mode: TypingMode }
  | { type: 'rejected'; command: string }
  | { type: 'victory' };

export interface TypingSim {
  readonly state: TypingState;
  dispatch(command: TypingCommand): TypingEvent[];
  tick(): TypingEvent[];
  snapshot(): TypingState;
}

export interface KeyEventLike {
  key: string;
  code?: string;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  targetEditable?: boolean;
}

export type KeyClass =
  | { kind: 'letter'; letter: string }
  | { kind: 'backspace' }
  | { kind: 'nonLatin' }
  | { kind: 'ignore' };

export interface Tuning {
  wordLimit: number;
  sentenceLimit: number;
  enemyStartDistance: number;
  hitsPerEnemy: number;
  comboStreak: number;
  courageStart: number;
  courageMax: number;
  courageRest: number;
  scorePerItem: number;
  scoreFirstTryBonus: number;
}

export interface EvidenceStory {
  id: string;
  level: StoryGameEvidence['level'];
}

export interface CoreModule {
  itemsOf(input: PracticeInput): TargetItem[];
  isTypableText(text: string): boolean;
  enemyKindOf(itemIndex: number): EnemyKind;
  DISTRACTOR_COUNT: number;
  TILE_ROW_MAX: number;
  classifyKey(event: KeyEventLike): KeyClass;
  expectedLettersOf(token: string): string[];
  makeLetterTray(expected: readonly string[], rng: Rng): Tile[];
  trayRows(tileCount: number): number;
  modeAfterKey(mode: TypingMode, classification: KeyClass): TypingMode;
  wrongLetterFor(expected: string): string;
  TUNING: Tuning;
  createTypingDuel(input: PracticeInput, options: { seed: number; mode?: TypingMode }): TypingSim;
  TYPING_DUEL_GAME_ID: string;
  evidenceItemsOf(state: TypingState): StoryGameEvidence['items'];
  evidenceOf(state: TypingState, story: EvidenceStory, seed: number, durationMs: number): StoryGameEvidence;
  scoreOf(state: TypingState): number;
  resultsOf(
    state: TypingState,
    story: EvidenceStory,
    seed: number,
    durationMs: number,
  ): { evidence: StoryGameEvidence; results: GameResults; outcome: string };
  recordsOf(state: TypingState): TypingItemRecord[];
  ENEMY_KINDS: readonly EnemyKind[];
  TYPING_DUEL_EVENT_TYPES: readonly string[];
}

export interface BotModule {
  nextCommand(state: TypingState): TypingCommand | null;
}

// ---------------------------------------------------------------- guarded module loads

const CORE_PATH = 'src/typing-duel/core/index.ts';
const BOT_PATH = 'src/typing-duel/qc/bot.ts';

export async function loadCore(): Promise<CoreModule> {
  if (!existsSync(join(process.cwd(), CORE_PATH))) {
    expect.fail(`TD-MODULE-MISSING: ${CORE_PATH}`);
  }
  // Guarded import of the module under test; the existsSync check above keeps a missing module from
  // crashing the file at collection.
  // @ts-ignore the module does not exist in the Red state
  const mod: unknown = await import('../../src/typing-duel/core/index.js');
  return mod as CoreModule;
}

export async function loadBot(): Promise<BotModule> {
  if (!existsSync(join(process.cwd(), BOT_PATH))) {
    expect.fail(`TD-MODULE-MISSING: ${BOT_PATH}`);
  }
  // @ts-ignore the module does not exist in the Red state
  const mod: unknown = await import('../../src/typing-duel/qc/bot.js');
  return mod as BotModule;
}

// ---------------------------------------------------------------- fixtures

export interface WordSpec {
  id: string;
  term: string;
  translation: string;
  definition?: string;
}

export interface SentenceSpec {
  id: string;
  text: string;
  words: string[];
  translation?: string;
}

export function practiceWith(words: readonly WordSpec[], sentences: readonly SentenceSpec[]): PracticeInput {
  return {
    schemaVersion: 1,
    id: 'saved',
    level: 'A0',
    vocabulary: words.map((w) =>
      w.definition === undefined
        ? { id: w.id, term: w.term, translation: w.translation }
        : { id: w.id, term: w.term, translation: w.translation, definition: w.definition },
    ),
    sentences: sentences.map((s) =>
      s.translation === undefined
        ? { id: s.id, text: s.text, words: [...s.words] }
        : { id: s.id, text: s.text, words: [...s.words], translation: s.translation },
    ),
  };
}

export const FIXTURE: PracticeInput = parsePracticeInput(
  practiceWith(
    [
      { id: 'w-brave', term: 'brave', translation: 'courageous' },
      { id: 'w-puppy', term: 'puppy', translation: 'young dog' },
      { id: 'w-school', term: 'school', translation: 'place for learning' },
      { id: 'w-garden', term: 'garden', translation: 'place for plants' },
    ],
    [{ id: 's-pip', text: 'Pip is brave.', words: ['Pip', 'is', 'brave.'] }],
  ),
);

const WORD_POOL = ['brave', 'puppy', 'school', 'garden', 'puppy', 'school', 'garden', 'brave', 'puppy', 'school', 'garden', 'brave'];

export function wordList(n: number): WordSpec[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `w-${i}`,
    term: WORD_POOL[i % WORD_POOL.length]!,
    translation: `word ${i}`,
  }));
}

const SENTENCE_POOL: { text: string; words: string[] }[] = [
  { text: 'Pip is brave.', words: ['Pip', 'is', 'brave.'] },
  { text: 'Mia is happy.', words: ['Mia', 'is', 'happy.'] },
  { text: 'Sam runs fast now.', words: ['Sam', 'runs', 'fast', 'now.'] },
];

export function sentenceList(n: number): SentenceSpec[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `s-${i}`,
    text: SENTENCE_POOL[i % SENTENCE_POOL.length]!.text,
    words: [...SENTENCE_POOL[i % SENTENCE_POOL.length]!.words],
  }));
}

export const SPEC_TUNING: Tuning = {
  wordLimit: 10,
  sentenceLimit: 8,
  enemyStartDistance: 6,
  hitsPerEnemy: 1,
  comboStreak: 3,
  courageStart: 5,
  courageMax: 5,
  courageRest: 3,
  scorePerItem: 10,
  scoreFirstTryBonus: 5,
};

// ---------------------------------------------------------------- event helpers

export const ofType = <T extends TypingEvent['type']>(events: readonly TypingEvent[], type: T) =>
  events.filter((e): e is Extract<TypingEvent, { type: T }> => e.type === type);

export const types = (events: readonly TypingEvent[]) => events.map((e) => e.type);

// ---------------------------------------------------------------- typing helpers

function nextLetter(sim: TypingSim): string {
  const cur = sim.state.current;
  if (!cur) throw new Error('no current item');
  const letter = cur.expectedLetters[cur.prefix.length];
  if (letter === undefined) throw new Error('no next expected letter');
  return letter;
}

export function typeRight(sim: TypingSim): TypingEvent[] {
  return sim.dispatch({ type: 'letter', letter: nextLetter(sim) });
}

export async function typeWrong(sim: TypingSim): Promise<TypingEvent[]> {
  const core = await loadCore();
  return sim.dispatch({ type: 'letter', letter: core.wrongLetterFor(nextLetter(sim)) });
}

export function tapRight(sim: TypingSim): TypingEvent[] {
  const letter = nextLetter(sim);
  const tile = sim.state.current?.tray.find((t) => !t.used && t.letter === letter);
  if (!tile) throw new Error(`no unused tile with letter ${letter}`);
  return sim.dispatch({ type: 'tile', tileId: tile.id });
}

export function tapDistractor(sim: TypingSim): TypingEvent[] {
  const cur = sim.state.current;
  if (!cur) throw new Error('no current item');
  const inWord = new Set(cur.expectedLetters);
  const tile = cur.tray.find((t) => !t.used && !inWord.has(t.letter));
  if (!tile) throw new Error('no distractor tile');
  return sim.dispatch({ type: 'tile', tileId: tile.id });
}

export function tapOtherPosition(sim: TypingSim): TypingEvent[] {
  const cur = sim.state.current;
  if (!cur) throw new Error('no current item');
  const expected = nextLetter(sim);
  const inWord = new Set(cur.expectedLetters);
  const tile = cur.tray.find((t) => !t.used && t.letter !== expected && inWord.has(t.letter));
  if (!tile) throw new Error('no in-word tile at another position');
  return sim.dispatch({ type: 'tile', tileId: tile.id });
}

export async function playBotToEnd(sim: TypingSim): Promise<TypingEvent[]> {
  const bot = await loadBot();
  const events: TypingEvent[] = [];
  for (let step = 0; sim.state.phase !== 'victory'; step++) {
    if (step >= 2000) throw new Error('the bot run did not end in 2000 steps');
    const command = bot.nextCommand(sim.state);
    if (!command) throw new Error(`the bot found no command at step ${step}`);
    events.push(...sim.dispatch(command));
    await expectInvariants(sim);
  }
  return events;
}

// ---------------------------------------------------------------- state invariants

export async function expectInvariants(sim: TypingSim): Promise<void> {
  const core = await loadCore();
  const s = sim.state;
  const tuning = core.TUNING;
  expect(s.phase === 'playing', 'phase is playing exactly when current is not null').toBe(s.current !== null);
  if (s.phase === 'playing') {
    expect(s.enemyDistance, 'enemy distance shows no 0 while playing').toBeGreaterThanOrEqual(1);
    expect(s.enemyDistance, 'enemy distance never passes its start place').toBeLessThanOrEqual(tuning.enemyStartDistance);
  }
  expect(s.courage, 'courage shows no 0').toBeGreaterThanOrEqual(1);
  expect(s.courage, 'courage never passes its maximum').toBeLessThanOrEqual(tuning.courageMax);
  const cur = s.current;
  if (cur) {
    expect(cur.prefix, 'the prefix is the first letters of the expected letters').toBe(
      cur.expectedLetters.slice(0, cur.prefix.length).join(''),
    );
    const used = cur.tray.filter((t) => t.used);
    expect(used.length, 'the used tile count equals the prefix length').toBe(cur.prefix.length);
    expect(
      used.map((t) => t.letter).sort(),
      'the used tiles hold the prefix letters',
    ).toEqual([...cur.prefix].sort());
  }
  const solved = s.items.filter((i) => i.solved).length;
  const firstTry = s.items.filter((i) => i.correctFirstTry).length;
  expect(s.score, 'the score holds item points and first-try bonuses only').toBe(
    tuning.scorePerItem * solved + tuning.scoreFirstTryBonus * firstTry,
  );
}
