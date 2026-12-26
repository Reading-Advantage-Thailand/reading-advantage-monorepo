import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import Home from "@/app/[locale]/(marketing)/(home)/page";
import About from "@/app/[locale]/(marketing)/about/page";
import MasteryAdvantage from "@/app/[locale]/(marketing)/mastery-advantage/page";
import ReadingAdvantage from "@/app/[locale]/(marketing)/products/reading-advantage/page";
import TutorAdvantage from "@/app/[locale]/(marketing)/products/tutor-advantage/page";
import TutorBlock from "@/components/products/tutor-advantage";
import { siteLogos } from "@/lib/site-assets";
import { APPROVED } from "./fixtures/www-release2-approved-th";

/*
 * Release 2 of the change list, rows R2.1 to R2.13, R2.15 and W.3b (track
 * www_change_list_20261027). Each Thai line comes from the fixture that a script
 * copied from the approved check page.
 */

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

type Locale = "en" | "th" | "zh";
const LOCALES: readonly Locale[] = ["en", "th", "zh"];
const MESSAGES: Record<Locale, unknown> = {
  en: enMessages,
  th: thMessages,
  zh: zhMessages,
};

const hoisted = vi.hoisted(() => ({
  state: { messages: {} as unknown, locale: "en" },
}));

/**
 * Reads one value of the current messages by its dotted key.
 * @param path The dotted key.
 * @returns The value, or the key when no value exists.
 */
function lookup(path: string): unknown {
  let value: unknown = hoisted.state.messages;
  for (const segment of path.split(".")) {
    if (value === null || typeof value !== "object" || !(segment in value)) {
      return path;
    }
    value = (value as Record<string, unknown>)[segment];
  }
  return value;
}

vi.mock("@/locales/server", () => ({
  getCurrentLocale: vi.fn(async () => hoisted.state.locale),
  getI18n: vi.fn(async () => (key: string) => lookup(key)),
  getScopedI18n: vi.fn(async (scope: string) => (key: string) => {
    const value = lookup(`${scope}.${key}`);
    return typeof value === "string" ? value : `${scope}.${key}`;
  }),
}));

vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    fill: _fill,
    ...props
  }: ComponentProps<"img"> & { priority?: boolean; fill?: boolean }) => (
    <img {...props} />
  ),
}));

vi.mock("@/locales/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/components/marketing/mastery-advantage-graph", () => ({
  MasteryAdvantageGraph: () => <svg />,
}));

/**
 * Sets the language of the next render.
 * @param locale The language.
 */
function use(locale: Locale): void {
  hoisted.state.messages = MESSAGES[locale];
  hoisted.state.locale = locale;
}

/**
 * Builds the route parameters of one language.
 * @param locale The language.
 * @returns The page properties.
 */
function params(locale: Locale): { params: Promise<{ locale: string }> } {
  return { params: Promise.resolve({ locale }) };
}

beforeEach(() => {
  use("en");
  window.HTMLMediaElement.prototype.play = vi.fn(async () => {});
  window.HTMLMediaElement.prototype.pause = vi.fn();
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  window.IntersectionObserver = class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  } as unknown as typeof window.IntersectionObserver;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const TITLES =
  "Primary Advantage Origins 2, Primary Advantage Origins 3.1, and Reading Advantage Origins 3.1.";

describe("approved Thai, items 4 to 14, character for character", () => {
  it.each([
    { item: 4, key: "pages.services.services.0.status" },
    { item: 5, key: "pages.services.services.2.status" },
    { item: 6, key: "pages.services.services.3.status" },
    { item: 7, key: "pages.home.suite.title" },
    { item: 8, key: "pages.home.suite.description" },
    { item: 9, key: "pages.home.v2.tutor.booksLabel" },
    { item: 9, key: "pages.products.tutorAdvantage.books.eyebrow" },
    { item: 10, key: "pages.products.tutorAdvantage.books.heading" },
    { item: 11, key: "pages.products.tutorAdvantage.faq.items.1.question" },
    { item: 12, key: "pages.products.tutorAdvantage.stats.0.label" },
  ])("item $item sits at $key", ({ item, key }) => {
    use("th");
    const value = lookup(key);
    expect(Array.isArray(value) ? value : String(value)).toBe(APPROVED[item].th);
    use("en");
    expect(lookup(key)).toBe(APPROVED[item].en);
  });

  it.each([
    { item: 13, key: "pages.products.overview.gradeBands.primary.description" },
    { item: 14, key: "pages.products.overview.gradeBands.reading.description" },
  ])("item $item ends the card at $key", ({ item, key }) => {
    use("th");
    expect(String(lookup(key)).endsWith(` ${APPROVED[item].th}`)).toBe(true);
    use("en");
    expect(String(lookup(key)).endsWith(` ${APPROVED[item].en}`)).toBe(true);
  });
});

describe("R2.1 the books section of the Tutor page", () => {
  it("shows the English texts", () => {
    expect(lookup("pages.products.tutorAdvantage.books.description")).toBe(
      "One class package covers one workbook.",
    );
    expect(lookup("pages.products.tutorAdvantage.faq.items.1.answer")).toBe(TITLES);
    expect(lookup("pages.products.tutorAdvantage.stats.0.value")).toBe("18");
  });

  it("shows the Thai lines without the sale sentence", () => {
    use("th");
    expect(lookup("pages.products.tutorAdvantage.books.description")).toBe(
      "หนึ่งแพ็กเกจคลาสใช้หนึ่งเวิร์กบุ๊ก",
    );
    expect(lookup("pages.products.tutorAdvantage.faq.items.1.answer")).toBe(
      "Primary Advantage Origins 2, Primary Advantage Origins 3.1 และ Reading Advantage Origins 3.1",
    );
    expect(lookup("pages.products.tutorAdvantage.stats.0.value")).toBe("18");
  });

  it.each(LOCALES)("%s page draws the value 18 once in the facts", async (locale) => {
    use(locale);
    const { container } = render(await TutorAdvantage(params(locale)));
    const facts = container.querySelector("dl") as HTMLElement;
    const values = [...facts.querySelectorAll("dd")].map((element) => element.textContent);
    expect(values).toEqual(["18", "3,000", "14"]);
    expect(container.textContent).not.toContain("pages.products");
  });
});

describe("R2.2 texts that no page draws", () => {
  it.each(LOCALES)("%s has none", (locale) => {
    use(locale);
    for (const key of ["valuePropositions", "steps", "eyebrows.cefrCoverage"]) {
      const path = `pages.products.tutorAdvantage.${key}`;
      expect(lookup(path), path).toBe(path);
    }
    const items = lookup("pages.products.tutorAdvantage.trustSignals.items") as unknown[];
    expect(items).toHaveLength(2);
  });
});

describe("R2.3 Chinese, deletion only", () => {
  beforeEach(() => use("zh"));

  it("holds no count of three books", () => {
    expect(JSON.stringify(lookup("pages.products.tutorAdvantage"))).not.toMatch(/三本/);
    expect(lookup("pages.products.tutorAdvantage.books.heading")).toBe("在售图书");
  });

  it("holds no sentence about more books", () => {
    expect(lookup("pages.products.tutorAdvantage.books.description")).toBe(
      "一个课程包对应一本练习册。",
    );
    expect(lookup("pages.products.tutorAdvantage.faq.items.1.answer")).toBe(
      "Primary Advantage Origins 2、Primary Advantage Origins 3.1 和 Reading Advantage Origins 3.1。",
    );
  });

  it("shows the new English line where no Chinese can stand", () => {
    expect(lookup("pages.products.tutorAdvantage.books.eyebrow")).toBe(APPROVED[9].en);
    expect(lookup("pages.home.v2.tutor.booksLabel")).toBe(APPROVED[9].en);
    expect(lookup("pages.home.suite.title")).toBe(APPROVED[7].en);
    expect(lookup("pages.products.tutorAdvantage.stats.0.value")).toBe("18");
    expect(lookup("pages.products.tutorAdvantage.stats.0.label")).toBe(APPROVED[12].en);
  });
});

describe("R2.4 the covers of the Tutor page", () => {
  it.each(LOCALES)("%s shows three covers, two in a row on a phone", async (locale) => {
    use(locale);
    const { container } = render(await TutorAdvantage(params(locale)));
    const list = [...container.querySelectorAll("ul")].find((element) =>
      element.querySelector('img[src*="primary-origins-2-cover"]'),
    ) as HTMLElement;
    expect(list.children).toHaveLength(3);
    expect(list.className).toContain("grid-cols-2");
    expect(list.className).toContain("md:grid-cols-3");
  });
});

describe("R2.7 status texts", () => {
  it.each([
    { locale: "en", gone: /entering Primary Advantage|Entering Primary Advantage|Live in CodeCamp|It is live in|runs in production in CodeCamp|Blended Learning is available now/i },
    { locale: "th", gone: /กำลังเข้าสู่ Primary Advantage|กำลังเข้าสู่ผ่าน|ใช้งานจริงแล้วใน CodeCamp|ใช้งานจริงใน CodeCamp|Blended Learning พร้อมให้บริการแล้ว/ },
    { locale: "zh", gone: /进入 Primary Advantage|已在 CodeCamp Advantage 中上线|已用于 CodeCamp Advantage|混合学习现已提供/ },
  ] as const)("$locale holds no engine status", ({ locale, gone }) => {
    use(locale);
    const pages = lookup("pages") as Record<string, unknown>;
    for (const name of ["home", "about", "feature", "masteryAdvantage", "blendedLearning"]) {
      expect(JSON.stringify(pages[name]), name).not.toMatch(gone);
    }
  });

  it.each(LOCALES)("%s home shows two facts and no live label", async (locale) => {
    use(locale);
    const { container } = render(await Home(params(locale)));
    const facts = container.querySelector("dl") as HTMLElement;
    expect(facts.children).toHaveLength(2);
    expect(facts.className).toContain("grid-cols-2");
    const products = container.querySelector("#products") as HTMLElement;
    // The Chinese page has no heading above the later products.
    expect(products.querySelectorAll("h3")).toHaveLength(locale === "zh" ? 0 : 1);
    expect(container.textContent).not.toContain("pages.home");
    for (const key of ["hero.stats.products", "v2.products.liveLabel"]) {
      expect(lookup(`pages.home.${key}`)).toBe(`pages.home.${key}`);
    }
    expect(screen.getByTestId("home-roadmap-storytime-advantage").querySelector("span")).toBeNull();
    // STEM Advantage left the site; the planned cards keep their year tag.
    expect(screen.getByTestId("home-roadmap-science-advantage").textContent).toContain(
      lookup("pages.home.v2.products.roadmapTag2027") as string,
    );
  });

  it.each(LOCALES)("%s about lists four technology lines", async (locale) => {
    use(locale);
    render(await About());
    const heading = screen.getByRole("heading", {
      level: 3,
      name: lookup("pages.about.sections.technology.title") as string,
    });
    expect(heading.parentElement?.querySelectorAll("li")).toHaveLength(4);
  });

  it.each(LOCALES)("%s Mastery Advantage has no section on where it runs", async (locale) => {
    use(locale);
    const { container } = render(await MasteryAdvantage());
    expect(lookup("pages.masteryAdvantage.powersEveryProduct")).toBe(
      "pages.masteryAdvantage.powersEveryProduct",
    );
    expect(container.textContent).not.toContain("powersEveryProduct");
  });

  it.each(LOCALES)("%s Reading page shows two results and keeps the library line", async (locale) => {
    use(locale);
    render(await ReadingAdvantage());
    expect(screen.getAllByTestId("stat-pill")).toHaveLength(2);
    expect(screen.queryByText("10,000+")).toBeNull();
    expect(
      screen.getByText(lookup("pages.products.readingAdvantage.platformFeatures.features.0.description") as string),
    ).toBeInTheDocument();
  });
});

describe("R2.8 the home suite text", () => {
  it("keeps only the sentence on the 2027 school year in Chinese", () => {
    use("zh");
    expect(lookup("pages.home.suite.description")).toBe(
      "在2027学年，泰国小学开设 Science Advantage、Math Advantage 和 Zhongwen Advantage，配套练习册和应用。",
    );
  });
});

describe("R2.10 the Tutor section of the products page", () => {
  it.each(LOCALES)("%s has a logo box of normal height before the heading", async (locale) => {
    use(locale);
    const { container } = render(await TutorBlock());
    const logo = container.querySelector(`img[src="${siteLogos.tutor.color}"]`) as HTMLElement;
    expect(logo).not.toBeNull();
    const heading = screen.getByRole("heading", { level: 2 });
    expect(container.querySelector(".p-10")).toBeNull();
    expect(container.querySelector(".blur-2xl")).toBeNull();
    const card = heading.closest(".max-w-4xl") as HTMLElement;
    const logoRow = [...card.children].find((child) => child.contains(logo)) as HTMLElement;
    expect(logoRow.nextElementSibling?.contains(heading)).toBe(true);
    expect(logoRow.className).toContain("mb-8");
  });
});

describe("R2.13 the date of May 2027 in Chinese", () => {
  it("is gone from Mastery Advantage and About", () => {
    use("zh");
    expect(JSON.stringify(lookup("pages.masteryAdvantage"))).not.toMatch(/2027 年 5 月|2027年5月/);
    expect(JSON.stringify(lookup("pages.about"))).not.toMatch(/2027 年 5 月|2027年5月/);
  });
});

describe("R2.15 the hero title of the Reading Advantage page", () => {
  it.each(LOCALES)("%s is white, as the text below it", async (locale) => {
    use(locale);
    render(await ReadingAdvantage());
    const title = screen.getByRole("heading", { level: 1 });
    const section = title.closest("section") as HTMLElement;
    expect(section.className).toContain("[&_h1]:text-white");
  });
});

describe("the games strip of the Reading Advantage page", () => {
  it.each(LOCALES)("%s keeps its heading outside the scroll area", async (locale) => {
    use(locale);
    render(await ReadingAdvantage());
    const heading = screen.getByRole("heading", {
      level: 2,
      name: lookup("pages.products.readingAdvantage.games.heading") as string,
    });
    expect(heading.closest(".overflow-x-auto")).toBeNull();
    expect(heading.closest("[data-testid='games-strip']")).not.toBeNull();
  });
});

describe("R2.14 the base of the release 1 test", () => {
  it("is a commit, not a branch", () => {
    const test = readFileSync(resolve(APP_ROOT, "src/__tests__/www-text-deletions-20261222.test.tsx"), "utf8");
    expect(test).toContain('const BASE_REF = "4b06a108e";');
    expect(test).not.toContain('= "origin/master"');
  });
});
