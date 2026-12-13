import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { join } from "node:path";
import { APP_ROOT, readSource } from "@/test-support/lazy-bundles/source-helpers";

jest.mock("../../components/lesson/phases/lazy-phases", () => {
  const mockReact = jest.requireActual<typeof import("react")>("react");
  const BrokenPhase = mockReact.lazy(() => Promise.reject(new Error("phase chunk failed")));
  const phases = Object.fromEntries(Array.from({ length: 13 }, (_, i) => {
    const phase = i + 2;
    return [`LazyPhase${phase}`, () => mockReact.createElement("div", { "data-testid": `phase-${phase}` })];
  }));
  return { LazyPhase1: BrokenPhase, ...phases, prefetchPhase: jest.fn(() => Promise.resolve()), tryPrefetchPhase: jest.fn(() => Promise.resolve(true)) };
}, { virtual: true });
jest.mock("@/contexts/timer-context", () => ({
  useTimer: () => ({ elapsedTime: 0, startTimer: jest.fn(), stopTimer: jest.fn(), setTimer: jest.fn() }),
}));
jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
}));
describe("PhaseLoadBoundary", () => {
  it("keys the boundary by the current phase so navigation resets its error state", () => {
    const source = readSource(join(APP_ROOT, "components/lesson/lesson-progress-bar.tsx"));
    expect(source).toMatch(/<PhaseLoadBoundary\s+key=\{currentPhase\}>/);
  });

  it("uses a real page reload when no reload callback is supplied", () => {
    const source = readSource(join(APP_ROOT, "components/lesson/phases/phase-load-boundary.tsx"));
    expect(source).toMatch(/window\.location\.reload\(\)/);
  });

  it("shows recovery content when a child throws", () => {
    const PhaseLoadBoundary = (require("@/components/lesson/phases/phase-load-boundary") as {
      PhaseLoadBoundary: React.ComponentType<{ children: React.ReactNode; onReload?: () => void }>;
    }).PhaseLoadBoundary;
    const Throw = () => {
      throw new Error("phase chunk failed");
    };
    render(<PhaseLoadBoundary><Throw /></PhaseLoadBoundary>);
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload lesson" })).toBeInTheDocument();
  });

  it("calls the provided onReload callback", () => {
    const PhaseLoadBoundary = (require("@/components/lesson/phases/phase-load-boundary") as {
      PhaseLoadBoundary: React.ComponentType<{ children: React.ReactNode; onReload?: () => void }>;
    }).PhaseLoadBoundary;
    const onReload = jest.fn();
    const Throw = () => {
      throw new Error("phase chunk failed");
    };
    render(<PhaseLoadBoundary onReload={onReload}><Throw /></PhaseLoadBoundary>);
    fireEvent.click(screen.getByRole("button", { name: "Reload lesson" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("invokes the default page reload when the reload button is clicked", () => {
    const reloadErrors: unknown[][] = [];
    const consoleError = jest.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      if (args.some((arg) => String(arg).includes("Not implemented: navigation"))) reloadErrors.push(args);
    });
    const PhaseLoadBoundary = (require("@/components/lesson/phases/phase-load-boundary") as {
      PhaseLoadBoundary: React.ComponentType<{ children: React.ReactNode }>;
    }).PhaseLoadBoundary;
    const Throw = () => { throw new Error("phase chunk failed"); };
    try {
      render(<PhaseLoadBoundary><Throw /></PhaseLoadBoundary>);
      fireEvent.click(screen.getByRole("button", { name: "Reload lesson" }));
      expect(reloadErrors.length).toBeGreaterThan(0);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("mounts a fresh boundary when navigation moves from a failed phase to the next phase", async () => {
    jest.useFakeTimers();
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) => ({
      ok: true,
      json: async () => init?.method ? {} : ({ currentPhase: 1, elapsedTime: 0 }),
    })) as unknown as typeof fetch;
    try {
      const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
      render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={{} as never} articleId="article-1" userId="user-1" />);
      await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
      expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "startLesson" }));
      await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
      expect(await screen.findByTestId("phase-2")).toBeInTheDocument();
      expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
    } finally {
      consoleError.mockRestore();
      jest.runOnlyPendingTimers();
      jest.useRealTimers();
    }
  });

  it("catches a rejected React.lazy phase in the lesson bar", async () => {
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ currentPhase: 1, elapsedTime: 0 }) })) as unknown as typeof fetch;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={{} as never} articleId="a" userId="u" />);
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByTestId("phase-1")).not.toBeInTheDocument();
  });
});
