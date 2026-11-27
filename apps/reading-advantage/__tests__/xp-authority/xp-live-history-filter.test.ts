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

import { eq } from "@reading-advantage/db";
import { users } from "@reading-advantage/db/schema";
import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import { getActivityLog } from "@/server/controllers/user-controller";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-e2-filter";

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
    idempotencyKey: "123e4567-e89b-42d3-a456-426614174210",
    clientTimestamp: Date.now(),
  };
}

function ctxWith() {
  return { params: Promise.resolve({ id: USER_ID }) } as never;
}

function xpOf(
  body: { activityLogs: Array<{ activityType: string; xpEarned: number }> },
  type: string,
): number | undefined {
  return body.activityLogs.find((row) => row.activityType === type)?.xpEarned;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("E2 live history filter", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
  });

  test("filtered history matches unfiltered history for a game row", async () => {
    const done = (await MagicDefenseController.completeGame(
      liveReq(
        USER_ID,
        "http://localhost.test/api/v1/games/complete",
        gameInput(),
      ) as unknown as ExtendedNextRequest,
    )) as unknown as Response;
    expect(done.status).toBe(200);
    const plain = (await getActivityLog(
      liveReq(
        USER_ID,
        `http://localhost.test/api/v1/users/${USER_ID}/activitylog`,
      ),
      ctxWith(),
    )) as unknown as Response;
    expect(plain.status).toBe(200);
    const plainXp = xpOf(await plain.json(), "magic_defense");
    expect(plainXp).toBeGreaterThan(0);
    const filtered = (await getActivityLog(
      liveReq(
        USER_ID,
        `http://localhost.test/api/v1/users/${USER_ID}/activitylog?activityType=magic_defense`,
      ),
      ctxWith(),
    )) as unknown as Response;
    expect(filtered.status).toBe(200);
    expect(xpOf(await filtered.json(), "magic_defense")).toBe(plainXp);
  });
});
