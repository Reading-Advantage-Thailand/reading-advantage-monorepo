import type { ComponentProps } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/[locale]/(marketing)/(home)/page";
import MasteryPage from "@/app/[locale]/(marketing)/mastery-advantage/page";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";

/*
 * Track www_change_list_20261027. The shorter texts of release 2e, on the home,
 * Storytime, and Mastery Advantage pages.
 */

type Locale = "en" | "th" | "zh";

const MESSAGES = { en: enMessages, th: thMessages, zh: zhMessages };
const LOCALES: readonly Locale[] = ["en", "th", "zh"];

const hoisted = vi.hoisted(() => ({ state: { messages: {} as unknown } }));

/**
 * Reads one message of the language under test.
 * @param key The full message key.
 * @returns The message, or the key when there is none.
 */
function read(messages: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>(
    (value, segment) =>
      value === null || typeof value !== "object"
        ? undefined
        : (value as Record<string, unknown>)[segment],
    messages,
  );
}

vi.mock("@/locales/server", () => ({
  getI18n: vi.fn(async () => (key: string) => key),
  getScopedI18n: vi.fn(
    async (scope: string) => (key: string, values?: Record<string, unknown>) => {
      const value = read(hoisted.state.messages, `${scope}.${key}`);
      return typeof value === "string"
        ? value.replace(/\{(\w+)\}/g, (all, name: string) => String(values?.[name] ?? all))
        : `${scope}.${key}`;
    },
  ),
}));

vi.mock("next/image", () => ({
  default: (props: ComponentProps<"img">) => <img {...props} />,
}));

vi.mock("@/components/marketing/mastery-advantage-graph", () => ({
  MasteryAdvantageGraph: () => null,
}));

vi.mock("@/components/marketing/mastery-hero-video", () => ({
  MasteryHeroVideo: () => null,
}));

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TEXTS: ReadonlyArray<readonly [Locale, string, string]> = [
  ["en", "pages.home.hero.description", "Mastery Advantage is the KST + FSRS engine behind our workbooks and apps. It maps skills and schedules reviews."],
  ["th", "pages.home.hero.description", "Mastery Advantage คือเครื่องยนต์ KST + FSRS เบื้องหลังสมุดงานและแอปของเรา ทำแผนที่ทักษะ จัดตารางทบทวน"],
  ["zh", "pages.home.hero.description", "Mastery Advantage 是我们练习册和应用背后的 KST + FSRS 引擎。它映射技能、安排复习。"],
  ["en", "pages.products.storytimeAdvantage.adaptiveEngine.heading", "One Skill Map"],
  ["en", "pages.products.storytimeAdvantage.adaptiveEngine.description", "Every sound is tagged to the Mastery Advantage skill map."],
  ["th", "pages.products.storytimeAdvantage.adaptiveEngine.heading", "แผนผังทักษะ"],
  ["th", "pages.products.storytimeAdvantage.adaptiveEngine.description", "ทุกเสียง ผูกกับแผนผังทักษะ Mastery Advantage"],
  ["en", "pages.masteryAdvantage.tagged.description", "Every printed workbook has 14 lessons. We tag lessons to skills in the Mastery Advantage knowledge graph. The same tags connect the workbook to its digital twin."],
  ["en", "pages.masteryAdvantage.tagged.steps.tag.description", "Lessons link to the skills they teach and practice. Skills align to CEFR levels."],
  ["th", "pages.masteryAdvantage.tagged.description", "หนังสือแบบฝึกหัดพิมพ์ทุกเล่มมี 14 บทเรียน เราติดแท็กบทเรียนเข้ากับทักษะในกราฟความรู้ของ Mastery Advantage แท็กชุดเดียวกันเชื่อมหนังสือกับฉบับดิจิทัล"],
  ["th", "pages.masteryAdvantage.tagged.steps.tag.description", "บทเรียนเชื่อมกับทักษะที่สอนและฝึก ทักษะสอดคล้องกับระดับ CEFR"],
  ["zh", "pages.masteryAdvantage.tagged.description", "每本印刷练习册有 14 节课。"],
  ["zh", "pages.masteryAdvantage.tagged.steps.tag.description", "技能与 CEFR 等级对应。"],
];

describe("release 2e texts", () => {
  it.each(TEXTS)("%s %s", (locale, key, text) => {
    expect(read(MESSAGES[locale], key)).toBe(text);
  });
});

describe("Mastery Advantage page", () => {
  it.each(LOCALES)("%s has no progress section and no empty panel", async (locale) => {
    hoisted.state.messages = MESSAGES[locale];
    const { container } = render(await MasteryPage());
    expect(container.querySelectorAll("main > section")).toHaveLength(7);
    expect(container.querySelectorAll("figure")).toHaveLength(2);
    expect(container.textContent).not.toContain("pages.masteryAdvantage.");
    expect(read(MESSAGES[locale], "pages.masteryAdvantage.progress")).toBeUndefined();
    expect(read(MESSAGES[locale], "pages.masteryAdvantage.panels.progress")).toBeUndefined();
  });
});

describe("home page labels", () => {
  /**
   * Renders the home page in one language.
   * @param locale The page language.
   * @returns The rendered container.
   */
  async function home(locale: Locale) {
    hoisted.state.messages = MESSAGES[locale];
    return render(await Home({ params: Promise.resolve({ locale }) })).container;
  }

  it.each([
    ["en", ["Challenge 1", "Challenge 2", "Challenge 3"]],
    ["th", ["01", "02", "03"]],
    ["zh", ["挑战 1", "挑战 2", "挑战 3"]],
  ] as const)("%s numbers the three school cards", async (locale, labels) => {
    const container = await home(locale);
    const cards = [...container.querySelectorAll("article > span:first-child")];
    expect(cards.map((card) => card.textContent)).toEqual(labels);
  });

  it.each([
    ["en", ["The Classroom Ahead"]],
    ["th", [read(thMessages, "pages.home.v2.products.roadmapLabel") as string]],
    ["zh", []],
  ] as const)("%s shows no empty heading above the later products", async (locale, labels) => {
    const container = await home(locale);
    const headings = [...container.querySelectorAll("#products > div > h3")];
    expect(headings.map((heading) => heading.textContent)).toEqual(labels);
  });
});
