// @vitest-environment node
/**
 * Task 4: one test of the whole way on a real Postgres (PGlite): save words,
 * review them, then read the dashboard numbers and the study session.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Rating } from "ts-fsrs";
import { schools, users } from "@reading-advantage/db";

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

import { getDashboardData, getDeckCards, reviewCard, saveFlashcard } from "../flashcard";
import { currentUser } from "@/lib/session";
import { createTestDb, type TestDb } from "@/server/models/__tests__/helpers/testDb";

const DAY = 24 * 60 * 60 * 1000;
const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const T0 = new Date("2026-12-23T08:00:00.000Z");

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
  vi.mocked(currentUser).mockResolvedValue({ id: USER, role: "STUDENT", schoolId: SCHOOL } as never);
  await harness.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await harness.db.insert(users).values({ id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL });
});

afterEach(() => {
  vi.useRealTimers();
});

const words = Array.from({ length: 6 }, (_, i) => ({
  vocabulary: `word-${i + 1}`,
  cardDefinition: { en: "", th: "", cn: "", tw: "", vi: "" },
  cardStartTime: 0,
  cardEndTime: 1,
  cardAudioUrl: "",
}));

describe("the My Words way: save, review, dashboard, session", () => {
  it("runs the whole way on PGlite", async () => {
    const saved = await saveFlashcard("article-1", words as never);
    expect(saved.status).toBe(200);

    let dashboard = await getDashboardData();
    let deck = dashboard.decks[0]!;
    expect(deck.totalCards).toBe(6);
    expect(deck.newCards).toBe(6);
    expect(deck.dueCards).toBe(6);
    expect(deck.learningCards).toBe(0);
    expect(deck.reviewCards).toBe(0);

    let session = await getDeckCards(deck.id);
    expect(session.cards).toHaveLength(6);

    const reviewed = session.cards.slice(0, 2).map((card) => card.id);
    for (const id of reviewed) {
      expect(((await reviewCard(id, Rating.Good)) as { success: boolean }).success).toBe(true);
    }

    dashboard = await getDashboardData();
    deck = dashboard.decks[0]!;
    expect(deck.newCards).toBe(4);
    expect(deck.learningCards).toBe(2);
    expect(deck.reviewCards).toBe(0);
    expect(deck.dueCards).toBe(4);

    session = await getDeckCards(deck.id);
    expect(session.cards).toHaveLength(4);
    expect(session.cards.some((card) => reviewed.includes(card.id))).toBe(false);

    // Time passes: the reviewed cards are due again and come before the new ones.
    vi.setSystemTime(new Date(T0.getTime() + 30 * DAY));
    session = await getDeckCards(deck.id);
    expect(session.cards).toHaveLength(6);
    expect(session.cards.slice(0, 2).map((card) => card.id).sort()).toEqual([...reviewed].sort());

    dashboard = await getDashboardData();
    deck = dashboard.decks[0]!;
    expect(deck.dueCards).toBe(6);
    expect(deck.learningCards).toBe(0);
    expect(deck.newCards).toBe(4);
    expect(deck.reviewCards).toBe(2);
  });
});
