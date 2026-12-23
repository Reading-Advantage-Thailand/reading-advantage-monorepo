// @vitest-environment node
/**
 * Adversarial row for old data the schema allows: two progress rows for one
 * card. The review must end well, and the counts and the session must follow
 * the review: a card scheduled out is learning, not due.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Rating } from "ts-fsrs";
import { eq } from "drizzle-orm";
import {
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
import { currentUser } from "@/lib/session";
import { createTestDb, type TestDb } from "@/server/models/__tests__/helpers/testDb";

const DAY = 24 * 60 * 60 * 1000;
const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const T0 = new Date("2026-12-23T08:00:00.000Z");

type ReviewResult = { success: boolean; nextReviewAt?: Date; error?: string };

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
  await harness.db.insert(users).values({ id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("two progress rows for one card", () => {
  it("the counts and the session follow the review", async () => {
    const [deck] = await harness.db
      .insert(flashcardDecks)
      .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
      .returning();
    const [card] = await harness.db
      .insert(flashcardCards)
      .values({ deckId: deck!.id, front: "apple", back: "apple" })
      .returning();
    // Both rows are old data from before the lock; both say the card is due.
    await harness.db.insert(flashcardProgress).values([
      { userId: USER, cardId: card!.id, lastReviewedAt: new Date(T0.getTime() - 10 * DAY), nextReviewAt: new Date(T0.getTime() - 10 * DAY) },
      { userId: USER, cardId: card!.id, lastReviewedAt: new Date(T0.getTime() - 2 * DAY), nextReviewAt: new Date(T0.getTime() - 2 * DAY) },
    ]);

    let dashboard = await getDashboardData();
    let row = dashboard.decks.find((entry) => entry.id === deck!.id)!;
    expect(row).toMatchObject({ totalCards: 1, newCards: 0, reviewCards: 1, learningCards: 0, dueCards: 1 });
    expect(row.newCards + row.reviewCards + row.learningCards).toBe(row.totalCards);
    let session = await getDeckCards(deck!.id);
    expect(session.cards.map((entry) => entry.id)).toEqual([card!.id]);

    const result = (await reviewCard(card!.id, Rating.Good)) as ReviewResult;
    expect(result.success).toBe(true);
    expect(result.nextReviewAt!.getTime()).toBeGreaterThan(T0.getTime());

    // The review scheduled the card out, so the card is learning now.
    dashboard = await getDashboardData();
    row = dashboard.decks.find((entry) => entry.id === deck!.id)!;
    expect(row).toMatchObject({ totalCards: 1, newCards: 0, reviewCards: 0, learningCards: 1, dueCards: 0 });
    expect(row.newCards + row.reviewCards + row.learningCards).toBe(row.totalCards);
    session = await getDeckCards(deck!.id);
    expect(session.cards).toEqual([]);

    // No row of the card keeps the date the review has moved.
    const rows = await harness.db
      .select()
      .from(flashcardProgress)
      .where(eq(flashcardProgress.cardId, card!.id));
    expect(rows).toHaveLength(2);
    for (const progress of rows) {
      expect(progress.nextReviewAt!.getTime()).toBeGreaterThan(T0.getTime());
    }
  });
});
