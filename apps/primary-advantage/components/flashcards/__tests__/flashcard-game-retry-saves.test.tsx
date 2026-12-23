// @vitest-environment jsdom
/**
 * B (Review C, F3): after a failed save, the next try sends only the ratings that
 * the server has not confirmed; a rating that was confirmed is never sent twice.
 * The end screen comes when all are saved. `Study again` starts with an empty list
 * and sends its ratings as new ones.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Rating } from "ts-fsrs";

const { reviewCardMock, authRefreshMock, toastMock } = vi.hoisted(() => ({
  reviewCardMock: vi.fn(),
  authRefreshMock: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));
vi.mock("@reading-advantage/auth-client", () => ({
  useAuth: () => ({ user: { id: "user-1" }, refresh: authRefreshMock }),
}));
vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/actions/flashcard", () => ({ reviewCard: reviewCardMock }));

import { FlashcardGameInline } from "../flashcard-game";

const deck = { id: "deck-1", name: "Deck", type: "SENTENCE" as const };
const cards = [
  { id: "card-1", sentence: "One." },
  { id: "card-2", sentence: "Two." },
  { id: "card-3", sentence: "Three." },
];

beforeEach(() => {
  vi.clearAllMocks();
  authRefreshMock.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

function renderGame(): void {
  render(
    <FlashcardGameInline
      deck={deck}
      cards={cards}
      onComplete={() => {}}
      onBack={() => {}}
    />,
  );
}

/** Flips the current card and clicks one rating. */
function rate(label: string): void {
  fireEvent.click(screen.getByRole("button", { name: "flipCard" }));
  fireEvent.click(screen.getByRole("button", { name: label }));
}

/** Rates the three cards: Good, Hard, Easy. The last rating starts the save. */
function rateAll(): void {
  rate("good");
  rate("hard");
  rate("easy");
}

/** Makes the named card fail the given number of times, then succeed. */
function mockSaves(failures: Record<string, number>): void {
  const left = { ...failures };
  reviewCardMock.mockImplementation(async (cardId: string) => {
    if ((left[cardId] ?? 0) > 0) {
      left[cardId]! -= 1;
      return { success: false };
    }
    return { success: true };
  });
}

const callPairs = () =>
  reviewCardMock.mock.calls.map(([cardId, rating]) => [cardId, rating]);

describe("inline flashcard game: saves after a failure", () => {
  it("retries only the unsaved rating of the middle card", async () => {
    mockSaves({ "card-2": 1 });
    renderGame();
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());

    reviewCardMock.mockClear();
    // The child rates the last card again; it was already saved.
    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callPairs()).toEqual([["card-2", Rating.Hard]]);
  }, 30_000);

  it("retries the last card with the new rating when it was the failed one", async () => {
    mockSaves({ "card-3": 1 });
    renderGame();
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());

    reviewCardMock.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callPairs()).toEqual([["card-3", Rating.Good]]);
  }, 30_000);

  it("retries only the card whose save threw a network error", async () => {
    let thrown = false;
    reviewCardMock.mockImplementation(async (cardId: string) => {
      if (cardId === "card-2" && !thrown) {
        thrown = true;
        throw new Error("network");
      }
      return { success: true };
    });
    renderGame();
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());

    reviewCardMock.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callPairs()).toEqual([["card-2", Rating.Hard]]);
  }, 30_000);

  it("keeps retrying only the failed card after a second failure", async () => {
    mockSaves({ "card-2": 2 });
    renderGame();
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));

    reviewCardMock.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "good" }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(2));

    reviewCardMock.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callPairs()).toEqual([["card-2", Rating.Hard]]);
  }, 30_000);

  // Guard row: it passes today and must keep passing.
  it("Study again sends the ratings of the new round as new ones", async () => {
    reviewCardMock.mockResolvedValue({ success: true });
    renderGame();
    rateAll();
    await screen.findByText(/studySessionComplete/);
    expect(reviewCardMock.mock.calls).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "studyAgain" }));
    rateAll();
    await screen.findByText(/studySessionComplete/);

    expect(reviewCardMock.mock.calls.map(([cardId]) => cardId)).toEqual([
      "card-1",
      "card-2",
      "card-3",
      "card-1",
      "card-2",
      "card-3",
    ]);
  }, 30_000);
});
