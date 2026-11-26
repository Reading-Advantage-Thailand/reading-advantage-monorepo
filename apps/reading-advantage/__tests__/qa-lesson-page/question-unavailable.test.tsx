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
import SAQuestionCard from "@/components/questions/sa-question-card";
import LAQuestionCard from "@/components/questions/laq-question-card";
import LessonMCQ from "@/components/lesson/practics/lesson-mcq";
import { LicenseType } from "@/lib/enums";

function mockFetch(body: unknown) {
  (global as unknown as { fetch?: unknown }).fetch = jest.fn(async () => ({
    ok: true,
    json: async () => body,
  }));
}

const shared = {
  userId: "user-1",
  articleId: "article-1",
  articleTitle: "River Valley Travel",
  articleLevel: 2,
  onCompleteChange: () => undefined,
} as const;

describe("qa-lesson-page empty question callers (Red)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("SAQuestionCard shows an unavailable state with no crash and no answer action on a null result", async () => {
    mockFetch({ state: "INCOMPLETE", result: null });
    render(
      <QuizContextProvider>
        <SAQuestionCard {...shared} page="lesson" />
      </QuizContextProvider>,
    );
    const unavailable = await screen.findByText(/unavailable|not available|no questions/i, {}, { timeout: 3000 });
    expect(unavailable).toBeInTheDocument();
    const actions = screen.queryAllByRole("button", { name: /submit|answer|check/i });
    expect(actions.filter((button) => !(button as HTMLButtonElement).disabled)).toHaveLength(0);
  });

  it("LAQuestionCard shows an unavailable state with no crash and no answer action on a null result", async () => {
    mockFetch({ state: "INCOMPLETE", result: null });
    render(
      <QuizContextProvider>
        <LAQuestionCard {...shared} userLevel={1} userLicenseLevel={LicenseType.BASIC} page="lesson" />
      </QuizContextProvider>,
    );
    const unavailable = await screen.findByText(/unavailable|not available|no questions/i, {}, { timeout: 3000 });
    expect(unavailable).toBeInTheDocument();
    const actions = screen.queryAllByRole("button", { name: /submit|answer|check/i });
    expect(actions.filter((button) => !(button as HTMLButtonElement).disabled)).toHaveLength(0);
  });

  it("LessonMCQ shows an unavailable state with no crash and no answer action on empty results", async () => {
    mockFetch({ state: "INCOMPLETE", total: 5, progress: [], results: [] });
    render(
      <QuizContextProvider>
        <LessonMCQ {...shared} />
      </QuizContextProvider>,
    );
    const unavailable = await screen.findByText(/unavailable|not available|no questions/i, {}, { timeout: 3000 });
    expect(unavailable).toBeInTheDocument();
    const actions = screen.queryAllByRole("button", { name: /submit|answer|check/i });
    expect(actions.filter((button) => !(button as HTMLButtonElement).disabled)).toHaveLength(0);
  });
});
