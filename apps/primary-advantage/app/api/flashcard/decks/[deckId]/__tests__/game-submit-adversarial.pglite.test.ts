// @vitest-environment node
/**
 * Adversarial rows for the deck game saves through the real routes on a real
 * Postgres (PGlite) with the real migrations: five plays of one deck, two
 * different games on one deck, the same game on two decks, both ledger key
 * states, and the two write refusals. The user XP equals the sum of the logs.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

const state = vi.hoisted(() => ({
  db: null as unknown,
  user: null as unknown,
}));

vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => state.user),
  getCurrentUser: vi.fn(async () => state.user),
}));

vi.mock("@reading-advantage/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@reading-advantage/domain")>();
  return {
    ...actual,
    getTenantDB: () => state.db,
    getUnscopedDB: () => state.db,
  };
});

import {
  flashcardCards,
  flashcardDecks,
  primaryGpLedger,
  schools,
  userActivity,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";
import { POST as postWordsForOrdering } from "../words-for-ordering/route";
import { POST as postSentencesForCloze } from "../sentences-for-cloze/route";
import { XP_PER_FLASHCARD_GAME_POINT } from "@/lib/authorization";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const OTHER_USER = "student-2";
const PLAY_XP = 2 * XP_PER_FLASHCARD_GAME_POINT; // score 2 on a deck of two cards

let harness: MigratedTestDb | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

async function seed(): Promise<void> {
  harness = await createMigratedTestDb();
  const h = harness;
  await h.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await h.db.insert(users).values([
    { id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL },
    { id: OTHER_USER, username: "bob", displayUsername: "Bob", role: "STUDENT", schoolId: SCHOOL },
  ]);
  state.db = h.db;
  state.user = { id: USER, role: "STUDENT", schoolId: SCHOOL };
}

async function makeDeck(front: string): Promise<string> {
  const h = harness!;
  const [deck] = await h.db
    .insert(flashcardDecks)
    .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
    .returning();
  await h.db.insert(flashcardCards).values([
    { deckId: deck!.id, front: `${front}-1`, back: `${front}-1` },
    { deckId: deck!.id, front: `${front}-2`, back: `${front}-2` },
  ]);
  return deck!.id;
}

const ctx = (deckId: string) => ({ params: Promise.resolve({ deckId }) });
const request = (timer: number) =>
  new Request("http://x/api/flashcard/decks/game", {
    method: "POST",
    body: JSON.stringify({ score: 2, timer }),
  }) as unknown as NextRequest;

async function rowsOf<T>(table: unknown): Promise<T[]> {
  const h = harness!;
  return (await (h.db as { select: () => { from: (t: unknown) => Promise<T[]> } })
    .select()
    .from(table)) as T[];
}

async function xpOf(userId: string): Promise<number> {
  const h = harness!;
  const [row] = await h.db.select().from(users).where(eq(users.id, userId));
  return row!.xp;
}

async function logSum(userId: string): Promise<number> {
  const logs = await rowsOf<{ userId: string; xpEarned: number }>(xpLogs);
  return logs.filter((log) => log.userId === userId).reduce((sum, log) => sum + log.xpEarned, 0);
}

describe("deck game saves through the real routes", () => {
  it("five plays of one deck game all save, and the user XP equals the log sum", async () => {
    await seed();
    const deckId = await makeDeck("apple");

    for (let play = 1; play <= 5; play++) {
      const response = await postWordsForOrdering(request(10 + play), ctx(deckId));
      expect(response.status).toBe(200);
    }

    const activities = await rowsOf<{ timer: number | null }>(userActivity);
    expect(activities).toHaveLength(1);
    expect(activities[0]!.timer).toBe(15);

    const logs = await rowsOf<{ xpEarned: number }>(xpLogs);
    expect(logs).toHaveLength(5);

    const grants = await rowsOf<{ sourceKey: string; delta: number }>(primaryGpLedger);
    expect(grants).toHaveLength(5);
    expect(new Set(grants.map((grant) => grant.sourceKey)).size).toBe(5);
    expect(grants.reduce((sum, grant) => sum + grant.delta, 0)).toBe(5 * PLAY_XP);

    expect(await xpOf(USER)).toBe(5 * PLAY_XP);
    expect(await xpOf(USER)).toBe(await logSum(USER));
  }, 60_000);

  it("two different games on one deck each save", async () => {
    await seed();
    const deckId = await makeDeck("pear");

    expect((await postWordsForOrdering(request(11), ctx(deckId))).status).toBe(200);
    expect((await postSentencesForCloze(request(12), ctx(deckId))).status).toBe(200);

    const activities = await rowsOf<{ activityType: string }>(userActivity);
    expect(activities).toHaveLength(2);
    expect(new Set(activities.map((activity) => activity.activityType)).size).toBe(2);

    const logs = await rowsOf<{ xpEarned: number }>(xpLogs);
    expect(logs).toHaveLength(2);
    const grants = await rowsOf<{ sourceKey: string }>(primaryGpLedger);
    expect(grants).toHaveLength(2);
    expect(new Set(grants.map((grant) => grant.sourceKey)).size).toBe(2);

    expect(await xpOf(USER)).toBe(2 * PLAY_XP);
    expect(await xpOf(USER)).toBe(await logSum(USER));
  }, 60_000);

  it("the same game on two decks each saves", async () => {
    await seed();
    const firstDeck = await makeDeck("cat");
    const secondDeck = await makeDeck("dog");

    expect((await postWordsForOrdering(request(11), ctx(firstDeck))).status).toBe(200);
    expect((await postWordsForOrdering(request(12), ctx(secondDeck))).status).toBe(200);

    const activities = await rowsOf<{ targetId: string | null }>(userActivity);
    expect(activities).toHaveLength(2);
    expect(new Set(activities.map((activity) => activity.targetId)).size).toBe(2);

    const logs = await rowsOf<{ xpEarned: number }>(xpLogs);
    expect(logs).toHaveLength(2);
    const grants = await rowsOf<{ sourceKey: string }>(primaryGpLedger);
    expect(grants).toHaveLength(2);

    expect(await xpOf(USER)).toBe(2 * PLAY_XP);
    expect(await xpOf(USER)).toBe(await logSum(USER));
  }, 60_000);

  it("five plays save under the pre-0076 ledger key", async () => {
    harness = await createMigratedTestDb({ through: "0075" });
    const h = harness;
    await h.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
    await h.db.insert(users).values({
      id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL,
    });
    state.db = h.db;
    state.user = { id: USER, role: "STUDENT", schoolId: SCHOOL };
    const [deck] = await h.db
      .insert(flashcardDecks)
      .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
      .returning();
    await h.db.insert(flashcardCards).values([
      { deckId: deck!.id, front: "old-1", back: "old-1" },
      { deckId: deck!.id, front: "old-2", back: "old-2" },
    ]);

    for (let play = 1; play <= 5; play++) {
      const response = await postWordsForOrdering(request(10 + play), ctx(deck!.id));
      expect(response.status).toBe(200);
    }

    const activities = await rowsOf<{ timer: number | null }>(userActivity);
    expect(activities).toHaveLength(1);
    const logs = await rowsOf<{ xpEarned: number }>(xpLogs);
    expect(logs).toHaveLength(5);
    const grants = await rowsOf<{ sourceKey: string }>(primaryGpLedger);
    expect(grants).toHaveLength(5);
    expect(new Set(grants.map((grant) => grant.sourceKey)).size).toBe(5);
    expect(await xpOf(USER)).toBe(5 * PLAY_XP);
    expect(await xpOf(USER)).toBe(await logSum(USER));
  }, 60_000);

  it("another student's deck: the route refuses and writes nothing", async () => {
    await seed();
    const deckId = await makeDeck("pear");
    state.user = { id: OTHER_USER, role: "STUDENT", schoolId: SCHOOL };

    const response = await postWordsForOrdering(request(11), ctx(deckId));
    expect(response.status).toBe(403);

    expect(await rowsOf(userActivity)).toHaveLength(0);
    expect(await rowsOf(xpLogs)).toHaveLength(0);
    expect(await rowsOf(primaryGpLedger)).toHaveLength(0);
    expect(await xpOf(OTHER_USER)).toBe(0);
    expect(await xpOf(USER)).toBe(0);
  }, 60_000);

  it("staff in preview mode: the route refuses and writes nothing", async () => {
    await seed();
    const deckId = await makeDeck("cat");
    state.user = { id: "staff-1", role: "TEACHER", schoolId: SCHOOL };

    const response = await postWordsForOrdering(request(11), ctx(deckId));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: { code: "PREVIEW_READ_ONLY", message: "Preview: not saved" },
    });

    expect(await rowsOf(userActivity)).toHaveLength(0);
    expect(await rowsOf(xpLogs)).toHaveLength(0);
    expect(await rowsOf(primaryGpLedger)).toHaveLength(0);
    expect(await xpOf(USER)).toBe(0);
  }, 60_000);
});
