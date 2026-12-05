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

const mockGetCurrentUser = jest.fn();
jest.mock("@/lib/session", () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

const mockRecordGameCompletion = jest.fn();
const mockRecordHostProofGameCompletion = jest.fn();
jest.mock("@reading-advantage/domain/games", () => {
  const actual = jest.requireActual("@reading-advantage/domain/games");
  return {
    ...actual,
    recordGameCompletion: (...args: unknown[]) => mockRecordGameCompletion(...args),
    recordHostProofGameCompletion: (...args: unknown[]) => mockRecordHostProofGameCompletion(...args),
  };
});

jest.mock("@/lib/host-proof-config", () => ({
  isHostProofEnabled: () => true,
}));

jest.mock("@reading-advantage/domain", () => {
  const actual = jest.requireActual("@reading-advantage/domain");
  return { ...actual, createTenantDB: (db: unknown) => db };
});

import { POST as apkComplete } from "@/app/api/v1/apk/complete/route";
import { POST as hostProofComplete } from "@/app/api/host-proof/games/completions/route";
import {
  answerMCQuestion,
  answerSAQuestion,
} from "@/server/controllers/question-controller";
import { answerStoryMCQuestion } from "@/server/controllers/stories-question-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174029";
const STORY_ID = "123e4567-e89b-42d3-a456-426614174023";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174024";

function sessionUser(userId: string) {
  return {
    id: userId,
    username: userId,
    display_name: "Limit student",
    role: "STUDENT",
    school_id: SCHOOL_ID,
    xp: 0,
    level: 1,
    cefr_level: "A1-",
  };
}

function answerReq(userId: string, body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/answer", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: SCHOOL_ID, xp: 0 },
  } as never;
  return req;
}

function gameInput(key: string) {
  return {
    gameType: "magic-defense",
    difficulty: "medium",
    score: 8,
    accuracy: 0.8,
    correctAnswers: 8,
    totalAttempts: 10,
    duration: 30000,
    victory: true,
    idempotencyKey: key,
    clientTimestamp: Date.now(),
  };
}

function apkReq(body: object): NextRequest {
  return new NextRequest("http://localhost.test/api/v1/apk/complete", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  mockRecordGameCompletion.mockResolvedValue({
    xpEarned: 5,
    activityId: "game:magic-defense:key",
    duplicate: false,
    status: 200,
  });
  mockRecordHostProofGameCompletion.mockResolvedValue({
    xpEarned: 5,
    activityId: "game:magic-defense:key",
    duplicate: false,
    status: 200,
  });
});

function seedUser(userId: string): void {
  seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
}

describe("C4 retained credit window", () => {
  test("the APK completion route enforces the 5-in-15 credit window", async () => {
    const userId = "u-c4-apk";
    seedUser(userId);
    mockGetCurrentUser.mockResolvedValue(sessionUser(userId));
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      last = await apkComplete(
        apkReq(gameInput(`123e4567-e89b-42d3-a456-42661417${String(6020 + i).padStart(4, "0")}`)),
      );
      if (i < 5) expect(last.status).toBe(200);
    }
    expect(mockRecordGameCompletion).toHaveBeenCalledTimes(5);
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? (body.error ? 0 : -1)).toBe(0);
    expect(mockRecordGameCompletion).toHaveBeenCalledTimes(5);
  });

  test("the retained MCQ award path enforces the 5-in-15 credit window", async () => {
    const userId = "u-c4-mc";
    seedUser(userId);
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      const articleId = `123e4567-e89b-42d3-a456-42661417${String(6120 + i).padStart(4, "0")}`;
      const questionId = `123e4567-e89b-42d3-a456-42661417${String(6220 + i).padStart(4, "0")}`;
      seedRow("articles", { id: articleId, title: `MC limit ${i}` });
      seedRow("multiple_choice_questions", {
        id: questionId,
        articleId,
        question: `Pick ${i}?`,
        options: ["a", "b"],
        answer: "a",
      });
      last = (await answerMCQuestion(
        answerReq(userId, { selectedAnswer: "a", timeRecorded: 1000 }),
        { params: Promise.resolve({ article_id: articleId, question_id: questionId }) } as never,
      )) as unknown as Response;
      if (i < 5) expect(last.status).toBe(200);
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    expect(userXp(userId)).toBe(10);
  });

  test("the retained story MCQ award path enforces the 5-in-15 credit window", async () => {
    const userId = "u-c4-story";
    seedUser(userId);
    seedRow("stories", { id: STORY_ID, title: "Limit story" });
    seedRow("chapters", { id: CHAPTER_ID, storyId: STORY_ID, chapterNumber: 1, title: "One" });
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      seedRow("multiple_choice_questions", {
        id: `123e4567-e89b-42d3-a456-42661417${String(6320 + i).padStart(4, "0")}`,
        chapterId: CHAPTER_ID,
        question: `Story pick ${i}?`,
        options: ["a", "b"],
        answer: "a",
      });
      last = (await answerStoryMCQuestion(
        answerReq(userId, { selectedAnswer: "a", timeRecorded: 1000 }),
        {
          params: Promise.resolve({
            storyId: STORY_ID,
            chapterNumber: "1",
            questionNumber: String(i + 1),
          }),
        } as never,
      )) as unknown as Response;
      if (i < 5) expect(last.status).toBe(200);
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    expect(userXp(userId)).toBe(10);
  });

  test("the host-proof completion route enforces the 5-in-15 credit window", async () => {
    const userId = "u-c4-hostproof";
    seedUser(userId);
    mockGetCurrentUser.mockResolvedValue(sessionUser(userId));
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      last = await hostProofComplete(
        apkReq(gameInput(`123e4567-e89b-42d3-a456-42661417${String(6420 + i).padStart(4, "0")}`)),
      );
      if (i < 5) expect(last.status).toBe(200);
    }
    expect(mockRecordHostProofGameCompletion).toHaveBeenCalledTimes(5);
    expect(last!.status).toBe(429);
  });
});

function userXp(userId: string): number {
  const [user] = dbRows("users").filter((row) => row.id === userId);
  return user.xp as number;
}
