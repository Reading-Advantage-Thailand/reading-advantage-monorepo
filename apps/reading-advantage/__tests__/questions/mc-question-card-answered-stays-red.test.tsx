/**
 * Red test: the article MCQ card keeps the answered question on screen until the student presses next.
 *
 * Track: reading_standard_base_20261126. Task: P4.8c. Finding F-R3.1 of the P4.8 browser round 3.
 *
 * `MCQeustion` in `components/questions/mc-question-card.tsx` has an effect on `[fullResults, progress]`
 * that moves `currentIndex` to the first unanswered question. `onSubmitted` calls `setProgress` after the
 * POST returns, so the card shows question 2 at once. `selectedOption` and `correctAnswer` still belong to
 * question 1. The card then shows question 1's correct answer under question 2, and it marks option 1 of
 * question 2 as "Your Answer".
 *
 * Falsification conditions:
 *  - If the card moves to question 2 before the next button, the "stays on question 1" assertions fail.
 *  - If a fix removes the first-unanswered effect on load too, the initial-load test fails.
 *  - If question 1's selection or correct answer carries over after next, the clean-question test fails.
 *
 * @jest-environment jsdom
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MCQuestionCard from "@/components/questions/mc-question-card";
import { AnswerStatus, QuestionState } from "@/components/models/questions-model";

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string, params?: Record<string, unknown>) =>
    params && "number" in params ? `${key}:${params.number}/${params.total}` : key,
  useCurrentLocale: () => "en",
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("@/store/question-store", () => ({
  useQuestionStore: {
    subscribe: jest.fn(() => jest.fn()),
    setState: jest.fn(),
  },
}));

jest.mock("@/components/ui/use-toast", () => ({
  toast: jest.fn(),
}));

jest.mock("@/lib/use-article-completion", () => ({
  useArticleCompletion: () => ({
    checkAndNotifyCompletion: jest.fn().mockResolvedValue({}),
  }),
}));

jest.mock("@/lib/use-story-completion", () => ({
  useStoryCompletion: () => ({
    checkAndNotifyCompletion: jest.fn().mockResolvedValue({}),
  }),
}));

const QUESTIONS = [1, 2, 3, 4, 5].map((n) => ({
  id: `q${n}`,
  question: `Question text number ${n}?`,
  options: [`Q${n} first`, `Q${n} second`, `Q${n} third`, `Q${n} fourth`],
  textual_evidence: `Evidence ${n}.`,
}));

/**
 * Builds the GET payload for the article MCQ route.
 * @param progress The five progress marks.
 * @returns A payload with five questions and the given progress.
 */
function mcqPayload(progress: AnswerStatus[]) {
  return { results: QUESTIONS, progress, total: 5, state: QuestionState.INCOMPLETE };
}

/**
 * Mocks the network for the card: a GET serves the payload and a POST serves the answer.
 * @param progress The progress the GET returns.
 * @param correctAnswer The `correctAnswer` the POST returns.
 */
function mockNetwork(progress: AnswerStatus[], correctAnswer: string) {
  (globalThis.fetch as jest.Mock) = jest.fn((url: string, init?: RequestInit) => {
    if (init?.method === "POST" && /\/mcq\/[^/?]+$/.test(String(url))) {
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            correct: correctAnswer === "Q1 first",
            correctAnswer,
            xpEarned: 0,
            duplicate: false,
          }),
      });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve(mcqPayload(progress)) });
  });
}

/** Renders the article card. */
function renderCard() {
  render(
    <MCQuestionCard
      userId="user-1"
      articleId="article-1"
      articleTitle="The River"
      articleLevel={3}
      page="article"
    />,
  );
}

/** Starts the quiz and answers question 1 with its first option. */
async function startAndAnswerFirstOption() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "startButton" }));
  await user.click(await screen.findByRole("button", { name: /1\. Q1 first/ }));
  return user;
}

/**
 * Waits until the POST resolved and the card showed a result panel.
 * @returns Nothing; the call returns once the "Your Answer" panel is on screen.
 */
async function waitForResultPanel() {
  await screen.findByText(/Your Answer:/);
  await waitFor(() =>
    expect(
      (globalThis.fetch as jest.Mock).mock.calls.some((call) => call[1]?.method === "POST"),
    ).toBe(true),
  );
}

const UNANSWERED_ALL = Array(5).fill(AnswerStatus.UNANSWERED) as AnswerStatus[];

describe("MCQ card keeps the answered question until next (P4.8c)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ["wrong", "Q1 fourth", /Correct Answer: Q1 fourth/, /Your Answer: Q1 first/],
    ["right", "Q1 first", /Correct Answer: Q1 first/, /Your Answer: Q1 first/],
  ])(
    "stays on question 1 with its own result after a %s answer",
    async (_label, correctAnswer, correctPanel, answerPanel) => {
      mockNetwork(UNANSWERED_ALL, correctAnswer);
      renderCard();
      await startAndAnswerFirstOption();
      await waitForResultPanel();

      expect(screen.getByText("questionHeading:1/5")).toBeInTheDocument();
      expect(screen.getByText(/Question text number 1\?/)).toBeInTheDocument();
      expect(screen.queryByText(/Question text number 2\?/)).not.toBeInTheDocument();
      expect(screen.getByText(correctPanel)).toBeInTheDocument();
      expect(screen.getByText(answerPanel)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Q1 first/ })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Q2 first/ })).not.toBeInTheDocument();
    },
  );

  it("marks the chosen and the correct option of question 1 after a wrong answer", async () => {
    mockNetwork(UNANSWERED_ALL, "Q1 fourth");
    renderCard();
    await startAndAnswerFirstOption();
    await waitForResultPanel();

    expect(screen.getByRole("button", { name: /1\. Q1 first/ }).className).toContain("bg-red-500");
    expect(screen.getByRole("button", { name: /4\. Q1 fourth/ }).className).toContain("bg-green-500");
  });

  it("shows question 2 clean after next, with no selection or correct answer from question 1", async () => {
    mockNetwork(UNANSWERED_ALL, "Q1 fourth");
    renderCard();
    const user = await startAndAnswerFirstOption();
    await waitForResultPanel();

    expect(screen.getByText("questionHeading:1/5")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "nextQuestionButton" }));

    expect(await screen.findByText("questionHeading:2/5")).toBeInTheDocument();
    expect(screen.getByText(/Question text number 2\?/)).toBeInTheDocument();
    expect(screen.queryByText(/Correct Answer:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Your Answer:/)).not.toBeInTheDocument();
    for (const option of screen.getAllByRole("button", { name: /^\d\. Q2 / })) {
      expect(option).toBeEnabled();
      expect(option.className).not.toContain("bg-red-500");
      expect(option.className).not.toContain("bg-green-500");
    }
  });

  it("opens at the first unanswered question when the server holds saved progress", async () => {
    mockNetwork(
      [AnswerStatus.CORRECT, AnswerStatus.INCORRECT, AnswerStatus.UNANSWERED, AnswerStatus.UNANSWERED, AnswerStatus.UNANSWERED],
      "Q3 first",
    );
    renderCard();

    expect(await screen.findByText("questionHeading:3/5")).toBeInTheDocument();
    expect(screen.getByText(/Question text number 3\?/)).toBeInTheDocument();
    expect(screen.queryByText(/Correct Answer:/)).not.toBeInTheDocument();
    for (const option of screen.getAllByRole("button", { name: /^\d\. Q3 / })) {
      expect(option).toBeEnabled();
    }
  });
});
