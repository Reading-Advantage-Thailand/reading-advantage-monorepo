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
import { gameRankings, userActivity, users, xpLogs } from "@reading-advantage/db/schema";
import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import { CastleDefenseController } from "@/server/controllers/castle-defense-controller";
import { DragonFlightController } from "@/server/controllers/dragon-flight-controller";
import { WizardZombieController } from "@/server/controllers/wizard-zombie-controller";
import { RuneMatchController } from "@/server/controllers/rune-match-controller";
import { EnchantedLibraryController } from "@/server/controllers/enchanted-library-controller";
import { PotionRushController } from "@/server/controllers/potion-rush-controller";
import { DragonRiderController } from "@/server/controllers/dragon-rider-controller";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-g5-deadlock";

const CONTROLLERS: Array<{
  gameType: string;
  call: (req: ExtendedNextRequest) => Promise<unknown>;
}> = [
  { gameType: "magic-defense", call: (r) => MagicDefenseController.completeGame(r) },
  { gameType: "castle-defense", call: (r) => CastleDefenseController.completeGame(r) },
  { gameType: "dragon-flight", call: (r) => DragonFlightController.completeGame(r) },
  { gameType: "wizard-vs-zombie", call: (r) => WizardZombieController.completeGame(r) },
  { gameType: "rune-match", call: (r) => RuneMatchController.completeGame(r) },
  { gameType: "enchanted-library", call: (r) => EnchantedLibraryController.completeGame(r) },
  { gameType: "potion-rush", call: (r) => PotionRushController.completeGame(r) },
  { gameType: "dragon-rider", call: (r) => DragonRiderController.completeGame(r) },
];

function gameInput(gameType: string, key: string) {
  return {
    gameType,
    difficulty: "medium",
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: key,
    clientTimestamp: Date.now(),
  };
}

function call(
  entry: (typeof CONTROLLERS)[number],
  key: string,
): Promise<unknown> {
  return entry.call(
    liveReq(
      USER_ID,
      "http://localhost.test/api/v1/games/complete",
      gameInput(entry.gameType, key),
    ) as unknown as ExtendedNextRequest,
  ) as unknown as Promise<unknown>;
}

function timeoutAfter(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`concurrent awards timed out after ${ms} ms`)), ms);
  });
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("G5 live concurrent award", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
  });

  test(
    "eight concurrent distinct completions all finish with the summed XP",
    async () => {
      const results = (await Promise.race([
        Promise.all(
          CONTROLLERS.map((entry, i) =>
            call(
              entry,
              `123e4567-e89b-42d3-a456-42661417${String(4400 + i).padStart(4, "0")}`,
            ),
          ),
        ),
        timeoutAfter(10000),
      ])) as unknown as Array<Response>;
      expect(results.length).toBe(CONTROLLERS.length);
      let total = 0;
      for (const res of results) {
        expect(res.status).toBe(200);
        const body = (await res.json()) as { xpEarned: number };
        total += body.xpEarned;
      }
      expect(total).toBeGreaterThan(0);
      const db = liveDb();
      const [user] = await db
        .select({ xp: users.xp })
        .from(users)
        .where(eq(users.id, USER_ID))
        .limit(1);
      expect(user.xp).toBe(total);
      const logs = await db
        .select()
        .from(xpLogs)
        .where(eq(xpLogs.userId, USER_ID));
      expect(logs.length).toBe(CONTROLLERS.length);
    },
    20000,
  );

  test(
    "a same-key double submit pays once",
    async () => {
      const key = "123e4567-e89b-42d3-a456-426614174402";
      const [first, second] = (await Promise.race([
        Promise.all([
          call(CONTROLLERS[0], key),
          call(CONTROLLERS[0], key),
        ]),
        timeoutAfter(10000),
      ])) as unknown as Array<Response>;
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      const firstBody = (await first.json()) as { xpEarned: number; duplicate: boolean };
      const secondBody = (await second.json()) as { xpEarned: number; duplicate: boolean };
      const paid = [firstBody, secondBody].filter((b) => !b.duplicate);
      const unpaid = [firstBody, secondBody].filter((b) => b.duplicate);
      expect(paid.length).toBe(1);
      expect(unpaid.length).toBe(1);
      expect(unpaid[0].xpEarned).toBe(0);
      const db = liveDb();
      const [user] = await db
        .select({ xp: users.xp })
        .from(users)
        .where(eq(users.id, USER_ID))
        .limit(1);
      expect(user.xp).toBe(paid[0].xpEarned);
      expect(paid[0].xpEarned).toBe(10);
      const logs = await db.select().from(xpLogs).where(eq(xpLogs.userId, USER_ID));
      expect(logs).toHaveLength(1);
      expect(logs[0].xpEarned).toBe(10);
      const activities = await db.select().from(userActivity).where(eq(userActivity.userId, USER_ID));
      expect(activities).toHaveLength(1);
      const rankings = await db.select().from(gameRankings).where(eq(gameRankings.userId, USER_ID));
      expect(rankings).toHaveLength(1);
      expect(rankings[0].totalXp).toBe(10);
    },
    20000,
  );
});
