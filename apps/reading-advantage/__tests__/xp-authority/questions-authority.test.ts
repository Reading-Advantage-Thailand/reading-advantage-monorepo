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
        makeChain([{ id: "user-1", xp: 0, level: 1, cefrLevel: "A1", userId: "user-1" }]),
      ),
      insert: jest.fn(() => ({
        values: jest.fn(() => makeChain([{ id: "activity-1" }])),
      })),
      update: jest.fn(() => ({
        set: jest.fn(() => makeChain([{ id: "activity-1", xp: 5 }])),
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

import { getLAQuestionXP, answerMCQuestion, answerSAQuestion } from "@/server/controllers/question-controller";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/questions/rating", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = { user: { id: "user-1", role: "STUDENT" } } as never;
  return req;
}

function laCtx() {
  return {
    params: Promise.resolve({ article_id: "article-1", question_id: "question-1" }),
  } as never;
}

function mcCtx() {
  return {
    params: Promise.resolve({ article_id: "article-1", question_id: "question-1" }),
  } as never;
}

beforeEach(() => {
  jest.clearAllMocks();
  rateCalls = 0;
});

describe("question authority", () => {
  test("question rating awards server XP and rejects out-of-range rating", async () => {
    const res = (await getLAQuestionXP(
      reqWith({ rating: 4 }),
      laCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(5);
  });

  test("question out-of-range rating returns 400 with 0 XP", async () => {
    const res = (await getLAQuestionXP(
      reqWith({ rating: 9 }),
      laCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("question client XP amount returns 400 with 0 XP", async () => {
    const res = (await getLAQuestionXP(
      reqWith({ rating: 4, xp: 9999, xpEarned: 9999 }),
      laCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("question MCQ with client xp returns 400 with 0 XP", async () => {
    const res = (await answerMCQuestion(
      reqWith({ selectedAnswer: "A", timeRecorded: 1000, xp: 9999 }),
      mcCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("question short answer invalid evidence returns 400 with 0 XP", async () => {
    const res = (await answerSAQuestion(
      reqWith({ answer: "", xp: 9999 }),
      mcCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("question duplicate rating returns 200 with no second award", async () => {
    const first = (await getLAQuestionXP(
      reqWith({ rating: 4 }),
      laCtx(),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const second = (await getLAQuestionXP(
      reqWith({ rating: 4 }),
      laCtx(),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
  });

  test("question rate-limited sixth award returns 429 with Retry-After", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      last = (await getLAQuestionXP(
        reqWith({ rating: 4 }),
        laCtx(),
      )) as unknown as Response;
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });
});
