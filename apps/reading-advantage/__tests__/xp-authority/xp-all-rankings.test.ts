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
import { DragonFlightController } from "@/server/controllers/dragon-flight-controller";
import { DragonRiderController } from "@/server/controllers/dragon-rider-controller";
import { EnchantedLibraryController } from "@/server/controllers/enchanted-library-controller";
import { PotionRushController } from "@/server/controllers/potion-rush-controller";
import { RuneMatchController } from "@/server/controllers/rune-match-controller";
import { RpgBattleController } from "@/server/controllers/rpg-battle-controller";
import { WizardZombieController } from "@/server/controllers/wizard-zombie-controller";
import {
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-d7-rankings";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/games/complete", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = { user: { id: USER_ID, role: "STUDENT" } } as never;
  return req;
}

function rankReq(url = "http://localhost.test/api/v1/games/ranking"): ExtendedNextRequest {
  const req = new NextRequest(url, { method: "GET" }) as ExtendedNextRequest;
  req.session = { user: { id: USER_ID, role: "STUDENT" } } as never;
  return req;
}

let keySeq = 0;
function gameInput(gameType: string, metadata?: Record<string, unknown>) {
  keySeq += 1;
  return {
    gameType,
    difficulty: "medium",
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: `123e4567-e89b-42d3-a456-42661417${String(5100 + keySeq).padStart(4, "0")}`,
    clientTimestamp: Date.now(),
    ...(metadata ? { metadata } : {}),
  };
}

async function complete(
  call: (req: ExtendedNextRequest) => Promise<unknown>,
  gameType: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  const res = (await call(
    reqWith(gameInput(gameType, metadata)),
  )) as unknown as Response;
  expect(res.status).toBe(200);
}

function bucketIds(body: { rankings: Record<string, Array<{ userId: string }>> }, bucket: string): string[] {
  return (body.rankings[bucket] ?? []).map((row) => row.userId);
}

function listIds(body: { rankings: Array<{ userId: string }> }): string[] {
  return body.rankings.map((row) => row.userId);
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  keySeq = 0;
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-", name: "Rank student" });
});

describe("D7 all ranking readers", () => {
  test("magic-defense completion appears in the normal bucket", async () => {
    await complete((r) => MagicDefenseController.completeGame(r), "magic-defense");
    const res = (await MagicDefenseController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(bucketIds(await res.json(), "normal")).toContain(USER_ID);
  });

  test("castle-defense completion appears in the normal bucket", async () => {
    await complete((r) => CastleDefenseController.completeGame(r), "castle-defense");
    const res = (await CastleDefenseController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(bucketIds(await res.json(), "normal")).toContain(USER_ID);
  });

  test("dragon-flight completion appears in the normal bucket", async () => {
    await complete((r) => DragonFlightController.completeGame(r), "dragon-flight");
    const res = (await DragonFlightController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(bucketIds(await res.json(), "normal")).toContain(USER_ID);
  });

  test("dragon-rider completion appears in the normal bucket", async () => {
    await complete((r) => DragonRiderController.completeGame(r), "dragon-rider");
    const res = (await DragonRiderController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(bucketIds(await res.json(), "normal")).toContain(USER_ID);
  });

  test("enchanted-library completion appears in the normal bucket", async () => {
    await complete((r) => EnchantedLibraryController.completeGame(r), "enchanted-library");
    const res = (await EnchantedLibraryController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(bucketIds(await res.json(), "normal")).toContain(USER_ID);
  });

  test("potion-rush completion appears in the normal bucket", async () => {
    await complete((r) => PotionRushController.completeGame(r), "potion-rush");
    const res = (await PotionRushController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(bucketIds(await res.json(), "normal")).toContain(USER_ID);
  });

  test("rune-match completion appears in the rune list", async () => {
    await complete((r) => RuneMatchController.completeGame(r), "rune-match");
    const res = (await RuneMatchController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(listIds(await res.json())).toContain(USER_ID);
  });

  test("rpg-battle completion appears in its enemy group", async () => {
    await complete((r) => RpgBattleController.completeGame(r), "rpg-battle", {
      enemyId: "goblin-king",
    });
    const res = (await RpgBattleController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(bucketIds(await res.json(), "goblin-king")).toContain(USER_ID);
  });

  test("wizard-zombie completion appears in the wizard ranking", async () => {
    await complete((r) => WizardZombieController.completeGame(r), "wizard-vs-zombie");
    const res = (await WizardZombieController.getRanking(rankReq())) as unknown as Response;
    expect(res.status).toBe(200);
    expect(listIds(await res.json())).toContain(USER_ID);
  });
});
