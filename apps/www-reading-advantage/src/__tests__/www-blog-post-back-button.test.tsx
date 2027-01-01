import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlogPost from "@/app/[locale]/(marketing)/blog/[slug]/page";

/*
 * Track www_change_list_20261027. The button on a blog post goes back to the
 * blog list. Daniel checked the Thai words on 2026-12-26.
 */

vi.mock("@/lib/blog", async () => {
  const actual = await vi.importActual<typeof import("@/lib/blog")>("@/lib/blog");
  return {
    ...actual,
    getBlogPost: vi.fn(async () => ({
      slug: "post",
      title: "Post",
      author: "Author",
      date: "2026-12-26",
      readingTime: 1,
      tags: [],
      content: "",
      rawContent: "",
    })),
    getAllPosts: vi.fn(async () => []),
  };
});

vi.mock("@/components/blog/blog-header", () => ({ BlogHeader: () => null }));
vi.mock("@/components/blog/blog-breadcrumbs", () => ({ BlogBreadcrumbs: () => null }));
vi.mock("@/components/blog/table-of-contents", () => ({ TableOfContents: () => null }));
vi.mock("@/components/blog/related-posts", () => ({ RelatedPosts: () => null }));
vi.mock("@/components/blog/product-cta", () => ({ ProductCTA: () => null }));
vi.mock("@/components/blog/contact-cta", () => ({ ContactCTA: () => null }));

vi.mock("@/components/marketing/hero-section", () => ({
  default: ({ ctaButton }: { ctaButton: { text: string; href: string } }) => (
    <a href={ctaButton.href}>{ctaButton.text}</a>
  ),
}));

afterEach(cleanup);

describe("blog post back button", () => {
  it.each([
    ["en", "Back to Blog"],
    ["th", "กลับไปที่บล็อก"],
    ["zh", "Back to Blog"],
  ])("shows the %s words", async (locale, text) => {
    render(await BlogPost({ params: Promise.resolve({ locale, slug: "post" }) }));
    expect(screen.getByRole("link", { name: text })).toHaveAttribute("href", "/blog");
  });
});
