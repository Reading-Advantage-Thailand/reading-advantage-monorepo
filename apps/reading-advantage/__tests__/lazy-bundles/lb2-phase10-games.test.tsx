/**
 * LB-2 render contract. The game modules are controlled stubs; `next/dynamic` is real.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
}));
jest.mock("@/store/useGameStore", () => ({
  useGameStore: (selector: (state: { setVocabulary: jest.Mock; quitGame: jest.Mock }) => unknown) =>
    selector({ setVocabulary: jest.fn(), quitGame: jest.fn() }),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => <img {...props} />,
}));

jest.mock("@/components/games/vocabulary/wizard-vs-zombie/WizardZombieGame", () => ({
  WizardZombieGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => (
    <button data-testid="wizard-zombie-stub" onClick={() => onComplete({ score: 10, accuracy: 1, correctAnswers: 2, totalAttempts: 2 })}>
      Complete game
    </button>
  ),
}));
jest.mock("@/components/games/vocabulary/rune-match/RuneMatchGame", () => ({
  RuneMatchGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => (
    <button data-testid="rune-match-stub" onClick={() => onComplete({ score: 10, accuracy: 1, correctAnswers: 2, totalAttempts: 2 })}>
      Complete game
    </button>
  ),
}));
jest.mock("@/components/games/vocabulary/dragon-flight/DragonFlightGame", () => ({
  DragonFlightGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => (
    <button data-testid="dragon-flight-stub" onClick={() => onComplete({ score: 10, accuracy: 1, correctAnswers: 2, totalAttempts: 2 })}>
      Complete game
    </button>
  ),
}));
jest.mock("@/components/games/game/GameContainer", () => ({
  GameContainer: ({ onComplete }: { onComplete: (result: unknown) => void }) => (
    <button data-testid="magic-defense-stub" onClick={() => onComplete({ score: 10, accuracy: 1, correctAnswers: 2, totalAttempts: 2 })}>
      Complete game
    </button>
  ),
}));

const WORDS = ["harbor", "lantern", "meadow", "whisper", "journey"];
const GAME_CASES = [
  { title: "Wizard vs Zombie", testId: "wizard-zombie-stub" },
  { title: "Rune Match", testId: "rune-match-stub" },
  { title: "Dragon Flight", testId: "dragon-flight-stub" },
  { title: "Magic Defense", testId: "magic-defense-stub" },
];

type PhaseComponent = ComponentType<{
  userId: string;
  articleId: string;
  onCompleteChange: (complete: boolean) => void;
}>;

/**
 * Builds the fetch responses required by the phase-10 data flow.
 * @returns The fetch mock.
 */
function makeFetch(): jest.Mock {
  return jest
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        word: WORDS.map((vocabulary) => ({
          word: { vocabulary, definition: { en: `Definition of ${vocabulary}` } },
        })),
      }),
    })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ activityLogs: [] }) })
    .mockResolvedValue({ ok: true, json: async () => ({ xpEarned: 5 }) });
}

describe("phase-10 games with real next/dynamic", () => {
  let Phase10: PhaseComponent;
  let loadError: unknown = null;

  beforeAll(async () => {
    try {
      const modulePath = "@/components/lesson/phases/phase10-vocabulary-matching";
      Phase10 = (await import(modulePath)).default as PhaseComponent;
    } catch (error) {
      loadError = error;
    }
  });

  beforeEach(() => {
    global.fetch = makeFetch() as typeof fetch;
  });

  it.each(GAME_CASES)(
    "$title shows its loading fallback first, then only its own stub and saves completion",
    async ({ title, testId }) => {
      if (loadError) throw loadError;
      expect(GAME_CASES).toHaveLength(4);
      const onCompleteChange = jest.fn();
      render(
        <div data-testid="lesson-phase-area">
          <Phase10 userId="student-1" articleId="article-1" onCompleteChange={onCompleteChange} />
        </div>,
      );

      await waitFor(() => expect(screen.getByRole("heading", { name: title, level: 3 })).toBeInTheDocument());
      fireEvent.click(screen.getByRole("heading", { name: title, level: 3 }));

      const loading = screen.getByTestId("game-loading");
      expect(loading).toHaveClass("bg-slate-950");
      expect(loading.querySelector(".animate-spin")).toBeInTheDocument();
      const game = await screen.findByTestId(testId);
      expect(screen.queryByTestId("game-loading")).not.toBeInTheDocument();
      expect(screen.getAllByTestId(/wizard-zombie-stub|rune-match-stub|dragon-flight-stub|magic-defense-stub/)).toEqual([game]);

      fireEvent.click(game);
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          "/api/v1/users/student-1/activitylog",
          expect.objectContaining({
            method: "POST",
            body: expect.stringContaining('"activityType":"vocabulary_matching"'),
          }),
        );
      });
      expect(onCompleteChange).toHaveBeenCalledWith(true);
    },
  );
});
