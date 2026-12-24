// @vitest-environment node
/**
 * Task 1 (F4): the review schedule. Each review rebuilds the card from its saved
 * ratings in `card_reviews` (time order) through the same scheduler, then applies
 * the new rating. The fuzz is on, so no test asserts exact days: it compares
 * intervals.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Rating } from "ts-fsrs";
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

import { reviewCard } from "../flashcard";
import { currentUser } from "@/lib/session";
import { createTestDb, type TestDb } from "@/server/models/__tests__/helpers/testDb";

const DAY = 24 * 60 * 60 * 1000;
const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const OTHER_USER = "student-2";
const T0 = new Date("2026-12-23T08:00:00.000Z");

type ReviewOk = { success: true; cardId: string; nextReviewAt: Date; lastReviewedAt: Date };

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
    { id: OTHER_USER, username: "bob", displayUsername: "Bob", role: "STUDENT", schoolId: SCHOOL },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
});

async function makeCard(owner = USER, front = "apple") {
  const [deck] = await harness.db
    .insert(flashcardDecks)
    .values({ userId: owner, name: "Vocabulary", type: "VOCABULARY" })
    .returning();
  const [card] = await harness.db
    .insert(flashcardCards)
    .values({ deckId: deck!.id, front, back: front })
    .returning();
  return { deck: deck!, card: card! };
}

async function review(cardId: string, rating: Rating, at?: Date) {
  if (at) vi.setSystemTime(at);
  return (await reviewCard(cardId, rating)) as ReviewOk & { success: boolean; error?: string };
}

const intervalOf = (result: ReviewOk, at: Date) => result.nextReviewAt.getTime() - at.getTime();

describe("reviewCard schedule", () => {
  it("gives a longer interval at each Good review on its due date", async () => {
    const { card } = await makeCard();
    const intervals: number[] = [];
    let at = T0;
    for (let i = 0; i < 4; i++) {
      const result = await review(card.id, Rating.Good, at);
      expect(result.success).toBe(true);
      intervals.push(intervalOf(result, at));
      at = result.nextReviewAt;
    }
    for (let i = 1; i < intervals.length; i++) {
      expect(intervals[i]).toBeGreaterThan(intervals[i - 1]!);
    }
  });

  it("replays the saved ratings: an Easy history gives a longer interval than a Good history", async () => {
    const good = await makeCard(USER, "good-card");
    const easy = await makeCard(USER, "easy-card");
    const history = (cardId: string, rating: Rating) => [
      { cardId, rating, reviewedAt: new Date(T0.getTime() - 9 * DAY) },
      { cardId, rating, reviewedAt: new Date(T0.getTime() - 5 * DAY) },
      { cardId, rating, reviewedAt: new Date(T0.getTime() - 1 * DAY) },
    ];
    await harness.db.insert(cardReviews).values([...history(good.card.id, Rating.Good), ...history(easy.card.id, Rating.Easy)]);
    await harness.db.insert(flashcardProgress).values([good.card.id, easy.card.id].map((cardId) => ({
      userId: USER,
      cardId,
      lastReviewedAt: new Date(T0.getTime() - DAY),
      nextReviewAt: new Date(T0.getTime() - DAY),
    })));

    const goodResult = await review(good.card.id, Rating.Good);
    const easyResult = await review(easy.card.id, Rating.Good);
    expect(goodResult.success && easyResult.success).toBe(true);
    expect(intervalOf(easyResult, T0)).toBeGreaterThanOrEqual(2 * intervalOf(goodResult, T0));
  });

  it("rebuilds from the card history and keeps the saved date until the review", async () => {
    const { card } = await makeCard();
    const saved = new Date(T0.getTime() + 30 * DAY);
    await harness.db.insert(flashcardProgress).values({
      userId: USER,
      cardId: card.id,
      nextReviewAt: saved,
      lastReviewedAt: new Date(T0.getTime() - 3 * DAY),
      correctCount: 3,
    });
    await harness.db.insert(cardReviews).values([
      { cardId: card.id, rating: Rating.Good, reviewedAt: new Date(T0.getTime() - 12 * DAY) },
      { cardId: card.id, rating: Rating.Good, reviewedAt: new Date(T0.getTime() - 8 * DAY) },
      { cardId: card.id, rating: Rating.Good, reviewedAt: new Date(T0.getTime() - 3 * DAY) },
    ]);

    const [before] = await harness.db.select().from(flashcardProgress);
    expect(before!.nextReviewAt).toEqual(saved);

    const result = await review(card.id, Rating.Good);
    expect(result.success).toBe(true);
    expect(intervalOf(result, T0)).toBeGreaterThan(5 * DAY);
  });

  it("makes the next interval short after an Again", async () => {
    const { card } = await makeCard();
    let at = T0;
    let lastGood = 0;
    for (let i = 0; i < 2; i++) {
      const result = await review(card.id, Rating.Good, at);
      lastGood = intervalOf(result, at);
      at = result.nextReviewAt;
    }
    const again = await review(card.id, Rating.Again, at);
    expect(again.success).toBe(true);
    expect(intervalOf(again, at)).toBeLessThan(lastGood);
    expect(intervalOf(again, at)).toBeLessThanOrEqual(2 * DAY);
  });

  it("reviews a card with no history", async () => {
    const { card } = await makeCard();
    const result = await review(card.id, Rating.Good);
    expect(result.success).toBe(true);
    expect(intervalOf(result, T0)).toBeGreaterThan(0);
    const [progress] = await harness.db.select().from(flashcardProgress);
    expect(progress!.correctCount).toBe(1);
  });

  it("starts a card with a progress row but no saved rating as today", async () => {
    const { card } = await makeCard();
    await harness.db.insert(flashcardProgress).values({
      userId: USER,
      cardId: card.id,
      correctCount: 2,
      nextReviewAt: new Date(T0.getTime() - DAY),
    });
    const result = await review(card.id, Rating.Good);
    expect(result.success).toBe(true);
    expect(intervalOf(result, T0)).toBeGreaterThan(0);
    expect(intervalOf(result, T0)).toBeLessThanOrEqual(7 * DAY);
  });

  it("never counts the ratings of another card or another student", async () => {
    const { card } = await makeCard(USER, "mine");
    const { card: other } = await makeCard(OTHER_USER, "other");
    await harness.db.insert(cardReviews).values(
      Array.from({ length: 5 }, (_, i) => ({
        cardId: other.id,
        rating: Rating.Easy,
        reviewedAt: new Date(T0.getTime() - (i + 1) * DAY),
      })),
    );
    await harness.db.insert(flashcardProgress).values({
      userId: OTHER_USER,
      cardId: card.id,
      correctCount: 9,
      nextReviewAt: new Date(T0.getTime() + 20 * DAY),
    });

    const result = await review(card.id, Rating.Good);
    expect(result.success).toBe(true);
    expect(intervalOf(result, T0)).toBeLessThanOrEqual(7 * DAY);
    const rows = await harness.db.select().from(flashcardProgress);
    const mine = rows.find((row) => row.userId === USER && row.cardId === card.id);
    expect(mine!.correctCount).toBe(1);
    const theirs = rows.find((row) => row.userId === OTHER_USER);
    expect(theirs!.correctCount).toBe(9);
  });

  it("keeps the ownership check", async () => {
    const { card } = await makeCard(OTHER_USER);
    const result = await review(card.id, Rating.Good);
    expect(result.success).toBe(false);
    const rows = await harness.db.select().from(cardReviews);
    expect(rows).toHaveLength(0);
  });

  it("keeps both ratings of two reviews at the same time", async () => {
    const { card } = await makeCard();
    const first = await review(card.id, Rating.Good, T0);
    const second = await review(card.id, Rating.Easy, T0);
    expect(first.success && second.success).toBe(true);
    const rows = await harness.db.select().from(cardReviews);
    expect(rows.map((row) => row.rating).sort()).toEqual([Rating.Good, Rating.Easy].sort());
    const [progress] = await harness.db.select().from(flashcardProgress);
    expect(progress!.correctCount).toBe(2);
  });
});
