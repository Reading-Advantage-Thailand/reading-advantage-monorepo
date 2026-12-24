// @vitest-environment jsdom
/** A second try of a failed save does not count the last card twice. */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { reviewCardMock, toastMock } = vi.hoisted(() => ({
  reviewCardMock: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key}:${values.count}`,
  useLocale: () => "en",
}));
vi.mock("@reading-advantage/auth-client", () => ({ useAuth: () => ({ user: { id: "user-1" }, refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/actions/flashcard", () => ({ reviewCard: reviewCardMock }));

import { FlashcardGameInline } from "../flashcard-game";

afterEach(cleanup);

/** Flips the current card and rates it Good. */
function rate(): void {
  fireEvent.click(screen.getByRole("button", { name: "flipCard" }));
  fireEvent.click(screen.getByRole("button", { name: "good" }));
}

describe("inline flashcard game: the count after a second try", () => {
  it("shows the number of cards, not one more", async () => {
    reviewCardMock.mockResolvedValueOnce({ success: false }).mockResolvedValue({ success: true });
    render(
      <FlashcardGameInline
        deck={{ id: "deck-1", name: "Deck", type: "SENTENCE" }}
        cards={[{ id: "card-1", sentence: "One." }, { id: "card-2", sentence: "Two." }]}
        onComplete={() => {}}
        onBack={() => {}}
      />,
    );
    rate();
    rate();
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "good" }));

    expect(await screen.findByText("youCompleted:2")).toBeInTheDocument();
  }, 30_000);
});
