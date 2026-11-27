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
import { multipleChoiceQuestions, articles, users, xpLogs } from "@reading-advantage/db/schema";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import { CastleDefenseController } from "@/server/controllers/castle-defense-controller";
import { DragonFlightController } from "@/server/controllers/dragon-flight-controller";
import { answerMCQuestion } from "@/server/controllers/question-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-h1-pool";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174500";
const MC_ID = "123e4567-e89b-42d3-a456-426614174501";

function gameInput(gameType: string, n: number) {
  return {
    gameType,
    difficulty: "medium",
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: `123e4567-e89b-42d3-a456-42661417${String(5400 + n).padStart(4, "0")}`,
    clientTimestamp: Date.now(),
  };
}

function gameCall(
  call: (req: ExtendedNextRequest) => Promise<unknown>,
  gameType: string,
  n: number,
): Promise<unknown> {
  return call(
    liveReq(
      USER_ID,
      "http://localhost.test/api/v1/games/complete",
      gameInput(gameType, n),
    ) as unknown as ExtendedNextRequest,
  ) as unknown as Promise<unknown>;
}

function timeoutAfter(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`pool burst timed out after ${ms} ms`)), ms);
  });
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("H1 live pool deadlock", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
    await db.insert(articles).values({ id: ARTICLE_ID, title: "Deadlock article", content: "Deadlock passage." } as never);
    await db.insert(multipleChoiceQuestions).values({
      id: MC_ID,
      articleId: ARTICLE_ID,
      question: "Which?",
      options: ["a", "b"],
      correctAnswer: 0,
      answer: "a",
    } as never);
  });

  test(
    "three game completions plus one article answer finish with the summed XP",
    async () => {
      const results = (await Promise.race([
        Promise.all([
          gameCall((r) => MagicDefenseController.completeGame(r), "magic-defense", 1),
          gameCall((r) => CastleDefenseController.completeGame(r), "castle-defense", 2),
          gameCall((r) => DragonFlightController.completeGame(r), "dragon-flight", 3),
          answerMCQuestion(
            liveReq(USER_ID, "http://localhost.test/api/v1/answer", {
              selectedAnswer: "a",
              timeRecorded: 1000,
            }) as unknown as ExtendedNextRequest,
            {
              params: Promise.resolve({ article_id: ARTICLE_ID, question_id: MC_ID }),
            } as never,
          ) as unknown as Promise<unknown>,
        ]),
        timeoutAfter(10000),
      ])) as unknown as Array<Response>;
      expect(results.length).toBe(4);
      let total = 0;
      for (const res of results) {
        expect(res.status).toBe(200);
        const body = (await res.json()) as { xpEarned: number };
        expect(body.xpEarned).toBeGreaterThan(0);
        total += body.xpEarned;
      }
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
        .where(and(eq(xpLogs.userId, USER_ID)));
      expect(logs.length).toBe(4);
    },
    20000,
  );
});
