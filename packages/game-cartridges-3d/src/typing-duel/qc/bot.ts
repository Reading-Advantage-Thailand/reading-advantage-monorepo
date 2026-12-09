/**
 * A bot that plays Typing Duel from the state alone (the QC driver and the tests use it): it types
 * the next expected letter, or taps the first unused tile with that letter in touch mode. It never
 * types a wrong letter. It returns null only when the run is over.
 */
import type { TypingDuelCommand, TypingDuelState } from '../core/index.js';

export function nextCommand(state: TypingDuelState): TypingDuelCommand | null {
  if (state.phase !== 'playing') return null;
  if (!state.started) return { type: 'start' };
  const current = state.current;
  const letter = current?.expectedLetters[current.prefix.length];
  if (!current || letter === undefined) return null;
  if (state.mode === 'keyboard') return { type: 'letter', letter };
  const tile = current.tray.find((t) => !t.used && t.letter === letter);
  return tile ? { type: 'tile', tileId: tile.id } : null;
}
