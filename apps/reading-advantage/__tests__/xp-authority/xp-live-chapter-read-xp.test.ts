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
import { articles, chapters, stories, users, xpLogs } from "@reading-advantage/db/schema";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { postActivityLog, putActivityLog } from "@/server/controllers/user-controller";
import { rateStory } from "@/server/controllers/stories-question-controller";
import {
  closeAllLiveClients,
  liveDb,
  liveDescribe,
  liveReq,
  truncateXpTables,
} from "./helpers/xp-live-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-g3-read";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174310";
const STORY_ID = "123e4567-e89b-42d3-a456-426614174311";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174312";

function ctxWith() {
  return { params: Promise.resolve({ id: USER_ID }) } as never;
}

afterAll(async () => {
  await closeAllLiveClients();
});

liveDescribe("G3 chapter read pays nothing", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    resetRateBuckets();
    const db = liveDb();
    await truncateXpTables(db);
    await db.insert(users).values({ id: USER_ID, username: USER_ID, displayUsername: USER_ID, xp: 0 } as never);
    await db.insert(articles).values({ id: ARTICLE_ID, title: "Read article", content: "Read passage." } as never);
    await db.insert(stories).values({ id: STORY_ID, title: "Read story" } as never);
    await db.insert(chapters).values({
      id: CHAPTER_ID,
      storyId: STORY_ID,
      chapterNumber: 1,
      title: "One",
    } as never);
  });

  test("CHAPTER_READ awards 0 XP and moves no user XP", async () => {
    const res = (await postActivityLog(
      liveReq(USER_ID, `http://localhost.test/api/v1/users/${USER_ID}/activitylog`, {
        activityType: "chapter_read",
        storyId: STORY_ID,
        chapterNumber: 1,
        completed: true,
      }) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = (await res.json()) as { xpEarned?: number };
    expect(body.xpEarned ?? -1).toBe(0);
    const db = liveDb();
    const [user] = await db
      .select({ xp: users.xp })
      .from(users)
      .where(eq(users.id, USER_ID))
      .limit(1);
    expect(user.xp).toBe(0);
  });

  // Red at 4f748e4: completion of an existing in-progress activity pays zero XP.
  test("an article started earlier still earns XP when the student completes it", async () => {
    const url = `http://localhost.test/api/v1/users/${USER_ID}/activitylog`;
    const activity = { activityType: "article_read", targetId: ARTICLE_ID };
    const start = await postActivityLog(
      liveReq(USER_ID, url, { ...activity, completed: false }),
      ctxWith(),
    );
    expect(start.status).toBe(200);
    expect(await start.json()).toMatchObject({ xpEarned: 0 });

    const complete = await putActivityLog(
      liveReq(USER_ID, url, { ...activity, completed: true }),
      ctxWith(),
    );
    expect(complete.status).toBe(200);
    expect(await complete.json()).toMatchObject({ duplicate: false, xpEarned: 10 });
    const db = liveDb();
    const [user] = await db.select({ xp: users.xp }).from(users).where(eq(users.id, USER_ID));
    expect(user.xp).toBe(10);
    const logs = await db.select().from(xpLogs).where(eq(xpLogs.userId, USER_ID));
    expect(logs.reduce((total, row) => total + (row.xpEarned ?? 0), 0)).toBe(10);
  });

  test("one chapter rating plus read flow pays 10 XP total", async () => {
    const rated = (await rateStory(
      liveReq(USER_ID, "http://localhost.test/api/v1/stories/rate", { rating: 4 }) as unknown as ExtendedNextRequest,
      {
        params: Promise.resolve({
          storyId: STORY_ID,
          chapterNumber: "1",
          questionNumber: "1",
        }),
      } as never,
    )) as unknown as Response;
    expect(rated.status).toBe(200);
    const ratedBody = (await rated.json()) as { xpEarned?: number };
    expect(ratedBody.xpEarned).toBe(10);
    const read = (await postActivityLog(
      liveReq(USER_ID, `http://localhost.test/api/v1/users/${USER_ID}/activitylog`, {
        activityType: "chapter_read",
        storyId: STORY_ID,
        chapterNumber: 1,
        completed: true,
      }) as unknown as ExtendedNextRequest,
      ctxWith(),
    )) as unknown as Response;
    expect(read.status).toBe(200);
    const db = liveDb();
    const [user] = await db
      .select({ xp: users.xp })
      .from(users)
      .where(eq(users.id, USER_ID))
      .limit(1);
    expect(user.xp).toBe(10);
  });
});
