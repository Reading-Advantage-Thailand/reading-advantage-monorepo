// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.3): the Zhongwen script stack and its mount in the reading task.
 * - components/subjects/zhongwen/script-stack.tsx exports:
 *   - HANZI_SIZE_READING_PX = 32, HANZI_SIZE_CARD_PX = 96, PINYIN_SIZE_PX = 20 (numbers).
 *   - `ScriptStack(props: { sample?: ZhongwenSample })`; `sample` defaults to ZHONGWEN_SAMPLE
 *     (lib/rpg/subject-packs/zhongwen-sample).
 * - Markup of ScriptStack:
 *   - Root `[data-testid="script-stack"]`; one `[data-testid="syllable"]` cell for each syllable, in order.
 *     Every cell takes the same inline `style` attribute (non-empty), so the cells keep an equal width.
 *   - Each cell holds three layers in this order: `[data-layer="pinyin"]`, `[data-layer="hanzi"]`,
 *     `[data-layer="gloss"]`. The pinyin layer shows the pinyin text, the hanzi layer the hanzi, the gloss
 *     layer the syllable gloss slot (a `[TH: ...]` string).
 *   - Inline styles: the hanzi layer takes `font-size: 32px`, the pinyin layer `font-size: 20px`.
 *   - The toggle is `[data-testid="pinyin-toggle"]` (a <button type="button">) with `aria-pressed`: "true" while
 *     the pinyin shows (the initial state), "false" while it hides. A hidden pinyin layer takes the inline style
 *     `visibility: hidden` and never `display: none`; a shown one never takes `visibility: hidden`.
 *     The hanzi layer markup (outerHTML) never changes on the toggle.
 *   - A click on the hanzi layer of a cell selects that syllable: the CELL takes `data-selected="true"` (no other
 *     cell does; the hanzi layer markup stays the same). The selected cell shows its pinyin layer (not hidden,
 *     also while the toggle hides the pinyin) and its gloss layer. The gloss layers of the other cells take the
 *     inline style `visibility: hidden` (never `display: none`). A tap plays no audio and adds no <audio>.
 *   - `[data-testid="sentence-gloss"]` below the stack shows the sentence gloss slot at all times.
 *   - The stack holds no `cq-` class and no `subject-tone-` class (tone colour is for word cards only).
 * - components/lesson/task/task-reading.tsx: `TaskReading` gains the optional prop `pack?: PackId | "off"`.
 *   With `pack="zhongwen"` it renders `[data-testid="script-column"]`: a plain cream column (inline
 *   `background-color: #fffbeb`, no `cq-` class on it or below it) that holds one ScriptStack. The English
 *   passage with its tap-to-seek stays in the old panel outside the script column. With no pack, `"off"`, or
 *   `"math"` there is no script column.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Article } from "@/types";
import { TaskReading } from "@/components/lesson/task/task-reading";
import { renderWithMessages } from "@/components/__tests__/helpers/render-with-messages";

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
 * Loads the script stack module under test.
 * @returns The module.
 */
async function loadStack(): Promise<typeof import("../script-stack")> {
  const mod = await loadModule<typeof import("../script-stack")>(
    "../script-stack",
    "Red: components/subjects/zhongwen/script-stack.tsx must exist and export ScriptStack and the three size constants",
  );
  expect(typeof mod.ScriptStack).toBe("function");
  return mod;
}

/** The fixture sentence, written out literally: 我喜欢吃米饭. */
const HANZI = ["我", "喜", "欢", "吃", "米", "饭"];
const PINYIN = ["wǒ", "xǐ", "huan", "chī", "mǐ", "fàn"];

/**
 * Reads the cells of a rendered stack.
 * @param container The container of the render.
 * @returns The syllable cells.
 */
function cells(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[data-testid="syllable"]')];
}

/**
 * Reads one layer of one cell.
 * @param cell The syllable cell.
 * @param layer The layer name.
 * @returns The layer element.
 */
function layer(cell: HTMLElement, name: "pinyin" | "hanzi" | "gloss"): HTMLElement {
  return cell.querySelector<HTMLElement>(`[data-layer="${name}"]`)!;
}

/**
 * Collects the outerHTML of every hanzi layer.
 * @param container The container of the render.
 * @returns The markup list.
 */
function hanziMarkup(container: HTMLElement): string[] {
  return cells(container).map((cell) => layer(cell, "hanzi").outerHTML);
}

afterEach(cleanup);

describe("ScriptStack (FR-4, AC-4)", () => {
  it("exports the three sizes of the theme file", async () => {
    const mod = await loadStack();
    expect(mod.HANZI_SIZE_READING_PX).toBe(32);
    expect(mod.HANZI_SIZE_CARD_PX).toBe(96);
    expect(mod.PINYIN_SIZE_PX).toBe(20);
  });

  it("holds six cells in the order pinyin, hanzi, gloss, with the fixture text", async () => {
    const { ScriptStack } = await loadStack();
    const { container } = render(<ScriptStack />);
    const list = cells(container);
    expect(list).toHaveLength(6);
    for (const [index, cell] of list.entries()) {
      expect([...cell.querySelectorAll("[data-layer]")].map((el) => el.getAttribute("data-layer"))).toEqual(["pinyin", "hanzi", "gloss"]);
      expect(layer(cell, "hanzi").textContent).toBe(HANZI[index]);
      expect(layer(cell, "pinyin").textContent).toBe(PINYIN[index]);
      expect(layer(cell, "gloss").textContent).toMatch(/^\[TH: [^\]]+\]$/);
    }
    expect(container.querySelector('[data-testid="sentence-gloss"]')?.textContent).toMatch(/^\[TH: [^\]]+\]$/);
  });

  it("writes the sizes as inline styles and gives every cell the same inline style", async () => {
    const { ScriptStack } = await loadStack();
    const { container } = render(<ScriptStack />);
    for (const cell of cells(container)) {
      expect(layer(cell, "hanzi").style.fontSize).toBe("32px");
      expect(layer(cell, "pinyin").style.fontSize).toBe("20px");
    }
    const styles = cells(container).map((cell) => cell.getAttribute("style") ?? "");
    expect(styles[0].length).toBeGreaterThan(0);
    expect(new Set(styles).size).toBe(1);
  });

  it("holds no cq- class and no tone colour class", async () => {
    const { ScriptStack } = await loadStack();
    const { container } = render(<ScriptStack />);
    expect(container.querySelectorAll("*").length).toBeGreaterThan(18);
    expect(container.innerHTML).not.toMatch(/\bcq-/);
    expect(container.innerHTML).not.toContain("subject-tone-");
  });

  it("keeps the hanzi markup equal before and after the pinyin toggle, and keeps the hidden layer in the page", async () => {
    const { ScriptStack } = await loadStack();
    const { container } = render(<ScriptStack />);
    const toggle = container.querySelector<HTMLElement>('[data-testid="pinyin-toggle"]')!;
    expect(toggle).not.toBeNull();
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    for (const cell of cells(container)) expect(layer(cell, "pinyin").style.visibility).not.toBe("hidden");
    const before = hanziMarkup(container);
    expect(before.length).toBe(6);

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(hanziMarkup(container)).toEqual(before);
    for (const cell of cells(container)) {
      expect(layer(cell, "pinyin").style.visibility).toBe("hidden");
      expect(layer(cell, "pinyin").style.display).not.toBe("none");
      expect(layer(cell, "pinyin").textContent).not.toBe("");
    }

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(hanziMarkup(container)).toEqual(before);
    for (const cell of cells(container)) expect(layer(cell, "pinyin").style.visibility).not.toBe("hidden");
  });

  it("hides the gloss of an unselected cell by visibility and never by display", async () => {
    const { ScriptStack } = await loadStack();
    const { container } = render(<ScriptStack />);
    for (const cell of cells(container)) {
      expect(layer(cell, "gloss").style.visibility).toBe("hidden");
      expect(layer(cell, "gloss").style.display).not.toBe("none");
    }
  });
});

describe("a tap on a hanzi (D-23, strategy 5.10)", () => {
  it("selects the syllable and shows its pinyin and its gloss slot in place, with no hanzi change and no audio", async () => {
    const { ScriptStack } = await loadStack();
    const play = vi.spyOn(window.HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    const { container } = render(<ScriptStack />);
    const toggle = container.querySelector<HTMLElement>('[data-testid="pinyin-toggle"]')!;
    fireEvent.click(toggle); // the pinyin layer hides first
    const before = hanziMarkup(container);

    fireEvent.click(layer(cells(container)[3], "hanzi")); // the syllable 吃

    const list = cells(container);
    expect(list.map((cell) => cell.getAttribute("data-selected") === "true")).toEqual([false, false, false, true, false, false]);
    expect(layer(list[3], "pinyin").style.visibility).not.toBe("hidden");
    expect(layer(list[3], "pinyin").textContent).toBe("chī");
    expect(layer(list[3], "gloss").style.visibility).not.toBe("hidden");
    expect(layer(list[3], "gloss").textContent).toBe("[TH: gloss of the word 吃]");
    expect(layer(list[0], "pinyin").style.visibility).toBe("hidden");
    expect(layer(list[0], "gloss").style.visibility).toBe("hidden");
    expect(hanziMarkup(container)).toEqual(before);
    expect(container.querySelector("audio")).toBeNull();
    expect(document.querySelector("audio")).toBeNull();
    expect(play).not.toHaveBeenCalled();
    play.mockRestore();
  });

  it("control: a tap on another syllable moves the selection", async () => {
    const { ScriptStack } = await loadStack();
    const { container } = render(<ScriptStack />);
    fireEvent.click(layer(cells(container)[3], "hanzi"));
    fireEvent.click(layer(cells(container)[1], "hanzi")); // the syllable 喜
    const list = cells(container);
    expect(list.map((cell) => cell.getAttribute("data-selected") === "true")).toEqual([false, true, false, false, false, false]);
    expect(layer(list[1], "gloss").textContent).toBe("[TH: gloss of the word 喜欢]");
    expect(layer(list[1], "gloss").style.visibility).not.toBe("hidden");
    expect(layer(list[3], "gloss").style.visibility).toBe("hidden");
  });
});

const article: Article = {
  id: "article-1",
  title: "A Test Story",
  summary: "",
  translatedSummary: null,
  translatedPassage: null,
  imageDescription: "",
  passage: "Alpha beta gamma.",
  createdAt: new Date(0),
  rating: 1,
  type: "story",
  cefrLevel: "A1",
  raLevel: 1,
  genre: "fiction",
  audioUrl: "/audio/article-1.mp3",
  sentences: [
    {
      sentence: "Alpha beta gamma.",
      startTime: 0,
      endTime: 3,
      words: [
        { word: "Alpha", start: 0, end: 1 },
        { word: "beta", start: 1, end: 2 },
        { word: "gamma.", start: 2, end: 3 },
      ],
    },
  ],
};

type ReadingPack = "zhongwen" | "math" | "off" | undefined;

/**
 * Renders the reading task with an optional pack.
 * @param pack The pack prop; undefined leaves the prop out.
 * @returns The container of the render.
 */
function renderReading(pack: ReadingPack): HTMLElement {
  const Reading = TaskReading as unknown as (p: Record<string, unknown>) => React.ReactElement;
  const props: Record<string, unknown> = { article, enableTranslation: false };
  if (pack !== undefined) props.pack = pack;
  return renderWithMessages(<Reading {...props} />).container;
}

describe("the reading task mount (FR-4)", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => undefined;
    HTMLElement.prototype.hasPointerCapture = () => false;
    HTMLElement.prototype.setPointerCapture = () => undefined;
    HTMLElement.prototype.releasePointerCapture = () => undefined;
    const proto = window.HTMLMediaElement.prototype;
    vi.spyOn(proto, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(proto, "pause").mockImplementation(() => undefined);
    vi.spyOn(proto, "load").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mounts the script stack in a plain cream column that holds no cq- class", () => {
    const container = renderReading("zhongwen");
    const column = container.querySelector<HTMLElement>('[data-testid="script-column"]');
    expect(column, "Red: TaskReading with pack zhongwen renders [data-testid=script-column]").not.toBeNull();
    expect(column!.style.backgroundColor).toBe("rgb(255, 251, 235)");
    expect(column!.querySelector('[data-testid="script-stack"]')).not.toBeNull();
    expect(column!.querySelectorAll('[data-testid="syllable"]')).toHaveLength(6);
    const holders = [column!, ...column!.querySelectorAll("*")].filter((el) => [...el.classList].some((name) => name.startsWith("cq-")));
    expect(holders).toEqual([]);
  });

  it("keeps the English passage and its tap-to-seek outside the script column, in the old panel", () => {
    const container = renderReading("zhongwen");
    const column = container.querySelector('[data-testid="script-column"]');
    expect(column).not.toBeNull();
    const passage = [...container.querySelectorAll("*")].find((el) => el.children.length === 0 && el.textContent === "Alpha");
    expect(passage, "the English word Alpha stays in the page").toBeDefined();
    expect(column!.contains(passage!)).toBe(false);
    expect(passage!.closest(".cq-panel")).not.toBeNull();
    expect(container.querySelector("audio")).not.toBeNull();
  });

  it("holds no tone colour class in the reading text render (AC-5)", () => {
    const container = renderReading("zhongwen");
    expect(container.querySelector('[data-testid="script-column"]')).not.toBeNull();
    expect(container.innerHTML).not.toContain("subject-tone-");
  });

  it.each<[string, ReadingPack]>([
    ["no pack", undefined],
    ["pack off", "off"],
    ["pack math", "math"],
  ])("renders no script column for %s", (_label, pack) => {
    const container = renderReading(pack);
    expect(container.querySelector('[data-testid="script-column"]')).toBeNull();
    expect(container.querySelector('[data-testid="script-stack"]')).toBeNull();
    expect(container.querySelector(".cq-panel")).not.toBeNull();
  });
});
