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
import { userActivity, users, xpLogs } from "@reading-advantage/db/schema";
import {
  getActivityLog,
  getUserActivityData,
} from "@/server/controllers/user-controller";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-i2-typed";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174310";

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

liveDescribe("I2 live typed raw-target history on one article id", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 20 } as never);
    const { articles } = await import("@reading-advantage/db/schema");
    await db.insert(articles).values({ id: ARTICLE_ID, title: "Typed article", content: "Typed passage." } as never);
    // Two completed activity rows share one raw article target.
    await db.insert(userActivity).values({
      userId: USER_ID,
      activityType: "ARTICLE_RATING",
      targetId: ARTICLE_ID,
      completed: true,
      timer: 0,
      details: {},
    } as never);
    await db.insert(userActivity).values({
      userId: USER_ID,
      activityType: "ARTICLE_READ",
      targetId: ARTICLE_ID,
      completed: true,
      timer: 0,
      details: {},
    } as never);
    // Each completed row carries its own 10-XP ledger row on the raw key.
    await db.insert(xpLogs).values({
      userId: USER_ID,
      xpEarned: 10,
      activityId: ARTICLE_ID,
      activityType: "ARTICLE_RATING",
    } as never);
    await db.insert(xpLogs).values({
      userId: USER_ID,
      xpEarned: 10,
      activityId: ARTICLE_ID,
      activityType: "ARTICLE_READ",
    } as never);
  });

  test("both unfiltered readers show rating 10 and read 10", async () => {
    const log = (await getActivityLog(
      liveReq(
        USER_ID,
        `http://localhost.test/api/v1/users/${USER_ID}/activitylog`,
      ) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(log.status).toBe(200);
    const plain = (await log.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(plain, "article_rating")).toBe(10);
    expect(xpOf(plain, "article_read")).toBe(10);
    const data = (await getUserActivityData(
      liveReq(
        USER_ID,
        `http://localhost.test/api/v1/users/${USER_ID}/activity-data`,
      ) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(data.status).toBe(200);
    const body = (await data.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(body, "article_rating")).toBe(10);
    expect(xpOf(body, "article_read")).toBe(10);
  });

  test("the filtered rating history shows rating 10", async () => {
    const filtered = (await getActivityLog(
      liveReq(
        USER_ID,
        `http://localhost.test/api/v1/users/${USER_ID}/activitylog?activityType=article_rating`,
      ) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(filtered.status).toBe(200);
    const body = (await filtered.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(body, "article_rating")).toBe(10);
  });

  test("the seeded pair keeps two ledger rows and user XP 20", async () => {
    const db = liveDb();
    const logs = await db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER_ID));
    expect(logs.length).toBe(2);
    expect(
      logs.filter((row) => row.activityType === "ARTICLE_RATING").length,
    ).toBe(1);
    expect(
      logs.filter((row) => row.activityType === "ARTICLE_READ").length,
    ).toBe(1);
    const [user] = await db
      .select({ xp: users.xp })
      .from(users)
      .where(eq(users.id, USER_ID))
      .limit(1);
    expect(user.xp).toBe(20);
  });
});
