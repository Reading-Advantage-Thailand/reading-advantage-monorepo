/**
 * LB-1, render test with the real `next/dynamic`. Only the 14 phase modules are stubs, and each renders
 * `data-testid="phase-N"`. `lazy-phases.tsx` and `phase-skeleton.tsx` do not exist yet, so each test reads
 * its module inside the test body.
 */
import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";

const mockPhaseFiles = [
  "phase1-introduction",
  "phase2-vocabulary-preview",
  "phase3-first-reading",
  "phase4-vocabulary-collection",
  "phase5-deep-reading",
  "phase6-sentence-collection",
  "phase7-multiple-choice",
  "phase8-short-answer",
  "phase9-vocabulary-flashcards",
  "phase10-vocabulary-matching",
  "phase11-sentence-flashcards",
  "phase12-sentence-activities",
  "phase13-language-questions",
  "phase14-lesson-summary",
];

// Not hoisted: the loop runs at the start of the file, before any test body reads a module.
mockPhaseFiles.forEach((mockFile, mockIndex) => {
  jest.mock(`@/components/lesson/phases/${mockFile}`, () => ({
    __esModule: true,
    default: () => jest.requireActual<typeof import("react")>("react").createElement("div", { "data-testid": `phase-${mockIndex + 1}` }),
  }));
});

type AnyComponent = ComponentType<Record<string, unknown>>;

/** Reads the new module by a variable path, so `tsc` passes while the file is missing. */
async function loadLazyPhases(): Promise<Record<string, AnyComponent>> {
  const path = "@/components/lesson/phases/lazy-phases";
  return (await import(path)) as Record<string, AnyComponent>;
}

const PHASE_NUMBERS = Array.from({ length: 14 }, (_, i) => i + 1);

describe("PhaseSkeleton", () => {
  it("renders data-testid phase-skeleton with four animate-pulse blocks of the old markup", async () => {
    const path = "@/components/lesson/phases/phase-skeleton";
    const { PhaseSkeleton } = (await import(path)) as { PhaseSkeleton: AnyComponent };
    expect(typeof PhaseSkeleton).toBe("function");
    const { container } = render(<PhaseSkeleton />);
    const skeleton = screen.getByTestId("phase-skeleton");
    expect(container.querySelectorAll('[data-testid="phase-skeleton"]')).toHaveLength(1);
    expect(skeleton.querySelector(".animate-pulse") ?? (skeleton.classList.contains("animate-pulse") ? skeleton : null)).not.toBeNull();
    // `lesson-progress-bar.tsx:619-628` holds one title block and three text blocks, all `bg-gray-200`.
    expect(skeleton.querySelectorAll(".bg-gray-200")).toHaveLength(4);
  });
});

describe("LazyPhase1 to LazyPhase14 with the real next/dynamic", () => {
  it("exports LazyPhase1 to LazyPhase14 and no other LazyPhase", async () => {
    const lazy = await loadLazyPhases();
    expect(Object.keys(lazy).filter((k) => /^LazyPhase/.test(k)).sort()).toEqual(
      PHASE_NUMBERS.map((n) => `LazyPhase${n}`).sort(),
    );
  });

  it.each(PHASE_NUMBERS.map((n) => [n, `phase-${n}`] as const))("LazyPhase%i shows phase-skeleton first, then %s", async (n) => {
    const lazy = await loadLazyPhases();
    const LazyPhase = lazy[`LazyPhase${n}`];
    expect(LazyPhase).toBeDefined();
    const { container } = render(<LazyPhase />);

    // Checked before the first await after the render: a stub import can finish in a microtask.
    const skeleton = screen.getByTestId("phase-skeleton");
    expect(skeleton.querySelector(".animate-pulse") ?? (skeleton.classList.contains("animate-pulse") ? skeleton : null)).not.toBeNull();
    expect(screen.queryByTestId(`phase-${n}`)).toBeNull();

    expect(await screen.findByTestId(`phase-${n}`)).toBeInTheDocument();
    expect(screen.queryByTestId("phase-skeleton")).toBeNull();
    // Only the stub of this phase shows: a swapped loader shows another number.
    expect(Array.from(container.querySelectorAll("[data-testid^='phase-']")).map((e) => e.getAttribute("data-testid"))).toEqual([
      `phase-${n}`,
    ]);
  });
});
