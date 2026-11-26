/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

const selectQueue: unknown[][] = [];

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  function chain(rows: unknown[]) {
    const c: Record<string, jest.Mock> = {};
    c.from = jest.fn(() => c);
    c.where = jest.fn(() => c);
    c.orderBy = jest.fn(() => c);
    c.limit = jest.fn(async () => rows);
    return c;
  }
  return {
    ...actual,
    db: {
      select: jest.fn(() => chain(selectQueue.shift() ?? [])),
      insert: jest.fn(() => ({
        values: jest.fn(() => ({
          returning: async () => [],
        })),
      })),
      update: jest.fn(() => ({
        set: jest.fn(() => ({
          where: jest.fn(() => ({
            returning: async () => [],
          })),
        })),
      })),
      delete: jest.fn(() => ({
        where: jest.fn(async () => []),
      })),
    },
  };
});

jest.mock("@/server/utils/generators/mc-question-generator", () => ({
  generateMCQuestion: jest.fn().mockRejectedValue(new Error("no generation in Red")),
}));

jest.mock("@/server/utils/generators/sa-question-generator", () => ({
  generateSAQuestion: jest.fn().mockRejectedValue(new Error("no generation in Red")),
}));

jest.mock("@/server/utils/generators/la-question-generator", () => ({
  generateLAQuestion: jest.fn().mockRejectedValue(new Error("no generation in Red")),
}));

import {
  getMCQuestions,
  getSAQuestion,
  getLAQuestion,
} from "@/server/controllers/question-controller";

const article = {
  id: "article-1",
  cefrLevel: "A1",
  type: "Article",
  passage: "Dogs run. Cats sit.",
  title: "Pets",
  summary: "Pets play.",
  imageDescription: "Two pets in a yard.",
};

function req(userId: string): ExtendedNextRequest {
  const r = new NextRequest("http://localhost.test/api/v1/articles/article-1/questions", {
    method: "GET",
  }) as ExtendedNextRequest;
  r.session = { user: { id: userId, role: "STUDENT", schoolId: "school-1" } as never };
  return r;
}

function ctx(articleId: string) {
  return { params: Promise.resolve({ article_id: articleId }) };
}

describe("qa-lesson-page empty question pools return 200 with an empty shape (Red)", () => {
  beforeEach(() => {
    selectQueue.length = 0;
    jest.clearAllMocks();
  });

  it("mcq with zero stored rows returns 200 with an empty list", async () => {
    selectQueue.push([], [article]);
    const res = await getMCQuestions(req("user-1"), ctx("article-1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.results)).toBe(true);
    expect(body.results.length).toBe(0);
  });

  it("saq with zero stored rows returns 200 with an empty shape", async () => {
    selectQueue.push([], [], [], [article]);
    const res = await getSAQuestion(req("user-1"), ctx("article-1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.state).toBeDefined();
  });

  it("laq with zero stored rows returns 200 with an empty shape", async () => {
    selectQueue.push([], [], [article]);
    const res = await getLAQuestion(req("user-1"), ctx("article-1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.state).toBeDefined();
  });
});
