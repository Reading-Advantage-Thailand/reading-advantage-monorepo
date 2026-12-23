// @vitest-environment node
/**
 * Adversarial rows for the lock of `recordDeckGame` (repair 0ae6a4753).
 *
 * PGlite has one connection: a second session cannot exist here, so `FOR
 * UPDATE` can never be seen blocking another transaction. These rows therefore
 * prove only what this harness can prove:
 *
 * 1. the order of the statements inside the transaction: the `users` row is
 *    locked (`for update`) before the XP of the day is read, and the writes
 *    follow in their documented order;
 * 2. two plays of 40 XP started in parallel end at 50 XP together, with the
 *    XP logs, the GP ledger and users.xp agreeing.
 *
 * The blocking behaviour of the lock on a real server stays with Green
 * (green-15435.log:23).
 */
import { afterEach, describe, expect, it } from "vitest";
import { eq, getTableName } from "drizzle-orm";
import { primaryGpLedger, schools, users, xpLogs } from "@reading-advantage/db/schema";
import { recordDeckGame, type DeckGameResult } from "../flashcard-game-submit";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";

let harness: MigratedTestDb | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

async function seed(): Promise<void> {
  harness = await createMigratedTestDb();
  await harness.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await harness.db.insert(users).values({
    id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL,
  });
}

const play = (xpEarned: number, deckId: string): DeckGameResult => ({
  userId: USER,
  schoolId: SCHOOL,
  activityType: "SENTENCE_MATCHING",
  deckId,
  timer: 10,
  xpEarned,
});

/**
 * A database handle that records every statement of the transaction in order:
 * `select:<table>`, `for:<mode>`, `insert:<table>`, `update:<table>`.
 * @param real The real database handle.
 * @param events The array the records go into.
 * @returns The handle to pass to `recordDeckGame`.
 */
function recording(real: object, events: string[]): object {
  const nameOf = (table: unknown): string => {
    try {
      return getTableName(table as never);
    } catch {
      return "unknown";
    }
  };
  /** Keeps the builder chain recorded: `where` and `orderBy` return a proxy again. */
  const chain = (builder: object): object =>
    new Proxy(builder, {
      get(target, prop) {
        if (prop === "for") {
          return (...args: unknown[]) => {
            events.push(`for:${String(args[0])}`);
            const method = (target as Record<PropertyKey, (...a: unknown[]) => unknown>)["for"];
            return method.apply(target, args);
          };
        }
        if (prop === "where" || prop === "orderBy") {
          return (...args: unknown[]) =>
            chain((target as Record<PropertyKey, (...a: unknown[]) => object>)[prop](...args));
        }
        const value = (target as Record<PropertyKey, unknown>)[prop];
        return typeof value === "function"
          ? (value as (...args: unknown[]) => unknown).bind(target)
          : value;
      },
    });
  const wrap = (handle: object): object =>
    new Proxy(handle, {
      get(target, prop) {
        if (prop === "select") {
          return (...args: unknown[]) => {
            const builder = (target as Record<PropertyKey, (...a: unknown[]) => unknown>)["select"](...args);
            return new Proxy(builder as object, {
              get(b, p) {
                if (p === "from") {
                  return (table: unknown) => {
                    events.push(`select:${nameOf(table)}`);
                    return chain((b as Record<PropertyKey, (t: unknown) => object>).from(table));
                  };
                }
                const v = (b as Record<PropertyKey, unknown>)[p];
                return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(b) : v;
              },
            });
          };
        }
        if (prop === "insert" || prop === "update") {
          return (table: unknown) => {
            events.push(`${String(prop)}:${nameOf(table)}`);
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
    });
  return wrap(real);
}

describe("recordDeckGame: what one connection can prove about the lock", () => {
  it("locks the users row before it reads the XP of the day, then writes in order", async () => {
    await seed();
    const events: string[] = [];
    const handle = recording(harness!.db, events);

    await expect(
      recordDeckGame(handle as never, play(40, "deck-1")),
    ).resolves.toBe(40);

    expect(events).toEqual([
      // The lock: the users row, with for("update"), comes first.
      "select:users",
      "for:update",
      // The read of the day's XP comes after the lock.
      "select:xp_logs",
      // Then the four writes in their documented order.
      "insert:user_activity",
      "insert:xp_logs",
      "select:primary_gp_ledger",
      "insert:primary_gp_ledger",
      "update:users",
    ]);
    // The order itself is the claim: the lock precedes the sum.
    expect(events.indexOf("for:update")).toBeLessThan(events.indexOf("select:xp_logs"));
  }, 60_000);

  it("two plays of 40 XP started in parallel pay 50 XP together and the three sums agree", async () => {
    await seed();

    const [first, second] = await Promise.all([
      recordDeckGame(harness!.db, play(40, "deck-1")),
      recordDeckGame(harness!.db, play(40, "deck-2")),
    ]);

    // On one connection the two transactions run one after the other, so the
    // second play reads the day after the first one wrote: 40 + 10, not 40 + 40.
    // This row proves the observable outcome here, not that FOR UPDATE blocks a
    // second session; PGlite cannot show that.
    expect(first + second).toBe(50);

    const logs = await harness!.db.select().from(xpLogs).where(eq(xpLogs.userId, USER));
    expect(logs.map((log) => log.xpEarned).sort((a, b) => a - b)).toEqual([10, 40]);
    const logSum = logs.reduce((sum, log) => sum + log.xpEarned, 0);
    expect(logSum).toBe(50);

    const grants = await harness!.db
      .select()
      .from(primaryGpLedger)
      .where(eq(primaryGpLedger.userId, USER));
    const gpSum = grants.reduce((sum, grant) => sum + grant.delta, 0);
    expect(gpSum).toBe(50);

    const [user] = await harness!.db.select().from(users).where(eq(users.id, USER));
    expect(user!.xp).toBe(50);
    expect(user!.xp).toBe(logSum);
    expect(user!.xp).toBe(gpSum);
  }, 60_000);
});
