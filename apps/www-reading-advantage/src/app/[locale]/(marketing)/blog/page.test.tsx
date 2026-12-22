import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BlogPage, {
  generateMetadata as generateBlogMetadata,
} from "@/app/[locale]/(marketing)/blog/page";
import BlogPaginatedPage, {
  generateMetadata as generateBlogPaginationMetadata,
  generateStaticParams,
} from "@/app/[locale]/(marketing)/blog/page/[page]/page";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import { getScopedI18n } from "@/locales/server";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getAllPosts,
  getBlogPostLocales,
  getBlogPostTotalPages,
} from "@/lib/blog";
import type { BlogListItem } from "@/types/blog";

const localeState = vi.hoisted(() => ({ current: "en" }));

vi.mock("@/lib/blog", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/blog")>("@/lib/blog");

  return {
    ...actual,
    getAllPosts: vi.fn(),
    getBlogPostTotalPages: vi.fn(() => 3),
  };
});

type MockLinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> & {
  children: ReactNode;
  href: string;
  scroll?: boolean;
};

vi.mock("@/locales/navigation", () => ({
  Link: ({ href, children, scroll: _scroll, ...props }: MockLinkProps) => (
    <a href={`/${localeState.current}${href}`} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/blog/blog-card", () => ({
  BlogCard: ({ post }: { post: BlogListItem }) => <article>{post.title}</article>,
}));

vi.mock("@/components/marketing/hero-section", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const mockPosts: BlogListItem[] = Array.from({ length: 19 }, (_, index) => ({
  slug: `post-${index + 1}`,
  title: `Post ${index + 1}`,
  date: `2024-01-${String(19 - index).padStart(2, "0")}`,
  excerpt: `Excerpt ${index + 1}`,
  author: "Author",
  tags: ["reading"],
  readingTime: 1,
}));

type Translator = Awaited<ReturnType<typeof getScopedI18n>>;
type BlogMessages = Record<keyof typeof enMessages.pages.blog, string>;

const blogMessages: Record<"en" | "th" | "zh", BlogMessages> = {
  en: enMessages.pages.blog,
  th: thMessages.pages.blog,
  zh: zhMessages.pages.blog,
};

function createTranslator(scope: string, messages: BlogMessages): Translator {
  return ((key: string, values?: Record<string, unknown>) => {
    const message = messages[key as keyof BlogMessages];
    if (typeof message !== "string") return `${scope}.${key}`;

    return message.replace(/\{(\w+)\}/g, (_, name: string) =>
      String(values?.[name] ?? `{${name}}`),
    );
  }) as Translator;
}

const getScopedI18nMock = vi.mocked(getScopedI18n);
const getAllPostsMock = vi.mocked(getAllPosts);
const getBlogPostTotalPagesMock = vi.mocked(getBlogPostTotalPages);
const notFoundMock = vi.mocked(notFound);
const permanentRedirectMock = vi.mocked(permanentRedirect);

beforeEach(() => {
  localeState.current = "en";
  getScopedI18nMock.mockImplementation((scope) =>
    Promise.resolve(
      createTranslator(
        String(scope),
        blogMessages[localeState.current as "en" | "th" | "zh"],
      ),
    ),
  );
  getAllPostsMock.mockResolvedValue(mockPosts);
  getBlogPostTotalPagesMock.mockReturnValue(3);
  notFoundMock.mockReset();
  permanentRedirectMock.mockReset();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("blog pagination routes", () => {
  it("uses locale-aware links for root, middle, and last pages", async () => {
    localeState.current = "th";
    const root = render(
      await BlogPage({ params: Promise.resolve({ locale: "th" }) }),
    );

    for (let postNumber = 1; postNumber <= 9; postNumber += 1) {
      expect(root.getByText(`Post ${postNumber}`)).toBeDefined();
    }
    expect(root.queryByText("Post 10")).toBeNull();
    expect(root.getByRole("heading", { name: "บล็อก" })).toBeDefined();
    expect(
      root.getByRole("navigation", { name: "components.pagination.page" }),
    ).toBeDefined();
    expect(root.getByRole("link", { name: "1" })).toHaveAttribute(
      "href",
      "/th/blog",
    );
    expect(root.getByRole("link", { name: "1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(root.getByRole("link", { name: "components.pagination.next" })).toHaveAttribute(
      "href",
      "/th/blog/page/2",
    );

    cleanup();

    const pageTwo = render(
      await BlogPaginatedPage({
        params: Promise.resolve({ locale: "th", page: "2" }),
      }),
    );

    for (let postNumber = 10; postNumber <= 18; postNumber += 1) {
      expect(pageTwo.getByText(`Post ${postNumber}`)).toBeDefined();
    }
    expect(pageTwo.queryByText("Post 9")).toBeNull();
    expect(pageTwo.queryByText("Post 19")).toBeNull();
    expect(pageTwo.getByRole("heading", { name: "บล็อก - หน้า 2" })).toBeDefined();
    expect(
      pageTwo.getByRole("navigation", { name: "components.pagination.page" }),
    ).toBeDefined();
    expect(
      pageTwo.getByRole("link", { name: "components.pagination.previous" }),
    ).toHaveAttribute("href", "/th/blog");
    expect(
      pageTwo.getByRole("link", { name: "components.pagination.next" }),
    ).toHaveAttribute("href", "/th/blog/page/3");
    expect(pageTwo.getByRole("link", { name: "2" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    cleanup();
    localeState.current = "en";

    const lastPage = render(
      await BlogPaginatedPage({
        params: Promise.resolve({ locale: "en", page: "3" }),
      }),
    );

    expect(lastPage.getByText("Post 19")).toBeDefined();
    expect(lastPage.queryByText("Post 18")).toBeNull();
    expect(lastPage.getByRole("heading", { name: "Blog - Page 3" })).toBeDefined();
    expect(
      lastPage.getByRole("link", { name: "components.pagination.previous" }),
    ).toHaveAttribute("href", "/en/blog/page/2");
    expect(lastPage.getByRole("link", { name: "1" })).toHaveAttribute(
      "href",
      "/en/blog",
    );
    expect(
      lastPage.queryByRole("link", { name: "components.pagination.next" }),
    ).toBeNull();
    expect(lastPage.getByText("components.pagination.next")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("uses localized numbered metadata", async () => {
    localeState.current = "th";
    const metadata = await generateBlogPaginationMetadata({
      params: Promise.resolve({ locale: "th", page: "2" }),
    });
    const title = thMessages.pages.blog.numberedTitle.replace("{page}", "2");
    const description = thMessages.pages.blog.numberedDescription.replace(
      "{page}",
      "2",
    );
    const canonical = "https://www.reading-advantage.com/th/blog/page/2";
    const languages = Object.fromEntries(
      getBlogPostLocales().map((locale) => [
        locale,
        `https://www.reading-advantage.com/${locale}/blog/page/2`,
      ]),
    );

    expect(metadata).toMatchObject({
      title,
      description,
      alternates: {
        canonical,
        languages,
      },
      openGraph: {
        title,
        description,
        url: canonical,
      },
    });
  });

  it.each(["en", "th", "zh"] as const)(
    "uses every supported locale in %s metadata alternates",
    async (locale) => {
      localeState.current = locale;
      const rootMetadata = await generateBlogMetadata({
        params: Promise.resolve({ locale }),
      });
      const numberedMetadata = await generateBlogPaginationMetadata({
        params: Promise.resolve({ locale, page: "2" }),
      });
      const rootCanonical = `https://www.reading-advantage.com/${locale}/blog`;
      const numberedCanonical =
        `https://www.reading-advantage.com/${locale}/blog/page/2`;
      const rootLanguages = {
        en: "https://www.reading-advantage.com/en/blog",
        th: "https://www.reading-advantage.com/th/blog",
        zh: "https://www.reading-advantage.com/zh/blog",
      };
      const numberedLanguages = {
        en: "https://www.reading-advantage.com/en/blog/page/2",
        th: "https://www.reading-advantage.com/th/blog/page/2",
        zh: "https://www.reading-advantage.com/zh/blog/page/2",
      };

      expect(rootMetadata.alternates).toEqual({
        canonical: rootCanonical,
        languages: rootLanguages,
      });
      expect(rootMetadata.openGraph).toMatchObject({ url: rootCanonical });
      expect(numberedMetadata.alternates).toEqual({
        canonical: numberedCanonical,
        languages: numberedLanguages,
      });
      expect(numberedMetadata.openGraph).toMatchObject({
        url: numberedCanonical,
      });
    },
  );

  it("filters numbered alternates by each locale page count", async () => {
    getBlogPostTotalPagesMock.mockImplementation((locale) =>
      locale === "en" ? 3 : locale === "th" ? 2 : 1,
    );

    const enMetadata = await generateBlogPaginationMetadata({
      params: Promise.resolve({ locale: "en", page: "2" }),
    });
    localeState.current = "th";
    const thMetadata = await generateBlogPaginationMetadata({
      params: Promise.resolve({ locale: "th", page: "2" }),
    });

    const languages = {
      en: "https://www.reading-advantage.com/en/blog/page/2",
      th: "https://www.reading-advantage.com/th/blog/page/2",
    };
    expect(enMetadata.alternates).toEqual({
      canonical: languages.en,
      languages,
    });
    expect(thMetadata.alternates).toEqual({
      canonical: languages.th,
      languages,
    });
  });

  it("permanently redirects page one to the locale-aware blog root", async () => {
    const redirectError = new Error("NEXT_REDIRECT");
    permanentRedirectMock.mockImplementation(() => {
      throw redirectError;
    });

    await expect(
      BlogPaginatedPage({
        params: Promise.resolve({ locale: "zh", page: "1" }),
      }),
    ).rejects.toBe(redirectError);
    expect(permanentRedirectMock).toHaveBeenCalledWith("/zh/blog");
  });

  it("excludes page one from metadata and static parameters", async () => {
    await expect(
      generateBlogPaginationMetadata({
        params: Promise.resolve({ locale: "en", page: "1" }),
      }),
    ).resolves.toEqual({});
    await expect(generateStaticParams()).resolves.toEqual([
      { locale: "en", page: "2" },
      { locale: "en", page: "3" },
      { locale: "th", page: "2" },
      { locale: "th", page: "3" },
      { locale: "zh", page: "2" },
      { locale: "zh", page: "3" },
    ]);
  });

  it("not-founds page zero and out-of-range pages", async () => {
    const notFoundError = new Error("NEXT_NOT_FOUND");
    notFoundMock.mockImplementation(() => {
      throw notFoundError;
    });

    await expect(
      BlogPaginatedPage({
        params: Promise.resolve({ locale: "en", page: "0" }),
      }),
    ).rejects.toBe(notFoundError);
    await expect(
      BlogPaginatedPage({
        params: Promise.resolve({ locale: "en", page: "4" }),
      }),
    ).rejects.toBe(notFoundError);
    expect(notFoundMock).toHaveBeenCalledTimes(2);
  });
});
