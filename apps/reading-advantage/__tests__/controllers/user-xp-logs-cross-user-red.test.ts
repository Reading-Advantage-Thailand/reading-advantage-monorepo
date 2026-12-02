/**
 * Red test: GET /api/v1/users/:id/xp-logs must not join another user's activity.
 *
 * Track: reading_standard_base_20261126. Task: P4.8c. Finding F1 (Major) of Review B at 7d569f2.
 *
 * `getUserXpLogs` keeps the UUID-shaped ledger keys and looks them up in `user_activity` with
 * `inArray(userActivity.id, ids)`. The lookup has no `user_id` condition. A ledger key that names
 * an activity owned by a second user joins that activity, and the response then holds the other
 * user's target id, timer, and details.
 *
 * The fake database below returns a `user_activity` row for each id in the where clause. It also
 * applies a `user_id` condition when the where clause holds one, as PostgreSQL does. It rejects a
 * non-UUID value bound to `user_activity.id` (22P02), the same rule as the P4.8b test. Falsification
 * conditions:
 *  - If the controller keeps the unscoped lookup, the U2 activity joins and the U1 response holds
 *    the U2 target id, timer, and details: the "does not disclose" test fails.
 *  - If a fix drops the ledger row or the U1 joins, the ledger-row and own-activity assertions fail.
 *
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { userActivity, xpLogs } from "@reading-advantage/db/schema";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const U1 = "u-p48c-route-user";
const U2 = "u-p48c-other-user";
const U1_ACTIVITY = "123e4567-e89b-42d3-a456-426614174401";
const U2_ACTIVITY = "123e4567-e89b-42d3-a456-426614174402";
const U1_TARGET = "123e4567-e89b-42d3-a456-426614174403";
const U2_TARGET = "123e4567-e89b-42d3-a456-426614174404";
const U2_SECRET = "u2-private-answer-text";

const mockState = {
  xpLogRows: [] as Record<string, unknown>[],
  activityRows: [] as Record<string, unknown>[],
  activityConditions: [] as { sql: string; params: unknown[] }[],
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
 * @returns The rows for the table. A `user_activity` query matches ids from the where clause. A
 * `user_id` condition in the where clause also limits the rows to the owner named by its param.
 * @throws An error with code 22P02 when a non-UUID value reaches the UUID column.
 */
function runQuery(table: unknown, condition: SQL | undefined): unknown[] {
  if (table === xpLogs) return mockState.xpLogRows.filter((row) => row.userId === U1);
  if (table === userActivity) {
    const query = condition ? new PgDialect().sqlToQuery(condition) : { sql: "", params: [] };
    mockState.activityConditions.push(query);
    const idParams = activityIdParams(query);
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
 * Builds a signed-in student request for the xp-logs route of the route user.
 * @returns A request whose session user is U1.
 */
function xpLogsRequest(): ExtendedNextRequest {
  const req = new NextRequest(`http://localhost.test/api/v1/users/${U1}/xp-logs`, {
    method: "GET",
  }) as ExtendedNextRequest;
  req.session = { user: { id: U1, role: "STUDENT", school_id: "school-1" } } as never;
  return req;
}

const ctx = { params: Promise.resolve({ id: U1 }) } as never;

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  const createdAt = new Date("2026-12-02T09:00:00Z");
  mockState.xpLogRows = [
    { userId: U1, activityId: U2_ACTIVITY, activityType: "SA_QUESTION", xpEarned: 4, createdAt, updatedAt: createdAt },
    { userId: U1, activityId: U1_ACTIVITY, activityType: "MC_QUESTION", xpEarned: 2, createdAt, updatedAt: createdAt },
  ];
  mockState.activityRows = [
    { id: U1_ACTIVITY, userId: U1, activityType: "MC_QUESTION", targetId: U1_TARGET, timer: 11, details: { own: "u1-own-detail" }, completed: true },
    { id: U2_ACTIVITY, userId: U2, activityType: "SA_QUESTION", targetId: U2_TARGET, timer: 99, details: { answer: U2_SECRET }, completed: true },
  ];
  mockState.activityConditions = [];
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("getUserXpLogs cross-user activity join (P4.8c F1)", () => {
  it("does not disclose another user's activity details for a ledger key that names it", async () => {
    const res = (await getUserXpLogs(xpLogsRequest(), ctx)) as unknown as Response;

    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain(U2_SECRET);
    expect(text).not.toContain(U2_TARGET);
    const body = JSON.parse(text);
    const foreign = body.results.find((row: { id: string }) => row.id === U2_ACTIVITY);
    expect(foreign).toMatchObject({ id: U2_ACTIVITY, userId: U1, xpEarned: 4 });
    expect(foreign.targetId).toBe("");
    expect(foreign.articleId).toBe("");
    expect(foreign.details).toEqual({});
    expect(foreign.timer).toBeUndefined();
  });

  it("still joins the route user's own activity rows with their details", async () => {
    const res = (await getUserXpLogs(xpLogsRequest(), ctx)) as unknown as Response;

    expect(res.status).toBe(200);
    const body = await res.json();
    const own = body.results.find((row: { id: string }) => row.id === U1_ACTIVITY);
    expect(own).toMatchObject({
      id: U1_ACTIVITY,
      xpEarned: 2,
      targetId: U1_TARGET,
      articleId: U1_TARGET,
      timer: 11,
      details: { own: "u1-own-detail" },
    });
    expect(body.results).toHaveLength(2);
  });
});
