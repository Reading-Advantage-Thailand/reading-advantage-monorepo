import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Article } from "@/components/models/article-model";

const mockPrefetch = jest.fn<Promise<void>, [phase: number]>();
const mockTryPrefetch = jest.fn<Promise<boolean>, [phase: number]>((phase) =>
  mockPrefetch(phase).then(() => true, () => false),
);

jest.mock("../../components/lesson/phases/lazy-phases", () => {
  const phases: Record<string, React.ComponentType<Record<string, unknown>>> = {};
  for (let phase = 1; phase <= 14; phase += 1) {
    const LazyPhaseStub = ({ onCompleteChange, skipPhase }: { onCompleteChange?: (done: boolean) => void; skipPhase?: () => void }) => {
      React.useEffect(() => onCompleteChange?.(true), [onCompleteChange]);
      return <div data-testid={`phase-${phase}`}>phase-{phase}{skipPhase && <button onClick={skipPhase}>skip</button>}</div>;
    };
    phases[`LazyPhase${phase}`] = LazyPhaseStub;
  }
  return { ...phases, prefetchPhase: mockPrefetch, tryPrefetchPhase: mockTryPrefetch };
}, { virtual: true });
jest.mock("@/components/lesson/phases", () => {
  const mockReact = require("react") as typeof React;
  return Object.fromEntries(Array.from({ length: 14 }, (_, i) => {
    const phase = i + 1;
    const PhaseStub = ({ onCompleteChange, skipPhase }: { onCompleteChange?: (done: boolean) => void; skipPhase?: () => void }) => {
      mockReact.useEffect(() => onCompleteChange?.(true), [onCompleteChange]);
      return mockReact.createElement("div", { "data-testid": `phase-${phase}` },
        `phase-${phase}`,
        skipPhase && mockReact.createElement("button", { onClick: skipPhase }, "skip"),
      );
    };
    return [`Phase${phase}${["Introduction", "VocabularyPreview", "FirstReading", "VocabularyCollection", "DeepReading", "SentenceCollection", "MultipleChoice", "ShortAnswer", "VocabularyFlashcards", "VocabularyMatching", "SentenceFlashcards", "SentenceActivities", "LanguageQuestions", "LessonSummary"][i]}`, PhaseStub];
  }));
});

jest.mock("@/contexts/timer-context", () => ({
  useTimer: () => ({ elapsedTime: 0, startTimer: jest.fn(), stopTimer: jest.fn(), setTimer: jest.fn() }),
}));
jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
}));

const article = {
  id: "article-1",
  title: "Test article",
  ra_level: 1,
  cefr_level: "A1",
  type: "article",
  genre: "fiction",
  subgenre: "story",
} as Article;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

async function settleTimers(ms = 1000) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

function mountBar(savedPhase = 1, putOk = true) {
  const fetchMock = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    if (!init?.method) return { ok: true, json: async () => ({ currentPhase: savedPhase, elapsedTime: 0 }) };
    return { ok: putOk, status: 500, statusText: "failed", json: async () => ({}) };
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  const LessonProgressBar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
  const view = render(<LessonProgressBar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
  return { ...view, fetchMock };
}

describe("LessonProgressBar phase prefetch contract", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPrefetch.mockReset().mockImplementation(() => Promise.resolve());
    mockTryPrefetch.mockReset().mockImplementation((phase) => mockPrefetch(phase).then(() => true, () => false));
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it("marks the phase area with lesson-phase-area", async () => {
    mountBar();
    await settleTimers();
    expect(screen.getByTestId("lesson-phase-area")).toBeInTheDocument();
  });

  it("prefetches phase 1 at mount through the safe wrapper", async () => {
    mountBar();
    await settleTimers();
    expect(mockTryPrefetch).toHaveBeenCalledWith(1);
  });

  it("keeps phase-skeleton visible while saved phase prefetch is pending", async () => {
    const pending = deferred<boolean>();
    mockTryPrefetch.mockImplementation((phase) => phase === 4 ? pending.promise : Promise.resolve(true));
    mountBar(4);
    await settleTimers();
    expect(screen.getByTestId("phase-skeleton")).toBeInTheDocument();
    await act(async () => pending.resolve(true));
    expect(await screen.findByTestId("phase-4")).toBeInTheDocument();
  });

  it.each(Array.from({ length: 14 }, (_, i) => i + 1))("prefetches saved phase %i before showing it", async (phase) => {
    const pending = deferred<boolean>();
    mockTryPrefetch.mockImplementation((n) => n === phase ? pending.promise : Promise.resolve(true));
    mountBar(phase);
    await settleTimers();
    expect(mockTryPrefetch).toHaveBeenCalledWith(phase);
    expect(screen.queryByTestId(`phase-${phase}`)).not.toBeInTheDocument();
    await act(async () => pending.resolve(true));
    expect(await screen.findByTestId(`phase-${phase}`)).toBeInTheDocument();
  });

  it("shows the phase destination before skip PUT settles and keeps it after a failed PUT", async () => {
    const activity = deferred<Response>();
    const lessonPut = deferred<Response>();
    const fetchMock = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (!init?.method) return { ok: true, json: async () => ({ currentPhase: 13, elapsedTime: 0 }) };
      if (_url.toString().includes("activitylog")) return activity.promise;
      return lessonPut.promise;
    });
    global.fetch = fetchMock as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(await screen.findByRole("button", { name: "skip" }));
    expect(fetchMock.mock.calls.map(([url, init]) => [String(url), init?.method])).toEqual([
      ["/api/v1/lesson/user-1?articleId=article-1", undefined],
      ["/api/v1/users/user-1/activitylog", "PUT"],
    ]);
    await act(async () => activity.resolve({ ok: true } as Response));
    expect(await screen.findByTestId("phase-14")).toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([url, init]) => [String(url), init?.method]).slice(0, 3)).toEqual([
      ["/api/v1/lesson/user-1?articleId=article-1", undefined],
      ["/api/v1/users/user-1/activitylog", "PUT"],
      ["/api/v1/lesson/user-1?articleId=article-1", "PUT"],
    ]);
    expect(screen.getByTestId("phase-14")).toBeInTheDocument();
    await act(async () => lessonPut.resolve({ ok: false } as Response));
    expect(screen.getByTestId("phase-14")).toBeInTheDocument();
  });

  it("uses the safe wrapper for background lookahead and contains its rejection", async () => {
    const rejection = deferred<void>();
    mockPrefetch.mockImplementation((phase) => phase === 2 ? rejection.promise : Promise.resolve());
    const unhandled: unknown[] = [];
    const listener = (event: PromiseRejectionEvent) => unhandled.push(event.reason);
    window.addEventListener("unhandledrejection", listener);
    mountBar(1);
    await settleTimers();
    expect(mockTryPrefetch).toHaveBeenCalledWith(2);
    expect(mockPrefetch).toHaveBeenCalledWith(2);
    await act(async () => rejection.reject(new Error("lookahead failed")));
    await settleTimers(0);
    window.removeEventListener("unhandledrejection", listener);
    expect(unhandled).toEqual([]);
  });

  it("keeps the old phase when a start save fails", async () => {
    const pending = deferred<boolean>();
    mockTryPrefetch.mockImplementation((phase) => phase === 2 ? pending.promise : Promise.resolve(true));
    const { fetchMock } = mountBar(1, false);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "startLesson" }));
    await settleTimers(250);
    await act(async () => pending.resolve(false));
    await settleTimers();
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ method: "POST" }));
    expect(screen.getByTestId("phase-1")).toBeInTheDocument();
  });

  it("shows the destination after a successful save even when prefetch resolves false", async () => {
    const pending = deferred<boolean>();
    mockTryPrefetch.mockImplementation((phase) => phase === 2 ? pending.promise : Promise.resolve(true));
    mountBar(1);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "startLesson" }));
    await settleTimers(250);
    await act(async () => pending.resolve(false));
    await settleTimers();
    expect(mockTryPrefetch).toHaveBeenCalledWith(2);
    expect(screen.getByTestId("phase-2")).toBeInTheDocument();
  });

  it("keeps the old phase until a successful save and its phase prefetch settle", async () => {
    const prefetch = deferred<boolean>();
    const save = deferred<Response>();
    mockTryPrefetch.mockImplementation((phase) => phase === 3 ? prefetch.promise : Promise.resolve(true));
    global.fetch = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (!init?.method) return { ok: true, json: async () => ({ currentPhase: 2, elapsedTime: 0 }) };
      return save.promise;
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "nextPhase" }));
    await settleTimers(250);
    expect(screen.getByTestId("phase-2")).toBeInTheDocument();
    expect(screen.queryByTestId("phase-3")).not.toBeInTheDocument();
    await act(async () => save.resolve({ ok: true, json: async () => ({}) } as Response));
    await settleTimers(0);
    expect(screen.getByTestId("phase-2")).toBeInTheDocument();
    await act(async () => prefetch.resolve(false));
    await settleTimers();
    expect(screen.getByTestId("phase-3")).toBeInTheDocument();
  });
});
