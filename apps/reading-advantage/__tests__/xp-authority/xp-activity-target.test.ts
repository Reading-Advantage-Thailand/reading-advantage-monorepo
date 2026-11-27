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

import { postActivityLog } from "@/server/controllers/user-controller";
import { verifyActivityTarget } from "@/server/activity-target";
import { ActivityType } from "@/lib/enums";
import {
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174030";
const STORY_ID = "123e4567-e89b-42d3-a456-426614174033";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174034";
const ABSENT_STORY_ID = "123e4567-e89b-42d3-a456-426614174035";
const ABSENT_UUID = "123e4567-e89b-42d3-a456-426614174036";
const USER_ID = "u-c5-target";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174039";

function reqWith(body: object): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${USER_ID}/activitylog`,
    { method: "POST", body: JSON.stringify(body) },
  ) as ExtendedNextRequest;
  req.session = {
    user: { id: USER_ID, role: "STUDENT", school_id: SCHOOL_ID },
  } as never;
  return req;
}

function ctxWith() {
  return { params: Promise.resolve({ id: USER_ID }) } as never;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
  seedRow("articles", { id: ARTICLE_ID, title: "Target article" });
  seedRow("stories", { id: STORY_ID, title: "Target story" });
  seedRow("chapters", { id: CHAPTER_ID, storyId: STORY_ID, chapterNumber: 3, title: "Three" });
});

describe("C5 activity target", () => {
  test("a valid UUID article resolves and pays", async () => {
    const res = (await postActivityLog(
      reqWith({ activityType: "article_read", targetId: ARTICLE_ID, completed: true }),
      ctxWith(),
    )) as unknown as Response;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.xpEarned).toBe(10);
  });

  test("a composite chapter target resolves directly without a 500", async () => {
    const res = (await postActivityLog(
      reqWith({ activityType: "chapter_read", storyId: STORY_ID, chapterNumber: 3, completed: true }),
      ctxWith(),
    )) as unknown as Response;
    expect(res.status).toBe(200);
  });

  test("an invalid shape returns 400 and never 500", async () => {
    const res = (await postActivityLog(
      reqWith({ activityType: "article_read", targetId: "chapter-abc", completed: true }),
      ctxWith(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("a composite target for an unknown story returns 400 and never 500", async () => {
    const res = (await postActivityLog(
      reqWith({
        activityType: "chapter_read",
        storyId: ABSENT_STORY_ID,
        chapterNumber: 3,
        completed: true,
      }),
      ctxWith(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("an unknown valid UUID returns 400 and 0 XP", async () => {
    const found = await verifyActivityTarget(ActivityType.ARTICLE_READ, ABSENT_UUID, USER_ID);
    expect(found).toBe(false);
    const res = (await postActivityLog(
      reqWith({ activityType: "article_read", targetId: ABSENT_UUID, completed: true }),
      ctxWith(),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });
});
