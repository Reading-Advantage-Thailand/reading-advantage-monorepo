// @vitest-environment node
/**
 * Task 2 (F3): the study session loads exactly the due cards: oldest due date
 * first, new cards last. Every other caller of `listPrimaryDeckCards` keeps its
 * result (every card).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  flashcardCards,
  flashcardDecks,
  flashcardProgress,
  schools,
  users,
} from "@reading-advantage/db";
import { createTenantDB } from "@reading-advantage/domain";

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

import { getDeckCards } from "../flashcard";
import { listPrimaryDeckCards } from "@reading-advantage/domain/games";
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

async function setNextReview(cardId: string, nextReviewAt: Date | null) {
  await harness.db.insert(flashcardProgress).values({ userId: USER, cardId, nextReviewAt, lastReviewedAt: nextReviewAt });
}

describe("getDeckCards, the study session", () => {
  it("loads exactly the due cards: oldest due date first, new cards last", async () => {
    const now = new Date();
    const { deck, cards } = await makeDeck(7);
    await setNextReview(cards[0]!.id, new Date(now.getTime() - 3 * DAY));
    await setNextReview(cards[1]!.id, new Date(now.getTime() - 1 * DAY));
    // cards[2] is new: never reviewed, so it is due too, after the reviewed cards.
    await setNextReview(cards[3]!.id, new Date(now.getTime() + 1 * DAY));
    await setNextReview(cards[4]!.id, new Date(now.getTime() + 2 * DAY));
    await setNextReview(cards[5]!.id, new Date(now.getTime() + 3 * DAY));
    await setNextReview(cards[6]!.id, new Date(now.getTime() + 4 * DAY));

    const result = await getDeckCards(deck.id);
    expect(result.success).toBe(true);
    expect(result.cards.map((card) => card.id)).toEqual([cards[0]!.id, cards[1]!.id, cards[2]!.id]);
  });

  it("loads the due cards when fewer than 5 are due: the page minimum is on the deck size", async () => {
    const now = new Date();
    const { deck, cards } = await makeDeck(5);
    await setNextReview(cards[0]!.id, new Date(now.getTime() - 2 * DAY));
    await setNextReview(cards[1]!.id, new Date(now.getTime() - 1 * DAY));
    await setNextReview(cards[2]!.id, new Date(now.getTime() + 1 * DAY));
    await setNextReview(cards[3]!.id, new Date(now.getTime() + 2 * DAY));
    await setNextReview(cards[4]!.id, new Date(now.getTime() + 3 * DAY));

    const result = await getDeckCards(deck.id);
    expect(result.cards.map((card) => card.id)).toEqual([cards[0]!.id, cards[1]!.id]);
  });

  it("loads no card when none is due", async () => {
    const now = new Date();
    const { deck, cards } = await makeDeck(3);
    for (const card of cards) await setNextReview(card.id, new Date(now.getTime() + DAY));

    const result = await getDeckCards(deck.id);
    expect(result.success).toBe(true);
    expect(result.cards).toEqual([]);
  });

  it("keeps every card for the other callers of listPrimaryDeckCards", async () => {
    const { deck } = await makeDeck(7);
    const tenant = { schoolId: SCHOOL };
    const user = { id: USER, role: "STUDENT", schoolId: SCHOOL } as never;
    const result = await listPrimaryDeckCards({ db: createTenantDB(harness.db as never, tenant), user, tenant: tenant as never, input: { deckId: deck.id } });
    expect(result!.cards).toHaveLength(7);
  });
});
