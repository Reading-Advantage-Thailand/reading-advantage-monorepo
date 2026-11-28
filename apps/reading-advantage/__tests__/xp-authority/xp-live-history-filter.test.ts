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
import { schools, users, xpLogs } from "@reading-advantage/db/schema";
import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import { getActivityLog, getUserActivityData } from "@/server/controllers/user-controller";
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

  test("students in separate schools receive only their own completed game XP and history", async () => {
    const db = liveDb();
    const otherId = "u-e2-other";
    const schoolA = "123e4567-e89b-42d3-a456-426614174211";
    const schoolB = "123e4567-e89b-42d3-a456-426614174212";
    await db.insert(schools).values([
      { id: schoolA, name: "School A" },
      { id: schoolB, name: "School B" },
    ]).onConflictDoNothing();
    await db.update(users).set({ schoolId: schoolA }).where(eq(users.id, USER_ID));
    await db.insert(users).values({ id: otherId, username: otherId, displayUsername: otherId, schoolId: schoolB, xp: 0 });

    const students = [
      { id: USER_ID, school: schoolA, input: gameInput(), expected: 10 },
      {
        id: otherId,
        school: schoolB,
        input: { ...gameInput(), idempotencyKey: "123e4567-e89b-42d3-a456-426614174213", score: 3, correctAnswers: 3, totalAttempts: 4, accuracy: 0.75, duration: 60000, victory: false },
        expected: 3,
      },
    ];
    for (const student of students) {
      const req = liveReq(student.id, "http://localhost.test/api/v1/games/complete", student.input);
      req.session = { user: { id: student.id, role: "STUDENT", school_id: student.school } } as never;
      const response = await MagicDefenseController.completeGame(req);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ xpEarned: student.expected, duplicate: false });
    }

    for (const student of students) {
      const [user] = await db.select({ xp: users.xp }).from(users).where(eq(users.id, student.id));
      expect(user.xp).toBe(student.expected);
      const logs = await db.select().from(xpLogs).where(eq(xpLogs.userId, student.id));
      expect(logs).toHaveLength(1);
      expect(logs[0].xpEarned).toBe(student.expected);
      for (const reader of [getActivityLog, getUserActivityData]) {
        const req = liveReq(student.id, `http://localhost.test/api/v1/users/${student.id}/activitylog`);
        req.session = { user: { id: student.id, role: "STUDENT", school_id: student.school } } as never;
        const response = await reader(req, { params: Promise.resolve({ id: student.id }) } as never);
        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body.activityLogs).toHaveLength(1);
        expect(body.activityLogs[0]).toMatchObject({
          userId: student.id,
          xpEarned: student.expected,
          initialXp: 0,
          finalXp: student.expected,
          targetId: `game:magic-defense:${student.input.idempotencyKey}`,
        });
      }
    }
  });
});
