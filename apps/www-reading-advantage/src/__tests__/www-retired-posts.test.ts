// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { getAllBlogPosts, getBlogPost, getRelatedPosts, postsDirectory } from "@/lib/blog";

/* Track www_change_list_20261027: two retired posts are off the site. */

const RETIRED = ["the-managed-school-a-success-story", "case-study-the-bilingual-breakthrough"];
const LOCALES = ["en", "th", "zh"] as const;

afterEach(() => vi.unstubAllEnvs());

describe("retired posts", () => {
  it.each(LOCALES)("%s has no page and no list entry for them", async (locale) => {
    vi.stubEnv("NODE_ENV", "production");
    const slugs = (await getAllBlogPosts(locale)).map((post) => post.slug);
    for (const slug of RETIRED) {
      expect(slugs).not.toContain(slug);
      expect(await getBlogPost(slug, locale)).toBeNull();
    }
  });

  it.each(LOCALES)("%s shows them under no other post", async (locale) => {
    vi.stubEnv("NODE_ENV", "production");
    const posts = await getAllBlogPosts(locale);
    const shown = posts.flatMap((post) =>
      getRelatedPosts(post.slug, post.tags, posts, 3).map((related) => related.slug),
    );
    expect(shown.length).toBeGreaterThan(0);
    for (const slug of RETIRED) expect(shown).not.toContain(slug);
  });

  it("are not in the site map", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const urls = (await sitemap()).map((entry) => entry.url);
    for (const slug of RETIRED) expect(urls.filter((url) => url.endsWith(`/blog/${slug}`))).toEqual([]);
  });

  it.each(["en", "th"] as const)("%s post bodies link to neither", (locale) => {
    const directory = postsDirectory(locale);
    for (const file of readdirSync(directory).filter((name) => name.endsWith(".md"))) {
      const body = readFileSync(join(directory, file), "utf8");
      for (const slug of RETIRED) expect(body, file).not.toContain(`/blog/${slug}`);
    }
  });
});
