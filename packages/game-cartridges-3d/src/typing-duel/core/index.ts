/** The Typing Duel rules core: pure rules on a seeded state (imports only contracts and sim). */
export * from './types.js';
export { itemsOf, isTypableText, enemyKindOf, type TypingDuelInput } from './content.js';
export {
  DISTRACTOR_COUNT,
  TILE_ROW_MAX,
  classifyKey,
  expectedLettersOf,
  makeLetterTray,
  trayRows,
  modeAfterKey,
  wrongLetterFor,
  type KeyClass,
  type KeyEventLike,
} from './input.js';
export { TUNING, createTypingDuel, type TypingDuelOptions, type TypingDuelSimulation } from './sim.js';
export {
  TYPING_DUEL_GAME_ID,
  evidenceItemsOf,
  evidenceOf,
  scoreOf,
  resultsOf,
  recordsOf,
  type EvidenceStory,
  type TypingItemRecord,
} from './evidence.js';
