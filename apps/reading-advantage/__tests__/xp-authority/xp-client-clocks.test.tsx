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
import LessonOrderWords from "@/components/lesson/lesson-order-word";
import LessonClozeTest from "@/components/lesson/lesson-cloze-test";

const fetchMock = jest.fn();
let lessonSentences: Array<Record<string, unknown>> = [];
let deckPayload: unknown = { clozeTests: [] };

function apiSentence(text: string) {
  return {
    sentence: text,
    translation: { th: "x" },
    timepoint: 0,
    endTimepoint: 1,
    audioUrl: "",
    articleId: "a1",
  };
}

function installFetch() {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string, init?: { method?: string }) => {
    const u = String(url);
    if (u.includes("sentences-for-cloze")) {
      return { ok: true, status: 200, json: async () => deckPayload };
    }
    if (u.includes("/api/v1/users/sentences/")) {
      return { ok: true, status: 200, json: async () => ({ sentences: lessonSentences }) };
    }
    if (u.includes("activitylog") && (init?.method ?? "GET").toUpperCase() === "GET") {
      return { ok: true, status: 200, json: async () => ({ activityLogs: [] }) };
    }
    return { ok: true, status: 200, json: async () => ({ xpEarned: 5 }) };
  });
  global.fetch = fetchMock as unknown as typeof fetch;
}

function lastActivityBody() {
  const saves = fetchMock.mock.calls.filter(
    ([url, init]) =>
      String(url).includes("/activitylog") &&
      (init?.method ?? "GET").toUpperCase() === "POST",
  );
  expect(saves.length).toBeGreaterThan(0);
  const init = saves[saves.length - 1][1] as { body: string };
  return JSON.parse(init.body as string) as {
    details?: { timeTaken?: number; score?: number; totalSentences?: number };
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Math, "random").mockReturnValue(0);
  lessonSentences = [];
  deckPayload = { clozeTests: [] };
  installFetch();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe("D6 client clocks", () => {
  test("order-sentences shows 00:01 after one elapsed second", async () => {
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
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start Game" }));
    await advance(1000);
    expect(screen.queryByText("00:01")).not.toBeNull();
  });

  test("order-words shows 00:01 after one elapsed second", async () => {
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
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Start Game/ }));
    await advance(1000);
    expect(screen.queryByText("00:01")).not.toBeNull();
  });

  test("cloze shows 00:01 after one elapsed second", async () => {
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
      ],
    };
    render(<ClozeTestGame deckId="deck-1" />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /Start.*Game/ }));
    await advance(1000);
    expect(screen.queryByText("00:01")).not.toBeNull();
  });

  test("lesson order-words shows 00:01 after one elapsed second", async () => {
    lessonSentences = [apiSentence("The cat sat")];
    render(
      <LessonOrderWords userId="u1" articleId="a1" onCompleteChange={() => {}} />,
    );
    await act(async () => {});
    await advance(1000);
    expect(screen.queryByText("00:01")).not.toBeNull();
  });

  test("lesson cloze shows 00:01 after one elapsed second", async () => {
    lessonSentences = [apiSentence("Penguin the a hi")];
    render(
      <LessonClozeTest userId="u1" articleId="a1" onCompleteChange={() => {}} />,
    );
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /Start Practice/ }));
    await advance(1000);
    expect(screen.queryByText("00:01")).not.toBeNull();
  });

  test("lesson order-words saves timeTaken in milliseconds", async () => {
    lessonSentences = [apiSentence("The cat sat"), apiSentence("Dogs run fast")];
    render(
      <LessonOrderWords userId="u1" articleId="a1" onCompleteChange={() => {}} />,
    );
    await act(async () => {});
    await advance(5000);
    for (const word of ["sat", "cat", "The"]) {
      fireEvent.click(screen.getByText(word));
    }
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Next Sentence" }));
    for (const word of ["Dogs", "run", "fast"]) {
      fireEvent.click(screen.getByText(word));
    }
    fireEvent.click(screen.getByRole("button", { name: "Finish Practice" }));
    await act(async () => {});
    expect(lastActivityBody().details?.timeTaken).toBe(5000);
  });

  test("lesson cloze saves timeTaken in milliseconds", async () => {
    lessonSentences = [apiSentence("Zebra the giraffe a")];
    render(
      <LessonClozeTest userId="u1" articleId="a1" onCompleteChange={() => {}} />,
    );
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /Start Practice/ }));
    await advance(5000);
    const triggers = screen.getAllByRole("combobox");
    expect(triggers.length).toBe(2);
    fireEvent.click(triggers[0]);
    fireEvent.click(await screen.findByRole("option", { name: "Zebra" }));
    fireEvent.click(triggers[1]);
    fireEvent.click(await screen.findByRole("option", { name: "giraffe" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish Practice" }));
    await act(async () => {});
    expect(lastActivityBody().details?.timeTaken).toBe(5000);
  });
});
