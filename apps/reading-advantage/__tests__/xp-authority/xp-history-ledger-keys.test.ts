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
import { saveSentenceOrderingResults } from "@/server/controllers/flashcard-controller";
import { rateStory } from "@/server/controllers/stories-question-controller";
import { MagicDefenseController } from "@/server/controllers/magic-defense-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const STORY_ID = "123e4567-e89b-42d3-a456-426614174120";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174121";
const SENTENCE_ID = "123e4567-e89b-42d3-a456-426614174122";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174129";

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

function getReq(userId: string): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${userId}/activitylog`,
    { method: "GET" },
  ) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: SCHOOL_ID },
  } as never;
  return req;
}

function gameReq(userId: string, body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/games/complete", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: SCHOOL_ID },
  } as never;
  return req;
}

function ctxWith(userId: string) {
  return { params: Promise.resolve({ id: userId }) } as never;
}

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
    idempotencyKey: "123e4567-e89b-42d3-a456-426614174130",
    clientTimestamp: Date.now(),
  };
}

function xpFor(
  body: { activityLogs: Array<{ activityType: string; xpEarned: number }> },
  type: string,
): number | undefined {
  return body.activityLogs.find((row) => row.activityType === type)?.xpEarned;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
});

function seedUser(userId: string): void {
  seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
}

describe("D3 history ledger keys", () => {
  test("a flashcard completion appears in the history with its XP", async () => {
    const userId = "u-d3-flash";
    seedUser(userId);
    seedRow("user_sentence_records", {
      id: SENTENCE_ID,
      userId,
      sentence: "The cat sat.",
      translation: { th: "x" },
      sn: 1,
      timepoint: 0,
      endTimepoint: 1,
      due: new Date("2026-01-01T00:00:00Z"),
      elapsedDays: 1,
      lapses: 0,
      reps: 2,
      scheduledDays: 3,
      stability: 2,
      difficulty: 3,
      state: 2,
    });
    const saved = (await saveSentenceOrderingResults(
      gameReq(userId, {
        results: [{ sentenceId: SENTENCE_ID, correct: true }],
        totalQuestions: 1,
        timeTaken: 1000,
        difficulty: "medium",
      }),
    )) as unknown as Response;
    expect(saved.status).toBe(200);
    const res = (await getActivityLog(
      getReq(userId),
      ctxWith(userId),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(xpFor(body, "sentence_ordering")).toBe(5);
  });

  test("a chapter rating appears in the history with its XP", async () => {
    const userId = "u-d3-chapter";
    seedUser(userId);
    seedRow("stories", { id: STORY_ID, title: "History story" });
    seedRow("chapters", {
      id: CHAPTER_ID,
      storyId: STORY_ID,
      chapterNumber: 1,
      title: "One",
    });
    const rated = (await rateStory(
      gameReq(userId, { rating: 4 }),
      {
        params: Promise.resolve({
          storyId: STORY_ID,
          chapterNumber: "1",
          questionNumber: "1",
        }),
      } as never,
    )) as unknown as Response;
    expect(rated.status).toBe(200);
    const res = (await getActivityLog(
      getReq(userId),
      ctxWith(userId),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(xpFor(body, "chapter_rating")).toBe(10);
  });

  test("a game completion appears in the history with its XP", async () => {
    const userId = "u-d3-game";
    seedUser(userId);
    const done = (await MagicDefenseController.completeGame(
      gameReq(userId, gameInput()),
    )) as unknown as Response;
    expect(done.status).toBe(200);
    const res = (await getActivityLog(
      getReq(userId),
      ctxWith(userId),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(xpFor(body, "magic_defense")).toBeGreaterThan(0);
  });
});
