// @vitest-environment node
/**
 * Adversarial rows for the 50 XP daily cap of the four deck games (repair
 * 0ae6a4753), at the edges the present rows leave open:
 *
 * - many small plays across the four routes share one day and stop at exactly
 *   50 XP, then pay 0, with users.xp, the XP logs and the GP ledger agreeing;
 * - old log rows of the same types one second before and one second after the
 *   Bangkok midnight decide the cap;
 * - a play that earns 0 XP is saved with a 0 log, pays nothing, and does not
 *   consume the cap of the day.
 *
 * Real Postgres (PGlite) with the real migrations, as in
 * game-submit-limit.pglite.test.ts. The rows that need a fixed clock call
 * `recordDeckGame` with `now`; the routes run on the real clock.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

const state = vi.hoisted(() => ({
  db: null as unknown,
  user: null as unknown,
}));

vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => state.user),
  getCurrentUser: vi.fn(async () => state.user),
}));

vi.mock("@reading-advantage/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@reading-advantage/domain")>();
  return {
    ...actual,
    getTenantDB: () => state.db,
    getUnscopedDB: () => state.db,
  };
});

import {
  flashcardCards,
  flashcardDecks,
  primaryGpLedger,
  schools,
  userActivity,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";
import { POST as postWordsForOrdering } from "../words-for-ordering/route";
import { POST as postMatching } from "../sentences-for-matching/route";
import { POST as postOrdering } from "../sentences-for-ordering/route";
import { POST as postCloze } from "../sentences-for-cloze/route";
import { recordDeckGame, type DeckGameResult } from "@/server/utils/flashcard-game-submit";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const USER_2 = "student-2";
/** 26 cards: score 26 pays 52 XP, over the 50 XP daily limit; score 5 pays 10 XP. */
const CARD_COUNT = 26;

let harness: MigratedTestDb | null = null;
let deckId = "";

beforeEach(async () => {
  harness = await createMigratedTestDb();
  const h = harness;
  await h.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await h.db.insert(users).values([
    { id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL },
    { id: USER_2, username: "bob", displayUsername: "Bob", role: "STUDENT", schoolId: SCHOOL },
  ]);
  const [deck] = await h.db
    .insert(flashcardDecks)
    .values({ userId: USER, name: "Deck", type: "VOCABULARY" })
    .returning();
  deckId = deck!.id;
  await h.db.insert(flashcardCards).values(
    Array.from({ length: CARD_COUNT }, (_, index) => ({
      deckId,
      front: `word-${index}`,
      back: `word-${index}`,
    })),
  );
  state.db = h.db;
  state.user = { id: USER, role: "STUDENT", schoolId: SCHOOL };
}, 60_000);

afterEach(async () => {
  await harness?.close();
  harness = null;
});

const ctx = () => ({ params: Promise.resolve({ deckId }) });
const request = (score: number, timer: number) =>
  new Request("http://x/api/flashcard/decks/game", {
    method: "POST",
    body: JSON.stringify({ score, timer }),
  }) as unknown as NextRequest;

type Route = (request: NextRequest, ctx: { params: Promise<{ deckId: string }> }) => Promise<Response>;

async function rowsOf<T>(table: unknown): Promise<T[]> {
  const h = harness!;
  return (await (h.db as { select: () => { from: (t: unknown) => Promise<T[]> } })
    .select()
    .from(table)) as T[];
}

async function xpOf(userId: string): Promise<number> {
  const [row] = await harness!.db.select().from(users).where(eq(users.id, userId));
  return row!.xp;
}

describe("the 50 XP day of the four deck games", () => {
  it("many small plays across the four routes stop at exactly 50 XP and the three sums agree", async () => {
    // Ten XP per play: four routes reach 40, the fifth reaches exactly 50, the sixth pays 0.
    const script: Array<{ post: Route; score: number; timer: number }> = [
      { post: postWordsForOrdering, score: 5, timer: 11 },
      { post: postMatching, score: 5, timer: 12 },
      { post: postOrdering, score: 5, timer: 13 },
      { post: postCloze, score: 5, timer: 14 },
      { post: postWordsForOrdering, score: 5, timer: 15 },
      { post: postCloze, score: 5, timer: 16 },
    ];

    const paid: number[] = [];
    for (const play of script) {
      const response = await play.post(request(play.score, play.timer), ctx());
      expect(response.status).toBe(200);
      const body = (await response.json()) as { success: boolean; xpEarned: number };
      expect(body.success).toBe(true);
      paid.push(body.xpEarned);
    }
    expect(paid).toEqual([10, 10, 10, 10, 10, 0]);

    const logs = await rowsOf<{ xpEarned: number }>(xpLogs);
    expect(logs).toHaveLength(6);
    const logSum = logs.reduce((sum, log) => sum + log.xpEarned, 0);
    expect(logSum).toBe(50);

    const grants = await rowsOf<{ delta: number }>(primaryGpLedger);
    expect(grants).toHaveLength(5);
    const gpSum = grants.reduce((sum, grant) => sum + grant.delta, 0);
    expect(gpSum).toBe(50);

    const activities = await rowsOf<{ activityType: string }>(userActivity);
    expect(activities).toHaveLength(4);

    const userXp = await xpOf(USER);
    expect(userXp).toBe(50);
    expect(userXp).toBe(logSum);
    expect(userXp).toBe(gpSum);
  }, 60_000);

  it("a play with 0 XP is saved with a 0 log, and the next full play still pays 50", async () => {
    const zero = await postMatching(request(0, 7), ctx());
    expect(zero.status).toBe(200);
    expect(await zero.json()).toEqual({ success: true, xpEarned: 0 });

    expect(await rowsOf(userActivity)).toHaveLength(1);
    const logsAfterZero = await rowsOf<{ xpEarned: number }>(xpLogs);
    expect(logsAfterZero).toHaveLength(1);
    expect(logsAfterZero[0]!.xpEarned).toBe(0);
    // A 0 XP award earns no GP, so the ledger has no row for it.
    expect(await rowsOf(primaryGpLedger)).toHaveLength(0);
    expect(await xpOf(USER)).toBe(0);

    const full = await postMatching(request(26, 8), ctx());
    expect(full.status).toBe(200);
    expect(await full.json()).toEqual({ success: true, xpEarned: 50 });

    const logs = await rowsOf<{ xpEarned: number }>(xpLogs);
    expect(logs.map((log) => log.xpEarned).sort((a, b) => a - b)).toEqual([0, 50]);
    const grants = await rowsOf<{ delta: number }>(primaryGpLedger);
    expect(grants).toHaveLength(1);
    expect(grants[0]!.delta).toBe(50);
    const userXp = await xpOf(USER);
    expect(userXp).toBe(50);
    expect(userXp).toBe(logs.reduce((sum, log) => sum + log.xpEarned, 0));
    expect(userXp).toBe(grants.reduce((sum, grant) => sum + grant.delta, 0));
  }, 60_000);

  it("old log rows of the same types decide the cap one second before and one second after the Bangkok midnight", async () => {
    // Fixed future times: a later real clock stays before both day starts, so the
    // seeded rows can only join their own day. 16:59:59.999 UTC is 23:59:59.999 in
    // Bangkok; 17:00:01.001 UTC is 00:00:01.001 in Bangkok of the next day.
    const beforeMidnight = new Date("2030-01-01T16:59:59.999Z");
    const afterMidnight = new Date("2030-01-01T17:00:01.001Z");
    const later = new Date("2030-01-01T17:00:05.000Z");

    const seedOldLog = async (userId: string, xpEarned: number, createdAt: Date) => {
      await harness!.db.insert(xpLogs).values({
        userId,
        xpEarned,
        activityId: `old-${crypto.randomUUID()}`,
        activityType: "SENTENCE_MATCHING",
        createdAt,
      });
    };
    const play = (userId: string, now: Date): DeckGameResult => ({
      userId,
      schoolId: SCHOOL,
      activityType: "SENTENCE_WORD_ORDERING",
      deckId: "deck-1",
      timer: 10,
      xpEarned: 10,
      now,
    });

    // A row of the last second of the old day must not cap a play of the new day.
    await seedOldLog(USER, 50, beforeMidnight);
    await expect(recordDeckGame(harness!.db, play(USER, afterMidnight))).resolves.toBe(10);

    // A row of the first second of the new day must cap a play of the new day.
    await seedOldLog(USER_2, 45, afterMidnight);
    await expect(recordDeckGame(harness!.db, play(USER_2, later))).resolves.toBe(5);

    // Each play added exactly the XP that was paid; the old rows stay counted only
    // against their own day, so users.xp is the play, not the seeded sum.
    expect(await xpOf(USER)).toBe(10);
    expect(await xpOf(USER_2)).toBe(5);
    expect(await rowsOf(xpLogs)).toHaveLength(4);
  }, 60_000);
});
