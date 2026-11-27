/** @jest-environment node */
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

import { awardXpOnce } from "@/server/xp-authority";
import {
  dbStatements,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-d8-lock";
const TARGET_ID = "123e4567-e89b-42d3-a456-426614174160";

function awardReq(userId: string): ExtendedNextRequest {
  return {
    session: { user: { id: userId, role: "STUDENT", xp: 0 } },
  } as unknown as ExtendedNextRequest;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
});

describe("D8 award lock order", () => {
  test("the award takes the user row lock before the xp_logs insert", async () => {
    const result = await awardXpOnce({
      req: awardReq(USER_ID),
      userId: USER_ID,
      activityType: "ARTICLE_READ",
      targetId: TARGET_ID,
      xpEarned: 10,
    });
    expect(result).toMatchObject({ duplicate: false, xpEarned: 10 });
    const log = dbStatements();
    const lockAt = log.indexOf("select users for update");
    const insertAt = log.indexOf("insert xp_logs");
    expect(lockAt).toBeGreaterThanOrEqual(0);
    expect(insertAt).toBeGreaterThanOrEqual(0);
    expect(lockAt).toBeLessThan(insertAt);
  });
});
