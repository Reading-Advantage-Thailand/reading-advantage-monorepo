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

import { DrizzleQueryError } from "drizzle-orm";
import { xpLogs } from "@reading-advantage/db/schema";
import { postActivityLog } from "@/server/controllers/user-controller";
import { awardXpOnce } from "@/server/xp-authority";
import type { FakeDb } from "./helpers/stateful-db";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174110";
const USER_ONE = "u-d2-dup-request";
const USER_TWO = "u-d2-dup-commit";
const TARGET_ID = "123e4567-e89b-42d3-a456-426614174111";

function postReq(userId: string, body: object): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${userId}/activitylog`,
    { method: "POST", body: JSON.stringify(body) },
  ) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: "school-a" },
  } as never;
  return req;
}

function awardReq(userId: string): ExtendedNextRequest {
  return {
    session: { user: { id: userId, role: "STUDENT", xp: 0 } },
  } as unknown as ExtendedNextRequest;
}

function ctxWith(userId: string) {
  return { params: Promise.resolve({ id: userId }) } as never;
}

function fakeDb(): FakeDb {
  const mocked = jest.requireMock("@reading-advantage/db") as { db: FakeDb };
  return mocked.db;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("users", { id: USER_ONE, xp: 0, level: 1, cefrLevel: "A1-" });
  seedRow("users", { id: USER_TWO, xp: 0, level: 1, cefrLevel: "A1-" });
  seedRow("articles", { id: ARTICLE_ID, title: "Duplicate article" });
});

describe("D2 driver error shape", () => {
  test("a duplicate award request returns 200 duplicate:true with 0 XP", async () => {
    const payload = {
      activityType: "article_read",
      targetId: ARTICLE_ID,
      completed: true,
    };
    const first = (await postActivityLog(
      postReq(USER_ONE, payload),
      ctxWith(USER_ONE),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const second = (await postActivityLog(
      postReq(USER_ONE, payload),
      ctxWith(USER_ONE),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate).toBe(true);
    expect(body.xpEarned).toBe(0);
    const [user] = dbRows("users").filter((row) => row.id === USER_ONE);
    expect(user.xp).toBe(10);
  });

  test("a duplicate award after commit returns the duplicate result", async () => {
    const first = await awardXpOnce({
      req: awardReq(USER_TWO),
      userId: USER_TWO,
      activityType: "ARTICLE_READ",
      targetId: TARGET_ID,
      xpEarned: 10,
    });
    expect(first.duplicate).toBe(false);
    const second = await awardXpOnce({
      req: awardReq(USER_TWO),
      userId: USER_TWO,
      activityType: "ARTICLE_READ",
      targetId: TARGET_ID,
      xpEarned: 10,
    });
    expect(second.duplicate).toBe(true);
    expect(second.xpEarned).toBe(0);
    const [user] = dbRows("users").filter((row) => row.id === USER_TWO);
    expect(user.xp).toBe(10);
  });

  test("the driver wraps the unique violation in cause", async () => {
    const db = fakeDb();
    await db.insert(xpLogs).values({
      userId: USER_TWO,
      xpEarned: 5,
      activityId: "ledger-1",
      activityType: "ARTICLE_READ",
    });
    let caught: unknown;
    try {
      await db.insert(xpLogs).values({
        userId: USER_TWO,
        xpEarned: 5,
        activityId: "ledger-1",
        activityType: "ARTICLE_READ",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DrizzleQueryError);
    expect((caught as { code?: unknown }).code).toBeUndefined();
    expect(
      ((caught as DrizzleQueryError).cause as { code?: unknown })?.code,
    ).toBe("23505");
  });
});
