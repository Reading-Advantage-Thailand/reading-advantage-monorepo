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
  postActivityLog,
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

const USER_ID = "u-g1-legacy";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174300";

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

liveDescribe("G1 live history attribution", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
    const { articles } = await import("@reading-advantage/db/schema");
    await db.insert(articles).values({ id: ARTICLE_ID, title: "Legacy article", content: "Legacy passage." } as never);
    // Legacy ARTICLE_RATING ledger row keyed on the raw article id.
    await db.insert(userActivity).values({
      userId: USER_ID,
      activityType: "ARTICLE_RATING",
      targetId: ARTICLE_ID,
      completed: true,
      timer: 0,
      details: {},
    } as never);
    await db.insert(xpLogs).values({
      userId: USER_ID,
      xpEarned: 10,
      activityId: ARTICLE_ID,
      activityType: "ARTICLE_RATING",
    } as never);
    // Incomplete reading row on the same article: no ledger row of its own.
    await db.insert(userActivity).values({
      userId: USER_ID,
      activityType: "ARTICLE_READ",
      targetId: ARTICLE_ID,
      completed: false,
      timer: 0,
      details: {},
    } as never);
  });

  test("legacy rating XP attaches only to the rating row", async () => {
    const unfiltered = (await getActivityLog(
      liveReq(
        USER_ID,
        `http://localhost.test/api/v1/users/${USER_ID}/activitylog`,
      ) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(unfiltered.status).toBe(200);
    const plain = (await unfiltered.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(plain, "article_rating")).toBe(10);
    expect(xpOf(plain, "article_read")).toBe(0);
    const filtered = (await getActivityLog(
      liveReq(
        USER_ID,
        `http://localhost.test/api/v1/users/${USER_ID}/activitylog?activityType=article_read`,
      ) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(filtered.status).toBe(200);
    const body = (await filtered.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(body, "article_read")).toBe(0);
  });

  test("two activity types on one article never share a ledger row", async () => {
    const db = liveDb();
    const logs = await db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER_ID));
    expect(logs.length).toBe(1);
    const res = (await postActivityLog(
      liveReq(USER_ID, `http://localhost.test/api/v1/users/${USER_ID}/activitylog`, {
        activityType: "article_read",
        targetId: ARTICLE_ID,
        completed: true,
      }) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const after = await db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER_ID));
    // The reading award gets its own ledger row; the legacy rating row is untouched.
    expect(after.length).toBe(2);
    expect(
      after.filter((row) => row.activityType === "ARTICLE_RATING").length,
    ).toBe(1);
    expect(
      after.filter((row) => row.activityType === "ARTICLE_READ").length,
    ).toBe(1);
  });
});
