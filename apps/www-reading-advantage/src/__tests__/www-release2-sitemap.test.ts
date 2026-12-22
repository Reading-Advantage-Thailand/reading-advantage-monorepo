import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

/*
 * Row P2.9 of release 2 (track www_change_list_20261027). /sitemap.xml and
 * /robots.txt returned the home page, because the [locale] segment took them.
 */

const ORIGIN = "https://reading-advantage.com";

afterEach(() => vi.unstubAllEnvs());

describe("robots", () => {
  it("allows each page and names the sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: `${ORIGIN}/sitemap.xml`,
    });
  });
});

describe("sitemap", () => {
  it("lists each public page in each language that has it", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    for (const path of [
      "",
      "/about",
      "/blog",
      "/case-studies",
      "/contact",
      "/features",
      "/mastery-advantage",
      "/pricing",
      "/products",
      "/products/codecamp-advantage",
      "/products/math-advantage",
      "/products/primary-advantage",
      "/products/reading-advantage",
      "/products/science-advantage",
      "/products/stem-advantage",
      "/products/storytime-advantage",
      "/products/tutor-advantage",
      "/products/zhongwen-advantage",
      "/services",
      "/services/blended-learning",
      "/services/managed-service",
    ]) {
      for (const locale of ["en", "th", "zh"]) {
        expect(urls).toContain(`${ORIGIN}/${locale}${path}`);
      }
    }
    expect(urls).toContain(`${ORIGIN}/en/privacy`);
    expect(urls).toContain(`${ORIGIN}/th/privacy`);
    expect(urls).not.toContain(`${ORIGIN}/zh/privacy`);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("lists a blog post only in the languages that have its file", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const urls = (await sitemap()).map((entry) => entry.url);
    const slug = "the-advantage-engine-kst-srs";
    expect(urls).toContain(`${ORIGIN}/en/blog/${slug}`);
    expect(urls).toContain(`${ORIGIN}/th/blog/${slug}`);
    expect(urls).not.toContain(`${ORIGIN}/zh/blog/${slug}`);
  });
});
