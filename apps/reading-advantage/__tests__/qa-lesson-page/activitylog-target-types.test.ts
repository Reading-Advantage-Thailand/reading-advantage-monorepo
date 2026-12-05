/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

const KNOWN_ID = "1a824c41-bffe-4210-88f6-a304f39b053e";
const UNKNOWN_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const RESERVED_ID = "pending-level-test-assessment";

const KNOWN_ROW = {
  id: KNOWN_ID,
  type: "Article",
  genre: "Mystery",
  subGenre: "Short Story",
  title: "Night Market Mystery",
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

describe("qa-lesson-page activitylog target types (Red)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockArticleRows = [KNOWN_ROW];
  });

  it.each([
    ["ARTICLE_READ"],
    ["ARTICLE_RATING"],
    ["MC_QUESTION"],
    ["SA_QUESTION"],
    ["LA_QUESTION"],
    ["VOCABULARY_FLASHCARDS"],
    ["SENTENCE_FLASHCARDS"],
  ])("accepts a stored target id for %s with 200", async (activityType) => {
    const res = await postActivityLog(
      req("user-1", { activityType, targetId: KNOWN_ID, completed: true }),
      ctx("user-1"),
    );
    expect(res.status).toBe(200);
  });

  it.each([
    ["ARTICLE_READ"],
    ["ARTICLE_RATING"],
    ["MC_QUESTION"],
    ["SA_QUESTION"],
    ["LA_QUESTION"],
    ["VOCABULARY_FLASHCARDS"],
    ["SENTENCE_FLASHCARDS"],
  ])("rejects an unstored pattern-valid target id for %s with 400", async (activityType) => {
    mockArticleRows = [];
    const res = await postActivityLog(
      req("user-1", { activityType, targetId: UNKNOWN_ID, completed: true }),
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
