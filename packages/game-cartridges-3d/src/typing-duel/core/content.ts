/**
 * Typing Duel content: the round of a run from the saved input. Every typable word comes first,
 * then every typable sentence, both in input order and both capped. Items with no typable
 * letter leave the round before the cap.
 */
import type { PracticeInput } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { expectedLettersOf } from './input.js';
import { ENEMY_KINDS, TUNING, type EnemyKind, type TargetItem } from './types.js';

export type TypingDuelInput = PracticeInput;

/** True when the text holds at least one typable letter (any token of a sentence counts). */
export function isTypableText(text: string): boolean {
  return expectedLettersOf(text).length > 0;
}

/** The enemy kind of an item: the kinds cycle in order. */
export function enemyKindOf(itemIndex: number): EnemyKind {
  return ENEMY_KINDS[itemIndex % ENEMY_KINDS.length]!;
}

/** The items of a round: the first typable words, then the first typable sentences. */
export function itemsOf(input: TypingDuelInput): TargetItem[] {
  const words = input.vocabulary
    .filter((w) => isTypableText(w.term))
    .slice(0, TUNING.wordLimit)
    .map((w): TargetItem => ({
      id: w.id,
      kind: 'word',
      label: w.term,
      tokens: [w.term],
      translation: w.translation,
      ...(w.definition === undefined ? {} : { definition: w.definition }),
      attempts: 0,
      wrongAttempts: 0,
      correctFirstTry: false,
      solved: false,
    }));
  const sentences = input.sentences
    .filter((s) => s.words.some(isTypableText))
    .slice(0, TUNING.sentenceLimit)
    .map((s): TargetItem => ({
      id: s.id,
      kind: 'sentence',
      label: s.text,
      tokens: [...s.words],
      translation: s.translation ?? '',
      attempts: 0,
      wrongAttempts: 0,
      correctFirstTry: false,
      solved: false,
    }));
  return [...words, ...sentences];
}
