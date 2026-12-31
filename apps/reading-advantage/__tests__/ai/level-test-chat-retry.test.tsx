import { act, fireEvent, render, screen } from "@testing-library/react";
import LevelTestChat from "@/components/level-test-chat";

jest.mock("@/locales/client", () => ({
  useScopedI18n: (scope: string) => (key: string) => `${scope}.${key}`,
  useCurrentLocale: () => "en",
}));
jest.mock("@/components/ui/use-toast", () => ({ toast: jest.fn() }));

const INIT_ERROR = "components.levelTestChat.toast.initError";
const SEND_ERROR = "components.levelTestChat.toast.sendError";
const SKIP_ERROR = "components.levelTestChat.toast.skipError";
const RETRY = "components.widgetShell.tryAgain";

const fetchMock = jest.fn();

const reply = (text: string) => ({ ok: true, json: async () => ({ text }) });
const failed = { ok: false, json: async () => ({}) };

const sentBody = (call: number) =>
  JSON.parse(fetchMock.mock.calls[call][1].body);

const bubbles = () =>
  Array.from(document.querySelectorAll("p.whitespace-pre-wrap")).map(
    (node) => node.textContent,
  );

const retry = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: RETRY }));
  });

async function renderChat() {
  await act(async () => {
    render(<LevelTestChat destination="/student/read" />);
  });
}

async function send(text: string) {
  const input = screen.getByPlaceholderText(
    "components.levelTestChat.inputPlaceholder",
  );
  fireEvent.change(input, { target: { value: text } });
  await act(async () => {
    fireEvent.keyDown(input, { key: "Enter" });
  });
}

describe("level test chat retry", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    Element.prototype.scrollIntoView = jest.fn();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([
    ["a failed call", failed],
    ["an empty reply", reply("  ")],
  ])("offers a retry of the first question after %s", async (_name, first) => {
    fetchMock.mockResolvedValueOnce(first).mockResolvedValueOnce(reply("Hello"));

    await renderChat();

    expect(screen.getByRole("alert")).toHaveTextContent(INIT_ERROR);
    expect(bubbles()).toEqual([]);

    await retry();

    expect(sentBody(1)).toEqual(sentBody(0));
    expect(bubbles()).toEqual(["Hello"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["a failed call", failed],
    ["an empty reply", reply("")],
  ])("sends the same message again after %s", async (_name, second) => {
    fetchMock
      .mockResolvedValueOnce(reply("Hello"))
      .mockResolvedValueOnce(second)
      .mockResolvedValueOnce(reply("Next question"));

    await renderChat();
    await send("I am ready");

    expect(screen.getByRole("alert")).toHaveTextContent(SEND_ERROR);
    expect(bubbles()).toEqual(["Hello", "I am ready"]);

    await retry();

    expect(sentBody(2)).toEqual(sentBody(1));
    expect(bubbles()).toEqual(["Hello", "I am ready", "Next question"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends the same skip again without adding a skip", async () => {
    jest.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(reply("Hello"))
      .mockResolvedValueOnce(failed)
      .mockResolvedValueOnce(reply("Easier question"));

    await renderChat();
    act(() => {
      jest.advanceTimersByTime(15000);
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "components.levelTestChat.skipButton",
        }),
      );
    });

    expect(screen.getByRole("alert")).toHaveTextContent(SKIP_ERROR);

    await retry();

    expect(sentBody(2)).toEqual(sentBody(1));
    expect(sentBody(2).skipCount).toBe(1);
    expect(bubbles()).toEqual([
      "Hello",
      "components.levelTestChat.skippedMessage",
      "Easier question",
    ]);
  });
});
