// @vitest-environment node
/**
 * The review schedule with saved history that the app itself does not write: a
 * rating outside 1 to 4, and a rating with a time after now. A review must not
 * fail on either.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Rating } from "ts-fsrs";
import { cardReviews, flashcardCards, flashcardDecks, schools, users } from "@reading-advantage/db";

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

async function makeCard() {
  const [deck] = await harness.db.insert(flashcardDecks).values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" }).returning();
  const [card] = await harness.db.insert(flashcardCards).values({ deckId: deck!.id, front: "apple", back: "apple" }).returning();
  return card!;
}

describe("reviewCard with unexpected saved ratings", () => {
  it("skips a saved rating outside 1 to 4", async () => {
    const card = await makeCard();
    await harness.db.insert(cardReviews).values(
      [0, 5, -1].map((rating) => ({ cardId: card.id, rating, reviewedAt: new Date(Date.now() - DAY) })),
    );

    const result = await reviewCard(card.id, Rating.Good);
    expect(result).toMatchObject({ success: true });
  });

  it("accepts a review when a saved rating has a later time than now", async () => {
    const card = await makeCard();
    await harness.db.insert(cardReviews).values({ cardId: card.id, rating: Rating.Good, reviewedAt: new Date(Date.now() + 3 * DAY) });

    const result = await reviewCard(card.id, Rating.Good);
    expect(result).toMatchObject({ success: true });
  });
});
