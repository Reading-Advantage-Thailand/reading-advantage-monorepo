/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

export const ACTIVITYLOG_PAYLOADS = [
  { name: "known-read", body: { activityType: "ARTICLE_READ", targetId: "8b4778e3-679b-436f-914c-113e70966e25", articleId: "8b4778e3-679b-436f-914c-113e70966e25", completed: true } },
  { name: "known-mcq", body: { activityType: "MC_QUESTION", targetId: "8b4778e3-679b-436f-914c-113e70966e25", articleId: "8b4778e3-679b-436f-914c-113e70966e25", completed: true } },
  { name: "unknown-target", body: { activityType: "ARTICLE_READ", targetId: "missing-article-9", completed: true } },
  { name: "reserved-target", body: { activityType: "ARTICLE_READ", targetId: "pending-level-test-assessment", completed: true } },
];

const STORED_ROW = {
  id: "8b4778e3-679b-436f-914c-113e70966e25",
  type: "Article",
  genre: "Mystery",
  subGenre: "Short Story",
  title: "Night Market Mystery",
  cefrLevel: "A1",
  raLevel: 2,
};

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
    c.limit = jest.fn(async () => (currentTable === schema.articles ? [STORED_ROW] : []));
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
          where: jest.fn(async () => []),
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

describe("qa-lesson-page activitylog payload matrix (Red)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("accepts the known lesson payloads with 200", async () => {
    for (const payload of ACTIVITYLOG_PAYLOADS.filter((p) => p.name.startsWith("known"))) {
      const res = await postActivityLog(req("user-1", payload.body), ctx("user-1"));
      expect(res.status).toBe(200);
    }
    expect(ACTIVITYLOG_PAYLOADS.filter((p) => p.name.startsWith("known")).length).toBe(2);
  });

  it("rejects the unknown lesson target with 400", async () => {
    const payload = ACTIVITYLOG_PAYLOADS.find((p) => p.name === "unknown-target");
    if (!payload) {
      throw new Error("unknown-target payload missing");
    }
    const res = await postActivityLog(req("user-1", payload.body), ctx("user-1"));
    expect(res.status).toBe(400);
  });

  it("rejects the reserved level-test target with 400", async () => {
    const payload = ACTIVITYLOG_PAYLOADS.find((p) => p.name === "reserved-target");
    if (!payload) {
      throw new Error("reserved-target payload missing");
    }
    const res = await postActivityLog(req("user-1", payload.body), ctx("user-1"));
    expect(res.status).toBe(400);
  });
});
