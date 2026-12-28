import { render, screen } from "@testing-library/react";
import ArticleQuizPage from "@/app/[locale]/(student)/student/read/[articleId]/page";

const mockGetCurrentUser = jest.fn();

jest.mock("@/lib/session", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));
jest.mock("@/locales/server", () => ({
  getScopedI18n: async () => (key: string) => key,
}));
jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
}));
jest.mock("@/server/services/article-service", () => ({
  getArticleForReader: async () => ({ ok: true, article: { title: "The River" } }),
}));
jest.mock("@reading-advantage/db", () => ({ db: {}, and: jest.fn(), eq: jest.fn() }));
jest.mock("@reading-advantage/db/schema", () => ({ userActivity: {} }));

jest.mock("@/components/article-card", () => () => null);
jest.mock("@/components/word-list", () => () => null);
jest.mock("@/components/questions/laq-question-card", () => () => null);
jest.mock("@/components/questions/mc-question-card", () => () => null);
jest.mock("@/components/questions/sa-question-card", () => () => null);
jest.mock("@/components/lesson/lesson-button", () => function LessonStub() {
  return <div>lesson</div>;
});
jest.mock("@/components/chatbot-floating-button", () => () => null);
jest.mock("@/components/teacher/print-article", () => function PrintStub() {
  return <div>print</div>;
});
jest.mock("@/components/teacher/export-workbook-button", () => function ExportStub() {
  return <div>export</div>;
});
jest.mock("@/components/teacher/assign-dialog", () => function AssignStub() {
  return <div>assign</div>;
});

const controls = ["print", "export", "deleteButton", "appoveButton", "assign"];

describe("article read page controls", () => {
  it.each([
    ["SYSTEM", ["print", "export", "deleteButton", "appoveButton", "assign"]],
    ["ADMIN", ["print", "export", "appoveButton", "assign"]],
    ["TEACHER", ["print", "assign"]],
    ["STUDENT", []],
    ["USER", []],
  ])("shows the controls for %s", async (role, expected) => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", role, level: 1 });

    render(
      await ArticleQuizPage({
        params: Promise.resolve({ articleId: "00000000-0000-4000-8000-000000000001" }),
      }),
    );

    await screen.findByText("lesson");
    for (const control of expected) await screen.findByText(control);
    expect(controls.filter((control) => screen.queryByText(control))).toEqual(expected);
  });
});
