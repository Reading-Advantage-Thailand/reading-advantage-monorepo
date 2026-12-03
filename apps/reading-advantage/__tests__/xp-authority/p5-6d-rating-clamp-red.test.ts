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

const USER_ID = "p56d-rating-reader";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174050";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174051";
const acceptedRatings = [1, 2, 3, 4, 5];
const rejectedRatings: unknown[] = [0, 6, 2.5, "4", null];
const ignoredAverageRatings: unknown[] = [2.5, 0, 6, "4"];

function reqWithRating(rating: unknown): ExtendedNextRequest {
  const req = new NextRequest(
    `http://localhost.test/api/v1/users/${USER_ID}/activitylog`,
    {
      method: "POST",
      body: JSON.stringify({
        activityType: ActivityType.ARTICLE_RATING,
        targetId: ARTICLE_ID,
        completed: true,
        details: { rating },
      }),
    },
  ) as ExtendedNextRequest;
  req.session = {
    user: { id: USER_ID, role: Role.STUDENT, school_id: SCHOOL_ID },
  } as never;
  return req;
}

function ctxWithUser() {
  return { params: Promise.resolve({ id: USER_ID }) } as never;
}

function seedRating(userId: string, rating: unknown) {
  seedRow("user_activity", {
    userId,
    activityType: ActivityType.ARTICLE_RATING,
    targetId: ARTICLE_ID,
    completed: true,
    details: { rating },
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  (getCurrentUser as jest.Mock).mockResolvedValue({ id: USER_ID, xp: 0 });
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
  seedRow("articles", {
    id: ARTICLE_ID,
    title: "Rating clamp article",
    type: "Article",
    genre: "Fiction",
    subGenre: "Adventure",
    cefrLevel: "A1",
    raLevel: 1,
  });
});

describe("P5.6d article rating validation and average", () => {
  test("rating case tables cover accepted, rejected, and ignored average values", () => {
    expect(acceptedRatings).toHaveLength(5);
    expect(rejectedRatings).toHaveLength(5);
    expect(ignoredAverageRatings).toHaveLength(4);
  });

  test.each(acceptedRatings)(
    "activity-log accepts integer rating %i",
    async (rating) => {
      const response = (await postActivityLog(
        reqWithRating(rating),
        ctxWithUser(),
      )) as Response;
      const body = await response.json();
      const [activity] = dbRows("user_activity").filter(
        (row) =>
          row.userId === USER_ID &&
          row.activityType === ActivityType.ARTICLE_RATING &&
          row.targetId === ARTICLE_ID,
      );

      expect(response.status).toBe(200);
      expect(body.xpEarned).toBe(10);
      expect(activity.details).toMatchObject({ rating });
    },
  );

  test.each(rejectedRatings)(
    "activity-log rejects invalid rating evidence %p without writes",
    async (rating) => {
      const response = (await postActivityLog(
        reqWithRating(rating),
        ctxWithUser(),
      )) as Response;
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.xpEarned).toBe(0);
      expect(dbRows("user_activity")).toHaveLength(0);
      expect(dbRows("xp_logs")).toHaveLength(0);
    },
  );

  test("computeAverageRating ignores non-integers and values outside 1 through 5", async () => {
    seedRating("p56d-valid-prior", 2);
    ignoredAverageRatings.forEach((rating, index) => {
      seedRating(`p56d-invalid-${index}`, rating);
    });

    const result = await submitRating(USER_ID, ARTICLE_ID, 4, {
      id: ARTICLE_ID,
      title: "Untrusted client article",
    });

    expect(result).toMatchObject({
      success: true,
      xpEarned: 10,
      averageRating: 3,
    });
  });
});
