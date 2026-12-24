// @vitest-environment node
/**
 * Adversarial rows for the repair of reviewCard (b48e59d47): progress rows of
 * one card that old data allows. The present row
 * (flashcard-duplicate-progress-adversarial.test.ts) holds two rows of one
 * student; these rows add the shapes it leaves open:
 *
 * - two rows of one card where one row belongs to another student;
 * - three rows of one card where one row belongs to another student.
 *
 * Every row of the reviewing student moves with its own counts; the row of the
 * other student stays byte for byte; the counts and the session of the
 * dashboard follow the review of the owner only.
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
const OTHER_USER = "student-2";
const T0 = new Date("2026-12-23T08:00:00.000Z");

type ReviewResult = { success: boolean; nextReviewAt?: Date; error?: string };
type ProgressRow = {
  id: string;
  userId: string;
  cardId: string;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: Date | null;
  nextReviewAt: Date | null;
  updatedAt: Date;
};

let harness: TestDb;
let deckId = "";
let cardId = "";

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
  const [deck] = await harness.db
    .insert(flashcardDecks)
    .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
    .returning();
  deckId = deck!.id;
  const [card] = await harness.db
    .insert(flashcardCards)
    .values({ deckId, front: "apple", back: "apple" })
    .returning();
  cardId = card!.id;
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * Seeds progress rows and returns the rows as stored.
 * @param rows The rows to insert.
 * @returns Every progress row of the card, by id.
 */
async function seedRows(
  rows: Array<Partial<ProgressRow> & { userId: string }>,
): Promise<Map<string, ProgressRow>> {
  await harness.db.insert(flashcardProgress).values(
    rows.map((row) => ({
      cardId,
      lastReviewedAt: new Date(T0.getTime() - 2 * DAY),
      nextReviewAt: new Date(T0.getTime() - 2 * DAY),
      correctCount: 0,
      incorrectCount: 0,
      updatedAt: new Date(T0.getTime() - 5 * DAY),
      ...row,
    })),
  );
  return rowsOfCard();
}

/** Every progress row of the card, keyed by id. */
async function rowsOfCard(): Promise<Map<string, ProgressRow>> {
  const rows = (await harness.db
    .select()
    .from(flashcardProgress)
    .where(eq(flashcardProgress.cardId, cardId))) as ProgressRow[];
  return new Map(rows.map((row) => [row.id, row]));
}

/** The ids of the rows of one user, in insertion order of the given list. */
function idsOf(rows: Map<string, ProgressRow>, userId: string): string[] {
  return [...rows.values()].filter((row) => row.userId === userId).map((row) => row.id);
}

describe("reviewCard with progress rows of another student", () => {
  it("two rows of one card, one of them of another student: only the owner's row moves", async () => {
    const seeded = await seedRows([
      { userId: USER, correctCount: 2, incorrectCount: 1 },
      {
        userId: OTHER_USER,
        correctCount: 7,
        incorrectCount: 3,
        lastReviewedAt: new Date(T0.getTime() - 3 * DAY),
        nextReviewAt: new Date(T0.getTime() - 1 * DAY),
        updatedAt: new Date(T0.getTime() - 4 * DAY),
      },
    ]);
    const mineId = idsOf(seeded, USER)[0]!;
    const theirsId = idsOf(seeded, OTHER_USER)[0]!;
    const theirsBefore = seeded.get(theirsId)!;

    // Before the review the dashboard counts the owner's row: due, one card.
    let dashboard = await getDashboardData();
    let deck = dashboard.decks.find((entry) => entry.id === deckId)!;
    expect(deck).toMatchObject({ totalCards: 1, newCards: 0, reviewCards: 1, learningCards: 0, dueCards: 1 });
    expect(deck.newCards + deck.reviewCards + deck.learningCards).toBe(deck.totalCards);

    const result = (await reviewCard(cardId, Rating.Good)) as ReviewResult;
    expect(result.success).toBe(true);
    expect(result.nextReviewAt!.getTime()).toBeGreaterThan(T0.getTime());

    const after = await rowsOfCard();
    const mine = after.get(mineId)!;
    // The owner's row moved and counted the review.
    expect(mine.nextReviewAt!.getTime()).toBeGreaterThan(T0.getTime());
    expect(mine.correctCount).toBe(3);
    expect(mine.incorrectCount).toBe(1);
    // The other student's row did not change in any field.
    const theirs = after.get(theirsId)!;
    expect(theirs).toEqual(theirsBefore);

    // The dashboard and the session follow the owner's row, not the other's.
    dashboard = await getDashboardData();
    deck = dashboard.decks.find((entry) => entry.id === deckId)!;
    expect(deck).toMatchObject({ totalCards: 1, newCards: 0, reviewCards: 0, learningCards: 1, dueCards: 0 });
    expect(deck.newCards + deck.reviewCards + deck.learningCards).toBe(deck.totalCards);
    const session = await getDeckCards(deckId);
    expect(session.cards).toEqual([]);
  }, 30_000);

  it("three rows of one card, one of them of another student: both of the owner's rows move", async () => {
    const seeded = await seedRows([
      { userId: USER, correctCount: 2, incorrectCount: 1 },
      { userId: USER, correctCount: 5, incorrectCount: 0 },
      {
        userId: OTHER_USER,
        correctCount: 9,
        incorrectCount: 4,
        lastReviewedAt: new Date(T0.getTime() - 6 * DAY),
        nextReviewAt: new Date(T0.getTime() - 6 * DAY),
        updatedAt: new Date(T0.getTime() - 7 * DAY),
      },
    ]);
    const mineIds = idsOf(seeded, USER);
    expect(mineIds).toHaveLength(2);
    const theirsId = idsOf(seeded, OTHER_USER)[0]!;
    const theirsBefore = seeded.get(theirsId)!;

    let dashboard = await getDashboardData();
    let deck = dashboard.decks.find((entry) => entry.id === deckId)!;
    expect(deck).toMatchObject({ totalCards: 1, newCards: 0, reviewCards: 1, learningCards: 0, dueCards: 1 });

    const result = (await reviewCard(cardId, Rating.Good)) as ReviewResult;
    expect(result.success).toBe(true);
    expect(result.nextReviewAt!.getTime()).toBeGreaterThan(T0.getTime());

    const after = await rowsOfCard();
    for (const id of mineIds) {
      const row = after.get(id)!;
      expect(row.nextReviewAt!.getTime()).toBeGreaterThan(T0.getTime());
      // The review ran at the frozen clock T0, so the row's last review is
      // exactly T0; it was seeded at T0 - 2 days, so the row moved.
      expect(row.lastReviewedAt!.getTime()).toBe(T0.getTime());
    }
    // Each of the owner's rows counted from its own base: 2 -> 3 and 5 -> 6.
    const counts = mineIds.map((id) => after.get(id)!.correctCount).sort((a, b) => a - b);
    expect(counts).toEqual([3, 6]);
    expect(mineIds.map((id) => after.get(id)!.incorrectCount).sort((a, b) => a - b)).toEqual([0, 1]);
    // The other student's row did not change in any field.
    expect(after.get(theirsId)!).toEqual(theirsBefore);

    dashboard = await getDashboardData();
    deck = dashboard.decks.find((entry) => entry.id === deckId)!;
    expect(deck).toMatchObject({ totalCards: 1, newCards: 0, reviewCards: 0, learningCards: 1, dueCards: 0 });
    const session = await getDeckCards(deckId);
    expect(session.cards).toEqual([]);
  }, 30_000);
});
