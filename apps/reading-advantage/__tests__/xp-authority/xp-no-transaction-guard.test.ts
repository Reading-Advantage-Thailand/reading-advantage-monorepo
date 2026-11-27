/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("./helpers/stateful-db") as typeof import("./helpers/stateful-db");
  const actual = jest.requireActual("@reading-advantage/db");
  const fake = helpers.installStatefulDb() as unknown as Record<string, unknown>;
  // A database wrapper without a transaction method, as in production
  // when the adapter does not provide one.
  const { transaction: _detached, ...withoutTransaction } = fake;
  void _detached;
  return { ...actual, db: withoutTransaction };
});

jest.mock("@reading-advantage/auth", () => {
  const helpers =
    require("./helpers/rate-bucket") as typeof import("./helpers/rate-bucket");
  return helpers.installFaithfulRateLimit();
});

jest.mock("@/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

import { and, eq } from "@reading-advantage/db";
import { gameRankings, userActivity, users, xpLogs } from "@reading-advantage/db/schema";
import { completeLegacyGame } from "@/server/game-completion";
import { awardXpOnce } from "@/server/xp-authority";
import type { FakeDb } from "./helpers/stateful-db";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-g4-guard";
const OLD_NODE_ENV = process.env.NODE_ENV;

function gameReq(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/games/complete", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: USER_ID, role: "STUDENT", school_id: "school-a" },
  } as never;
  return req;
}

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
    idempotencyKey: "123e4567-e89b-42d3-a456-426614174150",
    clientTimestamp: Date.now(),
  };
}

function fakeDb(): FakeDb {
  const mocked = jest.requireMock("@reading-advantage/db") as { db: FakeDb };
  return mocked.db;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
});

afterEach(() => {
  (process.env as Record<string, string | undefined>).NODE_ENV = OLD_NODE_ENV;
});

describe("G4 production transaction guard", () => {
  test("completeLegacyGame fails closed in production without a transaction method", async () => {
    const res = (await completeLegacyGame(
      gameReq(gameInput()),
      "magic-defense",
      "MAGIC_DEFENSE",
    )) as unknown as Response;
    expect(res.status).toBe(500);
    expect(dbRows("user_activity").length).toBe(0);
    expect(dbRows("xp_logs").length).toBe(0);
    expect(dbRows("game_rankings").length).toBe(0);
    const [user] = dbRows("users").filter((row) => row.id === USER_ID);
    expect(user.xp).toBe(0);
  });

  test("awardXpOnce rejects a supplied plain tx outside test mode", async () => {
    const plain = fakeDb();
    await expect(
      awardXpOnce({
        req: gameReq(gameInput()),
        userId: USER_ID,
        activityType: "MAGIC_DEFENSE",
        targetId: "game:magic-defense:plain-tx",
        xpEarned: 5,
        tx: plain as never,
      }),
    ).rejects.toThrow();
    expect(dbRows("xp_logs").length).toBe(0);
    const [user] = dbRows("users").filter((row) => row.id === USER_ID);
    expect(user.xp).toBe(0);
  });
});
