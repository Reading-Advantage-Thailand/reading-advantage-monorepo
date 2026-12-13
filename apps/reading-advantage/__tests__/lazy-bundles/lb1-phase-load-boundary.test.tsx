import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

describe("PhaseLoadBoundary", () => {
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

  it("catches a rejected React.lazy phase in the lesson bar", async () => {
    jest.mock("@/components/lesson/phases/lazy-phases", () => {
      const BrokenPhase = React.lazy(() => Promise.reject(new Error("phase chunk failed")));
      return {
        LazyPhase1: BrokenPhase,
        ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`LazyPhase${i + 2}`, () => <div />])),
        prefetchPhase: jest.fn(() => Promise.resolve()),
        tryPrefetchPhase: jest.fn(() => Promise.resolve(true)),
      };
    }, { virtual: true });
    const Bar = (require("@/components/lesson/lesson-progress-bar") as { default: React.ComponentType<Record<string, unknown>> }).default;
    render(<Bar phases={Array.from({ length: 14 }, (_, i) => `Phase ${i + 1}`)} article={{} as never} articleId="a" userId="u" />);
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByTestId("phase-1")).not.toBeInTheDocument();
  });
});
