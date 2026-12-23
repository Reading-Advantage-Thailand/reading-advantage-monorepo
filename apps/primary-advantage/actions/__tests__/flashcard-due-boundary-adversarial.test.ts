// @vitest-environment node
/**
 * Adversarial rows for the counts and the study session. The three counts and
 * the session must agree at the exact due moment: equal to now, one
 * millisecond before, and one millisecond after. Random decks keep the sum rule.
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

import { getDashboardData, getDeckCards } from "../flashcard";
import { isCardDue } from "@/lib/flashcard-due";
import { currentUser } from "@/lib/session";
import { createTestDb, type TestDb } from "@/server/models/__tests__/helpers/testDb";

const DAY = 24 * 60 * 60 * 1000;
const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const T0 = new Date("2026-12-23T08:00:00.000Z");

type DashboardRow = { totalCards: number; dueCards: number; newCards: number; learningCards: number; reviewCards: number };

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

async function setProgress(cardId: string, nextReviewAt: Date | null) {
  await harness.db.insert(flashcardProgress).values({
    userId: USER,
    cardId,
    nextReviewAt,
    lastReviewedAt: nextReviewAt ?? new Date(T0.getTime() - 5 * DAY),
  });
}

async function dashboardRow(deckId: string): Promise<DashboardRow> {
  const dashboard = await getDashboardData();
  const row = dashboard.decks.find((entry) => entry.id === deckId);
  if (!row) throw new Error("deck row missing");
  return row;
}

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

function expectSumRule(row: DashboardRow) {
  expect(row.newCards + row.reviewCards + row.learningCards).toBe(row.totalCards);
  expect(row.dueCards).toBe(row.newCards + row.reviewCards);
}

describe("the due rule and the counts", () => {
  it("the one due rule at the exact boundary", () => {
    expect(isCardDue(undefined, T0)).toBe(true);
    expect(isCardDue({ nextReviewAt: null }, T0)).toBe(true);
    expect(isCardDue({ nextReviewAt: new Date(T0.getTime()) }, T0)).toBe(true);
    expect(isCardDue({ nextReviewAt: new Date(T0.getTime() - 1) }, T0)).toBe(true);
    expect(isCardDue({ nextReviewAt: new Date(T0.getTime() + 1) }, T0)).toBe(false);
  });

  it("the counts and the session agree at the exact due moment", async () => {
    const { deck, cards } = await makeDeck(6);
    const [fresh, atNow, beforeNow, afterNow, noDate, later] = cards;
    // fresh has no progress row; the rest are reviewed.
    await setProgress(atNow!.id, new Date(T0.getTime()));
    await setProgress(beforeNow!.id, new Date(T0.getTime() - 1));
    await setProgress(afterNow!.id, new Date(T0.getTime() + 1));
    await setProgress(noDate!.id, null);
    await setProgress(later!.id, new Date(T0.getTime() + DAY));

    let row = await dashboardRow(deck.id);
    expect(row).toMatchObject({ totalCards: 6, newCards: 1, reviewCards: 3, learningCards: 2, dueCards: 4 });
    expectSumRule(row);
    let session = await getDeckCards(deck.id);
    expect(session.cards.map((card) => card.id)).toEqual([beforeNow!.id, atNow!.id, noDate!.id, fresh!.id]);

    // One millisecond later the card due at now plus one millisecond joins.
    vi.setSystemTime(new Date(T0.getTime() + 1));
    row = await dashboardRow(deck.id);
    expect(row).toMatchObject({ totalCards: 6, newCards: 1, reviewCards: 4, learningCards: 1, dueCards: 5 });
    expectSumRule(row);
    session = await getDeckCards(deck.id);
    expect(session.cards.map((card) => card.id)).toEqual([beforeNow!.id, atNow!.id, afterNow!.id, noDate!.id, fresh!.id]);

    // One millisecond earlier the card due at now is not due yet.
    vi.setSystemTime(new Date(T0.getTime() - 1));
    row = await dashboardRow(deck.id);
    expect(row).toMatchObject({ totalCards: 6, newCards: 1, reviewCards: 2, learningCards: 3, dueCards: 3 });
    expectSumRule(row);
    session = await getDeckCards(deck.id);
    expect(session.cards.map((card) => card.id)).toEqual([beforeNow!.id, noDate!.id, fresh!.id]);
  });

  it("a deck of five with one due: counts and session say the same", async () => {
    const { deck, cards } = await makeDeck(5);
    await setProgress(cards[0]!.id, new Date(T0.getTime() - 2 * DAY));
    for (const card of cards.slice(1)) {
      await setProgress(card.id, new Date(T0.getTime() + (1 + cards.indexOf(card)) * DAY));
    }

    const row = await dashboardRow(deck.id);
    expect(row).toMatchObject({ totalCards: 5, newCards: 0, reviewCards: 1, learningCards: 4, dueCards: 1 });
    expectSumRule(row);
    const session = await getDeckCards(deck.id);
    expect(session.cards.map((card) => card.id)).toEqual([cards[0]!.id]);
  });

  it("random decks keep the sum rule and the session matches the counts", async () => {
    const rand = mulberry32(778899);
    for (let deckIndex = 0; deckIndex < 3; deckIndex++) {
      const size = 5 + Math.floor(rand() * 8);
      const { deck, cards } = await makeDeck(size);
      const progressDates = new Map<string, Date | null>();
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i]!;
        const roll = rand();
        let nextReviewAt: Date | null;
        if (roll < 0.3) continue; // never reviewed: a new card
        if (roll < 0.55) nextReviewAt = new Date(T0.getTime() - (1 + i + rand()) * DAY);
        else if (roll < 0.7) nextReviewAt = null;
        else nextReviewAt = new Date(T0.getTime() + (1 + i + rand()) * DAY);
        progressDates.set(card.id, nextReviewAt);
        await setProgress(card.id, nextReviewAt);
      }

      // The expected counts from the spec rule, written out in the test.
      let expectedNew = 0;
      let expectedReview = 0;
      let expectedLearning = 0;
      const expectedDueIds: string[] = [];
      for (const card of cards) {
        if (!progressDates.has(card.id)) {
          expectedNew++;
          expectedDueIds.push(card.id);
        } else {
          const date = progressDates.get(card.id)!;
          if (date === null || date.getTime() <= T0.getTime()) {
            expectedReview++;
            expectedDueIds.push(card.id);
          } else {
            expectedLearning++;
          }
        }
      }

      const row = await dashboardRow(deck.id);
      expect(row).toMatchObject({
        totalCards: size,
        newCards: expectedNew,
        reviewCards: expectedReview,
        learningCards: expectedLearning,
        dueCards: expectedNew + expectedReview,
      });
      expectSumRule(row);

      const session = await getDeckCards(deck.id);
      const sessionIds = session.cards.map((card) => card.id);
      expect([...sessionIds].sort()).toEqual([...expectedDueIds].sort());

      // Oldest due date first among the reviewed cards with a date.
      const indexOf = new Map(sessionIds.map((id, index) => [id, index]));
      const datedDue = cards
        .filter((card) => progressDates.has(card.id) && progressDates.get(card.id) !== null)
        .filter((card) => expectedDueIds.includes(card.id))
        .sort((a, b) => progressDates.get(a.id)!.getTime() - progressDates.get(b.id)!.getTime());
      let previousIndex = -1;
      for (const card of datedDue) {
        const index = indexOf.get(card.id)!;
        expect(index).toBeGreaterThan(previousIndex);
        previousIndex = index;
      }
      // New cards come last, after every reviewed card.
      const newIndexes = cards.filter((card) => !progressDates.has(card.id)).map((card) => indexOf.get(card.id)!);
      const reviewedIndexes = sessionIds
        .filter((id) => progressDates.has(id))
        .map((id) => indexOf.get(id)!);
      expect(Math.min(...newIndexes)).toBeGreaterThan(Math.max(...reviewedIndexes));
    }
  });
});
