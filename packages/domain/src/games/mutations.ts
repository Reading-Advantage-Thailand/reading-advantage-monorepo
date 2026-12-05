import { grantGpForXp } from "../primary-avatar/gp.js";
import { eq, and, sql } from "drizzle-orm";
import {
  assertCan,
  type UserContext,
  type Tenant,
} from "@reading-advantage/auth";
import { getReadToSelectAudioCompletionCounts } from "@reading-advantage/game-contracts";
import type { TenantDB } from "../db-contract.js";
import { gameCompletions, userActivity, users, xpLogs } from "@reading-advantage/db/schema";
import { gameCompletionInputSchema } from "./schema.js";
import { calculateGameXP } from "./xp.js";
import { grantCompletionCosmetics } from "../rpg/mutations.js";
import { recordChallengeContribution } from "../challenges/contributions.js";
import type {
  GameCompletionInput,
  GameCompletionResult,
} from "./contracts.js";

// The db.transaction callback receives a TenantDB at runtime (per
// db-contract.ts), but the existing signature types it as DB. Cast
// here so we can call `.unscoped()` for the REFERENTIAL xpLogs insert.
type TenantTx = TenantDB;

/**
 * Reports a violation of the shared partial game key only.
 * A typed-key violation stays an error; the game-key replay is a duplicate.
 * @param error Error thrown by the ledger insert.
 * @returns True when the error chain names the partial game index.
 */
function isGameKeyUniqueViolation(error: unknown): boolean {
  let current = error;
  const seen = new Set<unknown>();
  let uniqueViolation = false;
  let gameKeyConstraint = false;
  while (current !== null && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    if ((current as { code?: unknown }).code === "23505") uniqueViolation = true;
    const message = current instanceof Error ? current.message : String(current);
    if (message.includes("xp_logs_game_activity_unique")) gameKeyConstraint = true;
    current = (current as { cause?: unknown }).cause;
  }
  return uniqueViolation && gameKeyConstraint;
}

/**
 * Records a single game completion with race-safe fire-once idempotency.
 *
 * Algorithm (Decision 4.5):
 *   1. Assert the user holds `games:complete` on the tenant.
 *   2. Re-validate the input through `gameCompletionInputSchema` so a host
 *      that calls this function with an already-typed payload still gets the
 *      D-02 `.strict()` defense against client-supplied `xp` /
 *      `dragonCount` / `bossPower`.
 *   3. Compute XP server-side via `calculateGameXP` (no client-supplied XP).
 *   4. SELECT-before-INSERT fast-path dedup against `gameCompletions`
 *      (FLAT — TenantDB scopes the read to `tenant.schoolId`). If a row
 *      exists, return `{ duplicate: true, xpEarned: 0 }` without inserting.
 *      This avoids the throw-on-constraint-violation cost in the common
 *      duplicate case.
 *   5. Otherwise dual-write in a single transaction:
 *        - `gameCompletions` (FLAT, tenant-scoped, full contract payload) —
 *          primary fire-once guard via the unique constraint on
 *          `(schoolId, userId, activityId)`.
 *        - `xpLogs` (REFERENTIAL, XP ledger) — preserves the
 *          `getStudentProgress#xpTotal` read path (Decision 4.1 §3).
 *        - eligible cosmetic unlocks from the saved completion facts.
 *      The completion insert targets its idempotency constraint with
 *      `onConflictDoNothing()`. A concurrent retry returns no saved row.
 *   6. Return `{ duplicate: false, xpEarned, activityId, status: 200 }`.
 *
 * Phase 4 closes the Phase 3 Tier 2 item (Decision 3.4): the previous
 * SELECT-before-INSERT on `xpLogs` was racy under concurrent completion
 * calls because there was no DB-level uniqueness guarantee. The unique
 * constraint on `gameCompletions(schoolId, userId, activityId)` AND the
 * auxiliary constraint on `xpLogs(userId, activityId)` together make the
 * fire-once guard race-safe.
 *
 * @param db - TenantDB
 * @param user - Authenticated user context
 * @param tenant - Tenant (school) scope
 * @param input - Game completion payload (must satisfy
 *   `gameCompletionInputSchema`).
 * @param options - Server-side options; `addToUserXp` also adds the XP to `users.xp`.
 * @returns `GameCompletionResult` with server-computed XP and stable
 *   activityId.
 */
export async function recordGameCompletion({
  db,
  user,
  tenant,
  input,
  options,
}: {
  db: TenantDB;
  user: UserContext;
  tenant: Tenant;
  input: GameCompletionInput;
  /**
   * Server-side options. They are not part of the client contract.
   * `addToUserXp` (default false) adds the earned XP to `users.xp` in the same transaction.
   */
  options?: { addToUserXp?: boolean };
}): Promise<GameCompletionResult> {
  assertCan(user, "games:complete", tenant);

  // Re-validate so a typed input is still hardened by `.strict()`.
  const parsed = gameCompletionInputSchema.parse(input);
  const answerAudioCounts = getReadToSelectAudioCompletionCounts(
    parsed.metadata?.learningEvidence,
  );
  if (answerAudioCounts && parsed.totalAttempts !== answerAudioCounts.totalAttempts) {
    throw new Error("Total attempts must match submitted answer-audio choices");
  }
  if (answerAudioCounts && parsed.correctAnswers !== answerAudioCounts.correctAnswers) {
    throw new Error("Correct answers must match completed answer-audio questions");
  }

  const xpEarned = calculateGameXP(parsed);
  const activityId = `game:${parsed.gameType}:${parsed.idempotencyKey}`;

  // Fast-path SELECT-before-INSERT dedup against `gameCompletions` (FLAT —
  // TenantDB auto-scopes by `tenant.schoolId`). This avoids the
  // throw-on-constraint-violation cost in the common duplicate case.
  const existing = await db
    .select({ activityId: gameCompletions.activityId })
    .from(gameCompletions)
    .where(
      and(
        eq(gameCompletions.userId, user.id),
        eq(gameCompletions.activityId, activityId),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    return { xpEarned: 0, activityId, duplicate: true, status: 200 };
  }

  // A legacy zero-XP completion writes its user_activity row but no ledger
  // row. When the same game key arrives here with zero XP and no
  // gameCompletions row, that legacy row marks a retry, so report a
  // duplicate without writing anything. Paid attempts keep the existing
  // ledger-owned duplicate path below, so no paid behavior changes.
  if (xpEarned === 0) {
    const raw = db.unscoped(
      "userActivity is REFERENTIAL; the legacy game route owns completion rows on the shared game key",
    );
    const [legacyCompletion] = await raw
      .select({ id: userActivity.id })
      .from(userActivity)
      .where(
        and(
          eq(userActivity.userId, user.id),
          eq(userActivity.targetId, activityId),
          eq(userActivity.completed, true),
        ),
      )
      .limit(1);
    if (legacyCompletion) {
      return { xpEarned: 0, activityId, duplicate: true, status: 200 };
    }
  }

  // Dual-write in a single transaction. Either both rows commit, or neither
  // does — atomic with respect to a unique-violation on either side.
  //
  // TenantDB's M-SF-2 fail-closed guard already throws on a null tenant
  // schoolId, so by the time we reach this point `tenant.schoolId` is
  // guaranteed non-null. Assert it for TypeScript; the runtime is safe.
  if (!tenant.schoolId) {
    throw new Error(
      "[TenantDB] recordGameCompletion requires a non-null tenant.schoolId",
    );
  }
  const schoolId = tenant.schoolId;
  const inserted = await (async () => {
    try {
      return await db.transaction(async (rawTx) => {
      // rawTx is a TenantDB at runtime (see db-contract.ts) — cast so
      // we can call `.unscoped()` for the REFERENTIAL xpLogs insert.
      const tx = rawTx as unknown as TenantTx;
      const [savedCompletion] = await tx.insert(gameCompletions).values({
        schoolId,
        userId: user.id,
        gameType: parsed.gameType,
        difficulty: parsed.difficulty,
        score: parsed.score,
        accuracy: parsed.accuracy,
        correctAnswers: parsed.correctAnswers,
        totalAttempts: parsed.totalAttempts,
        duration: parsed.duration,
        victory: parsed.victory,
        xpEarned,
        activityId,
        clientTimestamp: parsed.clientTimestamp,
        // Spread metadata only when present so the column's nullable
        // contract is preserved by Drizzle's insert type inference.
        ...(parsed.metadata ? { metadata: parsed.metadata } : {}),
      }).onConflictDoNothing({
        target: [
          gameCompletions.schoolId,
          gameCompletions.userId,
          gameCompletions.activityId,
        ],
      }).returning({
        id: gameCompletions.id,
        schoolId: gameCompletions.schoolId,
        userId: gameCompletions.userId,
        gameType: gameCompletions.gameType,
        difficulty: gameCompletions.difficulty,
        correctAnswers: gameCompletions.correctAnswers,
        totalAttempts: gameCompletions.totalAttempts,
        victory: gameCompletions.victory,
        metadata: gameCompletions.metadata,
        createdAt: gameCompletions.createdAt,
      });
      if (!savedCompletion) return null;
      // xpLogs is REFERENTIAL (no schoolId) — bypass TenantDB scoping for
      // this single insert. The partial game index owns the key shared with
      // the legacy route, so a cross-route replay raises a unique violation.
      const rawXpLogsTx = tx.unscoped(
        "xpLogs is REFERENTIAL; the typed key and the partial game index enforce fire-once across routes",
      );
      await rawXpLogsTx.insert(xpLogs).values({
        userId: user.id,
        xpEarned,
        activityId,
        activityType: "GAME_COMPLETION",
      });
      if (options?.addToUserXp) {
        // A SQL increment keeps the write safe against a parallel XP write. Only a new completion reaches this line.
        await tx
          .update(users)
          .set({ xp: sql`${users.xp} + ${xpEarned}` })
          .where(eq(users.id, user.id));
      }
      await grantGpForXp({ tx: rawXpLogsTx, schoolId: user.schoolId ?? null, userId: user.id, sourceKey: `xp:${activityId}`, activityType: "GAME_COMPLETION", xpEarned });
      await grantCompletionCosmetics(tx, {
        id: savedCompletion.id,
        schoolId: savedCompletion.schoolId,
        userId: savedCompletion.userId,
        gameType: savedCompletion.gameType,
        correctAnswers: savedCompletion.correctAnswers,
        totalAttempts: savedCompletion.totalAttempts,
        victory: savedCompletion.victory,
        ...(savedCompletion.metadata && typeof savedCompletion.metadata === "object"
          ? { metadata: savedCompletion.metadata as Record<string, unknown> }
          : {}),
      });
      if (parsed.challengeRunId) {
        await recordChallengeContribution({
          tx,
          user,
          tenant,
          runId: parsed.challengeRunId,
          completion: {
            id: savedCompletion.id,
            schoolId: savedCompletion.schoolId,
            userId: savedCompletion.userId,
            gameType: savedCompletion.gameType,
            difficulty: savedCompletion.difficulty,
            correctAnswers: savedCompletion.correctAnswers,
            totalAttempts: savedCompletion.totalAttempts,
            victory: savedCompletion.victory,
            createdAt: savedCompletion.createdAt,
            ...(savedCompletion.metadata && typeof savedCompletion.metadata === "object"
              ? { metadata: savedCompletion.metadata as Record<string, unknown> }
              : {}),
          },
        });
      }
      return { id: savedCompletion.id as string | undefined };
      });
    } catch (error) {
      // A replay on the shared game key never commits a second award. The
      // failed transaction rolls back the completion row as well.
      if (isGameKeyUniqueViolation(error)) {
        return null;
      }
      throw error;
    }
  })();

  if (!inserted) {
    return { xpEarned: 0, activityId, duplicate: true, status: 200 };
  }

  return { xpEarned, activityId, duplicate: false, status: 200, ...(inserted.id ? { completionId: inserted.id } : {}) };
}
