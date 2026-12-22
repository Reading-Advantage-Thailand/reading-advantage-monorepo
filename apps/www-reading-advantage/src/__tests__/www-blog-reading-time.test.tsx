import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlogCard } from "@/components/blog/blog-card";
import { BlogHeader } from "@/components/blog/blog-header";
import { calculateReadingTime, getBlogPost, postsDirectory } from "@/lib/blog";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import { getScopedI18n } from "@/locales/server";

const posts = (["en", "th"] as const).flatMap((locale) =>
  fs
    .readdirSync(postsDirectory(locale))
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      const source = fs.readFileSync(path.join(postsDirectory(locale), file), "utf8");
      return { locale, slug: file.slice(0, -3), ...matter(source) };
    }),
);

/**
 * Makes the server translator read the real blog messages of one language.
 * @param messages The messages of the language.
 */
function useMessages(messages: typeof enMessages | typeof thMessages) {
  vi.mocked(getScopedI18n).mockImplementation((async () => {
    const node = messages.pages.blog as unknown as Record<string, string>;
    return (key: string, values?: Record<string, unknown>) =>
      node[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name]));
  }) as unknown as typeof getScopedI18n);
}

afterEach(cleanup);

describe("blog reading time", () => {
  it("is not written in any post", () => {
    expect(
      posts.filter(({ data }) => "readingTime" in data).map((post) => `${post.locale}/${post.slug}`),
    ).toEqual([]);
  });

  it("is counted for each post", async () => {
    for (const { locale, slug, content } of posts) {
      const post = await getBlogPost(slug, locale);
      expect(post?.readingTime, `${locale}/${slug}`).toBe(calculateReadingTime(content));
    }
  }, 30_000);

  it.each([
    { locale: "en" as const, messages: enMessages, text: "3 min read" },
    { locale: "th" as const, messages: thMessages, text: "2 นาทีในการอ่าน" },
  ])("shows on the card and the article header ($locale)", async ({ locale, messages, text }) => {
    useMessages(messages);
    const post = await getBlogPost("a-five-year-old-reads-by-herself", locale);
    render(await BlogCard({ post: post!, locale }));
    expect(screen.getByText(text)).toBeInTheDocument();
    cleanup();
    render(await BlogHeader({ ...post!, locale }));
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
