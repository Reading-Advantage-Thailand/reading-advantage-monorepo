// @vitest-environment jsdom
/**
 * Review round r3 (findings C-F2 keyboard, C-F5 toggle size, C-F6 names and values, C-F1 and C-F3 class hooks):
 * - ScriptStack: the root takes the class `subject-script`; each hanzi layer is a real `<button type="button">`
 *   (keeps `data-layer="hanzi"`) with an accessible name that holds the hanzi; Enter and Space select it; the
 *   pinyin toggle is at least 44 px tall and wide (inline style, because jsdom reads no stylesheet).
 * - WordCard: the root takes the class `subject-word-tile` (the cream tile of `styles/subjects.css`).
 * - BridgeProgress and PaintedSigns: `role="progressbar"` with an accessible name, `aria-valuemin` 0,
 *   `aria-valuemax` 14, `aria-valuenow` the shown count and `aria-valuetext` in English.
 * - WorkSurface: the number line is a labelled group; tick 7 takes `aria-current="true"` and the class
 *   `subject-tick--selected`; no other tick takes either.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { BridgeProgress } from "../math/bridge-progress";
import { WorkSurface } from "../math/work-surface";
import { PaintedSigns } from "../zhongwen/painted-signs";
import { ScriptStack } from "../zhongwen/script-stack";
import { WordCard } from "../zhongwen/word-card";
import { ZHONGWEN_SAMPLE } from "@/lib/rpg/subject-packs/zhongwen-sample";

/** The Thai code point range U+0E00 to U+0E7F, built from code points so this file holds no Thai character. */
const THAI_RANGE = new RegExp(`[${String.fromCharCode(0x0e00)}-${String.fromCharCode(0x0e7f)}]`);

afterEach(cleanup);

/** The hanzi layers of a rendered stack. */
function hanziLayers(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[data-layer="hanzi"]')];
}

describe("ScriptStack keyboard and touch (C-F2, C-F5)", () => {
  it("renders every hanzi as a real button with an accessible name that holds the hanzi", () => {
    const { container } = render(<ScriptStack />);
    const layers = hanziLayers(container);
    expect(layers).toHaveLength(6);
    for (const [index, layer] of layers.entries()) {
      expect(layer.tagName).toBe("BUTTON");
      expect(layer).toHaveAttribute("type", "button");
      expect(layer.tabIndex).toBeGreaterThanOrEqual(0);
      expect(layer.textContent).toBe(ZHONGWEN_SAMPLE.syllables[index].hanzi);
      expect(screen.getAllByRole("button", { name: new RegExp(ZHONGWEN_SAMPLE.syllables[index].hanzi) }).length).toBeGreaterThan(0);
    }
  });

  it("selects a syllable from the keyboard with Enter and with Space", async () => {
    const user = userEvent.setup();
    const { container } = render(<ScriptStack />);
    fireEvent.click(container.querySelector('[data-testid="pinyin-toggle"]')!); // the pinyin hides first
    const layers = hanziLayers(container);
    layers[3].focus();
    expect(layers[3]).toHaveFocus();
    await user.keyboard("{Enter}");
    const selected = () => [...container.querySelectorAll('[data-testid="syllable"]')].map((cell) => cell.getAttribute("data-selected") === "true");
    expect(selected()).toEqual([false, false, false, true, false, false]);
    layers[1].focus();
    await user.keyboard(" ");
    expect(selected()).toEqual([false, true, false, false, false, false]);
    const cell = container.querySelectorAll<HTMLElement>('[data-testid="syllable"]')[1];
    expect(within(cell).getByText("xǐ").style.visibility).not.toBe("hidden");
  });

  it("reaches the hanzi buttons by Tab after the toggle", async () => {
    const user = userEvent.setup();
    const { container } = render(<ScriptStack />);
    await user.tab();
    expect(container.querySelector('[data-testid="pinyin-toggle"]')).toHaveFocus();
    await user.tab();
    expect(hanziLayers(container)[0]).toHaveFocus();
  });

  it("keeps the hanzi markup fixed on the pinyin toggle", () => {
    const { container } = render(<ScriptStack />);
    const before = hanziLayers(container).map((layer) => layer.outerHTML);
    fireEvent.click(container.querySelector('[data-testid="pinyin-toggle"]')!);
    expect(hanziLayers(container).map((layer) => layer.outerHTML)).toEqual(before);
  });

  it("makes the pinyin toggle at least 44 px tall and wide", () => {
    const { container } = render(<ScriptStack />);
    const toggle = container.querySelector<HTMLElement>('[data-testid="pinyin-toggle"]')!;
    expect(parseFloat(toggle.style.minHeight)).toBeGreaterThanOrEqual(44);
    expect(parseFloat(toggle.style.minWidth)).toBeGreaterThanOrEqual(44);
    expect(toggle.style.minHeight).toMatch(/px$/);
  });

  it("takes the class that the stylesheet uses for the font family", () => {
    const { container } = render(<ScriptStack />);
    expect(container.querySelector('[data-testid="script-stack"]')).toHaveClass("subject-script");
  });
});

describe("WordCard tile class (C-F3, C-F1)", () => {
  it("takes the cream tile class on its root and keeps the tone class on the pinyin only", () => {
    const { container } = render(<WordCard syllable={ZHONGWEN_SAMPLE.syllables[0]} />);
    const card = container.querySelector('[data-testid="word-card"]')!;
    expect(card).toHaveClass("subject-word-tile");
    expect([...card.classList].some((name) => name.startsWith("subject-tone-"))).toBe(false);
    expect(card.querySelector('[data-part="pinyin"]')).toHaveClass("subject-tone-3");
  });
});

describe("home progress names and values (C-F6)", () => {
  it.each([
    ["bridge", (finished: number) => <BridgeProgress finished={finished} />, "bridge-progress"],
    ["signs", (finished: number) => <PaintedSigns finished={finished} />, "painted-signs"],
  ] as const)("exposes the %s as a progressbar with a name and a value", (_label, make, testId) => {
    const { container } = render(make(6));
    const bar = container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;
    expect(bar).toHaveAttribute("role", "progressbar");
    expect(bar.getAttribute("aria-label")).toBeTruthy();
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "14");
    expect(bar).toHaveAttribute("aria-valuenow", "6");
    expect(bar).toHaveAttribute("aria-valuetext", "6 lessons finished");
    expect(screen.getByRole("progressbar", { name: bar.getAttribute("aria-label")! })).toBe(bar);
  });

  it.each([
    [0, "0", "0 lessons finished"],
    [1, "1", "1 lesson finished"],
    [40, "14", "40 lessons finished"],
    [-3, "0", "0 lessons finished"],
  ])("reads %i finished lessons as value %s and text %j", (finished, now, text) => {
    for (const make of [() => <BridgeProgress finished={finished} />, () => <PaintedSigns finished={finished} />]) {
      const { container } = render(make());
      const bar = container.querySelector('[role="progressbar"]')!;
      expect(bar).toHaveAttribute("aria-valuenow", now);
      expect(bar).toHaveAttribute("aria-valuetext", text);
      cleanup();
    }
  });

  it("holds no Thai character in the new strings", () => {
    const { container } = render(
      <>
        <BridgeProgress finished={3} />
        <PaintedSigns finished={3} />
        <WorkSurface />
      </>,
    );
    expect(container.innerHTML).not.toMatch(THAI_RANGE);
  });
});

describe("WorkSurface number line (C-F6)", () => {
  it("labels the number line and marks tick 7 as the current value, visibly", () => {
    const { container } = render(<WorkSurface />);
    const line = container.querySelector<HTMLElement>('[data-testid="number-line"]')!;
    expect(line).toHaveAttribute("role", "group");
    expect(line.getAttribute("aria-label")).toBeTruthy();
    const ticks = [...line.querySelectorAll<HTMLElement>("[data-tick]")];
    const current = ticks.filter((tick) => tick.getAttribute("aria-current") === "true");
    expect(current.map((tick) => tick.getAttribute("data-tick"))).toEqual(["7"]);
    expect(ticks.filter((tick) => tick.classList.contains("subject-tick--selected")).map((tick) => tick.getAttribute("data-tick"))).toEqual(["7"]);
    expect(ticks[7]).toHaveAttribute("data-selected", "true");
  });
});
