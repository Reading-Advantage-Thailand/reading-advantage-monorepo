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
  getLAQuestionXP,
  rateSAQuestion,
} from "@/server/controllers/question-controller";
import { getStoryLAQuestionXP } from "@/server/controllers/stories-question-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const ARTICLE_A = "123e4567-e89b-42d3-a456-426614174040";
const ARTICLE_B = "123e4567-e89b-42d3-a456-426614174041";
const LAQ_ID = "123e4567-e89b-42d3-a456-426614174042";
const SAQ_ID = "123e4567-e89b-42d3-a456-426614174043";
const ABSENT_ID = "123e4567-e89b-42d3-a456-426614174044";
const STORY_ID = "123e4567-e89b-42d3-a456-426614174045";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174046";
const STORY_LAQ_ID = "123e4567-e89b-42d3-a456-426614174047";
const USER_IDS = ["u-c6-1", "u-c6-2", "u-c6-3", "u-c6-4", "u-c6-5", "u-c6-6", "u-c6-7", "u-c6-8"];
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174049";

let USER_ID = USER_IDS[0];

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/rate", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: USER_ID, role: "STUDENT", school_id: SCHOOL_ID },
  } as never;
  return req;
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

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  for (const id of USER_IDS) {
    seedRow("users", { id, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
  }
  seedRow("articles", { id: ARTICLE_A, title: "Article A" });
  seedRow("articles", { id: ARTICLE_B, title: "Article B" });
  seedRow("long_answer_questions", { id: LAQ_ID, articleId: ARTICLE_A, question: "Discuss." });
  seedRow("short_answer_questions", { id: SAQ_ID, articleId: ARTICLE_A, question: "Why?" });
  seedRow("stories", { id: STORY_ID, title: "Rated story" });
  seedRow("chapters", { id: CHAPTER_ID, storyId: STORY_ID, chapterNumber: 1, title: "One" });
  seedRow("long_answer_questions", { id: STORY_LAQ_ID, chapterId: CHAPTER_ID, question: "Story discuss." });
});

function activityDetails(targetId: string, type: string): Record<string, unknown> | undefined {
  const [row] = dbRows("user_activity").filter(
    (r) => r.targetId === targetId && r.activityType === type,
  );
  return row?.details as Record<string, unknown> | undefined;
}

describe("C6 answered-question checks", () => {
  test("getLAQuestionXP with an unknown question id returns 400 and 0 XP", async () => {
    USER_ID = USER_IDS[0];
    const res = (await getLAQuestionXP(reqWith({ rating: 4 }), articleCtx(ARTICLE_A, ABSENT_ID))) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("getLAQuestionXP with a mismatched article id returns 400 and 0 XP", async () => {
    USER_ID = USER_IDS[1];
    const res = (await getLAQuestionXP(reqWith({ rating: 4 }), articleCtx(ARTICLE_B, LAQ_ID))) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("getLAQuestionXP with no stored answer pays nothing", async () => {
    USER_ID = USER_IDS[2];
    const res = (await getLAQuestionXP(reqWith({ rating: 4 }), articleCtx(ARTICLE_A, LAQ_ID))) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("getLAQuestionXP merges the rating and keeps the stored answer", async () => {
    USER_ID = USER_IDS[3];
    seedRow("user_activity", {
      userId: USER_ID,
      activityType: "LA_QUESTION",
      targetId: ARTICLE_A,
      completed: true,
      timer: 1000,
      details: {
        questionId: LAQ_ID,
        question: "Discuss.",
        answer: "student words here",
        feedback: { scores: { content: 3 }, text: "good" },
      },
    });
    const res = (await getLAQuestionXP(reqWith({ rating: 4 }), articleCtx(ARTICLE_A, LAQ_ID))) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(5);
    const details = activityDetails(ARTICLE_A, "LA_QUESTION");
    expect(details?.answer).toBe("student words here");
    expect(details?.rating).toBe(4);
  });

  test("rateSAQuestion with an unknown question id returns 400 and 0 XP", async () => {
    USER_ID = USER_IDS[4];
    const res = (await rateSAQuestion(reqWith({ rating: 4 }), articleCtx(ARTICLE_A, ABSENT_ID))) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("rateSAQuestion with a mismatched article id returns 400 and 0 XP", async () => {
    USER_ID = USER_IDS[5];
    const res = (await rateSAQuestion(reqWith({ rating: 4 }), articleCtx(ARTICLE_B, SAQ_ID))) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("getStoryLAQuestionXP with no stored answer pays nothing", async () => {
    USER_ID = USER_IDS[6];
    const res = (await getStoryLAQuestionXP(reqWith({ rating: 4 }), storyCtx())) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("getStoryLAQuestionXP merges the rating and keeps the stored answer", async () => {
    USER_ID = USER_IDS[7];
    const targetId = `${STORY_ID}_1`;
    seedRow("user_activity", {
      userId: USER_ID,
      activityType: "LA_QUESTION",
      targetId,
      completed: true,
      timer: 1000,
      details: {
        storyId: STORY_ID,
        chapterNumber: "1",
        questionId: STORY_LAQ_ID,
        answer: "story student words",
        feedback: { scores: { content: 2 }, text: "fair" },
      },
    });
    const res = (await getStoryLAQuestionXP(reqWith({ rating: 3 }), storyCtx())) as unknown as Response;
    expect(res.status).toBe(200);
    const details = activityDetails(targetId, "LA_QUESTION");
    expect(details?.answer).toBe("story student words");
    expect(details?.rating).toBe(3);
  });
});
