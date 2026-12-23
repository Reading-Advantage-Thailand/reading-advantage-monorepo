// @vitest-environment node
/**
 * A through the four deck game routes (Review B, F1): users.xp equals the sum of
 * the XP logs, also when the daily limit cuts a play. The four deck game types
 * together pay at most 50 XP to one student in one Bangkok day, and the route
 * adds exactly the XP that was paid.
 *
 * Real Postgres (PGlite) with the real migrations, as in game-submit.pglite.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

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
  schools,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";
import { eq } from "drizzle-orm";
import { POST as postWordsForOrdering } from "../words-for-ordering/route";
import { POST as postMatching } from "../sentences-for-matching/route";
import { POST as postOrdering } from "../sentences-for-ordering/route";
import { POST as postCloze } from "../sentences-for-cloze/route";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
/** 26 cards: a full score pays 52 XP, more than the 50 XP daily limit. */
const CARD_COUNT = 26;

let harness: MigratedTestDb | null = null;
let deckId = "";

beforeEach(async () => {
  harness = await createMigratedTestDb();
  const h = harness;
  await h.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await h.db.insert(users).values({
    id: USER,
    username: "ann",
    displayUsername: "Ann",
    role: "STUDENT",
    schoolId: SCHOOL,
  });
  const [deck] = await h.db
    .insert(flashcardDecks)
    .values({ userId: USER, name: "Deck", type: "VOCABULARY" })
    .returning();
  deckId = deck!.id;
  await h.db.insert(flashcardCards).values(
    Array.from({ length: CARD_COUNT }, (_, index) => ({
      deckId,
      front: `word-${index}`,
      back: `word-${index}`,
    })),
  );
  state.db = h.db;
  state.user = { id: USER, role: "STUDENT", schoolId: SCHOOL };
}, 60_000);

afterEach(async () => {
  await harness?.close();
  harness = null;
});

const ctx = () => ({ params: Promise.resolve({ deckId }) });
const request = (score: number, timer: number) =>
  new Request("http://x/api/flashcard/decks/game", {
    method: "POST",
    body: JSON.stringify({ score, timer }),
  }) as unknown as NextRequest;

type Route = (request: NextRequest, ctx: { params: Promise<{ deckId: string }> }) => Promise<Response>;

/**
 * Plays the route twice and reads the paid XP.
 * @param post The route handler.
 * @param scores The two scores; each score is clamped to the deck and doubled.
 * @returns The sorted XP log amounts, their sum, and the user's XP.
 */
async function playTwice(post: Route, scores: [number, number]) {
  const first = await post(request(scores[0], 10), ctx());
  const second = await post(request(scores[1], 12), ctx());
  expect(first.status).toBe(200);
  expect(second.status).toBe(200);

  const logs = await harness!.db
    .select()
    .from(xpLogs)
    .where(eq(xpLogs.userId, USER));
  const [user] = await harness!.db
    .select()
    .from(users)
    .where(eq(users.id, USER));
  return {
    logs: logs.map((log) => log.xpEarned).sort((a, b) => a - b),
    paid: logs.reduce((sum, log) => sum + log.xpEarned, 0),
    userXp: user!.xp,
  };
}

/** The four deck game routes: the name, the handler, and the two scores. */
const ROUTES: Array<{ name: string; post: Route; scores: [number, number]; logs: number[] }> = [
  // 24 correct pays 48 XP; the second play pays the 2 XP that are left.
  { name: "words-for-ordering", post: postWordsForOrdering, scores: [24, 26], logs: [2, 48] },
  { name: "sentences-for-matching", post: postMatching, scores: [26, 26], logs: [0, 50] },
  { name: "sentences-for-ordering", post: postOrdering, scores: [26, 26], logs: [0, 50] },
  { name: "sentences-for-cloze", post: postCloze, scores: [26, 26], logs: [0, 50] },
];

describe.each(ROUTES)("POST $name: two plays in one Bangkok day", ({ post, scores, logs: expectedLogs }) => {
  it("caps the day at 50 XP and keeps users.xp equal to the XP logs", async () => {
    const { logs, paid, userXp } = await playTwice(post, scores);

    expect(logs).toEqual(expectedLogs);
    expect(paid).toBe(50);
    expect(userXp).toBe(paid);
  }, 60_000);
});
