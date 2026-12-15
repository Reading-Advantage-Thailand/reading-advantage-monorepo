// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.5): the step band and its mount in the step rail.
 * - components/subjects/step-band.tsx exports `StepBand(props: { pack: PackId | "off"; step: number })`.
 *   It returns null for the pack "off", for a step with no family in the pack (Math 13 and 14, Zhongwen 14),
 *   and for a step outside 1 to 14. Otherwise it renders one element:
 *   `[data-testid="step-band"]` with `data-band="<band key>"`, `data-shape="<circle|triangle|square|hexagon>"`,
 *   `data-step="<step>"`, the class `subject-band--<shape>`, the inline style `background-color: <fill>` and
 *   `color: <text>`, and the step number as its text content.
 * - components/lesson/lesson-step-rail.tsx: `LessonStepRail` gains the optional prop `pack?: PackId | "off"`.
 *   With a pack the rail renders exactly one `[data-testid="step-band"]`, the band of the open step. With no
 *   pack or `"off"`, or when the open step has no family, it renders none and the markup is equal to the markup
 *   with no prop.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-sound", () => ({ useSound: () => ({ muted: false, setMuted: vi.fn(), play: vi.fn() }) }));

import { renderWithMessages } from "@/components/__tests__/helpers/render-with-messages";
import { LessonStepRail } from "@/components/lesson/lesson-step-rail";

/**
 * Loads a module through a variable specifier and fails an assertion when the module is absent.
 * @param specifier The module path relative to this test file.
 * @param requirement The contract message shown when the module is absent.
 * @returns The loaded module.
 */
async function loadModule<T>(specifier: string, requirement: string): Promise<T> {
  try {
    return (await import(/* @vite-ignore */ specifier)) as T;
  } catch (error) {
    expect(error, requirement).toBeUndefined();
    throw error;
  }
}

/**
 * Loads the step band component under test.
 * @returns The component.
 */
async function loadStepBand(): Promise<typeof import("../step-band").StepBand> {
  const mod = await loadModule<typeof import("../step-band")>("../step-band", "Red: components/subjects/step-band.tsx must exist and export StepBand");
  expect(typeof mod.StepBand).toBe("function");
  return mod.StepBand;
}

/**
 * Converts a hex colour to the `rgb(...)` text that jsdom reports for an inline style.
 * @param hex A `#rrggbb` colour.
 * @returns The `rgb(r, g, b)` text.
 */
function rgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

/** The eight fill and text pairs of the spec (FR-2), with a base step of each family. */
const FAMILIES = [
  { pack: "math", key: "see", shape: "circle", fill: "#fed7aa", text: "#7c2d12", step: 1 },
  { pack: "math", key: "learn", shape: "triangle", fill: "#dbeafe", text: "#1e3a8a", step: 3 },
  { pack: "math", key: "do", shape: "square", fill: "#ccfbf1", text: "#134e4a", step: 5 },
  { pack: "math", key: "tell", shape: "hexagon", fill: "#ede9fe", text: "#4c1d95", step: 7 },
  { pack: "zhongwen", key: "meet", shape: "circle", fill: "#f5d0fe", text: "#701a75", step: 1 },
  { pack: "zhongwen", key: "read", shape: "triangle", fill: "#99f6e4", text: "#134e4a", step: 3 },
  { pack: "zhongwen", key: "do", shape: "square", fill: "#fde68a", text: "#78350f", step: 4 },
  { pack: "zhongwen", key: "tell", shape: "hexagon", fill: "#e7e5e4", text: "#1c1917", step: 8 },
] as const;

/** Every base step with a family, for each pack, written out from the spec table of FR-2. */
const BAND_OF_STEP = {
  math: { 1: "see", 2: "see", 3: "learn", 4: "learn", 5: "do", 6: "do", 7: "tell", 8: "tell", 9: "do", 10: "do", 11: "tell", 12: "tell" },
  zhongwen: { 1: "meet", 2: "meet", 3: "read", 4: "do", 5: "read", 6: "do", 7: "read", 8: "tell", 9: "do", 10: "do", 11: "do", 12: "tell", 13: "tell" },
} as const;

afterEach(cleanup);

describe("StepBand (FR-2, AC-2)", () => {
  it.each(FAMILIES)("holds the shape, the fill, the text colour and the step number of $pack $key", async ({ pack, key, shape, fill, text, step }) => {
    const StepBand = await loadStepBand();
    const { container } = render(<StepBand pack={pack} step={step} />);
    const band = container.querySelector<HTMLElement>('[data-testid="step-band"]');
    expect(band).not.toBeNull();
    expect(band).toHaveAttribute("data-band", key);
    expect(band).toHaveAttribute("data-shape", shape);
    expect(band).toHaveAttribute("data-step", String(step));
    expect(band).toHaveClass(`subject-band--${shape}`);
    expect(band!.style.backgroundColor).toBe(rgb(fill));
    expect(band!.style.color).toBe(rgb(text));
    expect(band!.textContent?.trim()).toBe(String(step));
  });

  it.each(Object.entries(BAND_OF_STEP).flatMap(([pack, steps]) => Object.entries(steps).map(([step, key]) => [pack, Number(step), key] as const)))(
    "gives %s step %i the family %s",
    async (pack, step, key) => {
      const StepBand = await loadStepBand();
      const { container } = render(<StepBand pack={pack as "math" | "zhongwen"} step={step} />);
      expect(container.querySelector('[data-testid="step-band"]')).toHaveAttribute("data-band", key);
    },
  );

  it.each([
    ["math", 13],
    ["math", 14],
    ["zhongwen", 14],
    ["math", 0],
    ["zhongwen", 15],
  ] as const)("holds no band for %s step %i", async (pack, step) => {
    const StepBand = await loadStepBand();
    const { container } = render(<StepBand pack={pack} step={step} />);
    expect(container.querySelector('[data-testid="step-band"]')).toBeNull();
    expect(container.innerHTML).toBe("");
  });

  it("holds no band for the pack off", async () => {
    const StepBand = await loadStepBand();
    const { container } = render(<StepBand pack="off" step={3} />);
    expect(container.innerHTML).toBe("");
  });
});

const STEP_NAMES = Array.from({ length: 14 }, (_, index) => `Step name ${index + 1}`);

/**
 * Renders the rail with an optional pack.
 * @param current The open step.
 * @param pack The pack prop; undefined leaves the prop out.
 * @returns The container of the render.
 */
function renderRail(current: number, pack: "math" | "zhongwen" | "off" | undefined): HTMLElement {
  const Rail = LessonStepRail as unknown as (p: Record<string, unknown>) => React.ReactElement;
  const props: Record<string, unknown> = { steps: STEP_NAMES, current };
  if (pack !== undefined) props.pack = pack;
  return renderWithMessages(<Rail {...props} />).container;
}

/**
 * Removes the volatile React ids from rail markup, so two renders compare equal.
 * @param html The markup.
 * @returns The markup without useId values.
 */
function stripIds(html: string): string {
  return html.replace(/«[^»\n]*»/g, "USE_ID").replace(/:r[0-9a-z]+:/gi, "USE_ID").replace(/_r_[0-9a-z]+_/gi, "USE_ID");
}

describe("LessonStepRail with a pack (FR-2, AC-6)", () => {
  it("mounts the band of the open step, once", () => {
    const container = renderRail(3, "math");
    const bands = container.querySelectorAll('[data-testid="step-band"]');
    expect(bands).toHaveLength(1);
    expect(bands[0]).toHaveAttribute("data-step", "3");
    expect(bands[0]).toHaveAttribute("data-band", "learn");
    expect(bands[0]).toHaveAttribute("data-shape", "triangle");
  });

  it("follows the open step and the pack (zhongwen step 8 is Tell)", () => {
    const container = renderRail(8, "zhongwen");
    const bands = container.querySelectorAll('[data-testid="step-band"]');
    expect(bands).toHaveLength(1);
    expect(bands[0]).toHaveAttribute("data-band", "tell");
    expect(bands[0]).toHaveAttribute("data-shape", "hexagon");
  });

  it.each([
    ["math", 13],
    ["math", 14],
    ["zhongwen", 14],
  ] as const)("mounts no band when the open step has no family (%s step %i)", (pack, current) => {
    expect(renderRail(current, pack).querySelectorAll('[data-testid="step-band"]')).toHaveLength(0);
  });

  it("keeps the 14 segments and the 14 list items with a pack", () => {
    const container = renderRail(3, "zhongwen");
    expect(container.querySelectorAll(".lf-steps > span")).toHaveLength(14);
    expect(container.querySelectorAll("ol > li")).toHaveLength(14);
  });

  it("renders the same markup with pack off as with no pack, and no band in either", () => {
    const bare = renderRail(3, undefined);
    const bareHtml = stripIds(bare.innerHTML);
    cleanup();
    const off = renderRail(3, "off");
    expect(stripIds(off.innerHTML)).toBe(bareHtml);
    expect(bareHtml).not.toContain("subject-");
    expect(bare.querySelectorAll('[data-testid="step-band"]')).toHaveLength(0);
  });

  it("control: with a pack the markup differs from the markup with no pack", () => {
    const bare = stripIds(renderRail(3, undefined).innerHTML);
    cleanup();
    const packed = stripIds(renderRail(3, "math").innerHTML);
    expect(packed).not.toBe(bare);
  });
});
