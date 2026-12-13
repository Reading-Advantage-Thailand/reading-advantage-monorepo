import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Article } from "@/components/models/article-model";

const mockPrefetch = jest.fn<Promise<void>, [phase: number]>();
const mockSetTimer = jest.fn();
const mockCaptureSkip = jest.fn<void, [skip: () => void]>();
const mockTryPrefetch = jest.fn<Promise<boolean>, [phase: number]>((phase) =>
  mockPrefetch(phase).then(() => true, () => false),
);

jest.mock("../../components/lesson/phases/lazy-phases", () => {
  const phases: Record<string, React.ComponentType<Record<string, unknown>>> = {};
  for (let phase = 1; phase <= 14; phase += 1) {
    const LazyPhaseStub = ({ onCompleteChange, skipPhase, userId, articleId, article, ...props }: {
      onCompleteChange?: (done: boolean) => void;
      skipPhase?: () => void;
      userId?: string;
      articleId?: string;
      article?: Article;
    }) => {
      React.useEffect(() => onCompleteChange?.(true), [onCompleteChange]);
      if (skipPhase) mockCaptureSkip(skipPhase);
      return <div data-testid={`phase-${phase}`} data-user-id={userId} data-article-id={articleId ?? article?.id}
        data-article-title={article?.title} data-callback={typeof onCompleteChange} data-props={JSON.stringify(props)}>
        phase-{phase}{skipPhase && <button onClick={skipPhase}>skip</button>}
      </div>;
    };
    phases[`LazyPhase${phase}`] = LazyPhaseStub;
  }
  return { ...phases, prefetchPhase: mockPrefetch, tryPrefetchPhase: mockTryPrefetch };
}, { virtual: true });
jest.mock("@/contexts/timer-context", () => ({
  useTimer: () => ({ elapsedTime: 0, startTimer: jest.fn(), stopTimer: jest.fn(), setTimer: mockSetTimer }),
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
    mockSetTimer.mockClear();
    mockCaptureSkip.mockClear();
    mockPrefetch.mockReset().mockImplementation(() => Promise.resolve());
    mockTryPrefetch.mockReset().mockImplementation((phase) => mockPrefetch(phase).then(() => true, () => false));
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it("marks the phase area with lesson-phase-area", async () => {
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    expect(screen.getByTestId("lesson-phase-area")).toBeInTheDocument();
  });

  it("prefetches phase 1 at mount through the safe wrapper", async () => {
    mountBar(5);
    expect(mockTryPrefetch.mock.calls[0]).toEqual([1]);
    expect(mockTryPrefetch).not.toHaveBeenCalledWith(5);
    await settleTimers();
    expect(mockTryPrefetch).toHaveBeenNthCalledWith(2, 5);
  });

  it("keeps phase-skeleton visible while saved phase prefetch is pending", async () => {
    const pending = deferred<boolean>();
    mockTryPrefetch.mockImplementation((phase) => phase === 4 ? pending.promise : Promise.resolve(true));
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ currentPhase: 4, elapsedTime: 0 }) })) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    expect(screen.getByTestId("phase-skeleton")).toBeInTheDocument();
    await act(async () => pending.resolve(true));
    expect(await screen.findByTestId("phase-4")).toBeInTheDocument();
  });

  it("does not update the timer after a pending resume prefetch resolves following unmount", async () => {
    const pending = deferred<boolean>();
    mockTryPrefetch.mockImplementation((phase) => phase === 4 ? pending.promise : Promise.resolve(true));
    const view = mountBar(4);
    await settleTimers();
    expect(mockSetTimer).not.toHaveBeenCalled();
    view.unmount();
    await act(async () => pending.resolve(true));
    expect(mockSetTimer).not.toHaveBeenCalled();
  });

  it("ignores a stale resume after the article changes and completes the restarted load", async () => {
    const stalePrefetch = deferred<boolean>();
    mockTryPrefetch.mockImplementation((phase) => phase === 4 ? stalePrefetch.promise : Promise.resolve(true));
    const fetchMock = jest.fn(async (url: RequestInfo | URL) => {
      const articleId = String(url).includes("articleId=article-2") ? "article-2" : "article-1";
      return {
        ok: true,
        json: async () => ({
          currentPhase: articleId === "article-1" ? 4 : 6,
          elapsedTime: articleId === "article-1" ? 111 : 222,
        }),
      };
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    const props = { phases: Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`), article, userId: "user-1" };
    const view = render(<Bar {...props} articleId="article-1" />);
    await settleTimers();
    expect(mockTryPrefetch).toHaveBeenCalledWith(4);
    view.rerender(<Bar {...props} articleId="article-2" />);
    await settleTimers();
    expect(await screen.findByTestId("phase-6")).toBeInTheDocument();
    await act(async () => stalePrefetch.resolve(true));
    expect(mockSetTimer).not.toHaveBeenCalledWith(111);
    expect(screen.getByTestId("phase-6")).toBeInTheDocument();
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
    expect(mockPrefetch).toHaveBeenCalledTimes(mockTryPrefetch.mock.calls.length);
  });

  it("saves Start before awaiting its pending prefetch and then shows phase 2", async () => {
    const prefetch = deferred<boolean>();
    const calls: Array<[string, RequestInit | undefined]> = [];
    mockTryPrefetch.mockImplementation((phase) => phase === 2 ? prefetch.promise : Promise.resolve(true));
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      return init?.method === "POST"
        ? { ok: true, json: async () => ({}) }
        : { ok: true, json: async () => ({ currentPhase: 1, elapsedTime: 0 }) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "startLesson" }));
    await settleTimers(250);
    expect(calls).toEqual([
      ["/api/v1/lesson/user-1?articleId=article-1", undefined],
      ["/api/v1/lesson/user-1?articleId=article-1", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ phase: 1, status: 2, elapsedTime: 0 }),
      })],
    ]);
    expect(screen.getByTestId("phase-1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Starting..." })).toBeDisabled();
    await act(async () => prefetch.resolve(true));
    expect(await screen.findByTestId("phase-2")).toBeInTheDocument();
  });

  it("saves Back to the requested phase before waiting for that phase chunk", async () => {
    const prefetch = deferred<boolean>();
    const calls: Array<[string, RequestInit | undefined]> = [];
    mockTryPrefetch.mockImplementation((phase) => phase === 3 ? prefetch.promise : Promise.resolve(true));
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      if (!init?.method) return { ok: true, json: async () => ({ currentPhase: 4, elapsedTime: 21 }) };
      return { ok: true, json: async () => ({}) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "previousPhase" }));
    await settleTimers(250);
    expect(mockTryPrefetch).toHaveBeenCalledWith(3);
    expect(calls).toEqual([
      ["/api/v1/lesson/user-1?articleId=article-1", undefined],
      ["/api/v1/lesson/user-1?articleId=article-1", expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ phase: 3, status: 1, elapsedTime: 0 }),
      })],
    ]);
    expect(screen.getByTestId("phase-4")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Processing..." })[0]).toBeDisabled();
    await act(async () => prefetch.resolve(true));
    expect(await screen.findByTestId("phase-3")).toBeInTheDocument();
  });

  it("shows the Back destination after a successful save when its prefetch resolves false", async () => {
    mockTryPrefetch.mockImplementation((phase) => Promise.resolve(phase === 3 ? false : true));
    const calls: Array<[string, RequestInit | undefined]> = [];
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      return init?.method
        ? { ok: true, json: async () => ({}) }
        : { ok: true, json: async () => ({ currentPhase: 4, elapsedTime: 0 }) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "previousPhase" }));
    await settleTimers(800);
    expect(calls[1][1]).toEqual(expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ phase: 3, status: 1, elapsedTime: 0 }),
    }));
    expect(screen.getByTestId("phase-3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "nextPhase" })).toBeEnabled();
  });

  it("does not advance after a failed Next save", async () => {
    const fetchMock = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) =>
      init?.method
        ? { ok: false, status: 500, statusText: "failed", json: async () => ({}) }
        : { ok: true, json: async () => ({ currentPhase: 2, elapsedTime: 0 }) },
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "nextPhase" }));
    await settleTimers(800);
    expect(screen.getByTestId("phase-2")).toBeInTheDocument();
    expect(screen.queryByTestId("phase-3")).not.toBeInTheDocument();
  });

  it.each(Array.from({ length: 13 }, (_, index) => {
    const phase = index + 2;
    return [phase, phase < 14 ? phase + 1 : phase - 1] as const;
  }))("passes phase identity, content, and completion to phase %i, then saves its user and article IDs", async (phase, _target) => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      return init?.method
        ? { ok: true, json: async () => ({}) }
        : { ok: true, json: async () => ({ currentPhase: phase, elapsedTime: 0 }) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    const phaseNode = await screen.findByTestId(`phase-${phase}`);
    if (phase !== 13) expect(phaseNode).toHaveAttribute("data-user-id", "user-1");
    expect(phaseNode).toHaveAttribute("data-callback", phase === 14 ? "undefined" : "function");
    if ([2, 3, 4, 5, 6, 7, 8, 13].includes(phase)) {
      expect(phaseNode).toHaveAttribute("data-article-title", "Test article");
    }
    if (phase === 13) expect(phaseNode).toHaveAttribute("data-article-id", "article-1");
    else expect(phaseNode).toHaveAttribute("data-article-id", "article-1");
    if (phase === 14) return;
    fireEvent.click(screen.getByRole("button", { name: "nextPhase" }));
    await settleTimers();
    expect(calls.find(([url, init]) => url.includes("/api/v1/lesson/") && init?.method === "PUT")).toEqual([
      "/api/v1/lesson/user-1?articleId=article-1",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ phase, status: 2, elapsedTime: 0 }),
      }),
    ]);
  });

  const rawFailureCases = (["start", "next", "back"] as const).flatMap((operation) =>
    [true, false].flatMap((saveOk) =>
      [true, false].map((rejectBeforeSave) => [operation, saveOk, rejectBeforeSave] as const),
    ),
  );
  it.each(rawFailureCases)(
    "%s recovers from raw chunk rejection (%s save, reject-before-save=%s)",
    async (operation, saveOk, rejectBeforeSave) => {
      const currentPhase = operation === "start" ? 1 : operation === "next" ? 2 : 4;
      const targetPhase = operation === "start" ? 2 : operation === "next" ? 3 : 3;
          const raw = deferred<void>();
          const save = deferred<Response>();
          const calls: Array<[string, RequestInit | undefined]> = [];
          mockPrefetch.mockImplementation((phase) => phase === targetPhase ? raw.promise : Promise.resolve());
          mockTryPrefetch.mockImplementation((phase) =>
            mockPrefetch(phase).then(() => true, () => false),
          );
          global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
            calls.push([String(url), init]);
            return init?.method
              ? save.promise
              : { ok: true, json: async () => ({ currentPhase, elapsedTime: 0 }) };
          }) as unknown as typeof fetch;
          const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
          const view = render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
          await settleTimers();
          const unhandled: unknown[] = [];
          const onUnhandled = (event: PromiseRejectionEvent) => unhandled.push(event.reason);
          window.addEventListener("unhandledrejection", onUnhandled);
          fireEvent.click(screen.getByRole("button", {
            name: operation === "start" ? "startLesson" : operation === "next" ? "nextPhase" : "previousPhase",
          }));
          await settleTimers(250);
          expect(calls.some(([, init]) => init?.method)).toBe(true);
          if (rejectBeforeSave) {
            await act(async () => raw.reject(new Error("phase chunk failed")));
            await act(async () => save.resolve({ ok: saveOk, json: async () => ({}) } as Response));
          } else {
            await act(async () => save.resolve({ ok: saveOk, json: async () => ({}) } as Response));
            await act(async () => raw.reject(new Error("phase chunk failed")));
          }
          await settleTimers(800);
          const expectedPhase = saveOk ? targetPhase : currentPhase;
          expect(screen.getByTestId(`phase-${expectedPhase}`)).toBeInTheDocument();
          const control = operation === "start" && expectedPhase === 2
            ? "nextPhase"
            : operation === "start" ? "startLesson" : operation === "next" ? "nextPhase" : "previousPhase";
          expect(screen.getByRole("button", { name: new RegExp(control) })).toBeEnabled();
          window.removeEventListener("unhandledrejection", onUnhandled);
          expect(unhandled).toEqual([]);
          view.unmount();
    },
  );

  it("keeps the old phase inert during a pending phase-13 skip request", async () => {
    const activity = deferred<Response>();
    const calls: Array<[string, RequestInit | undefined]> = [];
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      if (!init?.method) return { ok: true, json: async () => ({ currentPhase: 13, elapsedTime: 0 }) };
      if (String(url).includes("activitylog")) return activity.promise;
      return { ok: true, json: async () => ({}) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    const skip = screen.getByRole("button", { name: "skip" });
    const prefetchCallsBeforeSkip = mockTryPrefetch.mock.calls.length;
    fireEvent.click(skip);
    const previous = screen.queryByRole("button", { name: "previousPhase" })
      ?? screen.getAllByRole("button", { name: "Processing..." })[0];
    fireEvent.click(previous);
    expect(mockTryPrefetch.mock.calls.slice(prefetchCallsBeforeSkip)).toContainEqual([14]);
    expect(calls.filter(([url]) => url.includes("activitylog"))).toHaveLength(1);
    expect(calls.filter(([url, init]) => url.includes("/api/v1/lesson/") && init?.method === "PUT")).toHaveLength(0);
    expect(mockTryPrefetch).not.toHaveBeenCalledWith(12);
    expect(screen.getByTestId("phase-13")).toBeInTheDocument();
  });

  it("prevents Skip from racing a pending Back save", async () => {
      const calls: Array<[string, RequestInit | undefined]> = [];
      const backSave = deferred<Response>();
      global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        calls.push([String(url), init]);
        if (init?.method === "PUT" && String(url).includes("/api/v1/lesson/")) return backSave.promise;
        return !init?.method
          ? { ok: true, json: async () => ({ currentPhase: 13, elapsedTime: 0 }) }
          : { ok: true, json: async () => ({}) };
      }) as unknown as typeof fetch;
      const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
      render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
      await settleTimers();
      const lessonPutCountBefore = calls.filter(([url, init]) => url.includes("/api/v1/lesson/") && init?.method === "PUT").length;
      const prefetch14CountBefore = mockTryPrefetch.mock.calls.filter(([phase]) => phase === 14).length;
      const clickSkip = () => fireEvent.click(screen.getByRole("button", { name: "skip" }));
      const prefetchStart = mockTryPrefetch.mock.calls.length;
      fireEvent.click(screen.getByRole("button", { name: "previousPhase" }));
      clickSkip();
      expect(calls.filter(([url]) => url.includes("activitylog"))).toHaveLength(0);
      expect(mockTryPrefetch.mock.calls.slice(prefetchStart)).not.toContainEqual([14]);
      await act(async () => backSave.resolve({ ok: true, json: async () => ({}) } as Response));
      await settleTimers(800);
      const lessonWrites = calls.filter(([url, init]) =>
        url.includes("/api/v1/lesson/") && init?.method === "PUT",
      ).slice(lessonPutCountBefore);
      expect(lessonWrites).toHaveLength(1);
      expect(JSON.parse(lessonWrites[0][1]?.body as string)).toEqual({ phase: 12, status: 1, elapsedTime: 0 });
      expect(mockTryPrefetch.mock.calls.filter(([phase]) => phase === 14).length - prefetch14CountBefore).toBe(0);
      expect(screen.getByTestId("phase-12")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "nextPhase" })).toBeEnabled();
  });

  it("sends one exact Skip payload for duplicate clicks", async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      return !init?.method
        ? { ok: true, json: async () => ({ currentPhase: 13, elapsedTime: 7 }) }
        : { ok: true, json: async () => ({}) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    const skip = screen.getByRole("button", { name: "skip" });
    const lessonPutCountBefore = calls.filter(([url, init]) => url.includes("/api/v1/lesson/") && init?.method === "PUT").length;
    const prefetch14CountBefore = mockTryPrefetch.mock.calls.filter(([phase]) => phase === 14).length;
    fireEvent.click(skip);
    fireEvent.click(skip);
    await settleTimers(800);
    const activityCall = calls.filter(([url]) => url.includes("activitylog")).at(-1);
    expect(activityCall?.[1]).toEqual(expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({
        articleId: "article-1",
        activityType: "lesson_read",
        activityStatus: "completed",
        timeTaken: 0,
        details: {
          title: "Test article",
          level: 1,
          cefr_level: "A1",
          type: "article",
          genre: "fiction",
          subgenre: "story",
        },
      }),
    }));
    const lessonWrites = calls.filter(([url, init]) => url.includes("/api/v1/lesson/") && init?.method === "PUT").slice(lessonPutCountBefore);
    expect(lessonWrites).toHaveLength(1);
    expect(lessonWrites[0][1]).toEqual(expect.objectContaining({
      body: JSON.stringify({ phase: 13, status: 2, elapsedTime: 0 }),
    }));
    expect(mockTryPrefetch.mock.calls.filter(([phase]) => phase === 14).length - prefetch14CountBefore).toBe(1);
    expect(screen.getByTestId("phase-14")).toBeInTheDocument();
  });

  it("leaves phase 13 usable after a rejected Skip request", async () => {
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (!init?.method) return { ok: true, json: async () => ({ currentPhase: 13, elapsedTime: 0 }) };
      if (String(url).includes("activitylog")) throw new Error("activity request failed");
      return { ok: true, json: async () => ({}) };
    }) as unknown as typeof fetch;
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    try {
      const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
      render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
      await settleTimers();
      fireEvent.click(screen.getByRole("button", { name: "skip" }));
      await settleTimers(800);
      expect(screen.getByTestId("phase-13")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "previousPhase" })).toBeEnabled();
      expect(screen.getByRole("button", { name: "nextPhase" })).toBeEnabled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });

  it("clears the Skip transition lock after a rejected request", async () => {
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (!init?.method) return { ok: true, json: async () => ({ currentPhase: 13, elapsedTime: 0 }) };
      if (String(url).includes("activitylog")) throw new Error("activity request failed");
      return { ok: true, json: async () => ({}) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    await waitFor(() => expect(mockCaptureSkip.mock.calls.length).toBeGreaterThan(0));
    const skip = mockCaptureSkip.mock.calls.at(-1)?.[0];
    expect(skip).toBeDefined();
    try {
      await act(async () => { await skip?.(); });
    } catch {
      // The test catches the callback promise to isolate the transition lock.
    }
    await settleTimers(600);
    expect(screen.getByTestId("phase-13")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "previousPhase" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "nextPhase" })).toBeEnabled();
  });

  it("starts the destination prefetch before the fade, separate from lookahead", async () => {
    const phasesSeenAtPrefetch: string[] = [];
    mockTryPrefetch.mockImplementation((phase) => {
      if (phase === 3) {
        phasesSeenAtPrefetch.push(screen.getByTestId("phase-2").parentElement?.className ?? "");
      }
      return Promise.resolve(true);
    });
    const { fetchMock } = mountBar(2);
    await settleTimers();
    phasesSeenAtPrefetch.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "nextPhase" }));
    await settleTimers();
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ method: "PUT" }));
    expect(phasesSeenAtPrefetch.length).toBeGreaterThan(0);
    expect(phasesSeenAtPrefetch[0]).not.toContain("opacity-0");
  });

  it.each([
    ["true", () => Promise.resolve(true)],
    ["false", () => Promise.resolve(false)],
    ["rejected", () => Promise.reject(new Error("chunk failed"))],
  ])("starts Back prefetch before fade and restores visible content after %s", async (_outcome, prefetchResult) => {
    const targetCalls: number[] = [];
    mockTryPrefetch.mockImplementation((phase) => {
      if (phase === 3) {
        targetCalls.push(phase);
        return prefetchResult();
      }
      return Promise.resolve(true);
    });
    const { fetchMock } = mountBar(4);
    await settleTimers();
    targetCalls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "previousPhase" }));
    expect(targetCalls).toEqual([3]);
    expect(fetchMock).not.toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ method: "PUT" }));
    await settleTimers(900);
    const visiblePhase = _outcome === "rejected" ? "phase-4" : "phase-3";
    expect(screen.getByTestId(visiblePhase).parentElement).toHaveClass("opacity-100");
    expect(screen.getByRole("button", { name: "previousPhase" })).toBeEnabled();
  });

  it("does not wait for the phase-14 chunk before Skip destination and lesson save", async () => {
    const chunk = deferred<boolean>();
    const calls: Array<[string, RequestInit | undefined]> = [];
    mockTryPrefetch.mockImplementation((phase) => phase === 14 ? chunk.promise : Promise.resolve(true));
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      return !init?.method
        ? { ok: true, json: async () => ({ currentPhase: 13, elapsedTime: 0 }) }
        : { ok: true, json: async () => ({}) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "skip" }));
    await settleTimers(0);
    expect(screen.getByTestId("phase-14")).toBeInTheDocument();
    expect(calls.some(([url, init]) => url.includes("/api/v1/lesson/") && init?.method === "PUT")).toBe(true);
    await act(async () => chunk.resolve(true));
  });

  it("starts phase 2 prefetch before the new-lesson POST", async () => {
    const order: string[] = [];
    const pendingPrefetch = deferred<boolean>();
    mockTryPrefetch.mockImplementation((phase) => {
      if (phase === 2) order.push("prefetch-phase-2");
      return phase === 2 ? pendingPrefetch.promise : Promise.resolve(true);
    });
    global.fetch = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") order.push("start-post");
      return { ok: true, json: async () => init?.method ? {} : ({ currentPhase: 1, elapsedTime: 0 }) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    order.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "startLesson" }));
    await settleTimers(250);
    expect(order).toEqual(["prefetch-phase-2", "start-post"]);
    await act(async () => pendingPrefetch.resolve(true));
    await settleTimers(800);
  });

  it("starts Start destination prefetch before the fade", async () => {
    const calls: number[] = [];
    mockTryPrefetch.mockImplementation((phase) => {
      if (phase === 2) calls.push(phase);
      return Promise.resolve(true);
    });
    mountBar(1);
    await settleTimers();
    calls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "startLesson" }));
    expect(calls).toEqual([2]);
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

  it("does not cancel a successful Next save when its prefetch fails before the save settles", async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    mockTryPrefetch.mockImplementation((phase) => Promise.resolve(phase === 3 ? false : true));
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      return init?.method
        ? { ok: true, json: async () => ({}) }
        : { ok: true, json: async () => ({ currentPhase: 2, elapsedTime: 0 }) };
    }) as unknown as typeof fetch;
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={article} articleId="article-1" userId="user-1" />);
    await settleTimers();
    fireEvent.click(screen.getByRole("button", { name: "nextPhase" }));
    await settleTimers(300);
    expect(calls[1]).toEqual([
      "/api/v1/lesson/user-1?articleId=article-1",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ phase: 2, status: 2, elapsedTime: 0 }),
      }),
    ]);
    expect(screen.getByTestId("phase-3")).toBeInTheDocument();
  });

  it("keeps the old phase until a successful save and its phase prefetch settle", async () => {
    const prefetch = deferred<boolean>();
    const save = deferred<Response>();
    const calls: Array<[string, RequestInit | undefined]> = [];
    mockTryPrefetch.mockImplementation((phase) => phase === 3 ? prefetch.promise : Promise.resolve(true));
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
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
    expect(calls).toEqual([
      ["/api/v1/lesson/user-1?articleId=article-1", undefined],
      ["/api/v1/lesson/user-1?articleId=article-1", expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ phase: 2, status: 2, elapsedTime: 0 }),
      })],
    ]);
    await act(async () => save.resolve({ ok: true, json: async () => ({}) } as Response));
    await settleTimers(0);
    expect(screen.getByTestId("phase-2")).toBeInTheDocument();
    await act(async () => prefetch.resolve(false));
    await settleTimers();
    expect(screen.getByTestId("phase-3")).toBeInTheDocument();
  });
});
