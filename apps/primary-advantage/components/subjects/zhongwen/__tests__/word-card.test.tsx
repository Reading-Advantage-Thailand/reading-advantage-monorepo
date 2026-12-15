// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.4): the Zhongwen word card with the tone colour, and its mount in the flashcard game.
 * - components/subjects/zhongwen/word-card.tsx exports `WordCard(props: { syllable: SampleSyllable })`
 *   (SampleSyllable from lib/rpg/subject-packs/zhongwen-sample).
 *   Root `[data-testid="word-card"]` with `data-tone="<1|2|3|4|neutral>"`. Parts:
 *   `[data-part="hanzi"]` (the hanzi, inline `font-size: 96px`), `[data-part="pinyin"]` (the pinyin text with the
 *   tone mark), `[data-part="gloss"]` (the gloss slot text). Only the pinyin part takes the tone colour class
 *   `subject-tone-<tone>` (`subject-tone-1` to `subject-tone-4` and `subject-tone-neutral`), exactly one such class.
 *   The root, the hanzi part and the gloss part take no `subject-tone-` class. The card holds no `cq-` class.
 * - styles/subjects.css holds one rule for each tone class with the colour of the tone table: `.subject-tone-1`
 *   `#1d4ed8`, `.subject-tone-2` `#92400e`, `.subject-tone-3` `#115e59`, `.subject-tone-4` `#86198f`,
 *   `.subject-tone-neutral` `#4b5563`, each as a `color` declaration.
 * - components/lesson/games/lesson-flashcard-game.tsx: `LessonFlashcardGame` gains `pack?: PackId | "off"`.
 *   With `pack="zhongwen"` the PLAYING screen renders `[data-testid="word-card-strip"]` above the deck. The strip
 *   holds one WordCard for each syllable of the fixture sentence, in order. With no pack, `"off"` or `"math"`
 *   there is no strip. No element outside the strip takes a `subject-tone-` class (the database cards stay
 *   English and uncoloured, D-24).
 * - components/lesson/task/task-collection.tsx stays unchanged (D-25): it holds no tone colour.
 */
import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import { declarationValue, findRuleBySelectors, readSubjectsCss } from "@/__tests__/subject-skins/subjects-css";
import { FlashcardType } from "@/types/enum";

const { getLessonFlashcardsMock, getDeckCardsMock, reviewCardMock, updateUserActivityMock, authRefreshMock } = vi.hoisted(() => ({
  getLessonFlashcardsMock: vi.fn(),
  getDeckCardsMock: vi.fn(),
  reviewCardMock: vi.fn(),
  updateUserActivityMock: vi.fn(),
  authRefreshMock: vi.fn(),
}));

// The identity next-intl mock is deliberate: it pins translation keys as the observable contract.
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("@reading-advantage/auth-client", () => ({
  useAuth: () => ({ user: { id: "user-1" }, refresh: authRefreshMock }),
  useSession: () => ({ user: { id: "user-1", level: 1 } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/actions/flashcard", () => ({
  getLessonFlashcards: getLessonFlashcardsMock,
  getDeckCards: getDeckCardsMock,
  reviewCard: reviewCardMock,
}));
vi.mock("@/actions/user", () => ({ updateUserActivity: updateUserActivityMock }));

import LessonFlashcardGame from "@/components/lesson/games/lesson-flashcard-game";
import { TaskCollection } from "@/components/lesson/task/task-collection";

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
 * Loads the word card component under test.
 * @returns The component.
 */
async function loadWordCard(): Promise<typeof import("../word-card").WordCard> {
  const mod = await loadModule<typeof import("../word-card")>(
    "../word-card",
    "Red: components/subjects/zhongwen/word-card.tsx must exist and export WordCard",
  );
  expect(typeof mod.WordCard).toBe("function");
  return mod.WordCard;
}

/** The six syllables of the fixture sentence, written out literally: hanzi, pinyin, tone, gloss slot. */
const SYLLABLES = [
  { hanzi: "我", pinyin: "wǒ", tone: 3, gloss: "[TH: gloss of the word 我]" },
  { hanzi: "喜", pinyin: "xǐ", tone: 3, gloss: "[TH: gloss of the word 喜欢]" },
  { hanzi: "欢", pinyin: "huan", tone: "neutral", gloss: "[TH: gloss of the word 喜欢]" },
  { hanzi: "吃", pinyin: "chī", tone: 1, gloss: "[TH: gloss of the word 吃]" },
  { hanzi: "米", pinyin: "mǐ", tone: 3, gloss: "[TH: gloss of the word 米饭]" },
  { hanzi: "饭", pinyin: "fàn", tone: 4, gloss: "[TH: gloss of the word 米饭]" },
] as const;

/** The tone colour table of the spec (FR-5). */
const TONE_TABLE = [
  ["1", "#1d4ed8"],
  ["2", "#92400e"],
  ["3", "#115e59"],
  ["4", "#86198f"],
  ["neutral", "#4b5563"],
] as const;

/**
 * Lists the `subject-tone-` classes of an element.
 * @param el The element.
 * @returns The tone classes.
 */
function toneClasses(el: Element): string[] {
  return [...el.classList].filter((name) => name.startsWith("subject-tone-"));
}

afterEach(cleanup);

describe("WordCard (FR-5, AC-18)", () => {
  it("renders the hanzi, the pinyin with the tone colour class and the gloss of one fixture syllable", async () => {
    const WordCard = await loadWordCard();
    const { container } = render(<WordCard syllable={SYLLABLES[0]} />);
    const card = container.querySelector('[data-testid="word-card"]')!;
    expect(card).not.toBeNull();
    expect(card.querySelector('[data-part="hanzi"]')?.textContent).toBe("我");
    expect(card.querySelector('[data-part="pinyin"]')?.textContent).toBe("wǒ");
    expect(card.querySelector('[data-part="gloss"]')?.textContent).toBe("[TH: gloss of the word 我]");
    expect(toneClasses(card.querySelector('[data-part="pinyin"]')!)).toEqual(["subject-tone-3"]);
    expect(card.querySelector<HTMLElement>('[data-part="hanzi"]')!.style.fontSize).toBe("96px");
  });

  it.each(SYLLABLES.map((s) => [s.hanzi, s.tone, s.pinyin] as const))("takes the tone of its syllable %s (tone %s)", async (hanzi, tone, pinyin) => {
    const WordCard = await loadWordCard();
    const syllable = SYLLABLES.find((s) => s.hanzi === hanzi)!;
    const { container } = render(<WordCard syllable={syllable} />);
    const card = container.querySelector('[data-testid="word-card"]')!;
    expect(card).toHaveAttribute("data-tone", String(tone));
    const pinyinPart = card.querySelector('[data-part="pinyin"]')!;
    expect(toneClasses(pinyinPart)).toEqual([`subject-tone-${tone}`]);
    // The colour never carries the tone alone: the tone mark always shows.
    expect(pinyinPart.textContent).toBe(pinyin);
  });

  it("puts the tone colour class on the pinyin part only", async () => {
    const WordCard = await loadWordCard();
    const { container } = render(<WordCard syllable={SYLLABLES[3]} />);
    const card = container.querySelector('[data-testid="word-card"]')!;
    const carriers = [card, ...card.querySelectorAll("*")].filter((el) => toneClasses(el).length > 0);
    expect(carriers).toHaveLength(1);
    expect(carriers[0]).toHaveAttribute("data-part", "pinyin");
    expect(container.innerHTML).not.toMatch(/\bcq-/);
  });
});

describe("tone colours in styles/subjects.css (FR-5)", () => {
  it.each(TONE_TABLE)("holds the rule .subject-tone-%s with the colour %s", (tone, hex) => {
    const css = readSubjectsCss();
    expect(css, "Red: apps/primary-advantage/styles/subjects.css must exist").not.toBeNull();
    const rule = findRuleBySelectors(css ?? "", [`.subject-tone-${tone}`]);
    expect(rule, `a rule for .subject-tone-${tone}`).toBeDefined();
    expect(declarationValue(rule!.body, "color")?.toLowerCase()).toBe(hex);
  });
});

const VOCAB_CARDS = [
  { id: "vocab-card-1", word: "adventure", definition: { en: "An exciting experience." }, state: "NEW" },
  { id: "vocab-card-2", word: "curious", definition: { en: "Wanting to learn something." }, state: "LEARNING" },
];

/**
 * Renders the flashcard game on its PLAYING screen.
 * @param pack The pack prop; undefined leaves the prop out.
 * @returns The container of the render.
 */
async function renderPlaying(pack: "zhongwen" | "math" | "off" | undefined): Promise<HTMLElement> {
  getLessonFlashcardsMock.mockResolvedValue({ cards: VOCAB_CARDS });
  const Game = LessonFlashcardGame as unknown as (p: Record<string, unknown>) => React.ReactElement;
  const props: Record<string, unknown> = { articleId: "article-1", cardKind: FlashcardType.VOCABULARY };
  if (pack !== undefined) props.pack = pack;
  const { container } = render(<Game {...props} />);
  fireEvent.click(await screen.findByRole("button", { name: "start.startButton" }));
  await screen.findByText("adventure");
  return container;
}

describe("the flashcard game with the zhongwen pack (D-24, AC-18)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    reviewCardMock.mockResolvedValue({ success: true });
    updateUserActivityMock.mockResolvedValue(undefined);
    authRefreshMock.mockResolvedValue(undefined);
  });

  it("mounts the strip of the six fixture word cards above the deck", async () => {
    const container = await renderPlaying("zhongwen");
    const strip = container.querySelector('[data-testid="word-card-strip"]');
    expect(strip, "Red: the zhongwen flashcard game renders [data-testid=word-card-strip]").not.toBeNull();
    const cards = [...strip!.querySelectorAll('[data-testid="word-card"]')];
    expect(cards.map((card) => card.querySelector('[data-part="hanzi"]')?.textContent)).toEqual(["我", "喜", "欢", "吃", "米", "饭"]);
    expect(cards.map((card) => card.getAttribute("data-tone"))).toEqual(["3", "3", "neutral", "1", "3", "4"]);
    const deckWord = screen.getByText("adventure");
    expect(strip!.compareDocumentPosition(deckWord) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps the database cards English and uncoloured: every tone class sits inside the strip", async () => {
    const container = await renderPlaying("zhongwen");
    const strip = container.querySelector('[data-testid="word-card-strip"]');
    expect(strip).not.toBeNull();
    const coloured = [...container.querySelectorAll("*")].filter((el) => toneClasses(el).length > 0);
    expect(coloured.length).toBe(6); // control: the strip cards do show the colour
    for (const el of coloured) expect(strip!.contains(el)).toBe(true);
    const front = screen.getByText("adventure");
    expect(front.closest('[data-testid="word-card-strip"]')).toBeNull();
    expect(toneClasses(front)).toEqual([]);
  });

  it.each<["math" | "off" | undefined]>([["math"], ["off"], [undefined]])("shows no strip and no tone colour for pack %s", async (pack) => {
    const container = await renderPlaying(pack);
    expect(container.querySelector('[data-testid="word-card-strip"]')).toBeNull();
    expect(container.innerHTML).not.toContain("subject-tone-");
  });
});

describe("the Key Vocabulary step takes no tone colour (D-25)", () => {
  it("renders the English word list without a tone class, and its file holds no pack code", () => {
    const article = {
      id: "article-1",
      title: "A Test Story",
      sentencsAndWordsForFlashcard: [
        {
          words: [
            { vocabulary: "adventure", definition: { en: "An exciting experience." }, timeSeconds: 0 },
            { vocabulary: "curious", definition: { en: "Wanting to learn something." }, timeSeconds: 2 },
          ],
          wordsUrl: "/audio/words.mp3",
        },
      ],
    } as never;
    const { container } = render(<TaskCollection article={article} kind="vocabulary" />);
    expect(container.textContent).toContain("adventure");
    expect(container.innerHTML).not.toContain("subject-tone-");
    const source = fs.readFileSync(path.resolve(__dirname, "../../../lesson/task/task-collection.tsx"), "utf8");
    expect(source).not.toContain("subject-");
    expect(source).not.toMatch(/\bpack\b/i);
  });
});
