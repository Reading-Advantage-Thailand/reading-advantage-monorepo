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

import { PgDatabase } from "drizzle-orm/pg-core";
import { awardXpOnce } from "@/server/xp-authority";
import type { FakeDb } from "./helpers/stateful-db";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const USER_ID = "u-d1-receiver";
const TARGET_ID = "123e4567-e89b-42d3-a456-426614174100";

function awardReq(userId: string): ExtendedNextRequest {
  return {
    session: { user: { id: userId, role: "STUDENT", xp: 0 } },
  } as unknown as ExtendedNextRequest;
}

function fakeDb(): FakeDb {
  const mocked = jest.requireMock("@reading-advantage/db") as { db: FakeDb };
  return mocked.db;
}

function realAdapter(): PgDatabase<never, never, never> {
  const session = {
    transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
      fn({}),
  } as never;
  return new PgDatabase(
    {} as never,
    session,
    { schema: {}, fullSchema: {}, tableNamesMap: {} },
  ) as unknown as PgDatabase<never, never, never>;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
  seedRow("users", { id: USER_ID, xp: 0, level: 1, cefrLevel: "A1-" });
});

describe("D1 receiver binding", () => {
  test("the real drizzle adapter transaction requires its receiver", async () => {
    const adapter = realAdapter();
    const detached = adapter.transaction as unknown as (
      fn: (tx: never) => Promise<never>,
    ) => Promise<never>;
    expect(() => detached(async () => undefined as never)).toThrow(TypeError);
    await expect(
      adapter.transaction(async () => "bound-ok"),
    ).resolves.toBe("bound-ok");
  });

  test("the stateful fake transaction requires its receiver", async () => {
    const db = fakeDb();
    const detached = db.transaction as unknown as (
      fn: (tx: never) => Promise<never>,
    ) => Promise<never>;
    expect(() => detached(async () => undefined as never)).toThrow(TypeError);
    await expect(db.transaction(async () => "bound-ok")).resolves.toBe(
      "bound-ok",
    );
  });

  test("awardXpOnce succeeds through the transactional path", async () => {
    const result = await awardXpOnce({
      req: awardReq(USER_ID),
      userId: USER_ID,
      activityType: "ARTICLE_READ",
      targetId: TARGET_ID,
      xpEarned: 10,
    });
    expect(result).toMatchObject({ duplicate: false, xpEarned: 10 });
    const [user] = dbRows("users").filter((row) => row.id === USER_ID);
    expect(user.xp).toBe(10);
  });
});
