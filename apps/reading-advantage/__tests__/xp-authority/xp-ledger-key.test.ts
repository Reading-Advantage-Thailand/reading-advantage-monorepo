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

import {
  getActivityLog,
  postActivityLog,
} from "@/server/controllers/user-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174001";

function userIdFor(test: string): string {
  return `u-c1-${test}`;
}

function reqWith(userId: string, body: object): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${userId}/activitylog`,
    { method: "POST", body: JSON.stringify(body) },
  ) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: "school-a" },
  } as never;
  return req;
}

function ctxWith(userId: string) {
  return { params: Promise.resolve({ id: userId }) } as never;
}

function logReqWith(userId: string): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${userId}/activitylog`,
    { method: "GET" },
  ) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: "school-a" },
  } as never;
  return req;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  // Each test seeds its own user: awardXpOnce keeps process-local award keys.
  seedRow("articles", {
    id: ARTICLE_ID,
    title: "Ledger article",
    type: "Article",
    genre: "Fiction",
    cefrLevel: "A1",
    raLevel: 1,
  });
});

describe("C1 ledger key", () => {
  test("two completed types on one article both pay", async () => {
    const USER_ID = userIdFor("both-pay");
    seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
    const read = (await postActivityLog(
      reqWith(USER_ID, {
        activityType: "article_read",
        targetId: ARTICLE_ID,
        completed: true,
      }),
      ctxWith(USER_ID),
    )) as unknown as Response;
    expect(read.status).toBe(200);
    expect(await read.json()).toMatchObject({ xpEarned: 10 });

    const rating = (await postActivityLog(
      reqWith(USER_ID, {
        activityType: "article_rating",
        targetId: ARTICLE_ID,
        completed: true,
      }),
      ctxWith(USER_ID),
    )) as unknown as Response;
    expect(rating.status).toBe(200);
    const body = await rating.json();
    expect(body.duplicate ?? false).toBe(false);
    expect(body.xpEarned).toBe(10);
  });

  test("ledger rows are keyed on the persisted activity row id", async () => {
    const USER_ID = userIdFor("row-id");
    seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
    await postActivityLog(
      reqWith(USER_ID, {
        activityType: "article_read",
        targetId: ARTICLE_ID,
        completed: true,
      }),
      ctxWith(USER_ID),
    );
    const activities = dbRows("user_activity");
    expect(activities.length).toBe(1);
    const logs = dbRows("xp_logs");
    expect(logs.length).toBe(1);
    expect(logs[0].activityId).toBe(activities[0].id);
  });

  test("the existing activity-log join sees the new rows", async () => {
    const USER_ID = userIdFor("join");
    seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
    await postActivityLog(
      reqWith(USER_ID, {
        activityType: "article_read",
        targetId: ARTICLE_ID,
        completed: true,
      }),
      ctxWith(USER_ID),
    );
    await postActivityLog(
      reqWith(USER_ID, {
        activityType: "article_rating",
        targetId: ARTICLE_ID,
        completed: true,
      }),
      ctxWith(USER_ID),
    );
    const res = (await getActivityLog(
      logReqWith(USER_ID),
      ctxWith(USER_ID),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    const earned = (body.activityLogs as Array<{ xpEarned: number }>).map(
      (row) => row.xpEarned,
    );
    expect(body.activityLogs.length).toBe(2);
    expect(earned).toEqual([10, 10]);
  });

  test("a legacy row keyed on the activity id is not paid twice", async () => {
    const USER_ID = userIdFor("legacy");
    seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
    const activity = seedRow("user_activity", {
      userId: USER_ID,
      activityType: "ARTICLE_READ",
      targetId: ARTICLE_ID,
      completed: true,
      timer: 0,
      details: {},
    });
    seedRow("xp_logs", {
      userId: USER_ID,
      xpEarned: 10,
      activityId: activity.id,
      activityType: "ARTICLE_READ",
    });
    const res = (await postActivityLog(
      reqWith(USER_ID, {
        activityType: "article_read",
        targetId: ARTICLE_ID,
        completed: true,
      }),
      ctxWith(USER_ID),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.duplicate).toBe(true);
    expect(body.xpEarned).toBe(0);
    expect(dbRows("xp_logs").length).toBe(1);
  });
});
