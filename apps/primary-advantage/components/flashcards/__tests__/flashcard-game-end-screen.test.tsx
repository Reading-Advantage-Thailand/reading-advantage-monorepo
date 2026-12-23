// @vitest-environment jsdom
/**
 * C and D (Review C, F1 and F2): the end screen of the study session shows no XP
 * number and no XP label, because the session pays none; and the remaining number
 * never goes below 0, in both places of the component, during the pending last save.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
const oneCard = [{ id: "card-1", sentence: "One." }];
const threeCards = [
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

function renderGame(cards: typeof oneCard): void {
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

describe("the end screen shows no XP", () => {
  it("after a one-card session", async () => {
    reviewCardMock.mockResolvedValue({ success: true });
    renderGame(oneCard);
    rate("good");

    await screen.findByText(/studySessionComplete/);
    expect(screen.queryByText("xpEarned")).toBeNull();
    expect(screen.queryByText(/^\+\d+$/)).toBeNull();
  }, 30_000);

  it("after a three-card session", async () => {
    reviewCardMock.mockResolvedValue({ success: true });
    renderGame(threeCards);
    rate("good");
    rate("good");
    rate("good");

    await screen.findByText(/studySessionComplete/);
    expect(screen.queryByText("xpEarned")).toBeNull();
    expect(screen.queryByText(/^\+\d+$/)).toBeNull();
  }, 30_000);
});

describe("the remaining number is never below 0", () => {
  /** Both places: the badge "N remaining" and the stats number over the "remaining" label. */
  function expectZeroRemainingInBothPlaces(): void {
    expect(screen.queryAllByText(/-\d/)).toHaveLength(0);
    expect(screen.getByText("0 remaining")).toBeInTheDocument();
    expect(screen.getAllByText("0")).toHaveLength(1);
  }

  it("during the pending last save of a one-card session", () => {
    reviewCardMock.mockReturnValue(new Promise(() => {}));
    renderGame(oneCard);
    rate("good");

    expectZeroRemainingInBothPlaces();
  }, 30_000);

  it("during the pending last save of a three-card session", () => {
    reviewCardMock.mockReturnValue(new Promise(() => {}));
    renderGame(threeCards);
    rate("good");
    rate("good");
    rate("good");

    expectZeroRemainingInBothPlaces();
  }, 30_000);
});
