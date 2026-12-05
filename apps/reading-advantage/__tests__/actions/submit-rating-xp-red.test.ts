/** @jest-environment node */
jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("../xp-authority/helpers/stateful-db") as typeof import("../xp-authority/helpers/stateful-db");
  const actual = jest.requireActual("@reading-advantage/db");
  return { ...actual, db: helpers.installStatefulDb() };
});

jest.mock("@reading-advantage/auth", () => {
  const helpers =
    require("../xp-authority/helpers/rate-bucket") as typeof import("../xp-authority/helpers/rate-bucket");
  return helpers.installFaithfulRateLimit();
});

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

import { ActivityType } from "@/lib/enums";
import { getCurrentUser } from "@/lib/session";
import { submitRating } from "@/actions/rating";
import { revalidatePath } from "next/cache";
import { db, eq } from "@reading-advantage/db";
import { users } from "@reading-advantage/db/schema";
import {
  dbRows,
  failNextWriteOn,
  resetStatefulDb,
  seedRow,
} from "../xp-authority/helpers/stateful-db";
import { resetRateBuckets } from "../xp-authority/helpers/rate-bucket";

const USER_ID = "submit-rating-user";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174202";
const ARTICLE_ID_TWO = "123e4567-e89b-42d3-a456-426614174203";
const SERVER_ARTICLE = {
  id: ARTICLE_ID,
  title: "Server article",
  raLevel: 3,
  cefrLevel: "A2",
  type: "article",
  genre: "fiction",
  subgenre: "adventure",
};

function rowsFor(table: string, targetId: string) {
  return dbRows(table).filter(
    (row) => row.targetId === targetId || row.activityId === targetId,
  );
}

function uniqueViolation() {
  const cause = Object.assign(new Error("duplicate key"), { code: "23505" });
  return Object.assign(new Error("query failed"), { cause });
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  (getCurrentUser as jest.Mock).mockResolvedValue({ id: USER_ID, xp: 0 });
  seedRow("users", {
    id: USER_ID,
    xp: 0,
    level: 1,
    cefrLevel: "A1-",
  });
  seedRow("articles", SERVER_ARTICLE);
  seedRow("articles", {
    ...SERVER_ARTICLE,
    id: ARTICLE_ID_TWO,
    title: "Second server article",
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("P5.6a submitRating XP guard", () => {
  test("a missing server article returns an error without activity or XP writes", async () => {
    const result = await submitRating(
      USER_ID,
      "123e4567-e89b-42d3-a456-426614174299",
      4,
      { title: "Forged article", ra_level: 1, cefr_level: "A1" },
    );

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
    expect(result.xpEarned).toBe(0);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });

  test("rating XP uses the atomic authority and pays once per user and article", async () => {
    const first = await submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE);
    const second = await submitRating(USER_ID, ARTICLE_ID, 5, SERVER_ARTICLE);
    const activities = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.targetId === ARTICLE_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityId === activities[0]?.id,
    );
    const [user] = dbRows("users").filter((row) => row.id === USER_ID);

    expect(first.success).toBe(true);
    expect(first.xpEarned).toBe(10);
    expect(second.success).toBe(true);
    expect(second.xpEarned).toBe(0);
    expect(logs).toHaveLength(1);
    expect(logs[0].xpEarned).toBe(10);
    expect(logs[0].activityType).toBe(ActivityType.ARTICLE_RATING);
    expect(activities).toHaveLength(1);
    expect(user.xp).toBe(10);
  });

  test("a rating outside 1 to 5 is refused without writes", async () => {
    const result = await submitRating(USER_ID, ARTICLE_ID, 6, SERVER_ARTICLE);

    expect(result.success).toBe(false);
    expect(result.xpEarned).toBe(0);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });

  test("the sixth rating in 15 minutes is refused without a rating or XP write", async () => {
    const ids = [
      ARTICLE_ID,
      ARTICLE_ID_TWO,
      "123e4567-e89b-42d3-a456-426614174204",
      "123e4567-e89b-42d3-a456-426614174205",
      "123e4567-e89b-42d3-a456-426614174206",
      "123e4567-e89b-42d3-a456-426614174207",
    ];
    for (const id of ids.slice(2)) {
      seedRow("articles", { ...SERVER_ARTICLE, id, title: `Server ${id}` });
    }

    const results = await Promise.all(
      ids.map((id) =>
        submitRating(USER_ID, id, 3, {
          ...SERVER_ARTICLE,
          id,
          title: `Client ${id}`,
        }),
      ),
    );

    expect(results[5].success).toBe(false);
    expect(results[5].xpEarned).toBe(0);
    expect(rowsFor("xp_logs", ids[5])).toHaveLength(0);
    expect(rowsFor("user_activity", ids[5])).toHaveLength(0);
  });

  test("a caller cannot rate on behalf of another user", async () => {
    const result = await submitRating("other-user", ARTICLE_ID, 4, SERVER_ARTICLE);

    expect(result.success).toBe(false);
    expect(result.xpEarned).toBe(0);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });

  test("the client article object cannot establish existence or supply stored details", async () => {
    const forged = {
      ...SERVER_ARTICLE,
      id: "123e4567-e89b-42d3-a456-426614174299",
      title: "Forged title",
      ra_level: 99,
      cefr_level: "C2",
    };
    const missing = await submitRating(
      USER_ID,
      forged.id,
      4,
      forged,
    );
    const valid = await submitRating(
      USER_ID,
      ARTICLE_ID,
      4,
      { ...forged, id: ARTICLE_ID },
    );
    const [ratingActivity] = dbRows("user_activity").filter(
      (row) =>
        row.targetId === ARTICLE_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING,
    );

    expect(missing.success).toBe(false);
    expect(missing.xpEarned).toBe(0);
    expect(valid.success).toBe(true);
    expect(ratingActivity.details).toMatchObject({
      title: "Server article",
      raLevel: 3,
      cefr_level: "A2",
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratingActivity.id);
    expect(logs[0].xpEarned).toBe(10);
    expect(dbRows("xp_logs")).toHaveLength(1);
  });

  test("uppercase UUID re-rates the canonical article without a second rating or XP row", async () => {
    const first = await submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE);
    const second = await submitRating(
      USER_ID,
      ARTICLE_ID.toUpperCase(),
      5,
      SERVER_ARTICLE,
    );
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
    const activities = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.targetId === ARTICLE_ID &&
        ([ActivityType.ARTICLE_RATING, ActivityType.ARTICLE_READ] as ActivityType[]).includes(
          row.activityType as ActivityType,
        ),
    );
    const pathCalls = (revalidatePath as jest.Mock).mock.calls.map(
      ([path]) => path,
    );

    expect(first.success).toBe(true);
    expect(second.success).toBe(true);
    expect(second.xpEarned).toBe(0);
    expect(second.averageRating).toBe(5);
    expect(ratings).toHaveLength(1);
    expect(ratings[0].targetId).toBe(ARTICLE_ID);
    expect(ratings[0].details).toMatchObject({ rating: 5 });
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratings[0].id);
    expect(activities).toHaveLength(2);
    expect(pathCalls.length).toBeGreaterThan(0);
    expect(pathCalls.every(
      (path) => path === `/[locale]/student/read/${ARTICLE_ID}`,
    )).toBe(true);
  });

  test("a preexisting reader activity is completed instead of inserted twice", async () => {
    seedRow("user_activity", {
      userId: USER_ID,
      activityType: ActivityType.ARTICLE_READ,
      targetId: ARTICLE_ID,
      completed: false,
      details: { title: "Server article", level: 3 },
    });
    let result: Awaited<ReturnType<typeof submitRating>> | undefined;
    let thrown: unknown;
    try {
      result = await submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE);
    } catch (error) {
      thrown = error;
    }
    const reads = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_READ &&
        row.targetId === ARTICLE_ID,
    );

    expect(thrown).toBeUndefined();
    expect(result).toMatchObject({ success: true, xpEarned: 10 });
    expect(reads).toHaveLength(1);
    expect(reads[0].completed).toBe(true);
    expect(dbRows("xp_logs")).toHaveLength(1);
  });

  test("a failed first award rolls back rating state and a retry pays once", async () => {
    failNextWriteOn("users");
    await expect(
      submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE),
    ).rejects.toThrow();
    expect(
      dbRows("user_activity").filter((row) => row.userId === USER_ID),
    ).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
    expect(
      dbRows("users").find((row) => row.id === USER_ID)?.xp,
    ).toBe(0);

    const retry = await submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE);
    const [ratingActivity] = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityId === ratingActivity?.id,
    );

    expect(retry).toMatchObject({ success: true, xpEarned: 10 });
    expect(logs).toHaveLength(1);
    expect(logs[0].xpEarned).toBe(10);
  });

  test("a retry with an existing rating still asks the XP authority to recover an absent award", async () => {
    seedRow("user_activity", {
      userId: USER_ID,
      activityType: ActivityType.ARTICLE_RATING,
      targetId: ARTICLE_ID,
      completed: true,
      details: { title: "Server article", rating: 2 },
    });

    const result = await submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE);
    const [ratingActivity] = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityId === ratingActivity?.id,
    );

    expect(result).toMatchObject({ success: true, xpEarned: 10 });
    expect(logs).toHaveLength(1);
    expect(logs[0].activityType).toBe(ActivityType.ARTICLE_RATING);
    expect(logs[0].xpEarned).toBe(10);
  });

  test("parallel first submits return clean results and persist one rating and one XP row", async () => {
    const results = await Promise.allSettled([
      submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE),
      submitRating(USER_ID, ARTICLE_ID, 5, SERVER_ARTICLE),
    ]);
    const ratings = dbRows("user_activity").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.targetId === ARTICLE_ID,
    );
    const logs = dbRows("xp_logs").filter(
      (row) =>
        row.userId === USER_ID &&
        row.activityType === ActivityType.ARTICLE_RATING &&
        row.activityId === ratings[0]?.id,
    );

    expect(results.every((result) => result.status === "fulfilled")).toBe(true);
    expect(ratings).toHaveLength(1);
    expect(logs).toHaveLength(1);
    expect(logs[0].xpEarned).toBe(10);
  });

  test("a unique violation without a stored rating does not report success", async () => {
    const transactionSpy = jest.spyOn(db, "transaction");
    transactionSpy.mockImplementation((async () => {
      throw uniqueViolation();
    }) as never);

    const result = await submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE);

    expect(result).toMatchObject({ success: false, xpEarned: 0 });
    expect(
      dbRows("user_activity").filter(
        (row) =>
          row.userId === USER_ID &&
          row.activityType === ActivityType.ARTICLE_RATING &&
          row.targetId === ARTICLE_ID,
      ),
    ).toHaveLength(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
  });

  test("a unique-violation race reports the persisted rating and its single award", async () => {
    const transactionSpy = jest.spyOn(db, "transaction");
    transactionSpy.mockImplementation((async () => {
      const winner = seedRow("user_activity", {
        userId: USER_ID,
        activityType: ActivityType.ARTICLE_RATING,
        targetId: ARTICLE_ID,
        completed: true,
        details: { title: SERVER_ARTICLE.title, rating: 5 },
      });
      seedRow("xp_logs", {
        userId: USER_ID,
        activityType: ActivityType.ARTICLE_RATING,
        activityId: winner.id,
        xpEarned: 10,
      });
      await db.update(users).set({ xp: 10 }).where(eq(users.id, USER_ID));
      throw uniqueViolation();
    }) as never);

    const result = await submitRating(USER_ID, ARTICLE_ID, 4, SERVER_ARTICLE);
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
    const [user] = dbRows("users").filter((row) => row.id === USER_ID);

    expect(result).toMatchObject({ success: true, xpEarned: 0, averageRating: 5 });
    expect(ratings).toHaveLength(1);
    expect(ratings[0].details).toMatchObject({ rating: 5 });
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ratings[0].id);
    expect(logs[0].xpEarned).toBe(10);
    expect(user.xp).toBe(10);
  });

  test("a migrated article-keyed rating award prevents XP on submitRating", async () => {
    seedRow("user_activity", {
      userId: USER_ID,
      activityType: ActivityType.ARTICLE_RATING,
      targetId: ARTICLE_ID,
      completed: true,
      details: { title: SERVER_ARTICLE.title, rating: 3 },
    });
    seedRow("xp_logs", {
      userId: USER_ID,
      activityType: ActivityType.ARTICLE_RATING,
      activityId: ARTICLE_ID,
      xpEarned: 10,
    });

    const result = await submitRating(USER_ID, ARTICLE_ID, 5, SERVER_ARTICLE);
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

    expect(result).toMatchObject({ success: true, xpEarned: 0 });
    expect(ratings).toHaveLength(1);
    expect(ratings[0].details).toMatchObject({ rating: 5 });
    expect(logs).toHaveLength(1);
    expect(logs[0].activityId).toBe(ARTICLE_ID);
    expect(logs[0].xpEarned).toBe(10);
  });
});
