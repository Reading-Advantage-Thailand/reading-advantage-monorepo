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

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

import { ActivityType, Role } from "@/lib/enums";
import { getCurrentUser } from "@/lib/session";
import { submitRating } from "@/actions/rating";
import { postActivityLog } from "@/server/controllers/user-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "p56c-rating-reader";
const OTHER_USER_ID = "p56c-other-reader";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174039";
const OTHER_SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174040";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174030";
const STORY_ID = "123e4567-e89b-42d3-a456-426614174033";
const CHAPTER_ID = "123e4567-e89b-42d3-a456-426614174034";
const MC_QUESTION_ID = "123e4567-e89b-42d3-a456-426614174041";
const SA_QUESTION_ID = "123e4567-e89b-42d3-a456-426614174042";
const LA_QUESTION_ID = "123e4567-e89b-42d3-a456-426614174043";
const WORD_RECORD_ID = "123e4567-e89b-42d3-a456-426614174044";
const SENTENCE_RECORD_ID = "123e4567-e89b-42d3-a456-426614174045";
const ABSENT_ID = "123e4567-e89b-42d3-a456-426614174046";

function reqWith(
  routeUserId: string,
  body: object,
  sessionUser: {
    id: string;
    role: string;
    school_id: string;
  } = { id: routeUserId, role: Role.STUDENT, school_id: SCHOOL_ID },
): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${routeUserId}/activitylog`,
    { method: "POST", body: JSON.stringify(body) },
  ) as ExtendedNextRequest;
  req.session = { user: sessionUser } as never;
  return req;
}

function ctxWith(userId: string) {
  return { params: Promise.resolve({ id: userId }) } as never;
}

function seedUser(userId: string, schoolId = SCHOOL_ID) {
  seedRow("users", {
    id: userId,
    xp: 0,
    level: 1,
    cefrLevel: "A1-",
    schoolId,
  });
}

function ratingPayload(targetId: string) {
  return {
    activityType: "article_rating",
    targetId,
    completed: true,
    details: { rating: 4 },
  };
}

function postRatingActivity(userId: string, targetId: string) {
  return postActivityLog(reqWith(userId, ratingPayload(targetId)), ctxWith(userId));
}

async function rateArticle(userId: string, articleId: string, rating = 4) {
  (getCurrentUser as jest.Mock).mockResolvedValue({ id: userId, xp: 0 });
  return submitRating(userId, articleId, rating, {
    id: articleId,
    title: "Client article",
  });
}

function openRatingDialogPayload() {
  return {
    activityType: ActivityType.ARTICLE_RATING,
    articleId: ARTICLE_ID,
    activityStatus: "in_progress",
    details: {
      title: "Popup article",
      raLevel: 1,
      cefr_level: "A1",
    },
  };
}

function seedLegacyArticleRating(userId: string, rating: number) {
  const activity = seedRow("user_activity", {
    userId,
    activityType: ActivityType.ARTICLE_RATING,
    targetId: ARTICLE_ID,
    completed: true,
    details: { title: "Server article", rating },
  });
  seedRow("xp_logs", {
    userId,
    activityType: ActivityType.ARTICLE_RATING,
    activityId: ARTICLE_ID,
    xpEarned: 10,
  });
  return activity;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("articles", {
    id: ARTICLE_ID,
    title: "Server article",
    type: "Article",
    genre: "Fiction",
    subGenre: "Adventure",
    cefrLevel: "A1",
    raLevel: 1,
  });
  seedRow("stories", { id: STORY_ID, title: "Server story" });
  seedRow("chapters", {
    id: CHAPTER_ID,
    storyId: STORY_ID,
    chapterNumber: 3,
    title: "Chapter three",
  });
  seedRow("multiple_choice_questions", { id: MC_QUESTION_ID, articleId: ARTICLE_ID });
  seedRow("short_answer_questions", { id: SA_QUESTION_ID, articleId: ARTICLE_ID });
  seedRow("long_answer_questions", { id: LA_QUESTION_ID, articleId: ARTICLE_ID });
  seedUser(USER_ID);
});

const canonicalTargetCases = [
  ["ARTICLE_READ", ActivityType.ARTICLE_READ, ARTICLE_ID.toUpperCase(), ARTICLE_ID, "article"],
  ["ARTICLE_RATING", ActivityType.ARTICLE_RATING, ARTICLE_ID.toUpperCase(), ARTICLE_ID, "article"],
  ["LESSON_READ", "LESSON_READ", ARTICLE_ID.toUpperCase(), ARTICLE_ID, "article"],
  ["STORIES_READ", ActivityType.STORIES_READ, STORY_ID.toUpperCase(), STORY_ID, "story"],
  ["STORIES_RATING", ActivityType.STORIES_RATING, STORY_ID.toUpperCase(), STORY_ID, "story"],
  ["CHAPTER_READ", ActivityType.CHAPTER_READ, `${STORY_ID.toUpperCase()}_3`, `${STORY_ID}_3`, "chapter"],
  ["CHAPTER_RATING", ActivityType.CHAPTER_RATING, `${STORY_ID.toUpperCase()}_3`, `${STORY_ID}_3`, "chapter"],
  ["MC_QUESTION", ActivityType.MC_QUESTION, MC_QUESTION_ID.toUpperCase(), MC_QUESTION_ID, "question"],
  ["SA_QUESTION", ActivityType.SA_QUESTION, SA_QUESTION_ID.toUpperCase(), SA_QUESTION_ID, "question"],
  ["LA_QUESTION", ActivityType.LA_QUESTION, LA_QUESTION_ID.toUpperCase(), LA_QUESTION_ID, "question"],
  ["VOCABULARY_FLASHCARDS", ActivityType.VOCABULARY_FLASHCARDS, WORD_RECORD_ID.toUpperCase(), WORD_RECORD_ID, "word"],
  ["VOCABULARY_MATCHING", ActivityType.VOCABULARY_MATCHING, WORD_RECORD_ID.toUpperCase(), WORD_RECORD_ID, "word"],
  ["SENTENCE_FLASHCARDS", ActivityType.SENTENCE_FLASHCARDS, SENTENCE_RECORD_ID.toUpperCase(), SENTENCE_RECORD_ID, "sentence"],
  ["SENTENCE_MATCHING", ActivityType.SENTENCE_MATCHING, SENTENCE_RECORD_ID.toUpperCase(), SENTENCE_RECORD_ID, "sentence"],
  ["SENTENCE_ORDERING", ActivityType.SENTENCE_ORDERING, SENTENCE_RECORD_ID.toUpperCase(), SENTENCE_RECORD_ID, "sentence"],
  ["SENTENCE_WORD_ORDERING", ActivityType.SENTENCE_WORD_ORDERING, SENTENCE_RECORD_ID.toUpperCase(), SENTENCE_RECORD_ID, "sentence"],
  ["SENTENCE_CLOZE_TEST", ActivityType.SENTENCE_CLOZE_TEST, SENTENCE_RECORD_ID.toUpperCase(), SENTENCE_RECORD_ID, "sentence"],
  ["LESSON_FLASHCARD", ActivityType.LESSON_FLASHCARD, ARTICLE_ID.toUpperCase(), ARTICLE_ID, "article"],
  ["LESSON_SENTENCE_FLASHCARDS", ActivityType.LESSON_SENTENCE_FLASHCARDS, SENTENCE_RECORD_ID.toUpperCase(), SENTENCE_RECORD_ID, "sentence"],
];

describe("P5.6c activity-log canonical XP key", () => {
  test("canonical ID matrix covers all 19 accepted activity target cases", () => {
    expect(canonicalTargetCases).toHaveLength(19);
  });

  test("an uppercase article target reuses the lower-case activity row and award", async () => {
    const first = (await postRatingActivity(USER_ID, ARTICLE_ID)) as Response;
    const second = (await postRatingActivity(
      USER_ID,
      ARTICLE_ID.toUpperCase(),
    )) as Response;
    const firstBody = await first.json();
    const secondBody = await second.json();
    const ratings = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );

    expect(first.status).toBe(200);
    expect(firstBody.xpEarned).toBe(10);
    expect(second.status).toBe(200);
    expect(secondBody.xpEarned).toBe(0);
    expect(ratings).toHaveLength(1);
    expect(ratings[0].targetId).toBe(ARTICLE_ID);
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratings[0].id);
  });

  test("activity-log rating after submitRating reuses its activity row ledger key", async () => {
    const direct = await rateArticle(USER_ID, ARTICLE_ID);
    const throughLog = (await postRatingActivity(USER_ID, ARTICLE_ID)) as Response;
    const logBody = await throughLog.json();
    const ratings = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );
    const user = dbRows("users").find((row) => row.id === USER_ID);

    expect(direct).toMatchObject({ success: true, xpEarned: 10 });
    expect(throughLog.status).toBe(200);
    expect(logBody.xpEarned).toBe(0);
    expect(ratings).toHaveLength(1);
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratings[0].id);
    expect(user?.xp).toBe(10);
  });

  test("submitRating after activity-log rating reuses its activity row ledger key", async () => {
    const throughLog = (await postRatingActivity(USER_ID, ARTICLE_ID)) as Response;
    const direct = await rateArticle(USER_ID, ARTICLE_ID);
    const ratings = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );
    const user = dbRows("users").find((row) => row.id === USER_ID);

    expect(throughLog.status).toBe(200);
    expect(direct).toMatchObject({ success: true, xpEarned: 0 });
    expect(ratings).toHaveLength(1);
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratings[0].id);
    expect(user?.xp).toBe(10);
  });

  test("popup open creates an in-progress rating row that submitRating completes and pays once", async () => {
    const opened = (await postActivityLog(
      reqWith(USER_ID, openRatingDialogPayload()),
      ctxWith(USER_ID),
    )) as Response;
    const openBody = await opened.json();
    const result = await rateArticle(USER_ID, ARTICLE_ID, 4);
    const ratings = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );

    expect(opened.status).toBe(200);
    expect(openBody.xpEarned).toBe(0);
    expect(result).toMatchObject({
      success: true,
      xpEarned: 10,
      averageRating: 4,
    });
    expect(ratings).toHaveLength(1);
    expect(ratings[0].details).toMatchObject({ rating: 4 });
    expect(ratings[0].completed).toBe(true);
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratings[0].id);
  });

  test("reopening the popup preserves a saved rating before the next rating updates it", async () => {
    const first = await rateArticle(USER_ID, ARTICLE_ID, 3);
    const reopened = (await postActivityLog(
      reqWith(USER_ID, openRatingDialogPayload()),
      ctxWith(USER_ID),
    )) as Response;
    const second = await rateArticle(USER_ID, ARTICLE_ID, 5);
    const ratings = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );
    const user = dbRows("users").find((row) => row.id === USER_ID);

    expect(first).toMatchObject({ success: true, xpEarned: 10 });
    expect(reopened.status).toBe(200);
    expect(second).toMatchObject({ success: true, xpEarned: 0 });
    expect(ratings).toHaveLength(1);
    expect(ratings[0].details).toMatchObject({ rating: 5 });
    expect(ratings[0].completed).toBe(true);
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratings[0].id);
    expect(user?.xp).toBe(10);
  });

  test("a legacy article-keyed award prevents a second activity-log award", async () => {
    const rating = seedLegacyArticleRating(USER_ID, 3);
    const response = (await postRatingActivity(USER_ID, ARTICLE_ID)) as Response;
    const body = await response.json();
    const ratings = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );

    expect(response.status).toBe(200);
    expect(body.xpEarned).toBe(0);
    expect(ratings).toHaveLength(1);
    expect(ratings[0].id).toBe(rating.id);
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ARTICLE_ID);
  });

  test.each(canonicalTargetCases)(
    "%s stores the canonical server target and uses its activity row for a positive XP key",
    async (_label, activityType, rawTarget, canonicalTarget, targetKind) => {
      const userId = `p56c-${String(_label).toLowerCase()}`;
      seedUser(userId);
      if (targetKind === "word") {
        seedRow("user_word_records", { id: WORD_RECORD_ID, userId, word: { text: "word" } });
      }
      if (targetKind === "sentence") {
        seedRow("user_sentence_records", { id: SENTENCE_RECORD_ID, userId, sentence: "A sentence." });
      }
      const body =
        activityType === ActivityType.CHAPTER_READ ||
        activityType === ActivityType.CHAPTER_RATING
          ? { activityType, storyId: rawTarget.toString().split("_")[0], chapterNumber: 3, completed: true }
          : { activityType, targetId: rawTarget, completed: true };
      const response = (await postActivityLog(
        reqWith(userId, body),
        ctxWith(userId),
      )) as Response;
      const responseBody = await response.json();
      const activity = dbRows("user_activity").find(
        (row) => row.userId === userId && row.activityType === activityType,
      );
      const logs = dbRows("xp_logs").filter(
        (row) => row.userId === userId && row.activityType === activityType,
      );

      expect(response.status).toBe(200);
      expect(activity?.targetId).toBe(canonicalTarget);
      if (responseBody.xpEarned > 0) {
        expect(logs).toHaveLength(1);
        expect(logs[0].activityId).toBe(activity?.id);
      } else {
        expect(logs).toHaveLength(0);
      }
    },
  );

  test("a student cannot write for another route user", async () => {
    const response = (await postActivityLog(
      reqWith(
        OTHER_USER_ID,
        ratingPayload(ARTICLE_ID),
        { id: USER_ID, role: Role.STUDENT, school_id: SCHOOL_ID },
      ),
      ctxWith(OTHER_USER_ID),
    )) as Response;

    expect(response.status).toBe(403);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });

  test("an admin cannot write for a user in another school", async () => {
    seedUser(OTHER_USER_ID, OTHER_SCHOOL_ID);
    const response = (await postActivityLog(
      reqWith(
        OTHER_USER_ID,
        ratingPayload(ARTICLE_ID),
        { id: "p56c-admin", role: Role.ADMIN, school_id: SCHOOL_ID },
      ),
      ctxWith(OTHER_USER_ID),
    )) as Response;

    expect(response.status).toBe(403);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });

  test("a card owned by another user is rejected", async () => {
    const foreignWordId = "123e4567-e89b-42d3-a456-426614174047";
    seedRow("user_word_records", {
      id: foreignWordId,
      userId: OTHER_USER_ID,
      word: { text: "foreign" },
    });
    const response = (await postActivityLog(
      reqWith(USER_ID, {
        activityType: ActivityType.VOCABULARY_FLASHCARDS,
        targetId: foreignWordId,
        completed: true,
      }),
      ctxWith(USER_ID),
    )) as Response;
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.xpEarned).toBe(0);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });

  test("an unknown target fails closed without writing activity or XP", async () => {
    const response = (await postActivityLog(
      reqWith(USER_ID, {
        activityType: ActivityType.ARTICLE_RATING,
        targetId: ABSENT_ID,
        completed: true,
      }),
      ctxWith(USER_ID),
    )) as Response;
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.xpEarned).toBe(0);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });
});
