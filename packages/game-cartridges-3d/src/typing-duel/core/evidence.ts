/**
 * Evidence and results of a Typing Duel run: one item per round item with at least one word
 * attempt, in round order. `attempts` counts word attempts, `correctFirstTry` means no wrong word
 * attempt, and `score` holds the item points and the first-try bonuses. Cue kind and mode stay in
 * the game-local records.
 */
import {
  practiceOf,
  toGameResults,
  toOutcome,
  type GameResults,
  type StoryGameEvidence,
  type StoryGameEvidenceItem,
  type StoryGameOutcome,
} from '@reading-advantage/advantage-play-kit-3d/contracts';
import type { TypingDuelState, TypingItemRecord } from './types.js';

export type { TypingItemRecord } from './types.js';

export const TYPING_DUEL_GAME_ID = 'typing-duel';

/** What the evidence needs from the saved input. */
export type EvidenceStory = { id: string; level: StoryGameEvidence['level'] };

/** One evidence item per round item with at least one word attempt. */
export function evidenceItemsOf(state: TypingDuelState): StoryGameEvidenceItem[] {
  return state.items
    .filter((item) => item.attempts > 0)
    .map((item) => ({
      itemId: item.id,
      itemKind: item.kind,
      label: item.label,
      attempts: item.attempts,
      correctFirstTry: item.correctFirstTry,
      solved: item.solved,
    }));
}

export function evidenceOf(state: TypingDuelState, story: EvidenceStory, seed: number, durationMs: number): StoryGameEvidence {
  const items = evidenceItemsOf(state);
  return {
    schemaVersion: 1,
    kind: 'story-game',
    gameId: TYPING_DUEL_GAME_ID,
    inputId: story.id,
    level: story.level,
    seed,
    durationMs: Math.max(0, Math.round(durationMs)),
    items,
    practice: practiceOf(items),
  };
}

/** The game's own score: the item points and the first-try bonuses of the run. */
export const scoreOf = (state: TypingDuelState): number => state.score;

/** Everything `complete()` takes: the evidence, the five-field results, and the outcome. */
export function resultsOf(
  state: TypingDuelState,
  story: EvidenceStory,
  seed: number,
  durationMs: number,
): { evidence: StoryGameEvidence; results: GameResults; outcome: StoryGameOutcome } {
  const evidence = evidenceOf(state, story, seed, durationMs);
  return { evidence, results: toGameResults(evidence, scoreOf(state)), outcome: toOutcome(state.phase === 'victory') };
}

/** The game-local records of the items that started, in round order. */
export const recordsOf = (state: TypingDuelState): TypingItemRecord[] => state.records;
