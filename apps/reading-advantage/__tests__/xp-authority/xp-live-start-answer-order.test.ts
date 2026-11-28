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
  articles,
  longAnswerQuestions,
  shortAnswerQuestions,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";
import { postActivityLog } from "@/server/controllers/user-controller";
import {
  answerLAQuestion,
  answerSAQuestion,
  getLAQuestionXP,
} from "@/server/controllers/question-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-g4-start";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174320";
const SA_QUESTION_ID = "123e4567-e89b-42d3-a456-426614174321";
const LA_QUESTION_ID = "123e4567-e89b-42d3-a456-426614174322";

function logCtx() {
  return { params: Promise.resolve({ id: USER_ID }) } as never;
}

function questionCtx(questionId: string) {
  return {
    params: Promise.resolve({ article_id: ARTICLE_ID, question_id: questionId }),
  } as never;
}

async function ledgerSum(): Promise<number> {
  const rows = await liveDb()
    .select()
    .from(xpLogs)
    .where(eq(xpLogs.userId, USER_ID));
  return rows.reduce((total, row) => total + (row.xpEarned ?? 0), 0);
}

async function storedUserXp(): Promise<number> {
  const [row] = await liveDb()
    .select({ xp: users.xp })
    .from(users)
    .where(eq(users.id, USER_ID))
    .limit(1);
  return row.xp;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("G4 Start-then-answer order keeps the answer award", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
    await db.insert(articles).values({ id: ARTICLE_ID, title: "Start article", content: "Start passage." } as never);
    await db.insert(shortAnswerQuestions).values({ id: SA_QUESTION_ID, articleId: ARTICLE_ID, question: "Why?" } as never);
    await db.insert(longAnswerQuestions).values({ id: LA_QUESTION_ID, articleId: ARTICLE_ID, question: "Explain." } as never);
  });

  test("a started short answer still earns 3 XP with duplicate:false", async () => {
    const url = `http://localhost.test/api/v1/users/${USER_ID}/activitylog`;
    const start = (await postActivityLog(
      liveReq(USER_ID, url, { activityType: "sa_question", articleId: ARTICLE_ID }),
      logCtx(),
    )) as unknown as Response;
    expect(start.status).toBe(200);
    expect(await start.json()).toMatchObject({ xpEarned: 0 });
    expect(await ledgerSum()).toBe(0);

    const answer = (await answerSAQuestion(
      liveReq(USER_ID, url, { answer: "Because.", timeRecorded: 5000 }),
      questionCtx(SA_QUESTION_ID),
    )) as unknown as Response;
    expect(answer.status).toBe(200);
    expect(await answer.json()).toMatchObject({ duplicate: false, xpEarned: 3 });
    expect(await storedUserXp()).toBe(3);
    expect(await ledgerSum()).toBe(3);

    const retry = (await answerSAQuestion(
      liveReq(USER_ID, url, { answer: "Because.", timeRecorded: 5000 }),
      questionCtx(SA_QUESTION_ID),
    )) as unknown as Response;
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ duplicate: true, xpEarned: 0 });
    expect(await storedUserXp()).toBe(3);
    expect(await ledgerSum()).toBe(3);
  });

  test("a started long answer still earns 5 XP with duplicate:false", async () => {
    const url = `http://localhost.test/api/v1/users/${USER_ID}/activitylog`;
    const start = (await postActivityLog(
      liveReq(USER_ID, url, { activityType: "la_question", articleId: ARTICLE_ID }),
      logCtx(),
    )) as unknown as Response;
    expect(start.status).toBe(200);
    expect(await start.json()).toMatchObject({ xpEarned: 0 });
    expect(await ledgerSum()).toBe(0);

    const submitted = (await answerLAQuestion(
      liveReq(USER_ID, url, { answer: "A long answer.", timeRecorded: 9000 }),
      questionCtx(LA_QUESTION_ID),
    )) as unknown as Response;
    expect(submitted.status).toBe(200);

    const rated = (await getLAQuestionXP(
      liveReq(USER_ID, url, { rating: 4 }),
      questionCtx(LA_QUESTION_ID),
    )) as unknown as Response;
    expect(rated.status).toBe(200);
    expect(await rated.json()).toMatchObject({ duplicate: false, xpEarned: 5 });
    expect(await storedUserXp()).toBe(5);
    expect(await ledgerSum()).toBe(5);

    const retry = (await getLAQuestionXP(
      liveReq(USER_ID, url, { rating: 4 }),
      questionCtx(LA_QUESTION_ID),
    )) as unknown as Response;
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ duplicate: true, xpEarned: 0 });
    expect(await storedUserXp()).toBe(5);
    expect(await ledgerSum()).toBe(5);
  });
});
