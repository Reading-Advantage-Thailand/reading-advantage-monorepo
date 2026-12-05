/**
 * @jest-environment jsdom
 */
import { act, fireEvent, render, screen } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("next-intl", () => {
  const translate = (key: string) => key;
  return { useTranslations: () => translate, useLocale: () => "en" };
});

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
  usePathname: () => "/en/student/read",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("@/components/header", () => ({
  Header: () => null,
}));

jest.mock("@/components/ui/use-toast", () => ({
  toast: jest.fn(),
  useToast: () => ({ toast: jest.fn(), dismiss: jest.fn(), toasts: [] }),
}));

import { OrderSentenceGame } from "@/components/practic/order-sentences-game";
import { OrderWordGame } from "@/components/practic/order-words-game";
import { ClozeTestGame } from "@/components/practic/cloze-test-game";

const fetchMock = jest.fn();
let deckPayload: unknown = { clozeTests: [] };

function installFetch() {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    if (String(url).includes("sentences-for-cloze")) {
      return { ok: true, status: 200, json: async () => deckPayload };
    }
    return { ok: true, status: 200, json: async () => ({ xpEarned: 5 }) };
  });
  global.fetch = fetchMock as unknown as typeof fetch;
}

function lastSavePayload() {
  const saves = fetchMock.mock.calls.filter(([url]) =>
    String(url).includes("/api/v1/flashcard/"),
  );
  expect(saves.length).toBeGreaterThan(0);
  const init = saves[saves.length - 1][1] as { body: string };
  return JSON.parse(init.body as string) as {
    results: Array<{ sentenceId: string; correct: boolean }>;
    totalQuestions: number;
    timeTaken: number;
    difficulty: string;
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Math, "random").mockReturnValue(0);
  installFetch();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("C9 game clients", () => {
  test("order-sentences sends the final snapshot with the skipped answer in milliseconds", async () => {
    render(
      <OrderSentenceGame
        sentences={[
          {
            id: "g1",
            articleId: "a1",
            articleTitle: "One",
            flashcardSentence: "Only.",
            correctOrder: ["Only."],
            sentences: [{ id: "s1a", text: "Only." }],
            difficulty: "medium",
            startIndex: 0,
            flashcardIndex: 0,
          },
          {
            id: "g2",
            articleId: "a1",
            articleTitle: "Two",
            flashcardSentence: "First. Second.",
            correctOrder: ["First.", "Second."],
            sentences: [
              { id: "s2a", text: "First." },
              { id: "s2b", text: "Second." },
            ],
            difficulty: "medium",
            startIndex: 0,
            flashcardIndex: 0,
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start Game" }));
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    // First group: correct. Second group: checked while shuffled, so wrong.
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Next Sentence" }));
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));
    // The learner idles on the completion screen; the payload must carry
    // the final timer, not the value captured at the last check.
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    fireEvent.click(screen.getByRole("button", { name: "Finish Game" }));
    await act(async () => {});
    const body = lastSavePayload();
    expect(body.results).toEqual([
      { sentenceId: "g1", correct: true },
      { sentenceId: "g2", correct: false },
    ]);
    expect(body.totalQuestions).toBe(2);
    expect(body.timeTaken).toBe(10000);
  });

  test("order-words assigns correctness by actual answers with millisecond timers", async () => {
    render(
      <OrderWordGame
        sentences={[
          {
            id: "w1",
            articleId: "a1",
            articleTitle: "Words",
            sentence: "The cat sat",
            correctOrder: ["The", "cat", "sat"],
            words: [
              { id: "w1a", text: "The" },
              { id: "w1b", text: "cat" },
              { id: "w1c", text: "sat" },
            ],
            difficulty: "medium",
          },
          {
            id: "w2",
            articleId: "a1",
            articleTitle: "Words",
            sentence: "Dogs run fast",
            correctOrder: ["Dogs", "run", "fast"],
            words: [
              { id: "w2a", text: "Dogs" },
              { id: "w2b", text: "run" },
              { id: "w2c", text: "fast" },
            ],
            difficulty: "medium",
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Start Game/ }));
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    // First sentence: deliberately wrong order.
    for (const word of ["sat", "cat", "The"]) {
      fireEvent.click(screen.getByTitle(`Add "${word}" to sentence`));
    }
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Next Sentence" }));
    // Second sentence: correct order, auto-completes.
    for (const word of ["Dogs", "run", "fast"]) {
      fireEvent.click(screen.getByTitle(`Add "${word}" to sentence`));
    }
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    fireEvent.click(screen.getByRole("button", { name: "Finish Game" }));
    await act(async () => {});
    const body = lastSavePayload();
    expect(body.results).toEqual([
      { sentenceId: "w1", correct: false },
      { sentenceId: "w2", correct: true },
    ]);
    expect(body.totalQuestions).toBe(2);
    expect(body.timeTaken).toBe(10000);
  });

  test("cloze aggregates one review per sentence with millisecond timers", async () => {
    deckPayload = {
      clozeTests: [
        {
          id: "c1",
          articleId: "a1",
          articleTitle: "Cloze",
          sentence: "Zebra the giraffe a",
          words: [
            { word: "Zebra", start: 0, end: 5 },
            { word: "the", start: 6, end: 9 },
            { word: "giraffe", start: 10, end: 17 },
            { word: "a", start: 18, end: 19 },
          ],
          difficulty: "medium",
        },
        {
          id: "c2",
          articleId: "a1",
          articleTitle: "Cloze",
          sentence: "Penguin the a hi",
          words: [
            { word: "Penguin", start: 0, end: 7 },
            { word: "the", start: 8, end: 11 },
            { word: "a", start: 12, end: 13 },
            { word: "hi", start: 14, end: 16 },
          ],
          difficulty: "medium",
        },
      ],
    };
    render(<ClozeTestGame deckId="deck-1" />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /Start.*Game/ }));
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    const triggers = screen.getAllByRole("combobox");
    expect(triggers.length).toBe(2);
    fireEvent.click(triggers[0]);
    fireEvent.click(await screen.findByRole("option", { name: "Zebra" }));
    fireEvent.click(triggers[1]);
    fireEvent.click(await screen.findByRole("option", { name: "giraffe" }));
    fireEvent.click(screen.getByRole("button", { name: "Next Sentence" }));
    const second = screen.getAllByRole("combobox");
    expect(second.length).toBe(1);
    fireEvent.click(second[0]);
    fireEvent.click(await screen.findByRole("option", { name: "Penguin" }));
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    fireEvent.click(screen.getByRole("button", { name: "Finish Game" }));
    await act(async () => {});
    const body = lastSavePayload();
    expect(body.totalQuestions).toBe(2);
    expect(body.results.length).toBe(2);
    expect(new Set(body.results.map((row) => row.sentenceId)).size).toBe(2);
    expect(body.timeTaken).toBe(10000);
  });
});
