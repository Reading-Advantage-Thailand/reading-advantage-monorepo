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

function chapterId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(5600 + n).padStart(4, "0")}`;
}

function laId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(5900 + n).padStart(4, "0")}`;
}

function userFor(role: string): string {
  return `u-sum-${role}`;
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
    id: `123e4567-e89b-42d3-a456-42661417${String(5700 + n).padStart(4, "0")}`,
    chapterId: chapterId(n),
    question: `Story why ${n}?`,
    answer: "Because",
  } as never);
  await db.insert(multipleChoiceQuestions).values({
    id: `123e4567-e89b-42d3-a456-42661417${String(5800 + n).padStart(4, "0")}`,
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

function laqXpOf(
  body: { activityLogs: Array<{ activityType: string; xpEarned: number }> },
): number | undefined {
  return body.activityLogs.find((row) => row.activityType === "la_question")?.xpEarned;
}

async function userXp(userId: string): Promise<number> {
  const [row] = await liveDb()
    .select({ xp: users.xp })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row.xp;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("I1 live story LAQ award sum on one activity row", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(stories).values({ id: STORY_ID, title: "Sum story" } as never);
  });

  test("a paid answer followed by a rating sums to 15 XP on the one LAQ row in both readers", async () => {
    const userId = userFor("paid");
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
    expect(((await answer.json()) as { xpEarned: number }).xpEarned).toBe(5);
    const rate = (await getStoryLAQuestionXP(
      liveReq(userId, "http://localhost.test/api/v1/stories/rating", { rating: 4 }) as unknown as ExtendedNextRequest,
      storyCtx(1, "1"),
    )) as unknown as Response;
    expect(rate.status).toBe(200);
    expect(((await rate.json()) as { xpEarned: number }).xpEarned).toBe(10);
    expect(await userXp(userId)).toBe(15);
    const unfiltered = (await getActivityLog(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activitylog`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(unfiltered.status).toBe(200);
    expect(laqXpOf(await unfiltered.json())).toBe(15);
    const filtered = (await getActivityLog(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activitylog?activityType=la_question`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(filtered.status).toBe(200);
    expect(laqXpOf(await filtered.json())).toBe(15);
    const data = (await getUserActivityData(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activity-data`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(data.status).toBe(200);
    expect(laqXpOf(await data.json())).toBe(15);
  });

  test("a zero-XP answer followed by a rating shows 10 XP on the one LAQ row in both readers", async () => {
    const userId = userFor("free");
    await seedUser(userId);
    await seedChapter(2);
    const answer = (await answerStoryLAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "story student words",
        feedback: { scores: { content: 3 } },
        timeRecorded: 1000,
        createActivity: false,
      }) as unknown as ExtendedNextRequest,
      storyCtx(2, laId(2)),
    )) as unknown as Response;
    expect(answer.status).toBe(200);
    expect(((await answer.json()) as { xpEarned: number }).xpEarned).toBe(0);
    const rate = (await getStoryLAQuestionXP(
      liveReq(userId, "http://localhost.test/api/v1/stories/rating", { rating: 4 }) as unknown as ExtendedNextRequest,
      storyCtx(2, "1"),
    )) as unknown as Response;
    expect(rate.status).toBe(200);
    expect(((await rate.json()) as { xpEarned: number }).xpEarned).toBe(10);
    expect(await userXp(userId)).toBe(10);
    const unfiltered = (await getActivityLog(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activitylog`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(unfiltered.status).toBe(200);
    expect(laqXpOf(await unfiltered.json())).toBe(10);
    const data = (await getUserActivityData(
      liveReq(userId, `http://localhost.test/api/v1/users/${userId}/activity-data`) as unknown as ExtendedNextRequest,
      { params: Promise.resolve({ id: userId }) } as never,
    )) as unknown as Response;
    expect(data.status).toBe(200);
    expect(laqXpOf(await data.json())).toBe(10);
  });
});
