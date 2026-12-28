import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import ReadPage from "@/app/[locale]/(student)/student/read/[articleId]/page";
import LessonPage from "@/app/[locale]/(student)/student/lesson/[articleId]/page";

jest.mock("@/lib/session", () => ({
  getCurrentUser: async () => ({ id: "user-1", role: "STUDENT", level: 3 }),
}));
jest.mock("@/locales/server", () => ({ getScopedI18n: async () => (key: string) => key }));
jest.mock("@/server/services/article-service", () => ({
  getArticleForReader: async (id: string) =>
    /^[0-9a-f-]{36}$/.test(id)
      ? { ok: false, status: 404, message: "Article not found" }
      : { ok: false, status: 500, message: "[getArticle] Internal server error" },
}));
jest.mock("@/server/services/classroom-service", () => ({ getStudentClassroomId: async () => null }));
jest.mock("@reading-advantage/db", () => ({ db: {}, and: jest.fn(), eq: jest.fn() }));
jest.mock("@reading-advantage/db/schema", () => ({ userActivity: {} }));
jest.mock("next/dynamic", () => () => () => null);
jest.mock("@/components/article-card", () => () => null);
jest.mock("@/components/word-list", () => () => null);
jest.mock("@/components/questions/laq-question-card", () => () => null);
jest.mock("@/components/questions/mc-question-card", () => () => null);
jest.mock("@/components/questions/sa-question-card", () => () => null);
jest.mock("@/components/lesson/lesson-button", () => () => null);
jest.mock("@/components/lesson/lesson-card", () => () => null);
jest.mock("@/components/chatbot-floating-button", () => () => null);

describe("an address with no article", () => {
  test.each([
    ["read", "95c02013-5fa3-590a-b006-aa14d3181571", ReadPage],
    ["lesson", "95c02013-5fa3-590a-b006-aa14d3181571", LessonPage],
    ["read", "no.such-article", ReadPage],
    ["lesson", "no.such-article", LessonPage],
  ])("the %s page for %s says so and leads back to reading", async (_name, articleId, Page) => {
    const params = Promise.resolve({ articleId });

    render((await Page({ params })) as ReactElement);

    expect(screen.getByRole("heading", { name: "articleNotFound" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "backLink" })).toHaveAttribute("href", "/student/read");
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();
  });
});
