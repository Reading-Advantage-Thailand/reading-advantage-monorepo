// @vitest-environment node
/**
 * Adversarial rows for the one-transaction repair (0ae6a4753): a failure at
 * each write of `recordDeckGame`, then the same request again. After the retry
 * exactly one play is saved, and the sum of the XP logs, the GP ledger and
 * users.xp agree.
 *
 * The failure is injected at one real statement; every other statement runs on
 * the real Postgres (PGlite) with the real migrations. The present rows of
 * game-submit-failure.pglite.test.ts stop at "writes nothing" for the XP log
 * and the GP grant; each row here continues with the same request again and
 * checks the three sums. The route is sentences-for-matching, which those rows
 * do not use.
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
import { POST as postMatching } from "../sentences-for-matching/route";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
/** The message of the injected statement failure. */
const INJECTED = "injected write failure";
/** score 2 on a deck of two cards: 4 XP. */
const PAID = 4;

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
  const [row] = await harness!.db.select().from(users).where(eq(users.id, userId));
  return row!.xp;
}

async function logSum(userId: string): Promise<number> {
  const logs = await rowsOf<{ userId: string; xpEarned: number }>(xpLogs);
  return logs.filter((log) => log.userId === userId).reduce((sum, log) => sum + log.xpEarned, 0);
}

async function gpSum(userId: string): Promise<number> {
  const grants = await rowsOf<{ userId: string; delta: number }>(primaryGpLedger);
  return grants
    .filter((grant) => grant.userId === userId)
    .reduce((sum, grant) => sum + grant.delta, 0);
}

/**
 * Fails one write of the first request, sends the same request again, and
 * returns what the three ledgers hold afterwards.
 * @param deckId The deck of the caller.
 * @param failTable The table whose write must fail on the first request.
 * @returns The paid XP of the retry and the three sums.
 */
async function failThenRetry(deckId: string, failTable: unknown): Promise<{
  retryStatus: number;
  retryBody: { success: boolean; xpEarned: number };
  activities: number;
  logs: number;
  grants: number;
  xp: number;
  logSum: number;
  gpSum: number;
}> {
  state.db = failingAt(harness!.db, failTable);
  await expect(postMatching(request(11), ctx(deckId))).rejects.toThrow(INJECTED);

  // Nothing of the failed play may stay.
  expect(await rowsOf(userActivity)).toHaveLength(0);
  expect(await rowsOf(xpLogs)).toHaveLength(0);
  expect(await rowsOf(primaryGpLedger)).toHaveLength(0);
  expect(await xpOf(USER)).toBe(0);

  state.db = harness!.db;
  const response = await postMatching(request(11), ctx(deckId));
  const retryBody = (await response.json()) as { success: boolean; xpEarned: number };

  return {
    retryStatus: response.status,
    retryBody,
    activities: (await rowsOf(userActivity)).length,
    logs: (await rowsOf(xpLogs)).length,
    grants: (await rowsOf(primaryGpLedger)).length,
    xp: await xpOf(USER),
    logSum: await logSum(USER),
    gpSum: await gpSum(USER),
  };
}

describe("one play, one transaction, then the same request again", () => {
  it("a failure at the activity row writes nothing, and the retry saves once and pays once", async () => {
    const deckId = await seed();
    const after = await failThenRetry(deckId, userActivity);

    expect(after.retryStatus).toBe(200);
    expect(after.retryBody).toEqual({ success: true, xpEarned: PAID });
    expect(after.activities).toBe(1);
    expect(after.logs).toBe(1);
    expect(after.grants).toBe(1);
    expect(after.xp).toBe(PAID);
    expect(after.xp).toBe(after.logSum);
    expect(after.xp).toBe(after.gpSum);
  }, 60_000);

  it("a failure at the XP log writes nothing, and the retry saves once and pays once", async () => {
    const deckId = await seed();
    const after = await failThenRetry(deckId, xpLogs);

    expect(after.retryStatus).toBe(200);
    expect(after.retryBody).toEqual({ success: true, xpEarned: PAID });
    expect(after.activities).toBe(1);
    expect(after.logs).toBe(1);
    expect(after.grants).toBe(1);
    expect(after.xp).toBe(PAID);
    expect(after.xp).toBe(after.logSum);
    expect(after.xp).toBe(after.gpSum);
  }, 60_000);

  it("a failure at the GP grant writes nothing, and the retry saves once and pays once", async () => {
    const deckId = await seed();
    const after = await failThenRetry(deckId, primaryGpLedger);

    expect(after.retryStatus).toBe(200);
    expect(after.retryBody).toEqual({ success: true, xpEarned: PAID });
    expect(after.activities).toBe(1);
    expect(after.logs).toBe(1);
    expect(after.grants).toBe(1);
    expect(after.xp).toBe(PAID);
    expect(after.xp).toBe(after.logSum);
    expect(after.xp).toBe(after.gpSum);
  }, 60_000);

  it("a failure at the users.xp increase writes nothing, and the retry's three sums agree", async () => {
    const deckId = await seed();
    const after = await failThenRetry(deckId, users);

    expect(after.retryStatus).toBe(200);
    expect(after.retryBody).toEqual({ success: true, xpEarned: PAID });
    expect(after.activities).toBe(1);
    expect(after.logs).toBe(1);
    expect(after.grants).toBe(1);
    expect(after.xp).toBe(PAID);
    expect(after.xp).toBe(after.logSum);
    expect(after.xp).toBe(after.gpSum);
  }, 60_000);
});
