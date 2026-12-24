// @vitest-environment node
/**
 * Task 3 (F1 and F2): the three counts of the My Words page.
 *
 * New = never reviewed. Review = reviewed and due now. Learning = reviewed and
 * not due. The three add up to all cards; Due = New + Review, and Due is the
 * number on the study button.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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

import { getDashboardData } from "../flashcard";
import { currentUser } from "@/lib/session";
import { createTestDb, type TestDb } from "@/server/models/__tests__/helpers/testDb";

const HOUR = 60 * 60 * 1000;
const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";

let harness: TestDb;

beforeAll(async () => {
  harness = await createTestDb();
});

afterAll(async () => {
  await harness.close();
});

beforeEach(async () => {
  await harness.reset();
  vi.mocked(currentUser).mockResolvedValue({ id: USER, role: "STUDENT", schoolId: SCHOOL } as never);
  await harness.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await harness.db.insert(users).values({ id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL });
});

afterEach(() => {
  vi.clearAllMocks();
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

describe("getDashboardData counts", () => {
  it("counts new, review (due), and learning (not due), and the sum is every card", async () => {
    const now = new Date();
    const { deck, cards } = await makeDeck(7);
    // cards[0], cards[1]: no progress row -> new.
    // cards[2]: reviewed, due -> review.
    // cards[3]: reviewed, no next date -> review (due now).
    // cards[4], cards[5], cards[6]: reviewed, not due -> learning.
    await harness.db.insert(flashcardProgress).values([
      { userId: USER, cardId: cards[2]!.id, lastReviewedAt: new Date(now.getTime() - 2 * HOUR), nextReviewAt: new Date(now.getTime() - HOUR) },
      { userId: USER, cardId: cards[3]!.id, lastReviewedAt: new Date(now.getTime() - 5 * HOUR), nextReviewAt: null },
      { userId: USER, cardId: cards[4]!.id, lastReviewedAt: new Date(now.getTime() - HOUR), nextReviewAt: new Date(now.getTime() + HOUR) },
      { userId: USER, cardId: cards[5]!.id, lastReviewedAt: new Date(now.getTime() - HOUR), nextReviewAt: new Date(now.getTime() + 2 * HOUR) },
      { userId: USER, cardId: cards[6]!.id, lastReviewedAt: new Date(now.getTime() - HOUR), nextReviewAt: new Date(now.getTime() + 3 * HOUR) },
    ]);

    const result = await getDashboardData();
    expect(result.success).toBe(true);
    const row = result.decks.find((entry) => entry.id === deck.id)!;
    expect(row.totalCards).toBe(7);
    expect(row.newCards).toBe(2);
    expect(row.reviewCards).toBe(2);
    expect(row.learningCards).toBe(3);
    expect(row.dueCards).toBe(4);
    // The sum rule, and the number on the button.
    expect(row.newCards + row.reviewCards + row.learningCards).toBe(row.totalCards);
    expect(row.dueCards).toBe(row.newCards + row.reviewCards);
  });

  it("counts a fresh deck as all new, all due", async () => {
    const { deck } = await makeDeck(6);
    const result = await getDashboardData();
    const row = result.decks.find((entry) => entry.id === deck.id)!;
    expect(row.newCards).toBe(6);
    expect(row.reviewCards).toBe(0);
    expect(row.learningCards).toBe(0);
    expect(row.dueCards).toBe(6);
  });
});
