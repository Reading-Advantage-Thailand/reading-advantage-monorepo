import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlogPage from "@/app/[locale]/(marketing)/blog/page";
import BlogPaginatedPage from "@/app/[locale]/(marketing)/blog/page/[page]/page";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import { getScopedI18n } from "@/locales/server";

/*
 * Track www_change_list_20261027. The hero of each blog list page shows its
 * texts in the language of the page.
 */

vi.mock("@/lib/blog", async () => {
  const actual = await vi.importActual<typeof import("@/lib/blog")>("@/lib/blog");
  return {
    ...actual,
    getAllPosts: vi.fn(async () => []),
    getBlogPostTotalPages: vi.fn(() => 3),
  };
});

vi.mock("@/components/blog/blog-pagination", () => ({ BlogPagination: () => null }));

vi.mock("@/components/marketing/hero-section", () => ({
  default: ({ description, ctaButton }: { description: string; ctaButton: { text: string; href: string } }) => (
    <header>
      <p>{description}</p>
      <a href={ctaButton.href}>{ctaButton.text}</a>
    </header>
  ),
}));

/**
 * Makes the server translator read the real messages of one language.
 * @param messages The messages of the language.
 */
function useMessages(messages: typeof thMessages | typeof zhMessages) {
  vi.mocked(getScopedI18n).mockImplementation((async (scope: string) => {
    const node = scope.split(".").reduce<unknown>(
      (value, key) => (value as Record<string, unknown>)[key],
      messages,
    ) as Record<string, string>;
    return (key: string, values?: Record<string, unknown>) =>
      node[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name]));
  }) as unknown as typeof getScopedI18n);
}

afterEach(cleanup);

describe.each([
  ["th", thMessages],
  ["zh", zhMessages],
] as const)("%s blog hero", (locale, messages) => {
  it("shows the list description and button in the language", async () => {
    useMessages(messages);
    render(await BlogPage({ params: Promise.resolve({ locale }) }));
    expect(screen.getByText(messages.pages.blog.description)).toBeDefined();
    expect(screen.getByRole("link", { name: messages.components.blog.contactCta.action })).toHaveAttribute(
      "href",
      "/contact",
    );
  });

  it("shows the numbered page description and button in the language", async () => {
    useMessages(messages);
    render(await BlogPaginatedPage({ params: Promise.resolve({ locale, page: "2" }) }));
    expect(screen.getByText(messages.pages.blog.numberedDescription.replace("{page}", "2"))).toBeDefined();
    expect(screen.getByRole("link", { name: messages.components.blog.contactCta.action })).toBeDefined();
  });
});
