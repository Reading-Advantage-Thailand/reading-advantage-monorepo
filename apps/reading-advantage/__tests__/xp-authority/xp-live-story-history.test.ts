/** @jest-environment node */
jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("./helpers/xp-live-db") as typeof import("./helpers/xp-live-db");
  return helpers.installLiveDb();
});

jest.mock("@reading-advantage/auth", () => {
  const helpers =
    require("./helpers/rate-bucket") as typeof import("./helpers/rate-bucket");
  return helpers.installFaithfulRateLimit();
});

import { eq } from "@reading-advantage/db";
import {
  chapters,
  longAnswerQuestions,
  multipleChoiceQuestions,
  shortAnswerQuestions,
  stories,
  users,
} from "@reading-advantage/db/schema";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import {
  answerStoryLAQuestion,
  answerStoryMCQuestion,
  answerStorySAQuestion,
  getStoryLAQuestionXP,
} from "@/server/controllers/stories-question-controller";
import {
  getActivityLog,
  getUserActivityData,
} from "@/server/controllers/user-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const STORY_ID = "123e4567-e89b-42d3-a456-426614174600";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174609";

function chapterId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(5600 + n).padStart(4, "0")}`;
}
function saId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(5700 + n).padStart(4, "0")}`;
}
function mcId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(5800 + n).padStart(4, "0")}`;
}
function laId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(5900 + n).padStart(4, "0")}`;
}
function userFor(role: string): string {
  return `u-h2-${role}`;
}

async function seedUser(userId: string): Promise<void> {
  await liveDb().insert(users).values({ id: userId, username: userId, displayUsername: userId, xp: 0 } as never);
}

async function seedChapter(n: number): Promise<void> {
  const db = liveDb();
  await db.insert(chapters).values({
    id: chapterId(n),
    storyId: STORY_ID,
    chapterNumber: n,
    title: `Chapter ${n}`,
  } as never);
  await db.insert(shortAnswerQuestions).values({
    id: saId(n),
    chapterId: chapterId(n),
    question: `Story why ${n}?`,
    answer: "Because",
  } as never);
  await db.insert(multipleChoiceQuestions).values({
    id: mcId(n),
    chapterId: chapterId(n),
    question: `Story pick ${n}?`,
    options: ["a", "b"],
    correctAnswer: 0,
    answer: "a",
  } as never);
  await db.insert(longAnswerQuestions).values({
    id: laId(n),
    chapterId: chapterId(n),
    question: `Story discuss ${n}?`,
  } as never);
}

function storyCtx(n: number, questionId: string) {
  return {
    params: Promise.resolve({
      storyId: STORY_ID,
      chapterNumber: String(n),
      questionNumber: questionId,
    }),
  } as never;
}

function xpOf(
  body: { activityLogs: Array<{ activityType: string; xpEarned: number }> },
  type: string,
): number | undefined {
  return body.activityLogs.find((row) => row.activityType === type)?.xpEarned;
}

function otherTypes(
  body: { activityLogs: Array<{ activityType: string; xpEarned: number }> },
  type: string,
): Array<{ activityType: string; xpEarned: number }> {
  return body.activityLogs.filter(
    (row) => row.activityType !== type && row.xpEarned > 0,
  );
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("H2 live story history attribution", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(stories).values({ id: STORY_ID, title: "History story" } as never);
  });

  test("story LAQ answer and rating sum to 15 XP on the LAQ row in both readers", async () => {
    const userId = userFor("laq");
    await seedUser(userId);
    await seedChapter(1);
    const answer = (await answerStoryLAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "story student words",
        feedback: { scores: { content: 3 } },
        timeRecorded: 1000,
        createActivity: true,
      }) as unknown as ExtendedNextRequest,
      storyCtx(1, laId(1)),
    )) as unknown as Response;
    expect(answer.status).toBe(200);
    const rate = (await getStoryLAQuestionXP(
      liveReq(userId, "http://localhost.test/api/v1/stories/rating", { rating: 4 }) as unknown as ExtendedNextRequest,
      storyCtx(1, "1"),
    )) as unknown as Response;
    expect(rate.status).toBe(200);
    expect(((await rate.json()) as { xpEarned: number }).xpEarned).toBe(10);
    const unfiltered = (await getActivityLog(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activitylog`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(unfiltered.status).toBe(200);
    const plain = (await unfiltered.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(plain, "la_question")).toBe(15);
    expect(otherTypes(plain, "la_question")).toEqual([]);
    const filtered = (await getActivityLog(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activitylog?activityType=la_question`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(filtered.status).toBe(200);
    expect(xpOf(await filtered.json(), "la_question")).toBe(15);
    const data = (await getUserActivityData(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activity-data`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(data.status).toBe(200);
    expect(xpOf(await data.json(), "la_question")).toBe(15);
  });

  test("story SAQ shows its XP only on the SAQ row in the history", async () => {
    const userId = userFor("saq");
    await seedUser(userId);
    await seedChapter(2);
    const answer = (await answerStorySAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "Because",
        timeRecorded: 1000,
        createActivity: true,
      }) as unknown as ExtendedNextRequest,
      storyCtx(2, saId(2)),
    )) as unknown as Response;
    expect(answer.status).toBe(200);
    const log = (await getActivityLog(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activitylog`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(log.status).toBe(200);
    const body = (await log.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(body, "sa_question")).toBe(3);
    expect(otherTypes(body, "sa_question")).toEqual([]);
  });

  test("story MCQ shows its XP only on the MCQ row in the history", async () => {
    const userId = userFor("mcq");
    await seedUser(userId);
    await seedChapter(3);
    const answer = (await answerStoryMCQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        selectedAnswer: "a",
        timeRecorded: 1000,
      }) as unknown as ExtendedNextRequest,
      storyCtx(3, "1"),
    )) as unknown as Response;
    expect(answer.status).toBe(200);
    const data = (await getUserActivityData(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activity-data`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(data.status).toBe(200);
    const body = (await data.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(xpOf(body, "mc_question")).toBe(2);
    expect(otherTypes(body, "mc_question")).toEqual([]);
  });
});
