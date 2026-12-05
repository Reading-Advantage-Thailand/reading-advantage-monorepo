/** @jest-environment node */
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

import { NextRequest } from "next/server";
import { postActivityLog } from "@/server/controllers/user-controller";
import { awardXpOnce } from "@/server/xp-authority";
import {
  dbRows,
  failNextWriteOn,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174002";
const ARTICLE_ID_TWO = "123e4567-e89b-42d3-a456-426614174003";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174009";

function awardReq(userId: string): ExtendedNextRequest {
  return {
    session: { user: { id: userId, role: "STUDENT", xp: 0 } },
  } as unknown as ExtendedNextRequest;
}

function postReq(userId: string, body: object): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${userId}/activitylog`,
    { method: "POST", body: JSON.stringify(body) },
  ) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: SCHOOL_ID },
  } as never;
  return req;
}

function ctxWith(userId: string) {
  return { params: Promise.resolve({ id: userId }) } as never;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("articles", { id: ARTICLE_ID, title: "Atomic article" });
  seedRow("articles", { id: ARTICLE_ID_TWO, title: "Atomic article two" });
});

describe("C2 atomic award", () => {
  test("two concurrent distinct awards both land without lost update", async () => {
    const userId = "u-c2-concurrent";
    seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
    const [first, second] = await Promise.all([
      awardXpOnce({
        req: awardReq(userId),
        userId,
        activityType: "ARTICLE_READ",
        targetId: ARTICLE_ID,
        xpEarned: 10,
      }),
      awardXpOnce({
        req: awardReq(userId),
        userId,
        activityType: "ARTICLE_RATING",
        targetId: ARTICLE_ID_TWO,
        xpEarned: 10,
      }),
    ]);
    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(false);
    const [user] = dbRows("users").filter((row) => row.id === userId);
    expect(user.xp).toBe(20);
  });

  test("a failed users update rolls back the ledger row so a retry pays", async () => {
    const userId = "u-c2-rollback";
    seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
    failNextWriteOn("users");
    await expect(
      awardXpOnce({
        req: awardReq(userId),
        userId,
        activityType: "ARTICLE_READ",
        targetId: ARTICLE_ID,
        xpEarned: 10,
      }),
    ).rejects.toThrow();
    const retry = await awardXpOnce({
      req: awardReq(userId),
      userId,
      activityType: "ARTICLE_READ",
      targetId: ARTICLE_ID,
      xpEarned: 10,
    });
    expect(retry.duplicate).toBe(false);
    expect(retry.xpEarned).toBe(10);
  });

  test("level and CEFR move with the award as levelCalculation says", async () => {
    const userId = "u-c2-level";
    seedRow("users", { id: userId, xp: 4990, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
    const res = (await postActivityLog(
      postReq(userId, {
        activityType: "article_read",
        targetId: ARTICLE_ID,
        completed: true,
      }),
      ctxWith(userId),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const [user] = dbRows("users").filter((row) => row.id === userId);
    expect(user.xp).toBe(5000);
    expect(user.level).toBe(2);
    expect(user.cefrLevel).toBe("A1");
  });

  test("a duplicate retry returns 200 duplicate:true with 0 XP and never 500", async () => {
    const userId = "u-c2-duplicate";
    seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
    const payload = {
      activityType: "article_read",
      targetId: ARTICLE_ID,
      completed: true,
    };
    const first = (await postActivityLog(
      postReq(userId, payload),
      ctxWith(userId),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const second = (await postActivityLog(
      postReq(userId, payload),
      ctxWith(userId),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate).toBe(true);
    expect(body.xpEarned).toBe(0);
    const [user] = dbRows("users").filter((row) => row.id === userId);
    expect(user.xp).toBe(10);
  });
});
