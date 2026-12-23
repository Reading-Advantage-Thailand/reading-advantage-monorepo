// @vitest-environment node
/**
 * A (Review B, F1): the daily XP limit of the four deck games.
 *
 * The four deck game types (matching, cloze, ordering, word ordering) together pay
 * at most 50 XP to one student in one Bangkok day. Every play is still saved: the
 * activity row is refreshed and each play writes its own XP log, with the XP that
 * was really paid (0 after the limit; the rest when a play crosses it).
 * `recordDeckGame` returns the XP that was paid as a number, and the four routes
 * add exactly this number to `users.xp`. The clock is `result.now`; the day start
 * is `bangkokDayStart` of packages/domain/src/primary-avatar/gp.ts.
 *
 * Real Postgres (PGlite) with the real migrations, as in
 * flashcard-game-submit.pglite.test.ts.
 */
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  schools,
  userActivity,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";
import { recordDeckGame, type DeckGameResult } from "../flashcard-game-submit";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";
const OTHER_USER = "student-2";

/** 2026-12-23 17:00 in Bangkok. */
const DAY = new Date("2026-12-23T10:00:00.000Z");

/** The four deck game types, as the routes write them. */
const MATCHING = "SENTENCE_MATCHING";
const CLOZE = "SENTENCE_CLOZE_TEST";
const ORDERING = "SENTENCE_ORDERING";
const WORD_ORDERING = "SENTENCE_WORD_ORDERING";

const PLAY: DeckGameResult = {
  userId: USER,
  schoolId: SCHOOL,
  activityType: WORD_ORDERING,
  deckId: "deck-1",
  timer: 10,
  xpEarned: 10,
};

let harness: MigratedTestDb | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

async function seedUsers(): Promise<void> {
  await harness!.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await harness!.db.insert(users).values([
    { id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId: SCHOOL },
    { id: OTHER_USER, username: "bob", displayUsername: "Bob", role: "STUDENT", schoolId: SCHOOL },
  ]);
}

/**
 * Calls the function under test with the injected clock. `now` is the clock of the
 * fixed decision and the type gains it in Green; the cast keeps this file valid today.
 * @param over Fields that replace the base play.
 * @returns The XP that was paid.
 */
async function play(over: Partial<DeckGameResult> & { now?: Date } = {}): Promise<unknown> {
  return recordDeckGame(harness!.db, { ...PLAY, ...over } as DeckGameResult);
}

async function seedPaidXp(params: {
  userId?: string;
  activityType: string;
  xpEarned: number;
  createdAt: Date;
}): Promise<void> {
  await harness!.db.insert(xpLogs).values({
    userId: params.userId ?? USER,
    xpEarned: params.xpEarned,
    activityId: `seed-${crypto.randomUUID()}`,
    activityType: params.activityType,
    createdAt: params.createdAt,
  });
}

async function logsOf(userId: string = USER) {
  return harness!.db.select().from(xpLogs).where(eq(xpLogs.userId, userId));
}

describe("recordDeckGame: the daily XP limit", () => {
  it("pays a play under the limit in full", async () => {
    harness = await createMigratedTestDb();
    await seedUsers();

    await expect(play({ xpEarned: 10, now: DAY })).resolves.toBe(10);

    const logs = await logsOf();
    expect(logs).toHaveLength(1);
    expect(logs[0]!.xpEarned).toBe(10);
  }, 60_000);

  it("pays only the rest when a play crosses the limit", async () => {
    harness = await createMigratedTestDb();
    await seedUsers();
    await seedPaidXp({ activityType: MATCHING, xpEarned: 45, createdAt: DAY });

    await expect(play({ xpEarned: 10, now: DAY })).resolves.toBe(5);

    const logs = await logsOf();
    expect(logs).toHaveLength(2);
    expect(logs.find((log) => log.activityType === WORD_ORDERING)?.xpEarned).toBe(5);
  }, 60_000);

  it("pays 0 after the limit and still saves the play", async () => {
    harness = await createMigratedTestDb();
    await seedUsers();
    await seedPaidXp({ activityType: MATCHING, xpEarned: 50, createdAt: DAY });

    await expect(play({ xpEarned: 10, now: DAY })).resolves.toBe(0);

    const activities = await harness.db
      .select()
      .from(userActivity)
      .where(eq(userActivity.userId, USER));
    expect(activities).toHaveLength(1);
    const logs = await logsOf();
    expect(logs).toHaveLength(2);
    expect(logs.find((log) => log.activityType === WORD_ORDERING)?.xpEarned).toBe(0);
  }, 60_000);

  it("counts the four deck game types together", async () => {
    harness = await createMigratedTestDb();
    await seedUsers();
    await seedPaidXp({ activityType: MATCHING, xpEarned: 20, createdAt: DAY });
    await seedPaidXp({ activityType: CLOZE, xpEarned: 20, createdAt: DAY });
    await seedPaidXp({ activityType: ORDERING, xpEarned: 5, createdAt: DAY });

    await expect(play({ xpEarned: 10, now: DAY })).resolves.toBe(5);
  }, 60_000);

  it("does not count XP of other types (an article, a lesson)", async () => {
    harness = await createMigratedTestDb();
    await seedUsers();
    await seedPaidXp({ activityType: "ARTICLE_READ", xpEarned: 50, createdAt: DAY });
    await seedPaidXp({ activityType: "MC_QUESTION", xpEarned: 50, createdAt: DAY });

    await expect(play({ xpEarned: 10, now: DAY })).resolves.toBe(10);
  }, 60_000);

  it("gives another student an own limit", async () => {
    harness = await createMigratedTestDb();
    await seedUsers();
    await seedPaidXp({ userId: OTHER_USER, activityType: WORD_ORDERING, xpEarned: 50, createdAt: DAY });

    await expect(play({ xpEarned: 10, now: DAY })).resolves.toBe(10);
  }, 60_000);

  it("starts the next Bangkok day at 0: a play at 16:59 UTC and one at 17:00 UTC", async () => {
    harness = await createMigratedTestDb();
    await seedUsers();
    // Fixed future times: the real clock of a later run stays before the second
    // day start, so the first log cannot join the second day by its default time.
    const before = new Date("2030-01-01T16:59:00.000Z");
    const after = new Date("2030-01-01T17:00:00.000Z");

    await expect(play({ xpEarned: 50, now: before })).resolves.toBe(50);
    await expect(play({ xpEarned: 10, now: after })).resolves.toBe(10);
  }, 60_000);

  it("keeps the limit under the pre-0076 ledger key (through 0075)", async () => {
    harness = await createMigratedTestDb({ through: "0075" });
    await seedUsers();
    await seedPaidXp({ activityType: MATCHING, xpEarned: 45, createdAt: DAY });

    await expect(play({ xpEarned: 10, now: DAY })).resolves.toBe(5);

    const logs = await logsOf();
    expect(logs).toHaveLength(2);
    expect(logs.find((log) => log.activityType === WORD_ORDERING)?.xpEarned).toBe(5);
  }, 60_000);
});
