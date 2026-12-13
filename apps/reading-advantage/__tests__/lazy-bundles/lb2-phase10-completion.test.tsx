import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Article } from "@/components/models/article-model";
import { resetDynamic, resolveAll } from "@/test-support/lazy-bundles/mock-next-dynamic";

jest.mock("next/dynamic", () => require("@/test-support/lazy-bundles/mock-next-dynamic"));
jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
}));
jest.mock("@/contexts/timer-context", () => ({
  useTimer: () => ({
    elapsedTime: 0,
    startTimer: jest.fn(),
    stopTimer: jest.fn(),
    setTimer: jest.fn(),
  }),
}));
jest.mock("@/store/useGameStore", () => ({
  useGameStore: (selector: (state: { setVocabulary: jest.Mock }) => unknown) =>
    selector({ setVocabulary: jest.fn() }),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => <img {...props} />,
}));

jest.mock("@/components/games/vocabulary/wizard-vs-zombie/WizardZombieGame", () => ({
  WizardZombieGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => (
    <button
      data-testid="phase10-complete-game"
      onClick={() => onComplete({ score: 10, accuracy: 1, correctAnswers: 2, totalAttempts: 2 })}
    >
      Complete phase 10 game
    </button>
  ),
}));
jest.mock("@/components/games/vocabulary/rune-match/RuneMatchGame", () => ({
  RuneMatchGame: () => <div data-testid="unused-rune-game" />,
}));
jest.mock("@/components/games/vocabulary/dragon-flight/DragonFlightGame", () => ({
  DragonFlightGame: () => <div data-testid="unused-dragon-game" />,
}));
jest.mock("@/components/games/game/GameContainer", () => ({
  GameContainer: () => <div data-testid="unused-magic-game" />,
}));

const article = {
  id: "article-1",
  title: "Completion test",
  ra_level: 1,
  cefr_level: "A1",
  type: "article",
  genre: "fiction",
  subgenre: "story",
} as Article;

describe("phase 10 completion through LessonProgressBar", () => {
  beforeEach(() => {
    resetDynamic();
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (!init?.method && url.includes("/api/v1/lesson/")) {
        return { ok: true, json: async () => ({ currentPhase: 10, elapsedTime: 0 }) };
      }
      if (url.includes("/api/v1/users/wordlist/")) {
        return {
          ok: true,
          json: async () => ({
            word: ["harbor", "lantern", "meadow", "whisper", "journey"].map((vocabulary) => ({
              word: { vocabulary, definition: { en: `Definition of ${vocabulary}` } },
            })),
          }),
        };
      }
      if (url.includes("/api/v1/users/user-1/activitylog?")) {
        return { ok: true, json: async () => ({ activityLogs: [] }) };
      }
      return { ok: true, json: async () => ({ xpEarned: 5 }) };
    }) as unknown as typeof fetch;
  });

  it("saves phase 10 completion after the real phase calls the bar callback", async () => {
    const Bar = (require("@/components/lesson/lesson-progress-bar") as {
      default: React.ComponentType<Record<string, unknown>>;
    }).default;
    render(
      <Bar
        phases={Array.from({ length: 14 }, (_, index) => `Phase ${index + 1}`)}
        article={article}
        articleId="article-1"
        userId="user-1"
      />,
    );

    await act(async () => resolveAll());
    await act(async () => resolveAll());
    const next = await screen.findByRole("button", { name: "nextPhase" });
    fireEvent.click(next);
    expect(global.fetch).not.toHaveBeenCalledWith(
      "/api/v1/lesson/user-1?articleId=article-1",
      expect.objectContaining({ method: "PUT" }),
    );
    fireEvent.click(await screen.findByRole("heading", { name: "Wizard vs Zombie", level: 3 }));
    fireEvent.click(await screen.findByTestId("phase10-complete-game"));
    fireEvent.click(next);
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/v1/lesson/user-1?articleId=article-1",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ phase: 10, status: 2, elapsedTime: 0 }),
        }),
      );
    });
  });
});
