/**
 * Red test: GET /api/v1/users/:id/xp-logs must not pass a non-UUID ledger key to a UUID column.
 *
 * Track: reading_standard_base_20261126. Task: P4.8b. Finding F3 of the P4.8 browser check.
 *
 * `xp_logs.activity_id` is text. A ledger row holds a raw target or a `game:<type>:<key>` id, so it
 * is often not a UUID. `getUserXpLogs` looks up `user_activity` with `inArray(userActivity.id, ids)`
 * on those text ids. `user_activity.id` is a UUID column, so PostgreSQL rejects the query with
 * `22P02 invalid input syntax for type uuid` and the route answers 500.
 *
 * The fake database below applies the same rule to the one table where it matters. Falsification
 * conditions:
 *  - If the controller sends a non-UUID id to `user_activity.id`, the fake throws 22P02 and the
 *    response is 500: this test fails.
 *  - If the controller drops the ledger rows with a non-UUID key from the response, the
 *    `results` assertions fail.
 *
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { userActivity, xpLogs } from "@reading-advantage/db/schema";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const USER_ID = "u-p48b-f3";
const ACTIVITY_UUID = "123e4567-e89b-42d3-a456-426614174301";
const ARTICLE_ID = "123e4567-e89b-42d3-a456-426614174302";
const GAME_KEY = "game:magic-defense:123e4567-e89b-42d3-a456-426614174303";
const RAW_TARGET = "mc-question-without-uuid";

const mockState = {
  xpLogRows: [] as Record<string, unknown>[],
  activityRows: [] as Record<string, unknown>[],
  activityLookups: [] as unknown[][],
};

/**
 * Builds the awaitable query chain the controller uses.
 * @param table The table passed to `from()`.
 * @returns A chain whose `await` runs the table rule.
 */
function queryFor(table: unknown) {
  let condition: SQL | undefined;
  const chain = {
    where(next: SQL) {
      condition = next;
      return chain;
    },
    orderBy() {
      return chain;
    },
    limit() {
      return chain;
    },
    then(resolve: (rows: unknown[]) => unknown, reject: (error: unknown) => unknown) {
      return Promise.resolve()
        .then(() => runQuery(table, condition))
        .then(resolve, reject);
    },
  };
  return chain;
}

/**
 * Returns the parameters that the where clause compares against `user_activity.id`.
 * Only this column is a UUID column. `user_activity.user_id` is text, so a user id is not one of them.
 * @param query The compiled where clause.
 * @returns The values bound to `user_activity.id` by `=` or `in`.
 */
function activityIdParams(query: { sql: string; params: unknown[] }): unknown[] {
  const found: unknown[] = [];
  const pattern = /"user_activity"\."id"\s+(?:in\s*\(([^)]*)\)|=\s*(\$\d+))/g;
  for (const match of query.sql.matchAll(pattern)) {
    for (const placeholder of (match[1] ?? match[2]).match(/\$\d+/g) ?? []) {
      found.push(query.params[Number(placeholder.slice(1)) - 1]);
    }
  }
  return found;
}

/**
 * Runs one query against the fake rows, with the PostgreSQL UUID rule for `user_activity.id`.
 * @param table The queried table.
 * @param condition The where clause.
 * @returns The rows for the table. A `user_id` condition in the where clause limits the rows to its owner.
 * @throws An error with code 22P02 when a non-UUID value reaches the UUID column.
 */
function runQuery(table: unknown, condition: SQL | undefined): unknown[] {
  if (table === xpLogs) return mockState.xpLogRows;
  if (table === userActivity) {
    const query = condition ? new PgDialect().sqlToQuery(condition) : { sql: "", params: [] };
    const idParams = activityIdParams(query);
    mockState.activityLookups.push(idParams);
    for (const value of idParams) {
      if (typeof value === "string" && !UUID_RE.test(value)) {
        throw Object.assign(
          new Error(`invalid input syntax for type uuid: "${value}"`),
          { code: "22P02" },
        );
      }
    }
    const scopedToUser = /"user_id"/.test(query.sql);
    return mockState.activityRows.filter(
      (row) => idParams.includes(row.id) && (!scopedToUser || query.params.includes(row.userId)),
    );
  }
  return [];
}

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  return {
    ...actual,
    db: { select: () => ({ from: (table: unknown) => queryFor(table) }) },
  };
});

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));

import { getUserXpLogs } from "@/server/controllers/user-controller";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

/**
 * Builds a signed-in student request for the xp-logs route.
 * @returns A request whose session user is the route user.
 */
function xpLogsRequest(): ExtendedNextRequest {
  const req = new NextRequest(`http://localhost.test/api/v1/users/${USER_ID}/xp-logs`, {
    method: "GET",
  }) as ExtendedNextRequest;
  req.session = { user: { id: USER_ID, role: "STUDENT", school_id: "school-1" } } as never;
  return req;
}

const ctx = { params: Promise.resolve({ id: USER_ID }) } as never;

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  mockState.xpLogRows = [];
  mockState.activityRows = [];
  mockState.activityLookups = [];
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("getUserXpLogs ledger keys (P4.8b F3)", () => {
  it("answers 200 and keeps every ledger row when a key is a game id or a raw target", async () => {
    const createdAt = new Date("2026-12-02T06:40:00Z");
    mockState.xpLogRows = [
      { userId: USER_ID, activityId: GAME_KEY, activityType: "GAME_COMPLETION", xpEarned: 10, createdAt, updatedAt: createdAt },
      { userId: USER_ID, activityId: ACTIVITY_UUID, activityType: "SA_QUESTION", xpEarned: 3, createdAt, updatedAt: createdAt },
      { userId: USER_ID, activityId: RAW_TARGET, activityType: "MC_QUESTION", xpEarned: 1, createdAt, updatedAt: createdAt },
    ];
    mockState.activityRows = [
      { id: ACTIVITY_UUID, userId: USER_ID, activityType: "SA_QUESTION", targetId: ARTICLE_ID, timer: 12, details: {}, completed: true },
    ];

    const res = (await getUserXpLogs(xpLogsRequest(), ctx)) as unknown as Response;

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.message).toBe("success");
    const byId = new Map<string, { xpEarned: number; targetId: string }>(
      body.results.map((row: { id: string; xpEarned: number; targetId: string }) => [row.id, row]),
    );
    expect([...byId.keys()].sort()).toEqual([ACTIVITY_UUID, GAME_KEY, RAW_TARGET].sort());
    expect(byId.get(GAME_KEY)?.xpEarned).toBe(10);
    expect(byId.get(RAW_TARGET)?.xpEarned).toBe(1);
    expect(byId.get(ACTIVITY_UUID)).toMatchObject({ xpEarned: 3, targetId: ARTICLE_ID });
  });

  it("answers 200 for a user whose ledger holds no UUID key at all", async () => {
    const createdAt = new Date("2026-12-02T06:41:00Z");
    mockState.xpLogRows = [
      { userId: USER_ID, activityId: GAME_KEY, activityType: "GAME_COMPLETION", xpEarned: 10, createdAt, updatedAt: createdAt },
    ];

    const res = (await getUserXpLogs(xpLogsRequest(), ctx)) as unknown as Response;

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(1);
    expect(body.results[0]).toMatchObject({ id: GAME_KEY, xpEarned: 10 });
    for (const lookup of mockState.activityLookups) {
      expect(lookup.every((value) => typeof value !== "string" || UUID_RE.test(value))).toBe(true);
    }
  });
});
