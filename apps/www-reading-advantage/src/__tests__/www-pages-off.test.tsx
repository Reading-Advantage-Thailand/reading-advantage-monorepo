import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import matter from "gray-matter";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import Home from "@/app/[locale]/(marketing)/(home)/page";
import B2BSolutions from "@/components/products/b2b-solutions";
import Footer from "@/components/common/footer";
import { Header } from "@/components/layout/header";
import { MasteryAdvantageGraph } from "@/components/marketing/mastery-advantage-graph";
import { navigation, productLinks } from "@/config/navigation";
import { getAllBlogPosts, getRelatedPosts, postsDirectory } from "@/lib/blog";

/*
 * Track www_change_list_20261027. STEM Advantage and the future-education-ai
 * post are off the site. Every other product, service and post stays.
 */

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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/switcher/locale-switcher", () => ({ LocaleSwitcher: () => null }));

const ORIGIN = "https://www.reading-advantage.com";
const LOCALES = ["en", "th", "zh"] as const;
const OFF_PATHS = ["/products/stem-advantage", "/blog/future-education-ai"];
const OFF_POST = "future-education-ai";

const OTHER_PRODUCTS = [
  "primary-advantage",
  "reading-advantage",
  "math-advantage",
  "science-advantage",
  "zhongwen-advantage",
  "storytime-advantage",
  "codecamp-advantage",
];

/**
 * Lists the slugs of the post files of one language that are not drafts.
 * @param locale The language folder.
 * @returns The slugs.
 */
function publishedSlugs(locale: "en" | "th" | "zh"): string[] {
  const directory = postsDirectory(locale);
  return readdirSync(directory)
    .filter((file) => file.endsWith(".md"))
    .filter((file) => matter(readFileSync(join(directory, file), "utf8")).data.draft !== true)
    .map((file) => file.replace(/\.md$/, ""));
}

/**
 * Collects the link targets of a rendered element.
 * @param root The element to read.
 * @returns Each href.
 */
function hrefs(root: ParentNode): string[] {
  return [...root.querySelectorAll("a")].map((link) => link.getAttribute("href") ?? "");
}

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("menus", () => {
  it("has no STEM Advantage entry and keeps the other products", () => {
    const items = navigation[0].items?.map((item) => item.href) ?? [];
    expect(items).not.toContain("/products/stem-advantage");
    for (const slug of [...OTHER_PRODUCTS, "tutor-advantage"]) {
      expect(items).toContain(`/products/${slug}`);
    }
    expect(productLinks.map((product) => product.label)).not.toContain("STEM Advantage");
    expect(productLinks).toHaveLength(8);
  });

  it("links the header and the footer to none of the removed pages", async () => {
    const header = render(<Header />);
    const footer = render(await Footer());
    for (const link of [...hrefs(header.container), ...hrefs(footer.container)]) {
      expect(OFF_PATHS).not.toContain(link);
    }
    expect(hrefs(footer.container)).toContain("/services");
  });
});

describe("site map", () => {
  it("lists none of the removed pages and each other page and post", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const urls = (await sitemap()).map((entry) => entry.url);
    for (const locale of LOCALES) {
      for (const path of OFF_PATHS) expect(urls).not.toContain(`${ORIGIN}/${locale}${path}`);
      for (const slug of [...OTHER_PRODUCTS, "tutor-advantage"]) {
        expect(urls).toContain(`${ORIGIN}/${locale}/products/${slug}`);
      }
      for (const service of ["blended-learning", "managed-service"]) {
        expect(urls).toContain(`${ORIGIN}/${locale}/services/${service}`);
      }
    }
    for (const slug of publishedSlugs("en")) expect(urls).toContain(`${ORIGIN}/en/blog/${slug}`);
  });
});

describe("cards", () => {
  it("home has no STEM Advantage card and closes its grid", async () => {
    const { container } = render(await Home({ params: Promise.resolve({ locale: "en" }) }));
    expect(screen.queryByTestId("home-roadmap-stem-advantage")).toBeNull();
    for (const link of hrefs(container)) expect(OFF_PATHS).not.toContain(link);
    const cards = ["science", "math", "zhongwen", "storytime"].map((name) =>
      screen.getByTestId(`home-roadmap-${name}-advantage`),
    );
    const grid = cards[0].parentElement as HTMLElement;
    expect(grid.children).toHaveLength(4);
    expect(grid.className).toContain("grid-cols-2");
    expect(grid.className).toContain("lg:grid-cols-4");
    expect(grid.className).not.toMatch(/grid-cols-(3|5)/);
  });

  it("the products page has no STEM Advantage card and fills each row", async () => {
    const { container } = render(await B2BSolutions());
    expect(screen.queryByTestId("product-block-stemAdvantage")).toBeNull();
    for (const link of hrefs(container)) expect(OFF_PATHS).not.toContain(link);
    for (const slug of OTHER_PRODUCTS) expect(hrefs(container)).toContain(`/products/${slug}`);
    const blocks = [...container.querySelectorAll('[data-testid^="product-block-"]')];
    expect(blocks).toHaveLength(7);
    // Three columns at lg: the two double cards and five single cards make nine cells.
    const wide = blocks.filter((block) => block.classList.contains("lg:col-span-2"));
    expect(wide.map((block) => block.getAttribute("data-testid"))).toEqual([
      "product-block-readingAdvantage",
      "product-block-codecampAdvantage",
    ]);
    // Two columns at md: the first card takes a row and six cards remain.
    expect(blocks.filter((block) => block.classList.contains("col-span-full"))).toHaveLength(1);
  });
});

describe("blog", () => {
  it.each(LOCALES)("%s lists every post but the removed one", async (locale) => {
    vi.stubEnv("NODE_ENV", "production");
    const posts = await getAllBlogPosts(locale);
    const slugs = posts.map((post) => post.slug);
    expect(slugs).not.toContain(OFF_POST);
    for (const slug of publishedSlugs("en")) expect(slugs).toContain(slug);
    const related = getRelatedPosts("x", ["AI in Education", "การศึกษา"], posts, posts.length);
    expect(related.map((post) => post.slug)).not.toContain(OFF_POST);
  });

  it("removes only that post and the retired posts", () => {
    for (const locale of ["en", "th"] as const) {
      const published = publishedSlugs(locale);
      const all = readdirSync(postsDirectory(locale)).filter((file) => file.endsWith(".md"));
      const drafts = all
        .map((file) => file.replace(/\.md$/, ""))
        .filter((slug) => !published.includes(slug));
      expect(drafts).toContain(OFF_POST);
      expect(drafts.filter((slug) => slug !== "blog-format-sample").sort()).toEqual([
        ...(locale === "en" ? ["ai-education-evolution"] : []),
        "case-study-the-bilingual-breakthrough",
        OFF_POST,
        "science-of-storytelling",
        "the-1-percent-club",
        "the-distance-learning-gap",
        "the-future-of-the-quality-school",
        "the-managed-school-a-success-story",
        "welcome-to-our-blog",
      ]);
    }
  });
});

describe("Mastery Advantage graph", () => {
  it("has no STEM tab and keeps the other subjects", () => {
    render(<MasteryAdvantageGraph interactive />);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Reading",
      "Primary",
      "Storytime, Planned",
      "Math, Planned",
      "Science, Planned",
      "Zhongwen, Planned",
      "Tutor",
    ]);
  });
});
