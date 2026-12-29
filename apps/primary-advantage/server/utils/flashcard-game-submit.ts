import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, gte, inArray, isNull, sql, sum } from "drizzle-orm";
import { flashcardDecks, userActivity, users, xpLogs } from "@reading-advantage/db/schema";
import { bangkokDayStart, grantGpForXp } from "@reading-advantage/domain/primary-avatar";
import { ActivityType } from "@/types/enum";

/** The activity types of the four deck games; together they share one daily XP limit. */
const DECK_GAME_TYPES = [
  ActivityType.SENTENCE_MATCHING,
  ActivityType.SENTENCE_CLOZE_TEST,
  ActivityType.SENTENCE_ORDERING,
  ActivityType.SENTENCE_WORD_ORDERING,
];

/** The most XP that the deck game types pay one student in one Bangkok day. */
const DECK_GAME_DAILY_XP = 50;

/** The body that the flashcard deck games post at the end of a game. */
export const flashcardGameBodySchema = z.object({
  score: z.number().finite().min(0).max(1000),
  timer: z.number().finite().min(0).max(86_400_000),
});

/** The minimal database handle that the owner check needs. */
type DeckReader = { select: (...args: never[]) => unknown };

/**
 * Reads and validates the body of a deck game result, then checks that the deck belongs to the caller.
 * @param request The request that carries the JSON body.
 * @param db A database handle that can read `flashcard_decks`.
 * @param deckId The deck id from the route.
 * @param userId The id of the signed-in user.
 * @returns The parsed body, or a 400 or 403 response that the route returns as it is.
 */
export async function parseDeckGameSubmit(
  request: Request,
  db: DeckReader,
  deckId: string,
  userId: string,
): Promise<{ score: number; timer: number } | NextResponse> {
  const parsed = flashcardGameBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input data" }, { status: 400 });
  }
  const [deck] = await (db as unknown as {
    select: (f: object) => { from: (t: unknown) => { where: (w: unknown) => { limit: (n: number) => Promise<{ id: string }[]> } } };
  })
    .select({ id: flashcardDecks.id })
    .from(flashcardDecks)
    .where(and(eq(flashcardDecks.id, deckId), eq(flashcardDecks.userId, userId)))
    .limit(1);
  if (!deck) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return parsed.data;
}

/** The inputs of one finished deck game. */
export type DeckGameResult = {
  userId: string;
  schoolId: string | null;
  activityType: string;
  deckId: string;
  timer: number;
  xpEarned: number;
  /** The clock; the current time when absent. */
  now?: Date;
};

/**
 * Saves one finished deck game in one transaction: the activity row, the XP log, the GP grant, and
 * the XP of the user. A failed write leaves nothing of the play.
 *
 * The activity row is unique per user, type, and deck, so a repeat play refreshes it. Each play
 * writes its own XP log and GP source key. The log's activity id is `<activity row id>:<play id>`:
 * the XP ledger key holds the activity id once, so a play needs its own.
 *
 * The four deck game types together pay one student at most 50 XP in one Bangkok day, counted from
 * the XP logs of these types. A play over the limit is saved and pays the rest, or 0.
 *
 * Lock order: the transaction first locks the student's `users` row (`for update`) and only then
 * reads the XP of the day, so two plays at the same time cannot pass the limit together. After
 * that it writes `user_activity`, `xp_logs`, the GP ledger, and `users.xp`.
 *
 * The student row must match the user and the school. The lock and the XP update each need that
 * one row, or nothing of the play is saved.
 * @param db A database handle that can start a transaction.
 * @param result The user, the game type, the deck, the timer, and the server-side XP award.
 * @returns The XP that was paid. It is already added to the user.
 * @throws When no user row matches the user and the school.
 */
export async function recordDeckGame(db: any, result: DeckGameResult): Promise<number> {
  return db.transaction(async (tx: any) => {
    const student = and(
      eq(users.id, result.userId),
      result.schoolId ? eq(users.schoolId, result.schoolId) : isNull(users.schoolId),
    );
    const locked = await tx.select({ id: users.id }).from(users).where(student).for("update");
    if (locked.length !== 1) throw new Error("Student not found");

    const now = result.now ?? new Date();
    const [day] = await tx.select({ xp: sum(xpLogs.xpEarned) }).from(xpLogs).where(and(
      eq(xpLogs.userId, result.userId),
      inArray(xpLogs.activityType, DECK_GAME_TYPES),
      gte(xpLogs.createdAt, bangkokDayStart(now)),
    ));
    const paid = Math.max(0, Math.min(result.xpEarned, DECK_GAME_DAILY_XP - Number(day?.xp ?? 0)));

    const details = { timer: result.timer, xp: paid };
    const [activity] = await tx.insert(userActivity).values({
      userId: result.userId,
      activityType: result.activityType,
      targetId: result.deckId,
      timer: result.timer,
      details,
      completed: true,
    }).onConflictDoUpdate({
      target: [userActivity.userId, userActivity.activityType, userActivity.targetId],
      set: { timer: result.timer, details, completed: true, updatedAt: new Date() },
    }).returning();
    const [log] = await tx.insert(xpLogs).values({
      userId: result.userId,
      xpEarned: paid,
      activityId: `${activity.id}:${crypto.randomUUID()}`,
      activityType: result.activityType,
      createdAt: now,
    }).returning({ id: xpLogs.id });
    await grantGpForXp({
      tx,
      schoolId: result.schoolId,
      userId: result.userId,
      sourceKey: `xp:${activity.id}:${log.id}`,
      activityType: result.activityType,
      xpEarned: paid,
      now,
    });
    const updated = await tx.update(users).set({ xp: sql`${users.xp} + ${paid}` }).where(student)
      .returning({ id: users.id });
    if (updated.length !== 1) throw new Error("Student not found");
    return paid;
  });
}
