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

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  return {
    ...actual,
    db: {
      select: jest.fn(() =>
        makeChain([{ id: "user-1", xp: 0, level: 1, cefrLevel: "A1" }]),
      ),
      insert: jest.fn(() => ({
        values: jest.fn(() => makeChain([{ id: "activity-1" }])),
      })),
      update: jest.fn(() => ({
        set: jest.fn(() => makeChain([{ id: "activity-1" }])),
      })),
      delete: jest.fn(() => ({
        where: jest.fn(() => makeChain([])),
      })),
    },
  };
});

jest.mock("@/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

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

import {
  postActivityLog,
  xpForActivityType,
} from "@/server/controllers/user-controller";
import { ActivityType } from "@/lib/enums";
import { db } from "@reading-advantage/db";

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

beforeEach(() => {
  jest.clearAllMocks();
  rateCalls = 0;
});

describe("activity log authority", () => {
  test("activity log normal award returns server XP", async () => {
    const expected = xpForActivityType(ActivityType.ARTICLE_READ, true);
    expect(expected).toBeGreaterThan(0);
    const res = (await postActivityLog(
      reqWith("user-1", {
        activityType: "article_read",
        targetId: "article-1",
        completed: true,
      }),
      ctxWith("user-1"),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(expected);
  });

  test("activity log unknown target returns 400 with 0 XP", async () => {
    const res = (await postActivityLog(
      reqWith("user-1", {
        activityType: "article_read",
        targetId: "unknown-target-!!!",
        completed: true,
      }),
      ctxWith("user-1"),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned).toBe(0);
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  test("activity log invalid evidence returns 400 with 0 XP", async () => {
    const res = (await postActivityLog(
      reqWith("user-1", {
        activityType: "not-a-real-type",
        targetId: "article-1",
        completed: true,
        xpEarned: 9999,
      }),
      ctxWith("user-1"),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned).toBe(0);
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  test("activity log duplicate returns 200 with no second award", async () => {
    const payload = {
      activityType: "article_read",
      targetId: "article-1",
      completed: true,
    };
    const first = (await postActivityLog(
      reqWith("user-1", payload),
      ctxWith("user-1"),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const second = (await postActivityLog(
      reqWith("user-1", payload),
      ctxWith("user-1"),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
  });

  test("activity log rate-limited sixth award returns 429 with Retry-After", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      last = (await postActivityLog(
        reqWith("user-1", {
          activityType: "article_read",
          targetId: "article-1",
          completed: true,
        }),
        ctxWith("user-1"),
      )) as unknown as Response;
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });
});
