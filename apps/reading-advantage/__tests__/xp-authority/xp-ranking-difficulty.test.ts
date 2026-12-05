/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("./helpers/stateful-db") as typeof import("./helpers/stateful-db");
  const actual = jest.requireActual("@reading-advantage/db");
  return { ...actual, db: helpers.installStatefulDb() };
});

jest.mock("@reading-advantage/auth", () => {
  const helpers =
    require("./helpers/rate-bucket") as typeof import("./helpers/rate-bucket");
  return helpers.installFaithfulRateLimit();
});

jest.mock("@/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import { CastleDefenseController } from "@/server/controllers/castle-defense-controller";
import {
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-c8-ranking";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/games/complete", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: USER_ID, role: "STUDENT" },
  } as never;
  return req;
}

function rankReq(): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/games/ranking", {
    method: "GET",
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: USER_ID, role: "STUDENT" },
  } as never;
  return req;
}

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

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-", name: "Rank student" });
});

describe("C8 ranking difficulty", () => {
  test("a medium magic-defense completion appears in the legacy normal bucket", async () => {
    const done = (await MagicDefenseController.completeGame(
      reqWith(gameInput("magic-defense", "123e4567-e89b-42d3-a456-426614174060")),
    )) as unknown as Response;
    expect(done.status).toBe(200);
    const res = (await MagicDefenseController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    const normal = body.rankings.normal as Array<{ userId: string; xp: number }>;
    expect(normal.map((row) => row.userId)).toContain(USER_ID);
    expect(normal.find((row) => row.userId === USER_ID)?.xp).toBeGreaterThan(0);
  });

  test("a medium castle-defense completion appears in its legacy normal bucket", async () => {
    const done = (await CastleDefenseController.completeGame(
      reqWith(gameInput("castle-defense", "123e4567-e89b-42d3-a456-426614174061")),
    )) as unknown as Response;
    expect(done.status).toBe(200);
    const res = (await CastleDefenseController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    const normal = body.rankings.normal as Array<{ userId: string; xp: number }>;
    expect(normal.map((row) => row.userId)).toContain(USER_ID);
  });
});
