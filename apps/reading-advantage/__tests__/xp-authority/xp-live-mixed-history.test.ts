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
import { userActivity, xpLogs } from "@reading-advantage/db/schema";
import {
  articles,
  chapters,
  stories,
  userSentenceRecords,
  users,
} from "@reading-advantage/db/schema";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import {
  getActivityLog,
  getUserActivityData,
  postActivityLog,
} from "@/server/controllers/user-controller";
import { saveSentenceOrderingResults } from "@/server/controllers/flashcard-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-e3-mixed";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174220";
const STORY_ID = "123e4567-e89b-42d3-a456-426614174221";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174222";
const SENTENCE_ID = "123e4567-e89b-42d3-a456-426614174223";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174229";

function ctxWith() {
  return { params: Promise.resolve({ id: USER_ID }) } as never;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("E3 live mixed history", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
    await db.insert(articles).values({ id: ARTICLE_ID, title: "Mixed", content: "Mixed passage." } as never);
    await db.insert(stories).values({ id: STORY_ID, title: "Mixed story" } as never);
    await db.insert(chapters).values({
      id: CHAPTER_ID,
      storyId: STORY_ID,
      chapterNumber: 1,
      title: "One",
    } as never);
    await db.insert(userSentenceRecords).values({
      id: SENTENCE_ID,
      userId: USER_ID,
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
    } as never);
  });

  test("mixed targets return data from both history readers", async () => {
    const chapter = (await postActivityLog(
      liveReq(USER_ID, `http://localhost.test/api/v1/users/${USER_ID}/activitylog`, {
        activityType: "chapter_read",
        storyId: STORY_ID,
        chapterNumber: 1,
        completed: true,
      }) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(chapter.status).toBe(200);
    const flash = (await saveSentenceOrderingResults(
      liveReq(USER_ID, "http://localhost.test/api/v1/flashcard/save", {
        results: [{ sentenceId: SENTENCE_ID, correct: true }],
        totalQuestions: 1,
        timeTaken: 1000,
        difficulty: "medium",
      }) as unknown as ExtendedNextRequest,
    )) as unknown as Response;
    expect(flash.status).toBe(200);
    // Seed the game rows directly: the writer path is E1's subject.
    // The chapter_read row pays nothing (base rule); the ordering saver
    // pays its computed 5 and the game pays its computed 7.
    const db = liveDb();
    const gameTarget = "game:magic-defense:123e4567-e89b-42d3-a456-426614174225";
    await db.insert(userActivity).values({
      userId: USER_ID,
      activityType: "MAGIC_DEFENSE",
      targetId: gameTarget,
      completed: true,
      timer: 30000,
    } as never);
    await db.insert(xpLogs).values({
      userId: USER_ID,
      xpEarned: 7,
      activityId: gameTarget,
      activityType: "MAGIC_DEFENSE",
    } as never);

    const data = (await getUserActivityData(
      liveReq(USER_ID, `http://localhost.test/api/v1/users/${USER_ID}/activity-data`),
      ctxWith(),
    )) as unknown as Response;
    expect(data.status).toBe(200);
    const dataBody = (await data.json()) as {
      activityLogs?: unknown[];
      status?: number;
    };
    expect(dataBody.status ?? 200).toBe(200);
    expect(Array.isArray(dataBody.activityLogs)).toBe(true);
    expect((dataBody.activityLogs as unknown[]).length).toBe(3);

    const log = (await getActivityLog(
      liveReq(USER_ID, `http://localhost.test/api/v1/users/${USER_ID}/activitylog`),
      ctxWith(),
    )) as unknown as Response;
    expect(log.status).toBe(200);
    const logBody = (await log.json()) as {
      activityLogs: Array<{ activityType: string; xpEarned: number }>;
    };
    expect(logBody.activityLogs.length).toBe(3);
    // Exact per-activity rewards: chapter reads pay nothing (the base
    // rule), the ordering saver pays 5, and the game pays its computed 7.
    // Never assert "every row pays".
    const earned: Record<string, number | undefined> = {};
    for (const row of logBody.activityLogs) {
      earned[row.activityType] = row.xpEarned;
    }
    expect(earned.chapter_read).toBe(0);
    expect(earned.sentence_ordering).toBe(5);
    expect(earned.magic_defense).toBe(7);
  });
});
