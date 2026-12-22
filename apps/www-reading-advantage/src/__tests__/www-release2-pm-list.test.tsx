import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import CaseStudies, {
  generateMetadata as caseStudiesMetadata,
} from "@/app/[locale]/(marketing)/case-studies/page";
import About from "@/app/[locale]/(marketing)/about/page";
import ScienceAdvantage from "@/app/[locale]/(marketing)/products/science-advantage/page";
import MathAdvantage from "@/app/[locale]/(marketing)/products/math-advantage/page";
import ZhongwenAdvantage from "@/app/[locale]/(marketing)/products/zhongwen-advantage/page";
import StemAdvantage from "@/app/[locale]/(marketing)/products/stem-advantage/page";
import StorytimeAdvantage from "@/app/[locale]/(marketing)/products/storytime-advantage/page";
import CodecampAdvantage from "@/app/[locale]/(marketing)/products/codecamp-advantage/page";
import TutorAdvantage from "@/app/[locale]/(marketing)/products/tutor-advantage/page";
import B2BSolutions from "@/components/products/b2b-solutions";
import Footer from "@/components/common/footer";
import { BlogCard } from "@/components/blog/blog-card";
import { metadata as siteMetadata } from "@/app/[locale]/layout";

/*
 * Release 2 of the change list, list of the PM (rows P2.2 to P2.11, track
 * www_change_list_20261027).
 */

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MARKETING = "src/app/[locale]/(marketing)";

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

/**
 * Sets the language of the next render.
 * @param locale The language.
 */
function use(locale: Locale): void {
  hoisted.state.messages = MESSAGES[locale];
  hoisted.state.locale = locale;
}

/**
 * Reads one source file of the app.
 * @param relativePath The path, relative to the app root.
 * @returns The file text.
 */
function source(relativePath: string): string {
  return readFileSync(resolve(APP_ROOT, relativePath), "utf8");
}

/**
 * Builds the route parameters of one language.
 * @param locale The language.
 * @returns The page properties.
 */
function params(locale: Locale): { params: Promise<{ locale: string }> } {
  return { params: Promise.resolve({ locale }) };
}

beforeEach(() => use("en"));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("P2.4 case studies and the results sentence", () => {
  it.each(LOCALES)("%s shows no scenario and no empty element", async (locale) => {
    use(locale);
    const { container } = render(await CaseStudies());
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    const hero = screen
      .getByRole("heading", { level: 1 })
      .closest("section") as HTMLElement;
    expect(hero.querySelector(".backdrop-blur-sm.mb-6")).toBeNull();
    expect(
      [...container.querySelectorAll("p")].filter(
        (element) => element.textContent?.trim() === "",
      ),
    ).toEqual([]);
    expect(container.textContent).not.toMatch(/pages\.caseStudies\./);
    expect(lookup("pages.caseStudies.schools")).toBe("pages.caseStudies.schools");
    for (const key of ["hero.badge", "hero.subtitle", "hero.description", "methodology.description"]) {
      expect(lookup(`pages.caseStudies.${key}`)).toBe(`pages.caseStudies.${key}`);
    }
  });

  it("uses the general description of the site for the page", async () => {
    const metadata = await caseStudiesMetadata(params("en"));
    expect(metadata.description).toBe(siteMetadata.description);
    expect(metadata.openGraph?.description).toBe(siteMetadata.description);
  });

  it.each([
    { locale: "en", pattern: /We report results|do not promise outcomes|we will report these measures/ },
    { locale: "th", pattern: /รายงานผลรายโรงเรียน|เราจะรายงานตัวชี้วัด/ },
    { locale: "zh", pattern: /按学校报告成果|我们会报告每所学校/ },
  ] as const)("$locale holds the results sentence in no text", ({ locale, pattern }) => {
    use(locale);
    expect(JSON.stringify(hoisted.state.messages)).not.toMatch(pattern);
  });
});

describe("P2.5 about, the size and the funding of the company", () => {
  it.each([
    { locale: "en", gone: /team of five|self-funded/, kept: "Daniel Bo." },
    { locale: "th", gone: /ทีมของเรามี 5 คน|ทุนของตนเอง/, kept: "และ Daniel Bo" },
    { locale: "zh", gone: /团队 5 人|自筹资金/, kept: "创立。" },
  ] as const)("$locale says neither", async ({ locale, gone, kept }) => {
    use(locale);
    const { container } = render(await About());
    expect(container.textContent).not.toMatch(gone);
    expect(lookup("pages.about.sections.introduction.description")).toContain(kept);
  });
});

describe("P2.6 blog posts", () => {
  it.each(["en", "th"])("%s engine post names no scale and no term", (locale) => {
    const post = source(`${MARKETING}/blog/posts/${locale}/the-advantage-engine-kst-srs.md`);
    expect(post).not.toMatch(/Global Scale of English|GSE/);
    expect(post).not.toMatch(/Term 1|เทอม 1/);
    expect(post).not.toMatch(/^3\. /m);
    expect(post).toMatch(/^2\. /m);
  });

  it("the AI education post has no picture", () => {
    const post = source(`${MARKETING}/blog/posts/en/ai-education-evolution.md`);
    expect(post).not.toContain("coverImage");
    expect(post).not.toContain("ai-education-evolution.png");
  });
});

describe("P2.7 product pictures", () => {
  const pages = [
    { name: "science", Page: ScienceAdvantage, key: "scienceAdvantage" },
    { name: "math", Page: MathAdvantage, key: "mathAdvantage" },
    { name: "zhongwen", Page: ZhongwenAdvantage, key: "zhongwenAdvantage" },
    { name: "stem", Page: StemAdvantage, key: "stemAdvantage" },
  ] as const;

  it.each(pages)("$name draws the text column alone, with no panel", async ({ Page, key }) => {
    const { container } = render(await Page(params("en")));
    const heading = screen.getByRole("heading", {
      level: 2,
      name: lookup(`pages.products.${key}.adaptiveEngine.heading`) as string,
    });
    const section = heading.closest("section") as HTMLElement;
    expect(section.querySelector("object, img")).toBeNull();
    const column = heading.parentElement as HTMLElement;
    expect(column.className).toContain("max-w-3xl");
    expect(column.parentElement?.children).toHaveLength(1);
    expect(container.querySelector("object")).toBeNull();
    expect(lookup(`pages.products.${key}.adaptiveEngine.alt`)).toBe(
      `pages.products.${key}.adaptiveEngine.alt`,
    );
  });

  it("STEM shows no large number", async () => {
    render(await StemAdvantage(params("en")));
    expect(screen.queryByTestId("oversized-stat")).toBeNull();
    expect(screen.queryByText("75%")).toBeNull();
  });

  it.each([
    "ra-marketing-science-advantage",
    "ra-marketing-math-advantage",
    "ra-marketing-zhongwen-advantage",
    "ra-marketing-stem-advantage",
    "ra-marketing-primary-advantage",
    "ra-marketing-storytime-advantage",
    "ra-marketing-tutor-advantage",
    "ra-marketing-codecamp-advantage",
    "ma-marketing-progress",
    "ma-marketing-spaced-repetition",
  ])("%s and its Thai twin are gone", (name) => {
    for (const file of [`${name}.svg`, `${name}-th.svg`]) {
      expect(existsSync(resolve(APP_ROOT, "public/marketing", file)), file).toBe(false);
    }
  });

  it("the panel component is gone", () => {
    expect(existsSync(resolve(APP_ROOT, "src/components/marketing/marketing-svg.tsx"))).toBe(false);
  });
});

describe("P2.8 blog tags", () => {
  it("the card draws no tag", () => {
    render(
      <BlogCard
        post={{
          slug: "one",
          title: "One",
          excerpt: "Text",
          date: "2026-01-01",
          author: "A",
          tags: ["EdTech Innovation"],
          readingTime: 1,
          draft: false,
        }}
      />,
    );
    expect(screen.queryByText("EdTech Innovation")).toBeNull();
  });

  it("the post page draws no tag buttons", () => {
    expect(source(`${MARKETING}/blog/[slug]/page.tsx`)).not.toContain("BlogTags");
    expect(existsSync(resolve(APP_ROOT, "src/components/blog/blog-tags.tsx"))).toBe(false);
  });
});

describe("P2.10 status badges", () => {
  const STATUS = /Live Now|Available Now|Available now|NOW AVAILABLE|LIVE PLATFORM|เปิดให้บริการแล้ว|พร้อมใช้งานแล้ว|พร้อมให้บริการแล้ว|แพลตฟอร์มพร้อมใช้งาน|现已上线|现已可用|平台已上线/;

  it.each(LOCALES)("%s product cards show no status badge", async (locale) => {
    use(locale);
    render(await B2BSolutions());
    for (const key of ["primaryAdvantage", "readingAdvantage", "storytimeAdvantage", "codecampAdvantage"]) {
      const block = screen.getByTestId(`product-block-${key}`);
      expect(block.textContent, key).not.toMatch(STATUS);
      expect(block.textContent, key).not.toContain("components.products");
    }
    expect(screen.getByTestId("product-block-scienceAdvantage").textContent).toContain(
      lookup("components.products.b2bSolutions.products.scienceAdvantage.badge") as string,
    );
  });

  it.each(LOCALES)("%s Tutor page has no badge above the title", async (locale) => {
    use(locale);
    const { container } = render(await TutorAdvantage(params(locale)));
    const title = container.querySelector("h1") as HTMLElement;
    expect(title.previousElementSibling?.querySelector("img")).not.toBeNull();
    expect(container.textContent).not.toMatch(STATUS);
    expect(container.textContent).not.toContain("hero.comingSoon");
  });

  it.each(LOCALES)("%s Storytime page has no badge", async (locale) => {
    use(locale);
    const { container } = render(await StorytimeAdvantage(params(locale)));
    const hero = screen.getByTestId("st-hero");
    expect(hero.textContent).not.toMatch(STATUS);
    expect(container.textContent).not.toContain("hero.comingSoon");
    expect(hero.querySelector("span.rounded-full")).toBeNull();
  });

  it.each(LOCALES)("%s CodeCamp page has no live badge", async (locale) => {
    use(locale);
    const { container } = render(await CodecampAdvantage(params(locale)));
    expect(container.textContent).not.toMatch(
      /Live learning platform|The platform is live|แพลตฟอร์มการเรียนรู้พร้อมใช้งาน|学习平台已上线|平台已上线/,
    );
    for (const key of ["hero.badge", "hero.status", "cta.eyebrow"]) {
      expect(lookup(`pages.products.codecampAdvantage.${key}`)).toBe(
        `pages.products.codecampAdvantage.${key}`,
      );
    }
    expect(container.textContent).not.toContain("pages.products");
    expect(container.querySelector(".animate-pulse")).toBeNull();
  });

  it.each(LOCALES)("%s has no unused badge key", (locale) => {
    use(locale);
    for (const key of [
      "components.products.b2bSolutions.mostPopular",
      "components.products.b2bSolutions.products.primaryAdvantage.badge",
      "components.products.b2bSolutions.products.readingAdvantage.badge",
      "components.products.b2bSolutions.products.storytimeAdvantage.badge",
      "components.products.b2bSolutions.products.codecampAdvantage.badge",
      "pages.products.readingAdvantage.blendedLearning.newBadge",
      "pages.products.tutorAdvantage.hero.comingSoon",
      "pages.products.storytimeAdvantage.hero.comingSoon",
      "pages.home.v2.products.storytimePreparingLabel",
    ]) {
      expect(lookup(key), key).toBe(key);
    }
  });

  it.each([
    { locale: "en", sentence: /A fuller service is in planning/ },
    { locale: "th", sentence: /บริการที่ครบขึ้นอยู่ระหว่างการวางแผน/ },
    { locale: "zh", sentence: /更完整的服务正在规划中/ },
  ] as const)("$locale pricing and managed service drop the fuller service", ({ locale, sentence }) => {
    use(locale);
    expect(JSON.stringify(lookup("pages.pricing"))).not.toMatch(sentence);
    expect(JSON.stringify(lookup("pages.managedService"))).not.toMatch(sentence);
    expect(lookup("pages.pricing.managed.body")).toBe("pages.pricing.managed.body");
  });
});

describe("P2.11 and R2.9 privacy link in the footer", () => {
  it.each([
    { locale: "en", label: "Privacy" },
    { locale: "th", label: "ความเป็นส่วนตัว" },
  ] as const)("$locale links to the privacy page", async ({ locale, label }) => {
    use(locale);
    render(await Footer());
    const link = screen.getByRole("link", { name: label });
    expect(link).toHaveAttribute("href", "/privacy");
    expect(link.closest("ul")?.textContent).toContain(
      lookup("components.common.footer.quickLinks.links.about") as string,
    );
  });

  it("zh has no privacy link", async () => {
    use("zh");
    const { container } = render(await Footer());
    expect(container.querySelector('a[href="/privacy"]')).toBeNull();
  });

  it("P2.2 shows the phone number as text, without a link", async () => {
    const { container } = render(await Footer());
    expect(container.textContent).toContain("099-005-8038");
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
  });
});
