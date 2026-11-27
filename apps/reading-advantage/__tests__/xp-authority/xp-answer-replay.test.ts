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

const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174010";
const SA_ID = "123e4567-e89b-42d3-a456-426614174011";
const MC_ID = "123e4567-e89b-42d3-a456-426614174012";
const STORY_ID = "123e4567-e89b-42d3-a456-426614174013";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174014";
const STORY_MC_ID = "123e4567-e89b-42d3-a456-426614174015";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174019";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/answer", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  return req;
}

function withSession(req: ExtendedNextRequest, userId: string): ExtendedNextRequest {
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: SCHOOL_ID, xp: 0 },
  } as never;
  return req;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("articles", { id: ARTICLE_ID, title: "Replay article" });
  seedRow("short_answer_questions", {
    id: SA_ID,
    articleId: ARTICLE_ID,
    question: "Why?",
    answer: "Because",
  });
  seedRow("multiple_choice_questions", {
    id: MC_ID,
    articleId: ARTICLE_ID,
    question: "Which?",
    options: ["a", "b", "c"],
    answer: "a",
  });
  seedRow("stories", { id: STORY_ID, title: "Replay story" });
  seedRow("chapters", {
    id: CHAPTER_ID,
    storyId: STORY_ID,
    chapterNumber: 1,
    title: "Chapter one",
  });
  seedRow("multiple_choice_questions", {
    id: STORY_MC_ID,
    chapterId: CHAPTER_ID,
    question: "Story which?",
    options: ["a", "b", "c"],
    answer: "a",
  });
});

function seedUser(userId: string): void {
  seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
}

function userXp(userId: string): number {
  const [user] = dbRows("users").filter((row) => row.id === userId);
  return user.xp as number;
}

function articleCtx(articleId: string, questionId: string) {
  return {
    params: Promise.resolve({ article_id: articleId, question_id: questionId }),
  } as never;
}

function storyCtx() {
  return {
    params: Promise.resolve({
      storyId: STORY_ID,
      chapterNumber: "1",
      questionNumber: "1",
    }),
  } as never;
}

describe("C3 answer replay", () => {
  test("answerSAQuestion replay returns the duplicate result and adds no XP", async () => {
    const userId = "u-c3-sa";
    seedUser(userId);
    const first = (await answerSAQuestion(
      withSession(reqWith({ answer: "Because", timeRecorded: 1000 }), userId),
      articleCtx(ARTICLE_ID, SA_ID),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    expect(userXp(userId)).toBe(3);
    const second = (await answerSAQuestion(
      withSession(reqWith({ answer: "Because", timeRecorded: 1000 }), userId),
      articleCtx(ARTICLE_ID, SA_ID),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
    expect(userXp(userId)).toBe(3);
  });

  test("answerMCQuestion replay returns the duplicate result and adds no XP", async () => {
    const userId = "u-c3-mc";
    seedUser(userId);
    const first = (await answerMCQuestion(
      withSession(reqWith({ selectedAnswer: "a", timeRecorded: 1000 }), userId),
      articleCtx(ARTICLE_ID, MC_ID),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    expect(userXp(userId)).toBe(2);
    const second = (await answerMCQuestion(
      withSession(reqWith({ selectedAnswer: "a", timeRecorded: 1000 }), userId),
      articleCtx(ARTICLE_ID, MC_ID),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
    expect(userXp(userId)).toBe(2);
  });

  test("answerStoryMCQuestion replay returns the duplicate result and adds no XP", async () => {
    const userId = "u-c3-story";
    seedUser(userId);
    const first = (await answerStoryMCQuestion(
      withSession(reqWith({ selectedAnswer: "a", timeRecorded: 1000 }), userId),
      storyCtx(),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    expect(userXp(userId)).toBe(2);
    const second = (await answerStoryMCQuestion(
      withSession(reqWith({ selectedAnswer: "a", timeRecorded: 1000 }), userId),
      storyCtx(),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
    expect(userXp(userId)).toBe(2);
  });

  test("the sixth rapid SAQ award hits the 5-in-15 rate limit with Retry-After", async () => {
    const userId = "u-c3-limit";
    seedUser(userId);
    let last: Response | undefined;
    for (let i = 0; i < 6; i += 1) {
      const articleId = `123e4567-e89b-42d3-a456-42661417${String(4020 + i).padStart(4, "0")}`;
      const questionId = `123e4567-e89b-42d3-a456-42661417${String(5020 + i).padStart(4, "0")}`;
      seedRow("articles", { id: articleId, title: `Limit article ${i}` });
      seedRow("short_answer_questions", {
        id: questionId,
        articleId,
        question: `Why ${i}?`,
        answer: "Because",
      });
      last = (await answerSAQuestion(
        withSession(reqWith({ answer: "Because", timeRecorded: 1000 }), userId),
        articleCtx(articleId, questionId),
      )) as unknown as Response;
      if (i < 5) {
        expect(last.status).toBe(200);
        expect(userXp(userId)).toBe(3 * (i + 1));
      }
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? -1).toBe(0);
    expect(userXp(userId)).toBe(15);
  });
});
