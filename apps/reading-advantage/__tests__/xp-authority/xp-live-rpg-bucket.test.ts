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
import { gameRankings, users } from "@reading-advantage/db/schema";
import { RpgBattleController } from "@/server/controllers/rpg-battle-controller";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const CANONICAL = ["easy", "normal", "hard", "extreme"];

function rankReq(userId: string): ExtendedNextRequest {
  return liveReq(
    userId,
    "http://localhost.test/api/v1/games/rpg-battle/ranking",
  ) as unknown as ExtendedNextRequest;
}

function gameInput(enemyId: string, key: string) {
  return {
    gameType: "rpg-battle",
    difficulty: "medium",
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: key,
    clientTimestamp: Date.now(),
    metadata: { enemyId },
  };
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("E5 live rpg bucket", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    await truncateXpTables(liveDb());
  });

  test.each([
    ["constructor", 1],
    ["toString", 2],
    ["valueOf", 3],
    ["hasOwnProperty", 4],
    ["__proto__", 5],
  ] as Array<[string, number]>)(
    "a prototype-named enemyId stores the canonical bucket and keeps rankings 200",
    async (enemyId, n) => {
      const userId = `u-e5-${enemyId.replace(/[^a-z]/gi, "")}`;
      const db = liveDb();
      await db.insert(users).values({ id: userId, username: userId, displayUsername: userId, xp: 0 } as never);
      const done = (await RpgBattleController.completeGame(
        liveReq(
          userId,
          "http://localhost.test/api/v1/games/complete",
          gameInput(enemyId, `123e4567-e89b-42d3-a456-42661417${String(4600 + n).padStart(4, "0")}`),
        ) as unknown as ExtendedNextRequest,
      )) as unknown as Response;
      expect(done.status).toBe(200);
      const rows = await db
        .select()
        .from(gameRankings)
        .where(
          and(
            eq(gameRankings.userId, userId),
            eq(gameRankings.gameType, "RPG_BATTLE"),
          ),
        );
      expect(rows.length).toBe(1);
      expect(CANONICAL).toContain(rows[0].difficulty);
      const res = (await RpgBattleController.getRanking(
        rankReq(userId),
      )) as unknown as Response;
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        rankings: Record<string, Array<{ userId: string }>>;
      };
      expect(body.rankings[rows[0].difficulty as string].map((r) => r.userId)).toContain(
        userId,
      );
    },
  );

  test("a 1 MB enemyId stores the canonical bucket", async () => {
    const userId = "u-e5-huge";
    const db = liveDb();
    await db.insert(users).values({ id: userId, username: userId, displayUsername: userId, xp: 0 } as never);
    const done = (await RpgBattleController.completeGame(
      liveReq(
        userId,
        "http://localhost.test/api/v1/games/complete",
        gameInput("A".repeat(1024 * 1024), "123e4567-e89b-42d3-a456-426614174700"),
      ) as unknown as ExtendedNextRequest,
    )) as unknown as Response;
    expect(done.status).toBe(200);
    const rows = await db
      .select()
      .from(gameRankings)
      .where(
        and(
          eq(gameRankings.userId, userId),
          eq(gameRankings.gameType, "RPG_BATTLE"),
        ),
      );
    expect(rows.length).toBe(1);
    expect(CANONICAL).toContain(rows[0].difficulty);
    expect(String(rows[0].difficulty).length).toBeLessThan(16);
  });

  test("a stored constructor row still returns 200", async () => {
    const userId = "u-e5-legacy";
    const db = liveDb();
    await db.insert(users).values({ id: userId, username: userId, displayUsername: userId, xp: 0 } as never);
    await db.insert(gameRankings).values({
      userId,
      gameType: "RPG_BATTLE",
      difficulty: "constructor",
      totalXp: 5,
    } as never);
    const res = (await RpgBattleController.getRanking(
      rankReq(userId),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      rankings: Record<string, Array<{ userId: string }>>;
    };
    const all = Object.values(body.rankings).flat().map((r) => r.userId);
    expect(all).toContain(userId);
  });
});
