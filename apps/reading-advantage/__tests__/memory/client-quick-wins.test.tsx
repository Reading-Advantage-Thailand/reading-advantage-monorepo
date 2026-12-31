/**
 * @jest-environment jsdom
 */
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
}));

import Phase3FirstReading from "@/components/lesson/phases/phase3-first-reading";
import Phase5DeepReading from "@/components/lesson/phases/phase5-deep-reading";
import Phase10VocabularyMatching from "@/components/lesson/phases/phase10-vocabulary-matching";
import { useSound } from "@/hooks/useSound";
import { useGameStore } from "@/store/useGameStore";
import type { Article } from "@/components/models/article-model";

const OriginalAudio = window.Audio;
let created: HTMLAudioElement[] = [];

beforeEach(() => {
  created = [];
  jest.spyOn(window, "Audio").mockImplementation((src?: string) => {
    const audio = new OriginalAudio(src);
    created.push(audio);
    return audio;
  });
  jest.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  jest.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function article(audioUrl: string): Article {
  return {
    id: "article-mem",
    title: "Title",
    passage: "First sentence.",
    audio_url: audioUrl,
    timepoints: [{ file: "a.mp3", index: 0, markName: "s1", sentences: "First sentence.", timeSeconds: 0 }],
    translatedPassage: null,
  } as unknown as Article;
}

const phases = [
  ["phase 3", Phase3FirstReading],
  ["phase 5", Phase5DeepReading],
] as const;

describe.each(phases)("%s article audio", (_name, Phase) => {
  function mount(audioUrl: string) {
    return render(
      <Phase article={article(audioUrl)} articleId="article-mem" userId="user-1" locale="en" onCompleteChange={() => undefined} />,
    );
  }

  it("releases the audio source on unmount", () => {
    const view = mount("https://example.com/audio.mp3");
    expect(created).toHaveLength(1);

    view.unmount();

    expect(created[0].getAttribute("src")).toBe("");
  });

  it.each(["https://example.com/audio.mp3", "article-mem.mp3"])("loads %s without a cache-buster", (audioUrl) => {
    mount(audioUrl);

    expect(created[0].getAttribute("src")).toContain(audioUrl);
    expect(created[0].getAttribute("src")).not.toContain("?v=");
  });
});

describe("useSound memory", () => {
  const originalAudioContext = window.AudioContext;
  let contexts: { close: jest.Mock }[] = [];

  class FakeAudioContext {
    currentTime = 0;
    destination = {};
    state = "running";
    close = jest.fn(async () => undefined);
    constructor() {
      contexts.push(this);
    }
    createOscillator() {
      return { connect: jest.fn(), frequency: { setValueAtTime: jest.fn() }, start: jest.fn(), stop: jest.fn() };
    }
    createGain() {
      return { connect: jest.fn(), gain: { setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() } };
    }
  }

  beforeEach(() => {
    contexts = [];
    Object.defineProperty(window, "AudioContext", { value: FakeAudioContext, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(window, "AudioContext", { value: originalAudioContext, configurable: true });
  });

  function fileFails() {
    jest.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new Error("file unavailable"));
  }

  it("closes its AudioContext on unmount and leaves other consumers open", async () => {
    fileFails();
    const first = renderHook(() => useSound());
    const second = renderHook(() => useSound());
    await act(async () => {
      first.result.current.playSound("success");
      second.result.current.playSound("success");
    });
    expect(contexts).toHaveLength(2);

    first.unmount();

    expect(contexts[0].close).toHaveBeenCalledTimes(1);
    expect(contexts[1].close).not.toHaveBeenCalled();
    second.unmount();
  });

  it("opens no AudioContext when playback fails after unmount", async () => {
    fileFails();
    const hook = renderHook(() => useSound());

    await act(async () => {
      hook.result.current.playSound("success");
      hook.unmount();
    });

    expect(contexts).toHaveLength(0);
  });

  it("releases the sound file after playback ends", () => {
    jest.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const hook = renderHook(() => useSound());
    act(() => hook.result.current.playSound("success"));

    act(() => {
      fireEvent(created[0], new Event("ended"));
    });

    expect(created[0].getAttribute("src")).toBe("");
  });

  it("releases the sound file when playback fails", async () => {
    fileFails();
    const hook = renderHook(() => useSound());

    await act(async () => {
      hook.result.current.playSound("success");
    });

    expect(created[0].getAttribute("src")).toBe("");
  });
});

describe("game store memory", () => {
  it("clears the lesson's game data when phase 10 unmounts", async () => {
    (global as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({ ok: true, json: async () => ({}) }));
    const view = render(<Phase10VocabularyMatching userId="user-1" articleId="article-mem" onCompleteChange={() => undefined} />);
    await screen.findByText("phase10Title");
    const word = { term: "river", translation: "river" };
    act(() => {
      useGameStore.setState({ vocabulary: [word], missedWords: [word], score: 40, status: "game-over", lastXp: 5 });
    });

    view.unmount();

    expect(useGameStore.getState()).toMatchObject({ vocabulary: [], missedWords: [], score: 0, status: "idle", lastXp: 0 });
  });
});
