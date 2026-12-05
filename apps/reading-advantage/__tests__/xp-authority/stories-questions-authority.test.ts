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

import { rateStory } from "@/server/controllers/stories-question-controller";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/stories/rating", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = { user: { id: "user-1", role: "STUDENT" } } as never;
  return req;
}

function storyCtx() {
  return {
    params: Promise.resolve({
      storyId: "story-1",
      chapterNumber: "1",
      questionNumber: "1",
    }),
  } as never;
}

beforeEach(() => {
  jest.clearAllMocks();
  rateCalls = 0;
});

describe("stories question authority", () => {
  test("stories question rating awards server XP", async () => {
    const res = (await rateStory(
      reqWith({ rating: 5 }),
      storyCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(10);
  });

  test("stories invalid rating returns 400 with 0 XP", async () => {
    const res = (await rateStory(
      reqWith({ rating: 9 }),
      storyCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("stories client XP amount returns 400 with 0 XP", async () => {
    const res = (await rateStory(
      reqWith({ rating: 5, xp: 9999, xpEarned: 9999 }),
      storyCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("stories duplicate rating returns 200 with no second award", async () => {
    const first = (await rateStory(
      reqWith({ rating: 5 }),
      storyCtx(),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const second = (await rateStory(
      reqWith({ rating: 5 }),
      storyCtx(),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
  });

  test("stories rate-limited sixth award returns 429 with Retry-After", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      last = (await rateStory(
        reqWith({ rating: 5 }),
        storyCtx(),
      )) as unknown as Response;
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });
});
