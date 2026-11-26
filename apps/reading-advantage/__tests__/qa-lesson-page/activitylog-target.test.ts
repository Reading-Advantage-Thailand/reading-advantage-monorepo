/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

// A real seeded article id shape (UUID namespace, as the seeded demo rows
// use). The mock database below returns a stored article row only for
// KNOWN_ID, so a request that succeeds does so against stored content,
// not against an empty mock.
const KNOWN_ID = "8b4778e3-679b-436f-914c-113e70966e25";
const UNKNOWN_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const RESERVED_ID = "pending-level-test-assessment";

const KNOWN_ROW = {
  type: "Article",
  genre: "Travel",
  subGenre: "Short Story",
  title: "River Valley Travel",
  cefrLevel: "A1",
  raLevel: 2,
};

let mockArticleRows: unknown[] = [];

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  const schema = jest.requireActual("@reading-advantage/db/schema");
  let currentTable: unknown = null;
  function selectChain() {
    const c: Record<string, jest.Mock> = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    c.from = jest.fn((table: any) => {
      currentTable = table;
      return c;
    });
    c.where = jest.fn(() => c);
    c.innerJoin = jest.fn(() => c);
    c.leftJoin = jest.fn(() => c);
    c.orderBy = jest.fn(() => c);
    c.limit = jest.fn(async () => (currentTable === schema.articles ? mockArticleRows : []));
    return c;
  }
  return {
    ...actual,
    db: {
      select: jest.fn(() => selectChain()),
      insert: jest.fn(() => ({
        values: jest.fn(() => ({
          returning: async () => [{ id: "activity-1" }],
          onConflictDoUpdate: jest.fn(() => ({
            returning: async () => [{ id: "activity-1" }],
          })),
        })),
      })),
      update: jest.fn(() => ({
        set: jest.fn(() => ({
          where: jest.fn(() => ({
            returning: async () => [{ id: "activity-1" }],
          })),
        })),
      })),
    },
  };
});

import { postActivityLog } from "@/server/controllers/user-controller";

function req(userId: string, body: object): ExtendedNextRequest {
  const r = new NextRequest(`http://localhost.test/api/v1/users/${userId}/activitylog`, {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  r.session = { user: { id: userId, role: "STUDENT", schoolId: "school-1" } as never };
  return r;
}

function ctx(userId: string) {
  return { params: Promise.resolve({ id: userId }) };
}

describe("qa-lesson-page activitylog target fixture (Red)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // The stored content row exists only for the known seeded id.
    mockArticleRows = [KNOWN_ROW];
  });

  it("accepts a lesson payload whose target id matches stored content with 200", async () => {
    const res = await postActivityLog(
      req("user-1", { activityType: "ARTICLE_READ", targetId: KNOWN_ID, articleId: KNOWN_ID, completed: true }),
      ctx("user-1"),
    );
    expect(res.status).toBe(200);
  });

  it("rejects a pattern-valid but unstored target id with 400", async () => {
    mockArticleRows = [];
    const res = await postActivityLog(
      req("user-1", { activityType: "ARTICLE_READ", targetId: UNKNOWN_ID, articleId: UNKNOWN_ID, completed: true }),
      ctx("user-1"),
    );
    expect(res.status).toBe(400);
  });

  it("rejects the reserved level-test target with 400", async () => {
    const res = await postActivityLog(
      req("user-1", { activityType: "ARTICLE_READ", targetId: RESERVED_ID, completed: true }),
      ctx("user-1"),
    );
    expect(res.status).toBe(400);
  });
});
