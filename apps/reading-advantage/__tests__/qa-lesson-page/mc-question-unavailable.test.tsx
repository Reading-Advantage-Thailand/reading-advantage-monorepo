/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";

jest.mock("next-intl", () => {
  const translate = (key: string) => key;
  return {
    useTranslations: () => translate,
    useLocale: () => "en",
  };
});

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
  usePathname: () => "/en/student/read",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  usePathname: () => "/en/student/read",
  useSearchParams: () => new URLSearchParams(),
}));

import { QuizContextProvider } from "@/contexts/quiz-context";
import MCQuestionCard from "@/components/questions/mc-question-card";
import { QuestionState } from "@/components/models/questions-model";

const props = {
  userId: "user-1",
  articleId: "article-1",
  articleTitle: "River Valley Travel",
  articleLevel: 2,
  onCompleteChange: () => undefined,
};

describe("qa-lesson-page actual MC question card (Red)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows an unavailable state with no enabled start action on empty results", async () => {
    (global as unknown as { fetch?: unknown }).fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ state: QuestionState.INCOMPLETE, total: 5, progress: [], results: [] }),
    }));
    render(
      <QuizContextProvider>
        <MCQuestionCard {...props} />
      </QuizContextProvider>,
    );
    const unavailable = await screen.findByText(/unavailable|not available|no questions/i, {}, { timeout: 3000 });
    expect(unavailable).toBeInTheDocument();
    const starts = screen.queryAllByRole("button", { name: /start|begin|answer|check/i });
    expect(starts.filter((button) => !(button as HTMLButtonElement).disabled)).toHaveLength(0);
  });
});
