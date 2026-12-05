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
  getStoryLAQuestionXP,
} from "@/server/controllers/stories-question-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const STORY_ID = "123e4567-e89b-42d3-a456-426614174150";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174151";
const LAQ_ID = "123e4567-e89b-42d3-a456-426614174152";
const USER_ID = "u-d5-lesson";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174159";

function answerReq(body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/stories/answer", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: USER_ID, role: "STUDENT", school_id: SCHOOL_ID, xp: 0 },
  } as never;
  return req;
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
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
  seedRow("stories", { id: STORY_ID, title: "Lesson story" });
  seedRow("chapters", {
    id: CHAPTER_ID,
    storyId: STORY_ID,
    chapterNumber: 1,
    title: "One",
  });
  seedRow("long_answer_questions", {
    id: LAQ_ID,
    chapterId: CHAPTER_ID,
    question: "Story discuss?",
  });
});

function answerRow(): Record<string, unknown> | undefined {
  const [row] = dbRows("user_activity").filter(
    (r) => r.targetId === `${STORY_ID}_1` && r.activityType === "LA_QUESTION",
  );
  return row;
}

describe("D5 story lesson flow", () => {
  test("the answer boundary persists the story answer row without awarding", async () => {
    const res = (await answerStoryLAQuestion(
      answerReq({
        answer: "story student words",
        feedback: { scores: { content: 3 } },
        timeRecorded: 1000,
        createActivity: false,
      }),
      storyCtx(),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const row = answerRow();
    expect(row?.completed).toBe(true);
    expect((row?.details as { answer?: string } | undefined)?.answer).toBe(
      "story student words",
    );
    expect(dbRows("xp_logs").length).toBe(0);
    const [user] = dbRows("users").filter((r) => r.id === USER_ID);
    expect(user.xp).toBe(0);
  });

  test("the rating call finds that row and awards once, then duplicates", async () => {
    await answerStoryLAQuestion(
      answerReq({
        answer: "story student words",
        feedback: { scores: { content: 3 } },
        timeRecorded: 1000,
        createActivity: false,
      }),
      storyCtx(),
    );
    const first = (await getStoryLAQuestionXP(
      answerReq({ rating: 4 }),
      storyCtx(),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const firstBody = await first.json();
    expect(firstBody.xpEarned).toBe(10);
    const [user] = dbRows("users").filter((r) => r.id === USER_ID);
    expect(user.xp).toBe(10);
    const second = (await getStoryLAQuestionXP(
      answerReq({ rating: 4 }),
      storyCtx(),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const secondBody = await second.json();
    expect(secondBody.duplicate).toBe(true);
    expect(secondBody.xpEarned ?? -1).toBe(0);
    expect(
      dbRows("users").filter((r) => r.id === USER_ID)[0].xp,
    ).toBe(10);
  });
});
