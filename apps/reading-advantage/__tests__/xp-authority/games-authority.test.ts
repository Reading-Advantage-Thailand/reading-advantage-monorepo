/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

function makeChain(defaultRows: unknown[] = []) {
  const c: any = {};
  c.from = jest.fn(() => c);
  c.where = jest.fn(() => c);
  c.limit = jest.fn(async () => defaultRows);
  c.orderBy = jest.fn(() => c);
  c.offset = jest.fn(() => c);
  c.innerJoin = jest.fn(() => c);
  c.leftJoin = jest.fn(() => c);
  c.onConflictDoNothing = jest.fn(() => c);
  c.onConflictDoUpdate = jest.fn(async () => []);
  c.returning = jest.fn(async () => [{ id: "activity-1" }]);
  c.then = (resolve: (v: unknown[]) => unknown) =>
    Promise.resolve(defaultRows).then(resolve);
  return c;
}

const USER_ROW = { id: "user-1", xp: 0, level: 1, cefrLevel: "A1" };

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  return {
    ...actual,
    db: {
      select: jest.fn(() => makeChain([USER_ROW])),
      insert: jest.fn(() => ({
        values: jest.fn(() => makeChain([{ id: "activity-1" }])),
      })),
      update: jest.fn(() => ({
        set: jest.fn(() => makeChain([USER_ROW])),
      })),
      delete: jest.fn(() => ({
        where: jest.fn(() => makeChain([])),
      })),
    },
  };
});

let rateCalls = 0;
jest.mock("@reading-advantage/auth", () => {
  const actual = jest.requireActual("@reading-advantage/auth");
  return {
    ...actual,
    createPostgresRateLimitStore: jest.fn(() => ({})),
    consumeRateLimit: jest.fn(async () => {
      rateCalls += 1;
      if (rateCalls <= 5) return { allowed: true };
      return { allowed: false, retriesAfter: 600 };
    }),
  };
});

import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import { RpgBattleController } from "@/server/controllers/rpg-battle-controller";
import { CastleDefenseController } from "@/server/controllers/castle-defense-controller";
import { DragonFlightController } from "@/server/controllers/dragon-flight-controller";
import { WizardZombieController } from "@/server/controllers/wizard-zombie-controller";
import { RuneMatchController } from "@/server/controllers/rune-match-controller";
import { EnchantedLibraryController } from "@/server/controllers/enchanted-library-controller";
import { PotionRushController } from "@/server/controllers/potion-rush-controller";
import { DragonRiderController } from "@/server/controllers/dragon-rider-controller";
import { gameCompletionInputSchema, calculateGameXP } from "@reading-advantage/domain/games";
import { db } from "@reading-advantage/db";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/games/complete", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = { user: { id: "user-1", role: "STUDENT" } } as never;
  return req;
}

function validInput(gameType: string) {
  return {
    gameType,
    difficulty: "medium",
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: "123e4567-e89b-42d3-a456-426614174000",
    clientTimestamp: Date.now(),
  };
}

const FAMILY: Array<{ label: string; gameType: string; call: (b: object) => Promise<Response> }> = [
  { label: "magic-defense", gameType: "magic-defense", call: (b) => MagicDefenseController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "rpg-battle", gameType: "rpg-battle", call: (b) => RpgBattleController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "castle-defense", gameType: "castle-defense", call: (b) => CastleDefenseController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "dragon-flight", gameType: "dragon-flight", call: (b) => DragonFlightController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "wizard-vs-zombie", gameType: "wizard-vs-zombie", call: (b) => WizardZombieController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "rune-match", gameType: "rune-match", call: (b) => RuneMatchController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "enchanted-library", gameType: "enchanted-library", call: (b) => EnchantedLibraryController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "potion-rush", gameType: "potion-rush", call: (b) => PotionRushController.completeGame(reqWith(b)) as unknown as Promise<Response> },
  { label: "dragon-rider", gameType: "dragon-rider", call: (b) => DragonRiderController.completeGame(reqWith(b)) as unknown as Promise<Response> },
];

beforeEach(() => {
  jest.clearAllMocks();
  rateCalls = 0;
});

describe("games authority", () => {
  test("magic-defense awards server XP", async () => {
    const input = validInput("magic-defense");
    expect(gameCompletionInputSchema.parse(input)).toBeTruthy();
    const expected = calculateGameXP(input as never);
    const res = await MagicDefenseController.completeGame(reqWith(input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("castle-defense awards server XP", async () => {
    const input = validInput("castle-defense");
    const expected = calculateGameXP(input as never);
    const res = await CastleDefenseController.completeGame(reqWith(input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("dragon-flight awards server XP", async () => {
    const input = validInput("dragon-flight");
    const expected = calculateGameXP(input as never);
    const res = await DragonFlightController.completeGame(reqWith(input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("wizard-vs-zombie awards server XP", async () => {
    const input = validInput("wizard-vs-zombie");
    const expected = calculateGameXP(input as never);
    const res = await WizardZombieController.completeGame(reqWith(input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("rune-match awards server XP", async () => {
    const input = validInput("rune-match");
    const expected = calculateGameXP(input as never);
    const res = await RuneMatchController.completeGame(reqWith(input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("enchanted-library awards server XP", async () => {
    const input = validInput("enchanted-library");
    const expected = calculateGameXP(input as never);
    const res = await EnchantedLibraryController.completeGame(reqWith(input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("potion-rush awards server XP", async () => {
    const input = validInput("potion-rush");
    const expected = calculateGameXP(input as never);
    const res = await PotionRushController.completeGame(reqWith(input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("rpg-battle rejects xp 9999 with 400 and 0 XP", async () => {
    const res = await RpgBattleController.completeGame(
      reqWith({
        ...validInput("rpg-battle"),
        xp: 9999,
        totalCorrect: 8,
        outcome: "win",
        turnsTaken: 5,
        heroId: "hero-1",
        enemyId: "easy",
      }),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("dragon-rider rejects xp 9999 with 400 and 0 XP", async () => {
    const res = await DragonRiderController.completeGame(
      reqWith({ ...validInput("dragon-rider"), xp: 9999 }),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("every game controller rejects client XP amounts", async () => {
    expect(FAMILY.length).toBe(9);
    for (const entry of FAMILY) {
      const res = await entry.call({ ...validInput(entry.gameType), xp: 9999, totalScore: 9999 });
      expect([res.status, entry.label]).toEqual([400, entry.label]);
      const body = await res.json();
      expect([body.xpEarned ?? 0, entry.label]).toEqual([0, entry.label]);
    }
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(rateCalls).toBe(0);
  });

  test.each([
    { key: "4100", correctAnswers: 0, totalAttempts: 0, accuracy: 0, duration: 0, victory: false, expected: 0 },
    { key: "4101", correctAnswers: 3, totalAttempts: 4, accuracy: 0.75, duration: 59999, victory: false, expected: 4 },
    { key: "4102", correctAnswers: 3, totalAttempts: 4, accuracy: 0.75, duration: 60000, victory: false, expected: 3 },
    { key: "4103", correctAnswers: 10, totalAttempts: 10, accuracy: 1, duration: 30000, victory: true, expected: 10 },
  ])("server XP follows the completion boundaries: $expected", async ({ key, expected, ...evidence }) => {
    const response = await MagicDefenseController.completeGame(
      reqWith({
        ...validInput("magic-defense"),
        ...evidence,
        score: 42,
        idempotencyKey: `123e4567-e89b-42d3-a456-42661417${key}`,
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ xpEarned: expected, duplicate: false });
  });

  test("game invalid evidence returns 400 with 0 XP", async () => {
    const bad = { ...validInput("magic-defense"), accuracy: 0.5 };
    const res = await MagicDefenseController.completeGame(reqWith(bad));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("game duplicate returns 200 with no second award", async () => {
    const input = validInput("castle-defense");
    const first = await CastleDefenseController.completeGame(reqWith(input));
    expect(first.status).toBe(200);
    const second = await CastleDefenseController.completeGame(reqWith(input));
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate).toBe(true);
    expect(body.xpEarned ?? body.newXp ?? -1).toBe(0);
  });

  test("game rate-limited sixth award returns 429 with Retry-After", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      last = await EnchantedLibraryController.completeGame(reqWith(validInput("enchanted-library")));
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });
});
