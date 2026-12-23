// @vitest-environment node
/**
 * Adversarial rows for the review schedule on old saved data. The history of
 * one card holds 30 to 200 saved ratings: shuffled insert order, equal times,
 * a rating outside 1 to 4, and one rating in the future. A replay of the saved
 * ratings must give the same state as the live reviews.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Rating } from "ts-fsrs";
import { asc, eq } from "drizzle-orm";
import {
  cardReviews,
  flashcardCards,
  flashcardDecks,
  flashcardProgress,
  schools,
  users,
} from "@reading-advantage/db";

vi.mock("@reading-advantage/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@reading-advantage/db")>();
  const dbProxy = new Proxy(
    {},
    {
      get(_target, property) {
        const real = (globalThis as Record<string, unknown>).__TEST_DB__ as Record<string | symbol, unknown> | undefined;
        if (!real) throw new Error("Test DB not initialized");
        const value = real[property];
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(real) : value;
      },
    },
  );
  return { ...actual, db: dbProxy };
});
vi.mock("@/lib/session", () => ({ currentUser: vi.fn() }));

import { getDashboardData, getDeckCards, reviewCard } from "../flashcard";
import { fsrsService } from "@/lib/fsrs-service";
import { currentUser } from "@/lib/session";
import { createTestDb, type TestDb } from "@/server/models/__tests__/helpers/testDb";

const DAY = 24 * 60 * 60 * 1000;
const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const T0 = new Date("2026-12-23T08:00:00.000Z");

type ReviewResult = { success: boolean; nextReviewAt?: Date; lastReviewedAt?: Date; error?: string };

let harness: TestDb;

beforeAll(async () => {
  harness = await createTestDb();
});

afterAll(async () => {
  await harness.close();
});

beforeEach(async () => {
  await harness.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  vi.mocked(currentUser).mockResolvedValue({
    id: USER,
    role: "STUDENT",
    schoolId: SCHOOL,
  } as never);
  await harness.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await harness.db.insert(users).values([
    { id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL },
    { id: "student-2", username: "bob", displayUsername: "Bob", role: "STUDENT", schoolId: SCHOOL },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
});

async function makeDeck(cardCount: number) {
  const [deck] = await harness.db
    .insert(flashcardDecks)
    .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
    .returning();
  const cards = await harness.db
    .insert(flashcardCards)
    .values(Array.from({ length: cardCount }, (_, i) => ({ deckId: deck!.id, front: `word-${i + 1}`, back: `word-${i + 1}` })))
    .returning();
  return { deck: deck!, cards };
}

/** A small seeded random generator, so the fuzz data is the same at each run. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("old saved data of one card", () => {
  it("the review ends well and the counts and the due rule stay right", async () => {
    const rand = mulberry32(20261223);
    const reviewCount = 30 + Math.floor(rand() * 171);
    // Offsets grow in steps; a skipped step gives two reviews one exact time.
    const offsets: number[] = [];
    let cursor = 0;
    for (let i = 0; i < reviewCount; i++) {
      if (i > 0 && rand() >= 0.25) cursor += Math.floor(rand() * 3) + 1;
      offsets.push(cursor);
    }
    const span = Math.max(cursor, 1);
    const ratings: Array<{ rating: number; reviewedAt: Date }> = offsets.map((offset) => ({
      rating: (() => {
        const roll = rand();
        return roll < 0.1 ? ([0, 5, -1][Math.floor(rand() * 3)] as number) : 1 + Math.floor(rand() * 4);
      })(),
      // The window ends two days before now; the scaled steps keep equal times equal.
      reviewedAt: new Date(T0.getTime() - 2 * DAY - Math.round((offset / span) * 178 * DAY)),
    }));
    // One saved rating sits in the future.
    ratings.push({ rating: Rating.Good, reviewedAt: new Date(T0.getTime() + 30 * DAY) });
    // Insert out of time order.
    for (let i = ratings.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ratings[i], ratings[j]] = [ratings[j]!, ratings[i]!];
    }

    const { deck, cards } = await makeDeck(4);
    const [history, fresh, learning, due] = cards;
    await harness.db.insert(cardReviews).values(
      ratings.map((row) => ({ cardId: history!.id, rating: row.rating, reviewedAt: row.reviewedAt })),
    );
    await harness.db.insert(flashcardProgress).values([
      { userId: USER, cardId: history!.id, lastReviewedAt: new Date(T0.getTime() - 30 * DAY), nextReviewAt: new Date(T0.getTime() - 10 * DAY), correctCount: 5 },
      { userId: USER, cardId: learning!.id, lastReviewedAt: new Date(T0.getTime() - DAY), nextReviewAt: new Date(T0.getTime() + 2 * DAY) },
      { userId: USER, cardId: due!.id, lastReviewedAt: new Date(T0.getTime() - 5 * DAY), nextReviewAt: new Date(T0.getTime() - 2 * DAY) },
    ]);

    let dashboard = await getDashboardData();
    let row = dashboard.decks.find((entry) => entry.id === deck.id)!;
    expect(row.totalCards).toBe(4);
    expect(row.newCards).toBe(1);
    expect(row.reviewCards).toBe(2);
    expect(row.learningCards).toBe(1);
    expect(row.dueCards).toBe(3);
    expect(row.newCards + row.reviewCards + row.learningCards).toBe(row.totalCards);
    expect(row.dueCards).toBe(row.newCards + row.reviewCards);
    let session = await getDeckCards(deck.id);
    expect(session.cards.map((card) => card.id)).toEqual([history!.id, due!.id, fresh!.id]);

    const result = (await reviewCard(history!.id, Rating.Good)) as ReviewResult;
    expect(result.success).toBe(true);
    expect(result.nextReviewAt!.getTime()).toBeGreaterThan(T0.getTime());

    dashboard = await getDashboardData();
    row = dashboard.decks.find((entry) => entry.id === deck.id)!;
    expect(row.newCards).toBe(1);
    expect(row.reviewCards).toBe(1);
    expect(row.learningCards).toBe(2);
    expect(row.dueCards).toBe(2);
    expect(row.newCards + row.reviewCards + row.learningCards).toBe(row.totalCards);
    expect(row.dueCards).toBe(row.newCards + row.reviewCards);
    session = await getDeckCards(deck.id);
    expect(session.cards.map((card) => card.id)).toEqual([due!.id, fresh!.id]);
  });

  it("a replay of N saved ratings gives the same state as N live reviews", async () => {
    const { cards } = await makeDeck(2);
    const live = cards[0]!;
    const copied = cards[1]!;
    const ratings = [Rating.Good, Rating.Good, Rating.Easy, Rating.Good, Rating.Hard, Rating.Good];
    const times = ratings.map((_, i) => new Date(T0.getTime() + (i * 3 + 1) * DAY));

    for (let i = 0; i < ratings.length; i++) {
      vi.setSystemTime(times[i]!);
      const step = (await reviewCard(live.id, ratings[i]!)) as ReviewResult;
      expect(step.success).toBe(true);
    }

    // The batch replay of the saved ratings equals the state of the live reviews.
    const rows = await harness.db
      .select()
      .from(cardReviews)
      .where(eq(cardReviews.cardId, live.id))
      .orderBy(asc(cardReviews.reviewedAt), asc(cardReviews.id));
    expect(rows).toHaveLength(ratings.length);
    const batch = fsrsService.replayReviews(rows as unknown as Array<{ rating: Rating; reviewedAt: Date }>);
    const [progress] = await harness.db
      .select()
      .from(flashcardProgress)
      .where(eq(flashcardProgress.cardId, live.id));
    expect(batch.due!.getTime()).toBe(progress!.nextReviewAt!.getTime());
    expect(batch.lastReview!.getTime()).toBe(progress!.lastReviewedAt!.getTime());

    // The copy gets the same ratings, inserted out of time order, and no progress row.
    await harness.db.insert(cardReviews).values(
      [...rows].reverse().map((row) => ({ cardId: copied.id, rating: row.rating, reviewedAt: row.reviewedAt })),
    );

    vi.setSystemTime(new Date(T0.getTime() + 20 * DAY));
    const seventh = Rating.Good;
    const liveSeventh = (await reviewCard(live.id, seventh)) as ReviewResult;
    const copiedSeventh = (await reviewCard(copied.id, seventh)) as ReviewResult;
    expect(liveSeventh.success).toBe(true);
    expect(copiedSeventh.success).toBe(true);
    expect(copiedSeventh.nextReviewAt!.getTime()).toBe(liveSeventh.nextReviewAt!.getTime());
    expect(copiedSeventh.lastReviewedAt!.getTime()).toBe(liveSeventh.lastReviewedAt!.getTime());

    // The seventh state is also the replay of all seven saved ratings.
    const all = await harness.db
      .select()
      .from(cardReviews)
      .where(eq(cardReviews.cardId, live.id))
      .orderBy(asc(cardReviews.reviewedAt), asc(cardReviews.id));
    expect(all).toHaveLength(ratings.length + 1);
    const batchSeventh = fsrsService.replayReviews(all as unknown as Array<{ rating: Rating; reviewedAt: Date }>);
    expect(batchSeventh.due!.getTime()).toBe(liveSeventh.nextReviewAt!.getTime());
    expect(batchSeventh.lastReview!.getTime()).toBe(liveSeventh.lastReviewedAt!.getTime());
  });
});
