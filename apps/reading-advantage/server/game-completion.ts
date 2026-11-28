import { db, eq, sql } from "@reading-advantage/db";
import { gameRankings, userActivity } from "@reading-advantage/db/schema";
import {
  calculateGameXP,
  gameCompletionInputSchema,
  gameCompletionResultSchema,
} from "@reading-advantage/domain/games";
import { NextResponse } from "next/server";

import { env } from "@/lib/env";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import {
  awardXpOnce,
  consumeXpRateLimit,
  invalidXpEvidence,
  withAwardLock,
} from "@/server/xp-authority";

/**
 * Maps canonical game difficulty to the legacy ranking bucket.
 * @param difficulty Canonical difficulty from the completion contract.
 * @returns The difficulty name used by legacy ranking readers.
 */
function legacyRankingDifficulty(difficulty: string): string {
  return difficulty === "medium" ? "normal" : difficulty;
}

const ENEMY_ID_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;

/**
 * Resolves the validated ranking bucket for one game completion.
 * @param activityType Server activity type for the game.
 * @param input Validated completion evidence.
 * @returns A validated enemy id or the canonical difficulty bucket.
 */
function rankingBucket(
  activityType: string,
  input: {
    difficulty: string;
    metadata?: Record<string, unknown> | undefined;
  },
): string {
  if (activityType === "RPG_BATTLE") {
    const enemyId = input.metadata?.enemyId;
    if (
      typeof enemyId === "string" &&
      ENEMY_ID_RE.test(enemyId) &&
      !Object.prototype.hasOwnProperty.call(Object.prototype, enemyId)
    ) {
      return enemyId;
    }
  }
  return legacyRankingDifficulty(input.difficulty);
}

/**
 * Validates and records one legacy game completion with server-owned XP.
 * @param req Request carrying the signed-in user and raw game evidence.
 * @param expectedGameType Controller-owned game identifier.
 * @param activityType Stored activity type for this game.
 * @returns The canonical game completion result or an HTTP error.
 */
export async function completeLegacyGame(
  req: ExtendedNextRequest,
  expectedGameType: string,
  activityType: string,
) {
  const userId = req.session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized", xpEarned: 0 },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return invalidXpEvidence("Request body must be valid JSON");
  }
  const parsed = gameCompletionInputSchema.safeParse(body);
  if (!parsed.success || parsed.data.gameType !== expectedGameType) {
    return invalidXpEvidence("Game completion payload is invalid");
  }

  const limited = await consumeXpRateLimit(req, activityType);
  if (limited) return limited;

  const input = parsed.data;
  const activityId = `game:${input.gameType}:${input.idempotencyKey}`;
  const xpEarned = calculateGameXP(input);

  try {
    // The award lock is taken before the transaction reserves a connection.
    // The award inside the transaction then takes the user row lock, so
    // every award path takes the connection and the row lock in one order
    // and no path waits for a JavaScript lock while holding a connection.
    const award = await withAwardLock(userId, async () => {
      const runWrite = async <T>(
        work: (tx: typeof db) => Promise<T>,
      ): Promise<T> => {
        if (typeof db.transaction === "function") {
          return (db.transaction as unknown as (
            fn: (tx: typeof db) => Promise<T>,
          ) => Promise<T>)(work);
        }
        if (env.NODE_ENV !== "test") {
          throw new Error("Game completion requires a transactional database");
        }
        return work(db);
      };

      return runWrite(async (tx) => {
        const gameAward = await awardXpOnce({
          req,
          userId,
          activityType,
          targetId: activityId,
          xpEarned,
          tx,
          // A zero-XP game completion writes no ledger row. The completion
          // row below records the key, so a retry of the same key reports
          // a duplicate through this read-only check.
          recordZero: true,
        });
        await tx
          .insert(userActivity)
          .values({
            userId,
            activityType,
            targetId: activityId,
            completed: true,
            timer: input.duration,
            details: {
              gameType: input.gameType,
              difficulty: input.difficulty,
              score: input.score,
              accuracy: input.accuracy,
              correctAnswers: input.correctAnswers,
              totalAttempts: input.totalAttempts,
              duration: input.duration,
              victory: input.victory,
              idempotencyKey: input.idempotencyKey,
              clientTimestamp: input.clientTimestamp,
              ...(input.metadata ? { metadata: input.metadata } : {}),
              xpEarned,
              gameSession: activityId,
            },
          })
          .onConflictDoNothing({
            target: [
              userActivity.userId,
              userActivity.activityType,
              userActivity.targetId,
            ],
          })
          .returning({ id: userActivity.id });

        if (!gameAward.duplicate && xpEarned > 0) {
          const rankingDifficulty = rankingBucket(activityType, input);
          await tx
            .insert(gameRankings)
            .values({
              userId,
              gameType: activityType,
              difficulty: rankingDifficulty,
              totalXp: xpEarned,
            })
            .onConflictDoUpdate({
              target: [
                gameRankings.userId,
                gameRankings.gameType,
                gameRankings.difficulty,
              ],
              set: {
                totalXp: sql`${gameRankings.totalXp} + ${xpEarned}`,
                updatedAt: new Date(),
              },
            });
        }
        return gameAward;
      });
    });

    return NextResponse.json(
      gameCompletionResultSchema.parse({
        xpEarned: award.xpEarned,
        activityId,
        duplicate: award.duplicate,
        status: 200,
      }),
      { status: 200 },
    );
  } catch (error) {
    console.error("Error recording legacy game completion:", error);
    return NextResponse.json(
      { error: "Failed to record game completion", xpEarned: 0 },
      { status: 500 },
    );
  }
}
