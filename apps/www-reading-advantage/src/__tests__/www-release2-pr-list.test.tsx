import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import Home from "@/app/[locale]/(marketing)/(home)/page";
import Services from "@/app/[locale]/(marketing)/services/page";
import CaseStudies from "@/app/[locale]/(marketing)/case-studies/page";
import ManagedService from "@/app/[locale]/(marketing)/services/managed-service/page";
import BlendedLearning from "@/app/[locale]/(marketing)/services/blended-learning/page";
import ReadingAdvantage from "@/app/[locale]/(marketing)/products/reading-advantage/page";
import Contact from "@/app/[locale]/(marketing)/contact/page";
import B2BSolutions from "@/components/products/b2b-solutions";
import TutorBlock from "@/components/products/tutor-advantage";
import Footer from "@/components/common/footer";

/*
 * Release 2 of the change list, Batch A of the monthly look (rows A3 to A9,
 * track www_change_list_20261027).
 */

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const LINE_URL = "https://line.me/ti/p/Pf7_EF98Pv";
const SCHOOL = "/images/thai-classroom-teacher-800.webp";
const SCHOOL_LARGE = "/images/thai-classroom-teacher-1600.webp";
const BOARD = "/images/students-at-board-crop.webp";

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
 * Lists the picture paths of a rendered page.
 * @param container The rendered element.
 * @returns The src of each image.
 */
function pictures(container: Element): string[] {
  return [...container.querySelectorAll("img")].map(
    (image) => image.getAttribute("src") ?? "",
  );
}

/**
 * Reads the size of a public image.
 * @param path The public path of the image.
 * @returns The width, the height, and the format.
 */
async function size(path: string): Promise<{ width?: number; height?: number; format?: string }> {
  const { width, height, format } = await sharp(resolve(APP_ROOT, `public${path}`)).metadata();
  return { width, height, format };
}

beforeEach(() => use("en"));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("new picture files", () => {
  it.each([
    { path: SCHOOL, width: 800, height: 450 },
    { path: SCHOOL_LARGE, width: 1600, height: 900 },
    { path: "/images/primary-advantage/primary-four-books.webp", width: 1216, height: 420 },
  ])("$path is a webp of $width x $height", async ({ path, width, height }) => {
    expect(await size(path)).toEqual({ width, height, format: "webp" });
  });

  it("the board crop is a small webp", async () => {
    const { width, height, format } = await size(BOARD);
    expect(format).toBe("webp");
    expect(width).toBe(564);
    expect(height).toBe(376);
  });

  it.each([
    "public/images/students-at-board.png",
    "public/images/primary-advantage/cefr-book-series.webp",
  ])("%s is gone", (path) => {
    expect(existsSync(resolve(APP_ROOT, path))).toBe(false);
  });
});

describe("A3 managed service picture", () => {
  it.each(LOCALES)("%s shows the students with the app", async (locale) => {
    use(locale);
    const { container } = render(await ManagedService({ params: Promise.resolve({ locale }) }));
    const image = container.querySelector('img[src="/images/students-with-app.png"]');
    expect(image).not.toBeNull();
    expect(pictures(container)).not.toContain("/images/teacher-assisting-students.png");
  });
});

describe("A4 pictures and one card", () => {
  it.each(LOCALES)("%s home shows the school picture with an empty alt", async (locale) => {
    use(locale);
    const { container } = render(await Home({ params: Promise.resolve({ locale }) }));
    const image = container.querySelector(`img[src="${SCHOOL_LARGE}"]`) as HTMLImageElement;
    expect(image).not.toBeNull();
    expect(image.getAttribute("alt")).toBe("");
    expect(image.getAttribute("srcset")).toBe(`${SCHOOL} 800w, ${SCHOOL_LARGE} 1600w`);
    expect(container.innerHTML).not.toContain("classroom-blended");
  });

  it.each(LOCALES)("%s services card shows the school picture with an empty alt", async (locale) => {
    use(locale);
    const { container } = render(await Services());
    const image = container.querySelector(`img[src="${SCHOOL}"]`) as HTMLImageElement;
    expect(image).not.toBeNull();
    expect(image.getAttribute("alt")).toBe("");
    expect(pictures(container)).toContain(BOARD);
    expect(pictures(container)).not.toContain("/images/blended-learning.png");
  });

  it.each([
    { locale: "en", alt: "Primary Advantage Origins 2 workbook cover" },
    { locale: "th", alt: undefined },
    { locale: "zh", alt: undefined },
  ] as const)("$locale blended learning shows the school picture and Origins 2", async ({ locale, alt }) => {
    use(locale);
    const { container } = render(await BlendedLearning());
    const school = container.querySelector(`img[src="${SCHOOL}"]`) as HTMLImageElement;
    expect(school?.getAttribute("alt")).toBe("");
    const cover = container.querySelector(
      'img[src="/images/products/primary-origins-2-cover.webp"]',
    ) as HTMLImageElement;
    expect(cover).not.toBeNull();
    expect(cover.getAttribute("alt")).toBe(
      alt ?? lookup("pages.blendedLearning.altTexts.studentWorkbook"),
    );
    expect(pictures(container).join()).not.toMatch(/workbook-cover\.png|blended-learning\.png/);
  });

  it.each(LOCALES)("%s reading page shows no picture of an unprinted book", async (locale) => {
    use(locale);
    const { container } = render(await ReadingAdvantage());
    const shown = pictures(container);
    expect(shown).toContain("/images/students-with-app.png");
    expect(shown).toContain("/images/products/reading-origins-3-1-cover.jpg");
    expect(shown.join()).not.toMatch(/workbook-cover\.png|blended-learning\.png|students-at-board\.png/);
    // The hero has a product logo, so it draws no floating image.
    expect(shown.filter((path) => path === BOARD)).toHaveLength(1);
  });

  it.each(LOCALES)("%s products page has no results card", async (locale) => {
    use(locale);
    const { container } = render(await B2BSolutions());
    expect(pictures(container).join()).not.toContain("blended-learning");
    expect(lookup("components.products.b2bSolutions.seeSuccessStories")).toBe(
      "components.products.b2bSolutions.seeSuccessStories",
    );
  });
});

describe("A5 and P2.1 four books on one picture", () => {
  it.each([
    { locale: "en", alt: "The book series follow the CEFR levels: Origins at Pre-A1 (A0), Quest at A1." },
    { locale: "th", alt: "หนังสือชุดตามระดับ CEFR: Origins ระดับ Pre-A1 (A0), Quest ระดับ A1" },
  ] as const)("$locale alt text only loses words", ({ locale, alt }) => {
    use(locale);
    expect(lookup("pages.products.primaryAdvantage.images.cefrBookSeries")).toBe(alt);
  });

  it("the page names the new file and its size", () => {
    const page = readFileSync(
      resolve(APP_ROOT, "src/app/[locale]/(marketing)/products/primary-advantage/page.tsx"),
      "utf8",
    );
    expect(page).toContain(
      '{ name: "primary-four-books", alt: "cefrBookSeries", width: 1216, height: 420 }',
    );
  });
});

describe("A6 the commission card", () => {
  it.each([
    { locale: "en", words: /commission|unilevel/i },
    { locale: "th", words: /คอมมิชชัน|ยูนิเลเวล/ },
    { locale: "zh", words: /佣金|unilevel/ },
  ] as const)("$locale products page shows three cards and no commission", async ({ locale, words }) => {
    use(locale);
    const { container } = render(await TutorBlock());
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
    expect(container.textContent).not.toMatch(words);
    expect(container.querySelector(".md\\:grid-cols-3")).not.toBeNull();
    expect(JSON.stringify(lookup("pages.products.tutorAdvantage"))).toMatch(words);
  });
});

describe("A7 LINE is a link", () => {
  /**
   * Checks the link around the QR code.
   * @param container The rendered element.
   * @returns The link.
   */
  function lineLink(container: Element): HTMLAnchorElement {
    const link = container.querySelector(`a[href="${LINE_URL}"]`) as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(link.querySelector('img[src="/line-qr.jpg"]')).not.toBeNull();
    return link;
  }

  it.each(LOCALES)("%s contact page links the code and its caption", async (locale) => {
    use(locale);
    const { container } = render(await Contact({ params: Promise.resolve({ locale }) }));
    expect(lineLink(container).textContent).toContain(lookup("pages.contact.lineQr.caption") as string);
  });

  it("the footer links the code", async () => {
    const { container } = render(await Footer());
    lineLink(container);
  });
});

describe("A8 trademark sign", () => {
  it.each(LOCALES)("%s uses the trademark sign", (locale) => {
    use(locale);
    const text = JSON.stringify(hoisted.state.messages);
    expect(text).not.toContain("®");
    expect(lookup("pages.masteryAdvantage.explorer.labels.idle")).toBe("Mastery Advantage ™");
  });

  it("the graph component has no registered sign", () => {
    const graph = readFileSync(
      resolve(APP_ROOT, "src/components/marketing/mastery-advantage-graph.tsx"),
      "utf8",
    );
    expect(graph).not.toContain("®");
    expect(graph).toContain("Mastery Advantage ™");
  });
});

describe("the case studies hero after P2.4", () => {
  it.each(LOCALES)("%s is as tall as its title and button", async (locale) => {
    use(locale);
    const { container } = render(await CaseStudies());
    const section = container.querySelector("h1")?.closest("section") as HTMLElement;
    expect(section.className).toContain("min-h-hero-compact");
  });
});
