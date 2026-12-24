// @vitest-environment node
/**
 * Adversarial rows for the next review date after special histories: a year of
 * absence, Again after a long good history, only Again, and only Easy. Every
 * next date is after the review and never beyond the maximum interval of
 * 36500 days. The fuzz is on, so the rows compare and bound, never exact days.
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
const MAX_INTERVAL_DAYS = 36500;
const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const T0 = new Date("2026-12-23T08:00:00.000Z");
const ABSENCE_DAYS = [365, 300, 240, 180, 120, 60];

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

async function makeCards(count: number) {
  const [deck] = await harness.db
    .insert(flashcardDecks)
    .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
    .returning();
  const cards = await harness.db
    .insert(flashcardCards)
    .values(Array.from({ length: count }, (_, i) => ({ deckId: deck!.id, front: `word-${i + 1}`, back: `word-${i + 1}` })))
    .returning();
  return cards;
}

/** Saves the long good history of six Good reviews over the year before T0. */
async function seedGoodHistory(cardId: string): Promise<void> {
  await harness.db.insert(cardReviews).values(
    ABSENCE_DAYS.map((days) => ({
      cardId,
      rating: Rating.Good,
      reviewedAt: new Date(T0.getTime() - days * DAY),
    })),
  );
  await harness.db.insert(flashcardProgress).values({
    userId: USER,
    cardId,
    lastReviewedAt: new Date(T0.getTime() - 60 * DAY),
    nextReviewAt: new Date(T0.getTime() - 60 * DAY),
    correctCount: ABSENCE_DAYS.length,
  });
}

function expectSensible(result: ReviewResult, at: Date) {
  expect(result.success).toBe(true);
  const due = result.nextReviewAt!.getTime();
  expect(due).toBeGreaterThanOrEqual(at.getTime());
  expect(due).toBeLessThanOrEqual(at.getTime() + MAX_INTERVAL_DAYS * DAY);
}

describe("the next date after special histories", () => {
  it("a year of absence: after now, within the maximum, and longer than a fresh card", async () => {
    const [mature, fresh] = await makeCards(2);
    await seedGoodHistory(mature!.id);

    const matureResult = (await reviewCard(mature!.id, Rating.Good)) as ReviewResult;
    const freshResult = (await reviewCard(fresh!.id, Rating.Good)) as ReviewResult;
    expectSensible(matureResult, T0);
    expectSensible(freshResult, T0);
    expect(matureResult.nextReviewAt!.getTime()).toBeGreaterThan(freshResult.nextReviewAt!.getTime());
  });

  it("Again after a long good history: after now, within the maximum, shorter than Good", async () => {
    const [againCard, goodCard] = await makeCards(2);
    await seedGoodHistory(againCard!.id);
    await seedGoodHistory(goodCard!.id);

    const againResult = (await reviewCard(againCard!.id, Rating.Again)) as ReviewResult;
    const goodResult = (await reviewCard(goodCard!.id, Rating.Good)) as ReviewResult;
    expectSensible(againResult, T0);
    expectSensible(goodResult, T0);
    expect(againResult.nextReviewAt!.getTime()).toBeLessThan(goodResult.nextReviewAt!.getTime());
  });

  it("only Again, five times: every next date stays near and never in the past", async () => {
    const [card] = await makeCards(1);
    let at = T0;
    for (let i = 0; i < 5; i++) {
      vi.setSystemTime(at);
      const result = (await reviewCard(card!.id, Rating.Again)) as ReviewResult;
      expectSensible(result, at);
      expect(result.nextReviewAt!.getTime()).toBeLessThanOrEqual(at.getTime() + 7 * DAY);
      at = result.nextReviewAt!;
    }
  });

  it("only Easy, four times: every next date is after now and within the maximum", async () => {
    const [card] = await makeCards(1);
    let at = T0;
    for (let i = 0; i < 4; i++) {
      vi.setSystemTime(at);
      const result = (await reviewCard(card!.id, Rating.Easy)) as ReviewResult;
      expectSensible(result, at);
      at = result.nextReviewAt!;
    }
  });
});
