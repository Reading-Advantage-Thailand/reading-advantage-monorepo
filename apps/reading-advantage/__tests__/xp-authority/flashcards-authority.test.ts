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

const USER_ROW = { id: "user-1", xp: 0, level: 1, cefrLevel: "A1" };

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  return {
    ...actual,
    db: {
      select: jest.fn(() => makeChain([{ id: "sentence-1", userId: "user-1" }])),
      insert: jest.fn(() => ({
        values: jest.fn(() => makeChain([{ id: "activity-1" }])),
      })),
      update: jest.fn(() => ({
        set: jest.fn(() => makeChain([USER_ROW])),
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

import { saveClozeTestResults } from "@/server/controllers/flashcard-controller";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/flashcard/cloze-test/results", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = { user: { id: "user-1", role: "STUDENT" } } as never;
  return req;
}

function validCloze() {
  return {
    results: [
      { sentenceId: "sentence-1", correct: true },
      { sentenceId: "sentence-2", correct: false },
    ],
    totalQuestions: 2,
    timeTaken: 45000,
    difficulty: "medium",
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  rateCalls = 0;
});

describe("flashcard authority", () => {
  test("flashcard cloze awards server XP and rejects totalScore", async () => {
    const res = await saveClozeTestResults(reqWith(validCloze()));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(2);
  });

  test("flashcard invalid evidence returns 400 with 0 XP", async () => {
    const bad = { ...validCloze(), totalQuestions: 5 };
    const res = await saveClozeTestResults(reqWith(bad));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("flashcard client totalScore returns 400 with 0 XP", async () => {
    const res = await saveClozeTestResults(
      reqWith({ ...validCloze(), totalScore: 999, xpEarned: 999 }),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("flashcard duplicate returns 200 with no second award", async () => {
    const first = await saveClozeTestResults(reqWith(validCloze()));
    expect(first.status).toBe(200);
    const second = await saveClozeTestResults(reqWith(validCloze()));
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.xpEarned ?? body.newXp ?? -1).toBe(0);
  });

  test("flashcard rate-limited sixth award returns 429 with Retry-After", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      last = (await saveClozeTestResults(reqWith(validCloze()))) as unknown as Response;
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });
});
