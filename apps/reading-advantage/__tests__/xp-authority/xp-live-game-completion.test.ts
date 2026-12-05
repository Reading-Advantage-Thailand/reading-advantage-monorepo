/** @jest-environment node */
jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("./helpers/xp-live-db") as typeof import("./helpers/xp-live-db");
  return helpers.installLiveDb();
});

jest.mock("@reading-advantage/auth", () => {
  const helpers =
    require("./helpers/rate-bucket") as typeof import("./helpers/rate-bucket");
  return helpers.installFaithfulRateLimit();
});

import { and, eq } from "@reading-advantage/db";
import { gameRankings, users, xpLogs } from "@reading-advantage/db/schema";
import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-e1-live";

function gameInput() {
  return {
    gameType: "magic-defense",
    difficulty: "medium",
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: "123e4567-e89b-42d3-a456-426614174200",
    clientTimestamp: Date.now(),
  };
}

function ctxlessComplete(body: unknown) {
  return MagicDefenseController.completeGame(
    liveReq(USER_ID, "http://localhost.test/api/v1/games/complete", body),
  ) as unknown as Promise<Response>;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("E1 live game completion", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
  });

  test("an ordinary completion returns 200 and writes ledger, user, ranking", async () => {
    const db = liveDb();
    const res = await ctxlessComplete(gameInput());
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      xpEarned: number;
      duplicate: boolean;
    };
    expect(body.duplicate).toBe(false);
    expect(body.xpEarned).toBeGreaterThan(0);
    const [user] = await db
      .select({ xp: users.xp })
      .from(users)
      .where(eq(users.id, USER_ID))
      .limit(1);
    expect(user.xp).toBe(body.xpEarned);
    const logs = await db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER_ID));
    expect(logs.length).toBe(1);
    expect(logs[0].activityType).toBe("MAGIC_DEFENSE");
    const rankings = await db
      .select()
      .from(gameRankings)
      .where(
        and(
          eq(gameRankings.userId, USER_ID),
          eq(gameRankings.gameType, "MAGIC_DEFENSE"),
        ),
      );
    expect(rankings.length).toBe(1);
    expect(rankings[0].difficulty).toBe("normal");
    expect(rankings[0].totalXp).toBe(body.xpEarned);
  });

  test("a retry is recoverable with no double award", async () => {
    const db = liveDb();
    const first = (await ctxlessComplete(gameInput())) as Response;
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { xpEarned: number };
    const second = (await ctxlessComplete(gameInput())) as Response;
    expect(second.status).toBe(200);
    const body = (await second.json()) as {
      duplicate: boolean;
      xpEarned: number;
    };
    expect(body.duplicate).toBe(true);
    expect(body.xpEarned).toBe(0);
    const [user] = await db
      .select({ xp: users.xp })
      .from(users)
      .where(eq(users.id, USER_ID))
      .limit(1);
    expect(user.xp).toBe(firstBody.xpEarned);
    const logs = await db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER_ID));
    expect(logs.length).toBe(1);
    const rankings = await db
      .select()
      .from(gameRankings)
      .where(
        and(
          eq(gameRankings.userId, USER_ID),
          eq(gameRankings.gameType, "MAGIC_DEFENSE"),
        ),
      );
    expect(rankings.length).toBe(1);
    expect(rankings[0].totalXp).toBe(firstBody.xpEarned);
  });

  // Red at 9c415174a: the retry returns duplicate:false.
  test("zero-XP completion reports a duplicate on a normal retry", async () => {
    const input = {
      ...gameInput(),
      score: 0, correctAnswers: 0, totalAttempts: 0,
      accuracy: 0, duration: 0, victory: false,
    };
    const first = await ctxlessComplete(input);
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ duplicate: false, xpEarned: 0 });
    const retry = await ctxlessComplete(input);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ duplicate: true, xpEarned: 0 });
  });
});
