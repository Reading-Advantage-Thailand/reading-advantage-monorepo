// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.2): the Math flat work surface.
 * - components/subjects/math/work-surface.tsx exports `WorkSurface(props: { className?: string }): JSX.Element`.
 *   Root element: `div.subject-work-surface` with the inline style `background-color: #fff7ed` (the cream token).
 *   No element of the surface, the root included, takes a class that starts with `cq-`.
 *   The surface holds one fixture: `[data-testid="number-line"]` with 11 ticks `[data-tick="0"]` to
 *   `[data-tick="10"]` in order. Each tick shows its number as its text. The tick with the value 7 takes
 *   `data-selected="true"`; no other tick takes it.
 * - components/lesson/lesson-progress-bar.tsx: `LessonProgressBar` gains the optional prop `pack?: PackId | "off"`.
 *   With `pack="math"` and base step 3 open, the bar renders one `.subject-work-surface` next to the task, outside
 *   every `.cq-panel` and inside `.cq-content` when the bar sits in a Scene. No other step and no other pack
 *   (and no `pack` or `"off"`) renders the surface. The lesson keeps 14 steps: the rail shows 14 list items,
 *   `aria-valuemax="14"`, and 14 `.lf-steps` segments. No new file sits in `components/lesson/task/`.
 */
import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithMessages, withMessages } from "@/components/__tests__/helpers/render-with-messages";
import { QuizContext } from "@/contexts/question-context";
import { Scene } from "@/components/rpg/scene";

vi.mock("@/actions/flashcard", () => ({ saveArticleToFlashcard: vi.fn() }));
vi.mock("@/components/lesson/task", () => {
  const stub = (name: string) =>
    function TaskStub() {
      return <div data-testid="task">{name}</div>;
    };
  return {
    TaskIntroduction: stub("intro"),
    TaskCollection: stub("collection"),
    TaskVocabularyCollection: stub("vocab-collection"),
    TaskReading: stub("reading"),
    TaskMultipleChoice: stub("mc"),
    TaskShortAnswer: stub("sa"),
    TaskVocabularyFlashcards: stub("vocab-cards"),
    TaskVocabularyMatching: stub("vocab-matching"),
    TaskVocabularyGame: stub("vocab-game"),
    TaskSentenceFlashcards: stub("sentence-cards"),
    TaskSentenceActivities: stub("sentence-activities"),
    TaskLanguageQuestions: stub("language"),
    TaskLessonSummary: stub("summary"),
  };
});

import LessonProgressBar from "@/components/lesson/lesson-progress-bar";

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
 * Loads the work surface component under test.
 * @returns The component.
 */
async function loadWorkSurface(): Promise<typeof import("../work-surface").WorkSurface> {
  const mod = await loadModule<typeof import("../work-surface")>(
    "../work-surface",
    "Red: components/subjects/math/work-surface.tsx must exist and export WorkSurface",
  );
  expect(typeof mod.WorkSurface).toBe("function");
  return mod.WorkSurface;
}

/**
 * Lists every element of a root (the root included) whose class starts with a prefix.
 * @param root The root element.
 * @param prefix The class prefix.
 * @returns The offending elements.
 */
function elementsWithClassPrefix(root: Element, prefix: string): Element[] {
  return [root, ...root.querySelectorAll("*")].filter((el) => [...el.classList].some((name) => name.startsWith(prefix)));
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

afterEach(cleanup);

describe("WorkSurface (FR-3, D-6, AC-3)", () => {
  it("is a flat cream box with the cream token as its inline background", async () => {
    const WorkSurface = await loadWorkSurface();
    const { container } = render(<WorkSurface />);
    const surface = container.querySelector(".subject-work-surface") as HTMLElement | null;
    expect(surface).not.toBeNull();
    expect(surface!.style.backgroundColor).toBe(rgb("#fff7ed"));
  });

  it("holds no cq- class on the surface or on any descendant, and it has descendants (A4)", async () => {
    const WorkSurface = await loadWorkSurface();
    const { container } = render(<WorkSurface />);
    const surface = container.querySelector(".subject-work-surface")!;
    expect(surface.querySelectorAll("*").length).toBeGreaterThan(10);
    expect(elementsWithClassPrefix(surface, "cq-")).toEqual([]);
  });

  it("control: the class scan reports a cq- class on a descendant", () => {
    const holder = document.createElement("div");
    holder.innerHTML = '<div class="subject-work-surface"><span class="cq-panel">x</span></div>';
    expect(elementsWithClassPrefix(holder.firstElementChild!, "cq-")).toHaveLength(1);
  });

  it("holds the number line from 0 to 10 with the value 7", async () => {
    const WorkSurface = await loadWorkSurface();
    const { container } = render(<WorkSurface />);
    const line = container.querySelector('[data-testid="number-line"]');
    expect(line).not.toBeNull();
    const ticks = [...line!.querySelectorAll("[data-tick]")];
    expect(ticks.map((tick) => tick.getAttribute("data-tick"))).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(ticks.map((tick) => tick.textContent?.trim())).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    const selected = ticks.filter((tick) => tick.getAttribute("data-selected") === "true");
    expect(selected.map((tick) => tick.getAttribute("data-tick"))).toEqual(["7"]);
  });

  it("renders inside .cq-content and outside every .cq-panel when it sits in a scene", async () => {
    const WorkSurface = await loadWorkSurface();
    const { container } = render(
      <Scene place="clearing">
        <WorkSurface />
      </Scene>,
    );
    const surface = container.querySelector(".subject-work-surface");
    expect(surface).not.toBeNull();
    expect(surface!.closest(".cq-content")).not.toBeNull();
    expect(surface!.closest(".cq-panel")).toBeNull();
  });
});

const article = { id: "article-1", title: "A Test Story" } as never;
const assignment = { id: "assignment-1", articleId: "article-1", article } as never;
const fetchMock = vi.fn();

/**
 * Renders the lesson progress bar inside a scene with a stored progress value.
 * @param task The lesson step that the stored progress opens.
 * @param pack The pack prop; undefined leaves the prop out.
 * @returns The container of the render.
 */
async function renderLesson(task: number, pack: "math" | "zhongwen" | "off" | undefined): Promise<HTMLElement> {
  const progress = Math.round((task / 14) * 100);
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ userLessonProgress: { progress, timeSpent: 5 } }) });
  // The `pack` prop does not exist on LessonProgressBar yet, so the call goes through a loose type until Green adds it.
  const Bar = LessonProgressBar as unknown as (p: Record<string, unknown>) => React.ReactElement;
  const props: Record<string, unknown> = { source: "assignment", assignment };
  if (pack !== undefined) props.pack = pack;
  const view = renderWithMessages(
    withMessages(
      <QuizContext.Provider value={{ timer: 5, setPaused: vi.fn(), setTimer: vi.fn() }}>
        <Scene place="clearing">
          <Bar {...props} />
        </Scene>
      </QuizContext.Provider>,
      "en",
    ),
  );
  // The bar opens task 1 first and the stored progress opens the real step after a short timer.
  await waitFor(() => expect(view.container.querySelector(`[role="progressbar"][aria-valuenow="${task}"]`)).not.toBeNull(), { timeout: 3000 });
  return view.container;
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the work surface in base step 3 (AC-3)", () => {
  it("renders once in base step 3 with the Math pack, inside .cq-content and outside .cq-panel", async () => {
    const container = await renderLesson(3, "math");
    expect(screen.getByText("reading")).toBeInTheDocument();
    const surfaces = container.querySelectorAll(".subject-work-surface");
    expect(surfaces).toHaveLength(1);
    expect(surfaces[0].closest(".cq-content")).not.toBeNull();
    expect(surfaces[0].closest(".cq-panel")).toBeNull();
    expect(elementsWithClassPrefix(surfaces[0], "cq-")).toEqual([]);
  });

  it.each([2, 4, 5, 9, 10, 13, 14])("renders no surface in base step %i with the Math pack", async (task) => {
    const container = await renderLesson(task, "math");
    expect(container.querySelectorAll(".subject-work-surface")).toHaveLength(0);
  });

  it.each<["zhongwen" | "off" | undefined]>([["zhongwen"], ["off"], [undefined]])("renders no surface in base step 3 for pack %s", async (pack) => {
    const container = await renderLesson(3, pack);
    expect(screen.getByText("reading")).toBeInTheDocument();
    expect(container.querySelectorAll(".subject-work-surface")).toHaveLength(0);
  });

  it("keeps the lesson at fourteen steps with the Math pack: 14 list items, 14 segments, a maximum of 14", async () => {
    const container = await renderLesson(3, "math");
    const bar = container.querySelector('[role="progressbar"]')!;
    expect(bar).toHaveAttribute("aria-valuemax", "14");
    expect(container.querySelectorAll(".lf-steps > span")).toHaveLength(14);
    expect(container.querySelectorAll("ol > li")).toHaveLength(14);
  });
});

describe("the card adds no lesson task file (FR-3)", () => {
  it("keeps the task folder at its 15 files", () => {
    const folder = path.resolve(__dirname, "../../../lesson/task");
    const files = fs.readdirSync(folder).filter((name) => fs.statSync(path.join(folder, name)).isFile());
    expect(files.sort()).toEqual([
      "index.ts",
      "task-collection.tsx",
      "task-header.tsx",
      "task-introduction.tsx",
      "task-language-questions.tsx",
      "task-lesson-summary.tsx",
      "task-multiple-choice.tsx",
      "task-reading.tsx",
      "task-sentence-activities.tsx",
      "task-sentence-flashcards.tsx",
      "task-short-answer.tsx",
      "task-vocabulary-collection.tsx",
      "task-vocabulary-flashcards.tsx",
      "task-vocabulary-game.tsx",
      "task-vocabulary-matching.tsx",
    ]);
  });
});
