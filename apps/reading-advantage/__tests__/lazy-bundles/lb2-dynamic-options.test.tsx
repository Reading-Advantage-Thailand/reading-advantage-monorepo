/**
 * LB-1 and LB-2, the options of each `dynamic()` call. The recording mock of `next/dynamic` stores the options
 * object, because `ssr: false` cannot be seen in jsdom. Task 2.1 covers the 14 phases. Tasks 2.5 and 3.1 add
 * the four games and the chart. `lazy-phases.tsx` does not exist yet, so the module is read in `beforeAll`
 * and each test rethrows the load error, so each test fails with its own name.
 */
import { render } from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { recordedOptions, resetDynamic, type RecordedOptions } from "@/test-support/lazy-bundles/mock-next-dynamic";

jest.mock("next/dynamic", () => jest.requireActual("@/test-support/lazy-bundles/mock-next-dynamic"));
jest.mock("@/components/games/vocabulary/wizard-vs-zombie/WizardZombieGame", () => ({ WizardZombieGame: () => null }));
jest.mock("@/components/games/vocabulary/rune-match/RuneMatchGame", () => ({ RuneMatchGame: () => null }));
jest.mock("@/components/games/vocabulary/dragon-flight/DragonFlightGame", () => ({ DragonFlightGame: () => null }));
jest.mock("@/components/games/game/GameContainer", () => ({ GameContainer: () => null }));

type AnyComponent = ComponentType<Record<string, unknown>>;

const PHASE_NUMBERS = Array.from({ length: 14 }, (_, i) => i + 1);

describe("dynamic options of the 14 lazy phases", () => {
  let lazy: Record<string, AnyComponent> = {};
  let loadError: unknown = null;
  let options: RecordedOptions[] = [];

  beforeAll(async () => {
    resetDynamic();
    try {
      const path = "@/components/lesson/phases/lazy-phases";
      lazy = (await import(path)) as Record<string, AnyComponent>;
      options = recordedOptions();
    } catch (error) {
      loadError = error;
    }
  });

  /** Fails the test with the load error of the module. */
  function requireModule(): void {
    if (loadError) throw loadError;
  }

  it("lazy-phases records exactly 14 dynamic() calls", () => {
    requireModule();
    expect(options).toHaveLength(14);
  });

  it("each of the 14 dynamic() calls has ssr: false", () => {
    requireModule();
    expect(options).toHaveLength(14);
    expect(options.map((o) => o.ssr)).toEqual(Array(14).fill(false));
  });

  it("each of the 14 dynamic() calls has a loading function that renders content", () => {
    requireModule();
    expect(options).toHaveLength(14);
    for (const o of options) {
      expect(typeof o.loading).toBe("function");
      const { container, unmount } = render(<>{(o.loading as () => ReactNode)()}</>);
      expect(container.firstElementChild).not.toBeNull();
      expect(container.querySelector(".animate-pulse")).not.toBeNull();
      unmount();
    }
  });

  it.each(PHASE_NUMBERS)("LazyPhase%i renders content while it loads", (n) => {
    requireModule();
    const LazyPhase = lazy[`LazyPhase${n}`];
    expect(LazyPhase).toBeDefined();
    const { container } = render(<LazyPhase />);
    expect(container.firstElementChild).not.toBeNull();
    expect(container.querySelector('[data-testid="phase-skeleton"]')).not.toBeNull();
    expect(container.querySelector(".animate-pulse")).not.toBeNull();
  });
});

describe("dynamic options of the four phase-10 games", () => {
  let options: RecordedOptions[] = [];
  let loadError: unknown = null;

  beforeAll(async () => {
    resetDynamic();
    try {
      const path = "@/components/lesson/phases/phase10-vocabulary-matching";
      await import(path);
      options = recordedOptions();
    } catch (error) {
      loadError = error;
    }
  });

  it("phase 10 records exactly four game dynamic() calls", () => {
    if (loadError) throw loadError;
    expect(options).toHaveLength(4);
  });

  it("each game dynamic() call has ssr: false", () => {
    if (loadError) throw loadError;
    expect(options).toHaveLength(4);
    expect(options.map((option) => option.ssr)).toEqual(Array(4).fill(false));
  });

  it("each game dynamic() call has a loading function that renders content", () => {
    if (loadError) throw loadError;
    expect(options).toHaveLength(4);
    for (const option of options) {
      expect(typeof option.loading).toBe("function");
      const { container, unmount } = render(<>{(option.loading as () => ReactNode)()}</>);
      expect(container.firstElementChild).not.toBeNull();
      unmount();
    }
  });
});

describe("dynamic options of the XP velocity chart", () => {
  let options: RecordedOptions[] = [];
  let loadError: unknown = null;

  beforeAll(async () => {
    resetDynamic();
    try {
      const path = "@/components/dashboard/student-xp-velocity";
      await import(path);
      options = recordedOptions();
    } catch (error) {
      loadError = error;
    }
  });

  it("student XP velocity widget records exactly one chart dynamic() call", () => {
    if (loadError) throw loadError;
    expect(options).toHaveLength(1);
  });

  it("the XP velocity chart dynamic() call has ssr: false", () => {
    if (loadError) throw loadError;
    expect(options).toHaveLength(1);
    expect(options.map((option) => option.ssr)).toEqual([false]);
  });

  it("the XP velocity chart dynamic() call has a loading function that renders a 200 px fallback", () => {
    if (loadError) throw loadError;
    expect(options).toHaveLength(1);
    const loading = options[0].loading;
    expect(typeof loading).toBe("function");
    const { container, unmount } = render(<>{(loading as () => ReactNode)()}</>);
    const fallback = container.querySelector('[data-testid="xp-chart-fallback"]');
    expect(fallback).not.toBeNull();
    expect(fallback).toHaveStyle({ height: "200px" });
    expect(fallback?.querySelector(".animate-pulse")).not.toBeNull();
    unmount();
  });
});
