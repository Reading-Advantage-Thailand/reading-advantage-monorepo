import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChibiIntro, ChibiLoadingLoop } from "../components/ChibiIntro";
import { hasSeenIntro, markIntroSeen, transition, type IntroState } from "../intro";

const events = ["mounted", "videoReady", "ended", "skip", "error", "stalled", "reducedMotion", "tick"] as const;
const rows = {
  idle: "loading idle idle skipped failed idle poster idle",
  loading: "loading playing finished skipped failed failed poster loading",
  playing: "playing playing finished skipped failed failed poster playing",
  poster: "poster poster poster skipped poster poster poster finished",
  finished: "finished ".repeat(8),
  skipped: "skipped ".repeat(8),
  failed: "failed ".repeat(8),
};
for (const [kind, row] of Object.entries(rows)) {
  it.each(events.map((event, i) => [event, row.split(" ")[i]] as const))(
    `${kind} + %s → %s`, (event, expected) => {
      expect(transition({ kind } as IntroState, event).kind).toBe(expected);
    },
  );
}

const props = {
  mp4: "/intro.mp4", webm: "/intro.webm", poster: "/poster.jpg", storageKey: "seen",
  label: "Intro", skipLabel: "Skip", soundOnLabel: "Enable", soundOffLabel: "Mute", onFinish: vi.fn(),
};
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms) && undefined);
let media: EventTarget & { matches: boolean };
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  props.onFinish.mockClear();
  media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  vi.stubGlobal("requestIdleCallback", undefined);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([localStorage, { getItem() { throw Error(); }, setItem() { throw Error(); } }, null])(
  "handles storage %s", (storage) => {
    expect(hasSeenIntro(storage, "key")).toBe(false);
    markIntroSeen(storage, "key");
    expect(hasSeenIntro(storage, "key")).toBe(storage === localStorage);
  },
);
it("renders a poster and Skip before hydration", () => {
  const html = renderToString(<ChibiIntro {...props} />);
  expect(html).toContain(props.poster);
  expect(html).toContain("Skip");
  expect(html).not.toContain("<video");
});
it.each(["keyboard", "button"])("skips once by %s", (method) => {
  render(<ChibiIntro {...props} />);
  const skip = screen.getByText("Skip");
  expect(skip).toHaveFocus();
  expect(document.querySelector("video")).toBeNull();
  if (method === "keyboard") fireEvent.keyDown(document, { key: "Escape" });
  else fireEvent.click(skip);
  advance(7000);
  expect(props.onFinish).toHaveBeenCalledTimes(1);
  expect(hasSeenIntro(localStorage, "seen")).toBe(true);
});
it("uses the poster for 2.5 seconds with reduced motion", () => {
  media.matches = true;
  render(<ChibiIntro {...props} />);
  advance(2499);
  expect(document.querySelector("video")).toBeNull();
  expect(props.onFinish).not.toHaveBeenCalled();
  advance(1);
  expect(props.onFinish).toHaveBeenCalledTimes(1);
});
it("keeps the poster through the first frame before scheduling idle playback", () => {
  const idle = vi.fn();
  vi.stubGlobal("requestIdleCallback", idle);
  vi.stubGlobal("cancelIdleCallback", vi.fn());
  const { unmount } = render(<ChibiIntro {...props} />);
  advance(16);
  expect(idle).not.toHaveBeenCalled();
  expect(document.querySelector("video")).toBeNull();
  advance(16);
  expect(idle).toHaveBeenCalledTimes(1);
  unmount();
  expect(window.cancelIdleCallback).toHaveBeenCalledTimes(1);
});
it("starts muted, changes sound on click and resets the stall timer", () => {
  render(<ChibiIntro {...props} />);
  advance(33);
  const video = document.querySelector("video")!;
  expect(video.muted).toBe(true);
  fireEvent.click(screen.getByText("Enable"));
  expect(video.muted).toBe(false);
  advance(5000);
  fireEvent.timeUpdate(video);
  advance(5999);
  expect(props.onFinish).not.toHaveBeenCalled();
  advance(1);
  expect(props.onFinish).toHaveBeenCalledTimes(1);
});
it("finishes when playback fails", async () => {
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(Error());
  render(<ChibiIntro {...props} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(33); });
  expect(props.onFinish).toHaveBeenCalledTimes(1);
});
it("stops the muted loop when the preference changes", () => {
  render(<ChibiLoadingLoop {...props} />);
  advance(33);
  expect(document.querySelector("video")).toMatchObject({ loop: true, muted: true });
  media.matches = true;
  act(() => { media.dispatchEvent(new Event("change")); });
  expect(document.querySelector("video")).toBeNull();
});
