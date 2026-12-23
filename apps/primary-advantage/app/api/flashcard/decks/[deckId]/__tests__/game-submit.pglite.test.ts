// @vitest-environment node
/**
 * Task 1b through one of the four routes: two plays of the same deck game both
 * answer 200, on a real Postgres (PGlite) with the real migrations.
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
  primaryGpLedger,
  schools,
  userActivity,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";
import { eq } from "drizzle-orm";
import { POST } from "../words-for-ordering/route";
import { XP_PER_FLASHCARD_GAME_POINT } from "@/lib/authorization";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";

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
    .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
    .returning();
  deckId = deck!.id;
  await h.db.insert(flashcardCards).values([
    { deckId, front: "apple", back: "apple" },
    { deckId, front: "pear", back: "pear" },
  ]);
  state.db = h.db;
  state.user = { id: USER, role: "STUDENT", schoolId: SCHOOL };
});

afterEach(async () => {
  await harness?.close();
  harness = null;
});

const ctx = () => ({ params: Promise.resolve({ deckId }) });
const request = (timer: number) =>
  new Request("http://x/api/flashcard/decks/game", {
    method: "POST",
    body: JSON.stringify({ score: 2, timer }),
  }) as unknown as NextRequest;

describe("POST words-for-ordering, two plays of one deck game", () => {
  it("answers 200 twice and pays each play", async () => {
    const h = harness!;
    expect((await POST(request(10), ctx())).status).toBe(200);
    expect((await POST(request(12), ctx())).status).toBe(200);

    const activities = await h.db
      .select()
      .from(userActivity)
      .where(eq(userActivity.userId, USER));
    expect(activities).toHaveLength(1);
    expect(activities[0]!.timer).toBe(12);

    const logs = await h.db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER));
    expect(logs).toHaveLength(2);

    const grants = await h.db
      .select()
      .from(primaryGpLedger)
      .where(eq(primaryGpLedger.userId, USER));
    expect(grants).toHaveLength(2);

    const [user] = await h.db.select().from(users).where(eq(users.id, USER));
    expect(user!.xp).toBe(2 * 2 * XP_PER_FLASHCARD_GAME_POINT);
  });
});
