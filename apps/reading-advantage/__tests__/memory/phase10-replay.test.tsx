/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => <img {...props} />,
}));
jest.mock("@/components/games/game/StartScreen", () => ({
  StartScreen: ({ onStart }: { onStart: (difficulty: "normal") => void }) => (
    <button onClick={() => onStart("normal")}>Start round</button>
  ),
}));
jest.mock("@/components/games/game/GameEngine", () => ({
  GameEngine: () => {
    const { useGameStore } = jest.requireActual("@/store/useGameStore");
    return (
      <button
        onClick={() => {
          useGameStore.getState().increaseScore(10);
          useGameStore.getState().endGame();
        }}
      >
        Finish round
      </button>
    );
  },
}));

import Phase10VocabularyMatching from "@/components/lesson/phases/phase10-vocabulary-matching";
import { useGameStore } from "@/store/useGameStore";

const WORDS = ["harbor", "lantern", "meadow", "whisper", "journey"];

/**
 * Lists the completion requests the phase sent.
 * @returns The parsed body of each POST request.
 */
function submissions() {
  return (global.fetch as jest.Mock).mock.calls
    .filter(([, init]) => init?.method === "POST")
    .map(([, init]) => JSON.parse(init.body));
}

beforeEach(() => {
  global.fetch = jest.fn(async (input: RequestInfo | URL) => ({
    ok: true,
    json: async () =>
      String(input).includes("/wordlist/")
        ? { word: WORDS.map((vocabulary) => ({ word: { vocabulary, definition: { en: vocabulary } } })) }
        : { activityLogs: [], xpEarned: 5 },
  })) as unknown as typeof fetch;
});

describe.each([
  ["Play Again", () => screen.getByRole("button", { name: "phase10.playAgain" })],
  ["the game card", () => screen.getByRole("heading", { name: "Magic Defense", level: 3 })],
])("Magic Defense replay from %s", (_name, replayControl) => {
  it("starts a new round and submits each round once", async () => {
    render(<Phase10VocabularyMatching userId="user-1" articleId="article-1" onCompleteChange={() => undefined} />);
    fireEvent.click(await screen.findByRole("heading", { name: "Magic Defense", level: 3 }));
    fireEvent.click(await screen.findByRole("button", { name: "Start round" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish round" }));
    await screen.findByRole("button", { name: "phase10.playAgain" });
    expect(submissions()).toHaveLength(1);

    fireEvent.click(replayControl());

    fireEvent.click(await screen.findByRole("button", { name: "Start round" }));
    expect(submissions()).toHaveLength(1);
    expect(useGameStore.getState().vocabulary).toHaveLength(WORDS.length);

    fireEvent.click(screen.getByRole("button", { name: "Finish round" }));
    await screen.findByRole("button", { name: "phase10.playAgain" });
    expect(submissions().map((body) => body.details.score)).toEqual([10, 10]);
  });
});
