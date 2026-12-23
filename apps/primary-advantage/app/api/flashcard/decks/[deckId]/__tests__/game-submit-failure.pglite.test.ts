// @vitest-environment node
/**
 * A play is all or nothing: the activity row, the XP log, the GP grant, and the
 * increase of users.xp are saved together. A failure at one real write leaves
 * nothing of the play, and the next request is saved once and paid once.
 *
 * Source: game-submit-failure-adversarial.pglite.test.ts of commit 42903b982
 * (adversarial pass, run 15449), with two changes: the handle also wraps the tx
 * that transaction gives to its callback (for insert and update of a named
 * table), so a save inside db.transaction really rolls back; and two rows on the
 * users.xp step. The failure is injected at one real statement; every other
 * statement runs on the real Postgres (PGlite) with the real migrations.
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
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
/** The message of the injected statement failure. */
const INJECTED = "injected mid-play failure";

let harness: MigratedTestDb | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

async function seed(): Promise<string> {
  harness = await createMigratedTestDb();
  const h = harness;
  await h.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await h.db.insert(users).values({
    id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL,
  });
  const [deck] = await h.db
    .insert(flashcardDecks)
    .values({ userId: USER, name: "Vocabulary", type: "VOCABULARY" })
    .returning();
  await h.db.insert(flashcardCards).values([
    { deckId: deck!.id, front: "apple-1", back: "apple-1" },
    { deckId: deck!.id, front: "apple-2", back: "apple-2" },
  ]);
  state.user = { id: USER, role: "STUDENT", schoolId: SCHOOL };
  return deck!.id;
}

/** The part of a database handle that these rows use. */
type FaultHandle = {
  transaction: (fn: (tx: FaultHandle) => Promise<unknown>) => Promise<unknown>;
  insert: (table: unknown) => { values: (row: unknown) => Promise<unknown> };
  update: (table: unknown) => {
    set: (values: unknown) => { where: (condition: unknown) => Promise<unknown> };
  };
};

/**
 * A database handle that runs every statement on the real database and throws
 * at one named table, the way a failed statement fails mid-play. The insert and
 * the update of the table fail on the handle and inside the tx that
 * `transaction` gives to its callback, so a save in a transaction rolls back.
 * @param real The real database handle.
 * @param failTable The table whose insert or update must fail.
 * @returns The handle to pass to the route.
 */
function failingAt(real: object, failTable: unknown): FaultHandle {
  const wrap = (handle: object): FaultHandle =>
    new Proxy(handle, {
      get(target, prop) {
        if (prop === "insert" || prop === "update") {
          return (table: unknown) => {
            if (table === failTable) throw new Error(INJECTED);
            return (target as Record<PropertyKey, (t: unknown) => unknown>)[prop](table);
          };
        }
        if (prop === "transaction") {
          return (fn: (tx: unknown) => unknown) =>
            (target as { transaction: (cb: (tx: unknown) => unknown) => unknown }).transaction(
              (tx: unknown) => fn(wrap(tx as object)),
            );
        }
        const value = (target as Record<PropertyKey, unknown>)[prop];
        return typeof value === "function"
          ? (value as (...args: unknown[]) => unknown).bind(target)
          : value;
      },
    }) as FaultHandle;
  return wrap(real);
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

describe("a deck game play that fails in the middle", () => {
  // Control row: proves the handle injects inside the transaction and that the
  // transaction rolls back the write that ran before the fault.
  it("the handle fails inside the transaction and the transaction rolls back", async () => {
    await seed();
    const handle = failingAt(harness!.db, xpLogs);

    await expect(
      handle.transaction(async (tx) => {
        await tx.insert(userActivity).values({
          userId: USER,
          activityType: "SENTENCE_MATCHING",
          targetId: "deck-1",
          completed: true,
        });
        await tx.insert(xpLogs).values({
          userId: USER,
          xpEarned: 1,
          activityId: "control-row",
          activityType: "SENTENCE_MATCHING",
        });
      }),
    ).rejects.toThrow(INJECTED);

    expect(await rowsOf(userActivity)).toHaveLength(0);
  }, 60_000);

  it("a play that fails at the XP log writes nothing", async () => {
    const deckId = await seed();
    state.db = failingAt(harness!.db, xpLogs);

    await expect(postWordsForOrdering(request(11), ctx(deckId))).rejects.toThrow(INJECTED);

    expect(await rowsOf(userActivity)).toHaveLength(0);
    expect(await rowsOf(xpLogs)).toHaveLength(0);
    expect(await rowsOf(primaryGpLedger)).toHaveLength(0);
    expect(await xpOf(USER)).toBe(0);
    expect(await xpOf(USER)).toBe(await logSum(USER));
  }, 60_000);

  it("a play that fails at the GP grant writes nothing and keeps the XP sum", async () => {
    const deckId = await seed();
    state.db = failingAt(harness!.db, primaryGpLedger);

    await expect(postWordsForOrdering(request(11), ctx(deckId))).rejects.toThrow(INJECTED);

    expect(await rowsOf(userActivity)).toHaveLength(0);
    expect(await rowsOf(xpLogs)).toHaveLength(0);
    expect(await rowsOf(primaryGpLedger)).toHaveLength(0);
    expect(await xpOf(USER)).toBe(0);
    expect(await xpOf(USER)).toBe(await logSum(USER));
  }, 60_000);

  it("a play that fails at the users.xp increase writes nothing of the play and keeps users.xp", async () => {
    const deckId = await seed();
    state.db = failingAt(harness!.db, users);

    await expect(postWordsForOrdering(request(11), ctx(deckId))).rejects.toThrow(INJECTED);

    expect(await rowsOf(userActivity)).toHaveLength(0);
    expect(await rowsOf(xpLogs)).toHaveLength(0);
    expect(await rowsOf(primaryGpLedger)).toHaveLength(0);
    expect(await xpOf(USER)).toBe(0);
  }, 60_000);

  it("after the users.xp failure, the same request is saved once and paid once", async () => {
    const deckId = await seed();
    state.db = failingAt(harness!.db, users);
    await expect(postWordsForOrdering(request(11), ctx(deckId))).rejects.toThrow(INJECTED);

    state.db = harness!.db;
    const response = await postWordsForOrdering(request(11), ctx(deckId));
    expect(response.status).toBe(200);

    expect(await rowsOf(userActivity)).toHaveLength(1);
    expect(await rowsOf(xpLogs)).toHaveLength(1);
    expect(await rowsOf(primaryGpLedger)).toHaveLength(1);
    expect(await xpOf(USER)).toBe(4);
  }, 60_000);
});
