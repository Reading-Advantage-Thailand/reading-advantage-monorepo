// @vitest-environment jsdom
/**
 * The study session holds the due cards only, so it can be smaller than the deck
 * minimum of 5 cards. It opens and ends with one card, and with no due card the
 * page says so.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithMessages } from "@/components/__tests__/helpers/render-with-messages";

const mocks = vi.hoisted(() => ({
  getDeckCards: vi.fn(),
  reviewCard: vi.fn(),
  refresh: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/actions/flashcard", () => ({ getDeckCards: mocks.getDeckCards, reviewCard: mocks.reviewCard }));
vi.mock("@reading-advantage/auth-client", () => ({ useAuth: () => ({ user: { id: "user-1" }, refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }) }));

import { SingleDeckViewInline } from "../deck-view";

const deck = {
  id: "deck-1",
  name: "Words",
  type: "VOCABULARY" as const,
  totalCards: 6,
  dueCards: 1,
  newCards: 0,
  learningCards: 5,
  reviewCards: 1,
  createdAt: "2026-12-01",
  updatedAt: "2026-12-02",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.reviewCard.mockResolvedValue({ success: true });
});

afterEach(cleanup);

describe("study session smaller than the deck", () => {
  it("opens and ends with one due card", async () => {
    mocks.getDeckCards.mockResolvedValue({ success: true, cards: [{ id: "card-1", word: "apple", definition: { en: "a fruit" } }] });
    renderWithMessages(<SingleDeckViewInline deck={deck} />, { locale: "en" });

    fireEvent.click(screen.getByRole("button", { name: /Start Studying/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Show Answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Good" }));

    await screen.findByText(/Study Session Complete!/);
    expect(mocks.reviewCard).toHaveBeenCalledTimes(1);
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it("says that no card is due when the session is empty", async () => {
    mocks.getDeckCards.mockResolvedValue({ success: true, cards: [] });
    renderWithMessages(<SingleDeckViewInline deck={deck} />, { locale: "en" });

    fireEvent.click(screen.getByRole("button", { name: /Start Studying/i }));

    await waitFor(() => expect(mocks.toast.info).toHaveBeenCalledWith("No cards are due for review right now! ⏰"));
    expect(screen.queryByRole("button", { name: "Show Answer" })).not.toBeInTheDocument();
  });
});
