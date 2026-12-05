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
  answerStoryLAQuestion,
  answerStorySAQuestion,
} from "@/server/controllers/stories-question-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const STORY_ID = "123e4567-e89b-42d3-a456-426614174140";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174149";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/stories/answer", {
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

function storyCtx(chapterNumber: string, questionNumber: string) {
  return {
    params: Promise.resolve({
      storyId: STORY_ID,
      chapterNumber,
      questionNumber,
    }),
  } as unknown as {
    params: Promise<{
      storyId: string;
      chapterNumber: string;
      questionNumber: string;
    }>;
  };
}

function seedUser(userId: string): void {
  seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
}

function seedChapter(n: number, saId: string, laId: string): void {
  const chapterId = `123e4567-e89b-42d3-a456-42661417${String(4100 + n).padStart(4, "0")}`;
  seedRow("chapters", {
    id: chapterId,
    storyId: STORY_ID,
    chapterNumber: n,
    title: `Chapter ${n}`,
  });
  seedRow("short_answer_questions", {
    id: saId,
    chapterId,
    question: `Story why ${n}?`,
    answer: "Because",
  });
  seedRow("long_answer_questions", {
    id: laId,
    chapterId,
    question: `Story discuss ${n}?`,
  });
}

function userXp(userId: string): number {
  const [user] = dbRows("users").filter((row) => row.id === userId);
  return user.xp as number;
}

function saId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(4200 + n).padStart(4, "0")}`;
}

function laId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(4300 + n).padStart(4, "0")}`;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("stories", { id: STORY_ID, title: "Alias story" });
});

describe("D4 story answer award", () => {
  test("the sixth rapid story SAQ award hits the 5-in-15 rate limit", async () => {
    const userId = "u-d4-sa-limit";
    seedUser(userId);
    for (let n = 1; n <= 6; n += 1) seedChapter(n, saId(n), laId(n));
    let last: Response | undefined;
    for (let n = 1; n <= 6; n += 1) {
      last = (await answerStorySAQuestion(
        withSession(
          reqWith({ answer: "Because", timeRecorded: 1000, createActivity: true }),
          userId,
        ),
        storyCtx(String(n), saId(n)),
      )) as unknown as Response;
      if (n < 6) expect(last.status).toBe(200);
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? 0).toBe(0);
    expect(userXp(userId)).toBe(15);
  });

  test("the sixth rapid story LAQ award hits the 5-in-15 rate limit", async () => {
    const userId = "u-d4-la-limit";
    seedUser(userId);
    for (let n = 1; n <= 6; n += 1) seedChapter(n, saId(n), laId(n));
    let last: Response | undefined;
    for (let n = 1; n <= 6; n += 1) {
      last = (await answerStoryLAQuestion(
        withSession(
          reqWith({
            answer: "Story answer",
            feedback: { scores: { content: 3 } },
            timeRecorded: 1000,
            createActivity: true,
          }),
          userId,
        ),
        storyCtx(String(n), laId(n)),
      )) as unknown as Response;
      if (n < 6) expect(last.status).toBe(200);
    }
    expect(last!.status).toBe(429);
    expect(last!.headers.get("Retry-After")).not.toBeNull();
    const body = await last!.json();
    expect(body.xpEarned ?? 0).toBe(0);
    expect(userXp(userId)).toBe(25);
  });

  test("a story SAQ chapterNumber alias returns 400 and mints nothing", async () => {
    const userId = "u-d4-sa-alias-ch";
    seedUser(userId);
    seedChapter(1, saId(1), laId(1));
    const res = (await answerStorySAQuestion(
      withSession(
        reqWith({ answer: "Because", timeRecorded: 1000, createActivity: true }),
        userId,
      ),
      storyCtx("01", saId(1)),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(userXp(userId)).toBe(0);
  });

  test("a story SAQ questionNumber alias returns 400 and mints nothing", async () => {
    const userId = "u-d4-sa-alias-q";
    seedUser(userId);
    seedChapter(1, saId(1), laId(1));
    const res = (await answerStorySAQuestion(
      withSession(
        reqWith({ answer: "Because", timeRecorded: 1000, createActivity: true }),
        userId,
      ),
      storyCtx("1", "01"),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(userXp(userId)).toBe(0);
  });

  test("a story LAQ chapterNumber alias returns 400 and mints nothing", async () => {
    const userId = "u-d4-la-alias-ch";
    seedUser(userId);
    seedChapter(1, saId(1), laId(1));
    const res = (await answerStoryLAQuestion(
      withSession(
        reqWith({
          answer: "Story answer",
          feedback: { scores: { content: 3 } },
          timeRecorded: 1000,
          createActivity: true,
        }),
        userId,
      ),
      storyCtx("001", laId(1)),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(userXp(userId)).toBe(0);
  });

  test("a story LAQ questionNumber alias returns 400 and mints nothing", async () => {
    const userId = "u-d4-la-alias-q";
    seedUser(userId);
    seedChapter(1, saId(1), laId(1));
    const res = (await answerStoryLAQuestion(
      withSession(
        reqWith({
          answer: "Story answer",
          feedback: { scores: { content: 3 } },
          timeRecorded: 1000,
          createActivity: true,
        }),
        userId,
      ),
      storyCtx("1", "01"),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(userXp(userId)).toBe(0);
  });

  test("a story SAQ replay returns the duplicate result and adds no XP", async () => {
    const userId = "u-d4-sa-replay";
    seedUser(userId);
    seedChapter(1, saId(1), laId(1));
    const payload = { answer: "Because", timeRecorded: 1000, createActivity: true };
    const first = (await answerStorySAQuestion(
      withSession(reqWith(payload), userId),
      storyCtx("1", saId(1)),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    expect(userXp(userId)).toBe(3);
    const second = (await answerStorySAQuestion(
      withSession(reqWith(payload), userId),
      storyCtx("1", saId(1)),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
    expect(userXp(userId)).toBe(3);
  });

  test("a story LAQ replay returns the duplicate result and adds no XP", async () => {
    const userId = "u-d4-la-replay";
    seedUser(userId);
    seedChapter(1, saId(1), laId(1));
    const payload = {
      answer: "Story answer",
      feedback: { scores: { content: 3 } },
      timeRecorded: 1000,
      createActivity: true,
    };
    const first = (await answerStoryLAQuestion(
      withSession(reqWith(payload), userId),
      storyCtx("1", laId(1)),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    expect(userXp(userId)).toBe(5);
    const second = (await answerStoryLAQuestion(
      withSession(reqWith(payload), userId),
      storyCtx("1", laId(1)),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.duplicate ?? false).toBe(true);
    expect(body.xpEarned ?? -1).toBe(0);
    expect(userXp(userId)).toBe(5);
  });
});
