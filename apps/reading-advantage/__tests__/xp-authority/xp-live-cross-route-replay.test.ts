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

const mockGetCurrentUser = jest.fn();
jest.mock("@/lib/session", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

import { eq } from "@reading-advantage/db";
import { gameCompletions, gameRankings, schools, users, xpLogs } from "@reading-advantage/db/schema";
import { createTenantDB } from "@reading-advantage/domain";
import { recordGameCompletion } from "@reading-advantage/domain/games";
import type { GameCompletionResult } from "@reading-advantage/domain/games";
import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import { POST as apkComplete } from "@/app/api/v1/apk/complete/route";
import { POST as legacyRouteComplete } from "@/app/api/v1/games/magic-defense/complete/route";
import { NextRequest } from "next/server";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-i3-replay";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174700";
const IDEMPOTENCY_KEY = "123e4567-e89b-42d3-a456-426614174701";

function gameInput() {
  return {
    gameType: "magic-defense" as const,
    difficulty: "medium" as const,
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: IDEMPOTENCY_KEY,
    clientTimestamp: Date.now(),
  };
}

function domainUser() {
  return {
    id: USER_ID,
    username: USER_ID,
    name: `Student ${USER_ID}`,
    role: "STUDENT" as const,
    schoolId: SCHOOL_ID,
    xp: 0,
    level: 1,
    cefrLevel: "A1",
  };
}

function legacyComplete(body: unknown): Promise<Response> {
  return MagicDefenseController.completeGame(
    liveReq(USER_ID, "http://localhost.test/api/v1/games/complete", body),
  ) as unknown as Promise<Response>;
}

async function domainComplete(input: ReturnType<typeof gameInput>): Promise<GameCompletionResult> {
  return recordGameCompletion({
    db: createTenantDB(liveDb(), { schoolId: SCHOOL_ID }),
    user: domainUser(),
    tenant: { schoolId: SCHOOL_ID },
    input,
  });
}

async function ledgerCount(): Promise<number> {
  const rows = await liveDb()
    .select()
    .from(xpLogs)
    .where(eq(xpLogs.userId, USER_ID));
  return rows.length;
}

async function storedUserXp(): Promise<number> {
  const [row] = await liveDb()
    .select({ xp: users.xp })
    .from(users)
    .where(eq(users.id, USER_ID))
    .limit(1);
  return row.xp;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("I3 live cross-route game replay on one completion key", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    mockGetCurrentUser.mockResolvedValue({
      id: USER_ID, username: USER_ID, display_name: USER_ID,
      role: "STUDENT", school_id: SCHOOL_ID, xp: 0, level: 1, cefr_level: "A1",
    });
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(schools).values({ id: SCHOOL_ID, name: "Replay school" }).onConflictDoNothing();
    await db.insert(users).values({
      id: USER_ID,
      username: USER_ID,
      displayUsername: USER_ID,
      name: `Student ${USER_ID}`,
      schoolId: SCHOOL_ID,
      xp: 0,
    } as never);
  });

  test("legacy first, then the domain path returns HTTP 200 duplicate with zero new XP", async () => {
    const first = await legacyComplete(gameInput());
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { duplicate: boolean; xpEarned: number };
    expect(firstBody.duplicate).toBe(false);
    expect(firstBody.xpEarned).toBeGreaterThan(0);
    let second: GameCompletionResult | { threw: string };
    try {
      second = await domainComplete(gameInput());
    } catch (error) {
      second = { threw: error instanceof Error ? error.message : String(error) };
    }
    expect(second).toMatchObject({ duplicate: true, xpEarned: 0, status: 200 });
    expect(await ledgerCount()).toBe(1);
    expect(await storedUserXp()).toBe(firstBody.xpEarned);
    const completions = await liveDb().select().from(gameCompletions).where(eq(gameCompletions.userId, USER_ID));
    expect(completions).toHaveLength(0);
    const rankings = await liveDb().select().from(gameRankings).where(eq(gameRankings.userId, USER_ID));
    expect(rankings).toHaveLength(1);
    expect(rankings[0].totalXp).toBe(firstBody.xpEarned);
  });

  test("domain first, then the legacy path returns HTTP 200 duplicate with zero new XP", async () => {
    const first = await domainComplete(gameInput());
    expect(first.duplicate).toBe(false);
    expect(first.xpEarned).toBeGreaterThan(0);
    expect(first.status).toBe(200);
    const second = await legacyComplete(gameInput());
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { duplicate: boolean; xpEarned: number };
    expect(secondBody.duplicate).toBe(true);
    expect(secondBody.xpEarned).toBe(0);
    expect(await ledgerCount()).toBe(1);
  });

  test.each(["legacy", "apk"])("a legitimate retry through both HTTP handlers: %s first", async (firstRoute) => {
    const input = gameInput();
    const legacy = () => legacyRouteComplete(new NextRequest(
      "http://localhost.test/api/v1/games/magic-defense/complete",
      { method: "POST", body: JSON.stringify(input) },
    ));
    const apk = () => apkComplete(new NextRequest(
      "http://localhost.test/api/v1/apk/complete",
      { method: "POST", body: JSON.stringify(input) },
    ));
    const [first, second] = firstRoute === "legacy" ? [legacy, apk] : [apk, legacy];
    const completed = await first();
    expect(completed.status).toBe(200);
    expect(await completed.json()).toMatchObject({ xpEarned: 10, duplicate: false });
    const retried = await second();
    expect(retried.status).toBe(200);
    expect(await retried.json()).toMatchObject({ xpEarned: 0, duplicate: true });
    expect(await ledgerCount()).toBe(1);
  });

  // Red at 2dc16d4: the APK retry returns duplicate:false.
  test("a zero-XP completion keeps its duplicate status when the client retries through APK", async () => {
    const input = {
      ...gameInput(),
      score: 0, correctAnswers: 0, totalAttempts: 0,
      accuracy: 0, duration: 0, victory: false,
    };
    const first = await legacyRouteComplete(new NextRequest(
      "http://localhost.test/api/v1/games/magic-defense/complete",
      { method: "POST", body: JSON.stringify(input) },
    ));
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ xpEarned: 0, duplicate: false });
    const retry = await apkComplete(new NextRequest(
      "http://localhost.test/api/v1/apk/complete",
      { method: "POST", body: JSON.stringify(input) },
    ));
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ xpEarned: 0, duplicate: true });
  });
});
