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
  userActivity,
  users,
} from "@reading-advantage/db/schema";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import * as storiesCtrl from "@/server/controllers/stories-question-controller";
import { getStoryLAQuestionXP } from "@/server/controllers/stories-question-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const STORY_ID = "123e4567-e89b-42d3-a456-426614174230";

const CHECKED = [
  "answerStorySAQuestion",
  "answerStoryMCQuestion",
  "answerStoryLAQuestion",
  "rateStory",
  "getStoryLAQuestionXP",
];
const EXEMPT: Record<string, string> = {
  getStoryMCQuestions: "read-only question list, awards nothing",
  getStorySAQuestion: "read-only question fetch, awards nothing",
  getStoryLAQuestion: "read-only question fetch, awards nothing",
  getStoryFeedbackLAquestion: "read-only feedback fetch, awards nothing",
  retakeStoryMCQuestion: "un-award only; an alias target matches no ledger rows",
};

const ALIASES = ["01", "001", "+1", "1.0", "1e0", "0x1", " 1", "1 "];

function chapterId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(4200 + n).padStart(4, "0")}`;
}
function saId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(4300 + n).padStart(4, "0")}`;
}
function mcId(n: number, k: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(4400 + n * 10 + k).padStart(4, "0")}`;
}
function laId(n: number): string {
  return `123e4567-e89b-42d3-a456-42661417${String(4500 + n).padStart(4, "0")}`;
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
  for (let k = 1; k <= 2; k += 1) {
    await db.insert(multipleChoiceQuestions).values({
      id: mcId(n, k),
      chapterId: chapterId(n),
      question: `Story pick ${n}.${k}?`,
      options: ["a", "b"],
      correctAnswer: 0,
      answer: "a",
    } as never);
  }
  await db.insert(longAnswerQuestions).values({
    id: laId(n),
    chapterId: chapterId(n),
    question: `Story discuss ${n}?`,
  } as never);
}

function userFor(test: string, i: number): string {
  return `u-e4-${test}-${i}`;
}

async function seedUser(userId: string): Promise<void> {
  const db = liveDb();
  await db.insert(users).values({ id: userId, username: userId, displayUsername: userId, xp: 0 } as never);
}

function storyCtx(chapterNumber: string, questionNumber: string) {
  return {
    params: Promise.resolve({
      storyId: STORY_ID,
      chapterNumber,
      questionNumber,
    }),
  } as never;
}

async function userXp(userId: string): Promise<number> {
  const db = liveDb();
  const [user] = await db
    .select({ xp: users.xp })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return user.xp as number;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("E4 live story canonical boundary", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(stories).values({ id: STORY_ID, title: "Canonical story" } as never);
  });

  test("every exported story handler is classified", () => {
    const fns = Object.keys(storiesCtrl)
      .filter((k) => typeof (storiesCtrl as Record<string, unknown>)[k] === "function")
      .sort();
    expect(fns).toEqual([...CHECKED, ...Object.keys(EXEMPT)].sort());
  });

  test.each(ALIASES)("answerStorySAQuestion rejects chapterNumber alias %p", async (alias) => {
    const userId = userFor("sa-ch", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.answerStorySAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "Because",
        timeRecorded: 1000,
        createActivity: true,
      }) as unknown as ExtendedNextRequest,
      storyCtx(alias, saId(1)),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test.each(ALIASES)("answerStorySAQuestion rejects questionNumber alias %p", async (alias) => {
    const userId = userFor("sa-q", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.answerStorySAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "Because",
        timeRecorded: 1000,
        createActivity: true,
      }) as unknown as ExtendedNextRequest,
      storyCtx("1", alias),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test.each(ALIASES)("answerStoryMCQuestion rejects chapterNumber alias %p", async (alias) => {
    const userId = userFor("mc-ch", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.answerStoryMCQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        selectedAnswer: "a",
        timeRecorded: 1000,
      }) as unknown as ExtendedNextRequest,
      storyCtx(alias, "1"),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test.each(ALIASES)("answerStoryMCQuestion rejects questionNumber alias %p", async (alias) => {
    const userId = userFor("mc-q", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.answerStoryMCQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        selectedAnswer: "a",
        timeRecorded: 1000,
      }) as unknown as ExtendedNextRequest,
      storyCtx("1", alias),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test.each(ALIASES)("answerStoryLAQuestion rejects chapterNumber alias %p", async (alias) => {
    const userId = userFor("la-ch", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.answerStoryLAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "Story answer",
        feedback: { scores: { content: 3 } },
        timeRecorded: 1000,
        createActivity: true,
      }) as unknown as ExtendedNextRequest,
      storyCtx(alias, laId(1)),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test.each(ALIASES)("answerStoryLAQuestion rejects questionNumber alias %p", async (alias) => {
    const userId = userFor("la-q", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.answerStoryLAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "Story answer",
        feedback: { scores: { content: 3 } },
        timeRecorded: 1000,
        createActivity: true,
      }) as unknown as ExtendedNextRequest,
      storyCtx("1", alias),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test.each(ALIASES)("rateStory rejects chapterNumber alias %p", async (alias) => {
    const userId = userFor("rate", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.rateStory(
      liveReq(userId, "http://localhost.test/api/v1/stories/rate", { rating: 4 }) as unknown as ExtendedNextRequest,
      storyCtx(alias, "1"),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test.each(ALIASES)("getStoryLAQuestionXP rejects chapterNumber alias %p", async (alias) => {
    const userId = userFor("getxp", ALIASES.indexOf(alias));
    await seedUser(userId);
    await seedChapter(1);
    const db = liveDb();
    await db.insert(userActivity).values({
      userId,
      activityType: "LA_QUESTION",
      targetId: `${STORY_ID}_${alias}`,
      completed: true,
      timer: 1000,
      details: { answer: "story student words", questionId: laId(1) },
    } as never);
    const res = (await getStoryLAQuestionXP(
      liveReq(userId, "http://localhost.test/api/v1/stories/getxp", { rating: 4 }) as unknown as ExtendedNextRequest,
      storyCtx(alias, "1"),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    expect(await userXp(userId)).toBe(0);
  });

  test("getStoryLAQuestionXP awards once on a canonical chapter", async () => {
    const userId = "u-e4-getxp-valid";
    await seedUser(userId);
    await seedChapter(1);
    const db = liveDb();
    await db.insert(userActivity).values({
      userId,
      activityType: "LA_QUESTION",
      targetId: `${STORY_ID}_1`,
      completed: true,
      timer: 1000,
      details: { answer: "story student words", questionId: laId(1) },
    } as never);
    const first = (await getStoryLAQuestionXP(
      liveReq(userId, "http://localhost.test/api/v1/stories/getxp", { rating: 4 }) as unknown as ExtendedNextRequest,
      storyCtx("1", "1"),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { xpEarned: number };
    expect(firstBody.xpEarned).toBe(10);
    expect(await userXp(userId)).toBe(10);
  });

  test("rateStory awards once on a canonical chapter", async () => {
    const userId = "u-e4-rate-valid";
    await seedUser(userId);
    await seedChapter(1);
    const res = (await storiesCtrl.rateStory(
      liveReq(userId, "http://localhost.test/api/v1/stories/rate", { rating: 4 }) as unknown as ExtendedNextRequest,
      storyCtx("1", "1"),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = (await res.json()) as { xpEarned: number };
    expect(body.xpEarned).toBe(10);
    expect(await userXp(userId)).toBe(10);
  });

  test("canonical chapter and question numbers still work", async () => {
    const userId = "u-e4-canonical";
    await seedUser(userId);
    await seedChapter(1);
    const sa = (await storiesCtrl.answerStorySAQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        answer: "Because",
        timeRecorded: 1000,
        createActivity: true,
      }) as unknown as ExtendedNextRequest,
      storyCtx("1", saId(1)),
    )) as unknown as Response;
    expect(sa.status).toBe(200);
    const mc = (await storiesCtrl.answerStoryMCQuestion(
      liveReq(userId, "http://localhost.test/api/v1/stories/answer", {
        selectedAnswer: "a",
        timeRecorded: 1000,
      }) as unknown as ExtendedNextRequest,
      storyCtx("1", "1"),
    )) as unknown as Response;
    expect(mc.status).toBe(200);
    expect(await userXp(userId)).toBe(5);
  });
});
