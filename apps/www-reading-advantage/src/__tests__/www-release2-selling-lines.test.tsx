import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ComponentProps, ReactNode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import Pricing from "@/app/[locale]/(marketing)/pricing/page";
import MathAdvantage from "@/app/[locale]/(marketing)/products/math-advantage/page";
import Storytime from "@/app/[locale]/(marketing)/products/storytime-advantage/page";
import Zhongwen from "@/app/[locale]/(marketing)/products/zhongwen-advantage/page";
import {
  D1_POINTS,
  D2_SENTENCE,
  D3_KEYS,
  D4_KEYS,
  D4_SENTENCE,
  SELLING,
  ZH_UNCHANGED,
} from "./fixtures/www-selling-lines-approved";

/*
 * The approved selling lines of release 2 (track www_change_list_20261027):
 * 21 changed strings (items 1 and 4 to 14) and 4 deletions (D1 to D4).
 */

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

type Locale = "en" | "th" | "zh";
const LOCALES: readonly Locale[] = ["en", "th", "zh"];
const MESSAGES: Record<Locale, unknown> = { en: enMessages, th: thMessages, zh: zhMessages };

const hoisted = vi.hoisted(() => ({ state: { messages: {} as unknown } }));

/**
 * Reads one value of the current messages by its dotted key.
 * @param path The dotted key.
 * @returns The value, or the key when no value exists.
 */
function lookup(path: string): unknown {
  let value: unknown = hoisted.state.messages;
  for (const segment of path.split(".")) {
    if (value === null || typeof value !== "object" || !(segment in value)) return path;
    value = (value as Record<string, unknown>)[segment];
  }
  return value;
}

vi.mock("@/locales/server", () => ({
  getCurrentLocale: vi.fn(async () => "en"),
  getI18n: vi.fn(async () => (key: string) => lookup(key)),
  getScopedI18n: vi.fn(async (scope: string) => {
    const translate = (key: string) => {
      const value = lookup(`${scope}.${key}`);
      return typeof value === "string" ? value : `${scope}.${key}`;
    };
    translate.raw = (key: string) => lookup(`${scope}.${key}`);
    return translate;
  }),
}));

vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    fill: _fill,
    ...props
  }: ComponentProps<"img"> & { priority?: boolean; fill?: boolean }) => <img {...props} />,
}));

vi.mock("@/locales/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);

/** The page and the locale key of each changed string. */
const SITES = {
  "1": ["storytime", "pages.products.storytimeAdvantage.faq.questions.4.answer"],
  "4": ["pricing", "pages.pricing.whichSubjects.body"],
  "5": ["pricing", "pages.pricing.faq.items.0.a"],
  "6.title": ["zhongwen", "pages.products.zhongwenAdvantage.interactiveLearning.features.0.title"],
  "6.text": ["zhongwen", "pages.products.zhongwenAdvantage.interactiveLearning.features.0.description"],
  "7.title": ["zhongwen", "pages.products.zhongwenAdvantage.interactiveLearning.features.1.title"],
  "7.text": ["zhongwen", "pages.products.zhongwenAdvantage.interactiveLearning.features.1.description"],
  "8.title": ["zhongwen", "pages.products.zhongwenAdvantage.forEducators.features.0.title"],
  "8.text": ["zhongwen", "pages.products.zhongwenAdvantage.forEducators.features.0.description"],
  "9.title": ["zhongwen", "pages.products.zhongwenAdvantage.forEducators.features.1.title"],
  "9.text": ["zhongwen", "pages.products.zhongwenAdvantage.forEducators.features.1.description"],
  "10.title": ["zhongwen", "pages.products.zhongwenAdvantage.forEducators.features.2.title"],
  "10.text": ["zhongwen", "pages.products.zhongwenAdvantage.forEducators.features.2.description"],
  "11.title": ["zhongwen", "pages.products.zhongwenAdvantage.faq.items.0.question"],
  "11.text": ["zhongwen", "pages.products.zhongwenAdvantage.faq.items.0.answer"],
  "12.question": ["zhongwen", "pages.products.zhongwenAdvantage.faq.items.1.question"],
  "12.answer": ["zhongwen", "pages.products.zhongwenAdvantage.faq.items.1.answer"],
  "13.heading": ["zhongwen", "pages.products.zhongwenAdvantage.interactiveLearning.heading"],
  "13.text": ["zhongwen", "pages.products.zhongwenAdvantage.interactiveLearning.description"],
  "14.label": ["zhongwen", "pages.products.zhongwenAdvantage.eyebrows.getStarted"],
  "14.heading": ["zhongwen", "pages.products.zhongwenAdvantage.cta.heading"],
} as const;

const PAGES = { pricing: Pricing, storytime: Storytime, zhongwen: Zhongwen, math: MathAdvantage };

const ITEMS = Object.keys(SITES) as (keyof typeof SITES)[];

/** The items whose Chinese key is its own and does not change. */
const ZH_OWN = ["13.heading", "13.text", "14.label", "14.heading"];

/**
 * Renders one page in one language.
 * @param page The page name.
 * @param locale The language.
 * @returns The text that the page draws.
 */
async function drawn(page: keyof typeof PAGES, locale: Locale): Promise<string> {
  hoisted.state.messages = MESSAGES[locale];
  const element = await (PAGES[page] as (props: unknown) => Promise<ReactNode>)({
    params: Promise.resolve({ locale }),
  });
  return render(<>{element}</>).container.textContent ?? "";
}

describe.each(ITEMS)("item %s", (item) => {
  const [page, key] = SITES[item];
  const line = SELLING[item];

  it.each(["en", "th"] as const)("holds and draws the approved %s line", async (locale) => {
    const text = await drawn(page, locale);
    expect(lookup(key)).toBe(line[locale]);
    expect(text).toContain(line[locale]);
    const old = locale === "en" ? line.oldEn : line.oldTh;
    if (old !== line[locale]) expect(text.split(line[locale]).join("\n")).not.toContain(old);
  });

  it("shows the approved English, or keeps its own line, in Chinese", async () => {
    const text = await drawn(page, "zh");
    const expected = ZH_OWN.includes(item)
      ? ZH_UNCHANGED[key.replace("pages.products.zhongwenAdvantage.", "") as keyof typeof ZH_UNCHANGED]
      : line.en;
    expect(lookup(key)).toBe(expected);
    expect(text).toContain(expected);
  });
});

describe("the Zhongwen page file", () => {
  it("holds no fixed English string of items 6 to 12 and D1", () => {
    const source = readFileSync(
      resolve(APP_ROOT, "src/app/[locale]/(marketing)/products/zhongwen-advantage/page.tsx"),
      "utf8",
    );
    for (const item of ITEMS.filter((name) => /^(6|7|8|9|10|11|12)\./.test(name))) {
      expect(source, item).not.toContain(SELLING[item].oldEn);
    }
    for (const point of D1_POINTS) expect(source).not.toContain(point);
  });
});

describe.each(LOCALES)("deletions in %s", (locale) => {
  it("D1 and D3: the Zhongwen page has no point list and no level block", async () => {
    const text = await drawn("zhongwen", locale);
    for (const point of D1_POINTS) expect(text).not.toContain(point);
    for (const { key } of D3_KEYS) {
      const path = `pages.products.zhongwenAdvantage.${key}`;
      expect(lookup(path), path).toBe(path);
    }
    expect(document.querySelector("[data-testid='level-mapping']")).toBeNull();
    expect(text).not.toContain("HSK");
    expect(text).not.toContain("Reading Advantage");
    expect(text).not.toContain("levelMapping.dualLevelLearning");
    for (const key of ["confidence", "readingLibrary", "aiTutoring", "culturalImmersion"]) {
      expect(text).toContain(lookup(`pages.products.zhongwenAdvantage.levelMapping.${key}`) as string);
    }
    expect(lookup("pages.products.zhongwenAdvantage.levelMapping.alt")).not.toContain("pages.");
  });

  it("D2: the Storytime page has no sentence on the catch-up module", async () => {
    expect(await drawn("storytime", locale)).not.toContain(D2_SENTENCE);
  });

  it("D4: the Math page has no What to Expect block and no round label", async () => {
    const text = await drawn("math", locale);
    expect(text).not.toContain(D4_SENTENCE);
    expect(text).not.toContain("Powered");
    expect(document.querySelectorAll("[data-testid='stat-pill']")).toHaveLength(0);
    for (const { key } of D4_KEYS) {
      const path = `pages.products.mathAdvantage.${key}`;
      expect(lookup(path), path).toBe(path);
    }
    expect(text).not.toContain("eyebrows.results");
    expect(text).not.toContain("statsBenefits");
  });
});
