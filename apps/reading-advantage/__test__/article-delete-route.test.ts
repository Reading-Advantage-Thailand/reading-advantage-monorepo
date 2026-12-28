/** @jest-environment node */
import { NextRequest } from "next/server";

const mockGetCurrentUser = jest.fn();
const mockSelect = jest.fn();
const mockDelete = jest.fn();

jest.mock("@/lib/session", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

jest.mock("@reading-advantage/db", () => ({
  ...jest.requireActual("@reading-advantage/db"),
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: () => mockSelect() }) }),
    }),
    delete: () => ({ where: async () => mockDelete() }),
  },
}));

jest.mock("@/utils/openai", () => ({
  openai: jest.fn(),
  openaiModel: "mock-model",
}));

jest.mock("@reading-advantage/ai/internal-sdk", () => ({
  generateObject: jest.fn(),
}));

import { DELETE as deleteByArticle } from "@/app/api/v1/articles/[article_id]/route";
import { DELETE as deleteByPassage } from "@/app/api/v1/passage/[articleId]/route";

function request(path: string) {
  return new NextRequest(`http://localhost.test${path}`, { method: "DELETE" });
}

const routes = [
  [
    "/api/v1/articles/[article_id]",
    () =>
      deleteByArticle(request("/api/v1/articles/article-1"), {
        params: Promise.resolve({ article_id: "article-1" }),
      }),
  ],
  [
    "/api/v1/passage/[articleId]",
    () =>
      deleteByPassage(request("/api/v1/passage/article-1"), {
        params: Promise.resolve({ articleId: "article-1" }),
      }),
  ],
] as const;

describe.each(routes)("DELETE %s", (_path, callRoute) => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSelect.mockResolvedValue([{ id: "article-1" }]);
  });

  it("deletes the article for SYSTEM", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", role: "SYSTEM" });

    const res = await callRoute();

    expect(res.status).toBe(200);
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it.each(["USER", "STUDENT", "TEACHER", "ADMIN"])("returns 403 for %s", async (role) => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", role });

    const res = await callRoute();

    expect(res.status).toBe(403);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("returns 403 without a session", async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const res = await callRoute();

    expect(res.status).toBe(403);
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
