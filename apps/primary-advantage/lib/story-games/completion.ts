import {
  mapGameResultsToCompletionInput,
  type GameCompletionInput,
  type GameResults,
  type StoryGameEvidence,
} from "@reading-advantage/game-contracts";

/** The completion `gameType` of a story game: kept apart from the 2D catalog game of the same name. */
export const storyGameType = (gameId: string): string => `${gameId}-story`;

/**
 * The play time of a run in milliseconds, the unit of the completion input and of the XP speed bonus.
 * The upper limit is the largest value of the integer column `game_completions.duration`.
 * @param startedAt The client time when play started.
 * @param now The client time when play ended.
 * @returns A whole number from 0 to 2147483647.
 */
export const runDurationMs = (startedAt: number, now: number): number => Math.min(2_147_483_647, Math.max(0, Math.round(now - startedAt)));

/**
 * Maps a finished story game to the authoritative completion input of `/api/v1/apk/complete`.
 * The server computes XP from the counts; the story evidence rides in `metadata.learningEvidence`.
 * @param gameId The story game's cartridge id.
 * @param result The five-field game result.
 * @param evidence The per-item story evidence.
 * @param run The run's timing and settings.
 * @returns The validated completion input.
 */
export function storyCompletionInput(
  gameId: string,
  result: GameResults,
  evidence: StoryGameEvidence,
  run: { startedAt: number; now: number; helper: boolean; victory: boolean; idempotencyKey: string; articleId?: string },
): GameCompletionInput {
  return mapGameResultsToCompletionInput(result, {
    gameType: storyGameType(gameId),
    difficulty: run.helper ? "easy" : "medium",
    duration: runDurationMs(run.startedAt, run.now),
    victory: run.victory,
    idempotencyKey: run.idempotencyKey,
    clientTimestamp: run.now,
    // The article lets the evidence job map word items to the article's glossary nodes.
    metadata: { learningEvidence: evidence, ...(run.articleId ? { articleId: run.articleId } : {}) },
  });
}
