// @vitest-environment jsdom
/**
 * Adversarial rows for the resend-only-unsaved repair (b48e59d47): each rating
 * must arrive at the server exactly once, whatever fails and however often.
 * The present rows (flashcard-game-retry-saves.test.tsx) cover one failure of
 * the middle card, one of the last card and two of the middle card, but they
 * clear the mock between the tries and never count the arrivals. These rows
 * count them:
 *
 * - the first card fails twice, then succeeds;
 * - the last card fails twice, then succeeds;
 * - all three cards fail twice, then succeed;
 * - a one-card session fails once, then succeeds;
 * - a double click on the retry sends one attempt, not two;
 * - `Study again` after a failure sends the new round as new ratings.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { reviewCardMock, authRefreshMock, toastMock } = vi.hoisted(() => ({
  reviewCardMock: vi.fn(),
  authRefreshMock: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key}:${values.count}`,
  useLocale: () => "en",
}));
vi.mock("@reading-advantage/auth-client", () => ({
  useAuth: () => ({ user: { id: "user-1" }, refresh: authRefreshMock }),
}));
vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/actions/flashcard", () => ({ reviewCard: reviewCardMock }));

import { FlashcardGameInline } from "../flashcard-game";

const deck = { id: "deck-1", name: "Deck", type: "SENTENCE" as const };
const threeCards = [
  { id: "card-1", sentence: "One." },
  { id: "card-2", sentence: "Two." },
  { id: "card-3", sentence: "Three." },
];
const oneCard = [{ id: "card-1", sentence: "One." }];

/** Every card id whose save succeeded, in arrival order. */
let arrivals: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  authRefreshMock.mockResolvedValue(undefined);
  arrivals = [];
});

afterEach(() => {
  cleanup();
});

/**
 * Makes the named cards fail the given number of times, then succeed. Each
 * successful save records its arrival.
 * @param failures Card id to number of failures.
 */
function mockSaves(failures: Record<string, number>): void {
  const left = { ...failures };
  reviewCardMock.mockImplementation(async (cardId: string) => {
    if ((left[cardId] ?? 0) > 0) {
      left[cardId]! -= 1;
      return { success: false };
    }
    arrivals.push(cardId);
    return { success: true };
  });
}

function renderGame(cards: typeof threeCards): void {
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

/** Every card id the server was called with, in call order. */
function callsOf(): string[] {
  return reviewCardMock.mock.calls.map(([cardId]) => cardId as string);
}

/** The number of successful saves of one card. */
function successesOf(cardId: string): number {
  return arrivals.filter((id) => id === cardId).length;
}

/** Each of the three cards saved exactly once, in any order. */
function expectEachArrivedOnce(): void {
  expect(arrivals.slice().sort()).toEqual(["card-1", "card-2", "card-3"]);
}

describe("inline flashcard game: every rating arrives exactly once", () => {
  it("the first card fails twice, then succeeds; the other two arrive once", async () => {
    mockSaves({ "card-1": 2 });
    renderGame(threeCards);
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));

    // Two clicks on the retry, one failure each, then the success.
    fireEvent.click(screen.getByRole("button", { name: "good" }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callsOf()).toEqual([
      "card-1", "card-2", "card-3",
      "card-1",
      "card-1",
    ]);
    expectEachArrivedOnce();
    expect(successesOf("card-1")).toBe(1);
    expect(successesOf("card-2")).toBe(1);
    expect(successesOf("card-3")).toBe(1);
  }, 30_000);

  it("the last card fails twice, then succeeds; the other two arrive once", async () => {
    mockSaves({ "card-3": 2 });
    renderGame(threeCards);
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "good" }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callsOf()).toEqual([
      "card-1", "card-2", "card-3",
      "card-3",
      "card-3",
    ]);
    expectEachArrivedOnce();
  }, 30_000);

  it("all three cards fail twice, then succeed; each arrives exactly once", async () => {
    mockSaves({ "card-1": 2, "card-2": 2, "card-3": 2 });
    renderGame(threeCards);
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "good" }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callsOf()).toEqual([
      "card-1", "card-2", "card-3",
      "card-1", "card-2", "card-3",
      "card-1", "card-2", "card-3",
    ]);
    expectEachArrivedOnce();
  }, 30_000);

  it("a one-card session fails once, then succeeds; the rating arrives exactly once", async () => {
    mockSaves({ "card-1": 1 });
    renderGame(oneCard);
    rate("good");
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "good" }));

    await screen.findByText(/studySessionComplete/);
    expect(callsOf()).toEqual(["card-1", "card-1"]);
    expect(arrivals).toEqual(["card-1"]);
    expect(screen.getByText("youCompleted:1")).toBeInTheDocument();
  }, 30_000);

  it("a double click on the retry sends one attempt, not two", async () => {
    mockSaves({ "card-2": 1 });
    renderGame(threeCards);
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));
    expect(callsOf()).toHaveLength(3);

    // Two synchronous clicks before the second attempt can finish.
    const retry = screen.getByRole("button", { name: "good" });
    fireEvent.click(retry);
    fireEvent.click(retry);

    await screen.findByText(/studySessionComplete/);
    // Only one further attempt: the second click changed nothing.
    expect(callsOf()).toEqual(["card-1", "card-2", "card-3", "card-2"]);
    expectEachArrivedOnce();
  }, 30_000);

  it("Study again after a failure sends every rating of the new round as new", async () => {
    mockSaves({ "card-2": 1 });
    renderGame(threeCards);
    rateAll();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "good" }));
    await screen.findByText(/studySessionComplete/);
    expectEachArrivedOnce();

    // The new round starts clean: every card is sent again, even card-2 whose
    // rating arrived in the first round.
    fireEvent.click(screen.getByRole("button", { name: "studyAgain" }));
    rateAll();
    await screen.findByText(/studySessionComplete/);

    expect(callsOf()).toEqual([
      "card-1", "card-2", "card-3",
      "card-2",
      "card-1", "card-2", "card-3",
    ]);
    expect(successesOf("card-1")).toBe(2);
    expect(successesOf("card-2")).toBe(2);
    expect(successesOf("card-3")).toBe(2);
  }, 30_000);
});
