// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.9): the optional `pack` prop runs down the lesson tree (D-20).
 * The prop type is `pack?: PackId | "off"` (PackId from lib/rpg/subject-packs/schema) on:
 * - `LessonCard` (components/lesson/lesson-card.tsx): passes `pack` to `LessonProgressBar` as it got it.
 * - `LessonProgressBar` (components/lesson/lesson-progress-bar.tsx): passes `pack` to `LessonStepRail`, and to
 *   `TaskReading` (steps 3 and 5), `TaskVocabularyFlashcards` (step 9), `TaskVocabularyGame` (step 10) and
 *   `TaskSentenceFlashcards` (step 11), each as it got it (undefined stays undefined).
 * - `LessonStepRail`, `TaskReading`, `TaskVocabularyGame`, `LessonFlashcardGame`: take `pack`.
 *   `TaskVocabularyFlashcards` and `TaskSentenceFlashcards` take `pack` and pass it to `LessonFlashcardGame`.
 * - `TaskVocabularyGame` (components/lesson/task/task-vocabulary-game.tsx): its `Scene place="arena"` takes the
 *   same `pack`. With `zhongwen` the backdrop is the pack backdrop (`fresh-market`). With `math` the Math pack has
 *   no `arena` mapping, so the scene shows the shared arena files.
 * - The prop is optional: with no prop and with `"off"`, the markup of each component is equal.
 * - The existing tests under components/lesson/ render these components with no pack and must stay green:
 *   Green also runs `pnpm --dir apps/primary-advantage exec vitest run components/lesson` (strategy 5.3).
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QuizContext } from "@/contexts/question-context";
import { FlashcardType } from "@/types/enum";

const mocks = vi.hoisted(() => ({
  input: vi.fn(),
  results: vi.fn(),
  getLessonFlashcards: vi.fn(),
  getArticleForLesson: vi.fn(),
  getAssignmentById: vi.fn(),
}));

// The identity next-intl mock is deliberate: it pins translation keys as the observable contract.
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("@/hooks/use-sound", () => ({ useSound: () => ({ muted: false, setMuted: vi.fn(), play: vi.fn() }) }));
vi.mock("@reading-advantage/auth-client", () => ({
  useAuth: () => ({ user: { id: "user-1" }, refresh: vi.fn() }),
  useSession: () => ({ user: { id: "user-1", level: 1 } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/actions/flashcard", () => ({
  getLessonFlashcards: (...args: unknown[]) => mocks.getLessonFlashcards(...args),
  getDeckCards: vi.fn(),
  reviewCard: vi.fn(async () => ({ success: true })),
  saveArticleToFlashcard: vi.fn(),
}));
vi.mock("@/actions/user", () => ({ updateUserActivity: vi.fn() }));
vi.mock("@/actions/lesson-games", () => ({
  getLessonGameInputAction: (...args: unknown[]) => mocks.input(...args),
  getLessonGameResultsAction: (...args: unknown[]) => mocks.results(...args),
}));
vi.mock("@/components/games/game-host", () => ({ GameHost: () => <div data-testid="host" /> }));
vi.mock("@/components/lesson/games/lesson-matching-game", () => ({ default: () => <div data-testid="matching" /> }));
vi.mock("@/server/models/lessonModel", () => ({ getArticleForLesson: (...args: unknown[]) => mocks.getArticleForLesson(...args) }));
vi.mock("@/server/models/assignmentModel", () => ({ default: (...args: unknown[]) => mocks.getAssignmentById(...args) }));
// The task index is stubbed for the progress bar tests. Each stub shows the pack prop that it got.
vi.mock("@/components/lesson/task", () => {
  const stub = (name: string) =>
    function TaskStub(props: { pack?: string }) {
      return (
        <div data-testid="task" data-name={name} data-pack={String(props.pack)}>
          {name}
        </div>
      );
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

import LessonCard from "@/components/lesson/lesson-card";
import LessonProgressBar from "@/components/lesson/lesson-progress-bar";
import { LessonStepRail } from "@/components/lesson/lesson-step-rail";
import { LessonFlashcardGame } from "@/components/lesson/games/lesson-flashcard-game";
import { TaskReading } from "@/components/lesson/task/task-reading";
import TaskVocabularyGame from "@/components/lesson/task/task-vocabulary-game";
import TaskVocabularyFlashcards from "@/components/lesson/task/task-vocabulary-flashcards";
import TaskSentenceFlashcards from "@/components/lesson/task/task-sentence-flashcards";

type Pack = "math" | "zhongwen" | "off" | undefined;
type Loose = (props: Record<string, unknown>) => ReactElement;

/**
 * Builds a loosely typed element, so the test compiles before the `pack` prop exists.
 * @param Component The component under test.
 * @param props The props.
 * @param pack The pack prop; undefined leaves the prop out.
 * @returns The element.
 */
function withPack(Component: unknown, props: Record<string, unknown>, pack: Pack): ReactElement {
  const Loose = Component as Loose;
  return <Loose {...props} {...(pack === undefined ? {} : { pack })} />;
}

/**
 * Removes the volatile React ids and the stub pack attribute from markup, so two renders compare equal.
 * @param html The markup.
 * @returns The comparable markup.
 */
function comparable(html: string): string {
  return html
    .replace(/«[^»\n]*»/g, "USE_ID")
    .replace(/:r[0-9a-z]+:/gi, "USE_ID")
    .replace(/_r_[0-9a-z]+_/gi, "USE_ID")
    .replace(/ data-pack="[^"]*"/g, "");
}

const article = { id: "article-1", title: "A Test Story", passage: "Alpha beta gamma.", audioUrl: "/audio/a.mp3", sentences: [] } as never;
const assignment = { id: "assignment-1", articleId: "article-1", article } as never;
const fetchMock = vi.fn();

/**
 * Renders the progress bar at one lesson step with the task stubs.
 * @param task The lesson step that the stored progress opens.
 * @param pack The pack prop.
 * @returns The container of the render.
 */
async function renderBar(task: number, pack: Pack): Promise<HTMLElement> {
  const progress = Math.round((task / 14) * 100);
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ userLessonProgress: { progress, timeSpent: 5 } }) });
  const { container } = render(
    <QuizContext.Provider value={{ timer: 5, setPaused: vi.fn(), setTimer: vi.fn() }}>
      {withPack(LessonProgressBar, { source: "assignment", assignment }, pack)}
    </QuizContext.Provider>,
  );
  // The bar opens task 1 first and the stored progress opens the real step after a short timer.
  await waitFor(() => expect(container.querySelector(`[role="progressbar"][aria-valuenow="${task}"]`)).not.toBeNull(), { timeout: 3000 });
  return container;
}

/**
 * Collects every element of a React element tree that has a given type.
 * @param node The root node.
 * @param type The component type to find.
 * @returns The matching elements.
 */
function findElements(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap((child) => findElements(child, type));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Record<string, unknown>>;
  const own = element.type === type ? [element] : [];
  return [...own, ...findElements(element.props.children as ReactNode, type)];
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  Element.prototype.scrollIntoView = () => undefined;
  const proto = window.HTMLMediaElement.prototype;
  vi.spyOn(proto, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(proto, "pause").mockImplementation(() => undefined);
  vi.spyOn(proto, "load").mockImplementation(() => undefined);
  mocks.getLessonFlashcards.mockResolvedValue({ cards: [{ id: "c1", word: "adventure", definition: { en: "An exciting experience." }, sentence: "The dog runs.", translation: { th: "The dog moves." }, state: "NEW" }] });
  const word = (n: number) => ({ id: `w${n}`, term: `word${n}`, translation: `t${n}` });
  mocks.input.mockResolvedValue({ success: true, input: { schemaVersion: 1, id: "lesson:article-1", level: "A1", vocabulary: Array.from({ length: 10 }, (_, i) => word(i)), sentences: [] } });
  mocks.results.mockResolvedValue({ success: true, results: { latest: [], totalXp: 0 } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("LessonProgressBar passes the pack down (D-20, AC-18)", () => {
  it.each([
    [3, "reading"],
    [5, "reading"],
    [9, "vocab-cards"],
    [10, "vocab-game"],
    [11, "sentence-cards"],
  ] as const)("hands the pack zhongwen to the task of step %i (%s)", async (task, name) => {
    await renderBar(task, "zhongwen");
    const stub = screen.getByTestId("task");
    expect(stub).toHaveAttribute("data-name", name);
    expect(stub).toHaveAttribute("data-pack", "zhongwen");
  });

  it.each([
    [3, "off"],
    [9, "off"],
    [10, "off"],
    [3, "undefined"],
    [10, "undefined"],
    [11, "undefined"],
  ] as const)("hands the pack as it got it to the task of step %i: %s", async (task, expected) => {
    await renderBar(task, expected === "off" ? "off" : undefined);
    expect(screen.getByTestId("task")).toHaveAttribute("data-pack", expected);
  });

  it("hands the pack to the step rail: the open step shows the band of its family", async () => {
    const container = await renderBar(3, "zhongwen");
    const bands = container.querySelectorAll('[data-testid="step-band"]');
    expect(bands).toHaveLength(1);
    expect(bands[0]).toHaveAttribute("data-band", "read");
  });

  it("control: the rail shows no band when the bar gets no pack", async () => {
    const container = await renderBar(3, undefined);
    expect(container.querySelectorAll('[data-testid="step-band"]')).toHaveLength(0);
  });

  it("renders the same markup with pack off as with no pack", async () => {
    const bare = comparable((await renderBar(3, undefined)).innerHTML);
    cleanup();
    const off = comparable((await renderBar(3, "off")).innerHTML);
    expect(off).toBe(bare);
    expect(bare).not.toContain("subject-");
    expect(bare.length).toBeGreaterThan(100);
  });
});

describe("LessonCard passes the pack to the progress bar (D-20)", () => {
  /**
   * Builds the card for an article and finds the progress bar element in its tree.
   * @param pack The pack prop.
   * @returns The progress bar element.
   */
  async function barOf(pack: Pack): Promise<ReactElement<Record<string, unknown>>> {
    mocks.getArticleForLesson.mockResolvedValue({ id: "article-1", title: "A Test Story" });
    const Card = LessonCard as unknown as (props: Record<string, unknown>) => Promise<ReactElement>;
    const tree = await Card({ source: "article", articleId: "article-1", ...(pack === undefined ? {} : { pack }) });
    const bars = findElements(tree, LessonProgressBar);
    expect(bars).toHaveLength(1);
    return bars[0];
  }

  it("passes zhongwen, math and off as it got them", async () => {
    expect((await barOf("zhongwen")).props.pack).toBe("zhongwen");
    expect((await barOf("math")).props.pack).toBe("math");
    expect((await barOf("off")).props.pack).toBe("off");
  });

  it("leaves the prop undefined when the card gets none", async () => {
    expect((await barOf(undefined)).props.pack).toBeUndefined();
  });
});

describe("the flashcard wrappers pass the pack to the game (strategy 5.3)", () => {
  /**
   * Renders a wrapper and opens its playing screen.
   * @param Wrapper The wrapper component.
   * @param pack The pack prop.
   * @returns The container of the render.
   */
  async function playing(Wrapper: unknown, pack: Pack): Promise<HTMLElement> {
    const { container } = render(withPack(Wrapper, { articleId: "article-1" }, pack));
    fireEvent.click(await screen.findByRole("button", { name: "start.startButton" }));
    await screen.findByText(/adventure|The dog runs\./);
    return container;
  }

  it.each([
    ["TaskVocabularyFlashcards", TaskVocabularyFlashcards],
    ["TaskSentenceFlashcards", TaskSentenceFlashcards],
  ])("%s shows the word card strip with zhongwen and none without a pack", async (_name, Wrapper) => {
    const withStrip = await playing(Wrapper, "zhongwen");
    expect(withStrip.querySelector('[data-testid="word-card-strip"]'), "Red: the wrapper must pass pack to LessonFlashcardGame").not.toBeNull();
    expect(withStrip.querySelectorAll('[data-testid="word-card"]')).toHaveLength(6);
    cleanup();
    const bare = await playing(Wrapper, undefined);
    expect(bare.querySelector('[data-testid="word-card-strip"]')).toBeNull();
  });
});

describe("the pack prop is optional: no prop and off render equal markup (strategy 5.3)", () => {
  /**
   * Renders one element twice, with no prop and with `"off"`, and compares the markup.
   * @param Component The component under test.
   * @param props The props.
   * @param ready Waits until the component settles.
   */
  async function expectEqual(Component: unknown, props: Record<string, unknown>, ready: () => Promise<unknown>): Promise<void> {
    const first = render(withPack(Component, props, undefined));
    await ready();
    const bare = comparable(first.container.innerHTML);
    cleanup();
    const second = render(withPack(Component, props, "off"));
    await ready();
    const off = comparable(second.container.innerHTML);
    expect(bare.length).toBeGreaterThan(50);
    expect(off).toBe(bare);
    expect(bare).not.toContain("subject-");
    expect(bare).not.toContain("/rpg/subjects/");
  }

  it("LessonStepRail", async () => {
    const steps = Array.from({ length: 14 }, (_, i) => `Step ${i + 1}`);
    await expectEqual(LessonStepRail, { steps, current: 3 }, async () => undefined);
  });

  it("TaskReading", async () => {
    const reading = { id: "article-1", title: "A Test Story", passage: "Alpha beta gamma.", audioUrl: "/audio/a.mp3", translatedPassage: null, createdAt: new Date(0), sentences: [] };
    await expectEqual(TaskReading, { article: reading, enableTranslation: false }, async () => undefined);
  });

  it("LessonFlashcardGame", async () => {
    await expectEqual(LessonFlashcardGame, { articleId: "article-1", cardKind: FlashcardType.VOCABULARY }, () => screen.findByRole("button", { name: "start.startButton" }));
  });

  it("TaskVocabularyGame", async () => {
    await expectEqual(TaskVocabularyGame, { articleId: "article-1" }, () => screen.findByTestId("lesson-game-rpg-battle", {}, { timeout: 5000 }));
  });
});

describe("TaskVocabularyGame gives its scene the pack backdrop (D-15)", () => {
  /**
   * Renders the game and waits for the picker.
   * @param pack The pack prop.
   * @returns The container of the render.
   */
  async function renderGame(pack: Pack): Promise<HTMLElement> {
    const { container } = render(withPack(TaskVocabularyGame, { articleId: "article-1" }, pack));
    await screen.findByTestId("lesson-game-rpg-battle", {}, { timeout: 5000 });
    return container;
  }

  it("zhongwen: the arena scene shows fresh-market in two pictures", async () => {
    const container = await renderGame("zhongwen");
    const scene = container.querySelector("[data-place]");
    expect(scene).toHaveAttribute("data-place", "arena");
    expect(container.querySelector(".cq-backdrop")).toHaveClass("cq-backdrop--pack");
    expect(container.querySelectorAll(".cq-backdrop picture")).toHaveLength(2);
    expect(container.querySelector(".subject-backdrop--night img")).toHaveAttribute("src", "/rpg/subjects/zhongwen/fresh-market-portrait-night.webp");
  });

  it("math: the Math pack has no arena mapping, so the scene shows the shared arena files", async () => {
    const container = await renderGame("math");
    expect(container.querySelector("[data-place]")).toHaveAttribute("data-place", "arena");
    expect(container.querySelector(".cq-backdrop")).not.toHaveClass("cq-backdrop--pack");
    expect(container.querySelector(".cq-backdrop img")).toHaveAttribute("src", "/rpg/backdrops/arena-p.webp");
  });

  it("no pack: the base arena scene", async () => {
    const container = await renderGame(undefined);
    expect(container.querySelectorAll(".cq-backdrop picture")).toHaveLength(1);
    expect(container.querySelector(".cq-backdrop img")).toHaveAttribute("src", "/rpg/backdrops/arena-p.webp");
  });
});
