// @vitest-environment node
import { NextRequest } from "next/server";
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import middleware from "../proxy";

/*
 * Track www_change_list_20261027. Each address that is off the site gets a
 * temporary redirect, because a page can come back.
 */

const ORIGIN = "https://reading-advantage.com";

const OFF = [
  { from: "/products/stem-advantage", to: "/products" },
  { from: "/blog/future-education-ai", to: "/blog" },
  { from: "/blog/the-managed-school-a-success-story", to: "/blog" },
  { from: "/blog/case-study-the-bilingual-breakthrough", to: "/blog" },
  { from: "/case-studies", to: "/products" },
  { from: "/blog/welcome-to-our-blog", to: "/blog" },
  { from: "/blog/the-1-percent-club", to: "/blog" },
  { from: "/blog/the-future-of-the-quality-school", to: "/blog" },
  { from: "/blog/ai-education-evolution", to: "/blog" },
  { from: "/blog/science-of-storytelling", to: "/blog" },
  { from: "/blog/the-distance-learning-gap", to: "/blog" },
] as const;

const LOCALES = ["en", "th", "zh"] as const;

/**
 * Follows the redirects that the Next config and then the proxy give.
 * @param path The first address, without the origin.
 * @param headers The request headers of the visitor.
 * @returns Each hop as its status and its target, without the origin.
 */
async function walk(path: string, headers: Record<string, string> = {}) {
  const hops: { status: number; target: string }[] = [];
  let url = `${ORIGIN}${path}`;
  while (hops.length < 6) {
    let response = await unstable_getResponseFromNextConfig({ url, nextConfig, headers });
    if (!response.headers.get("location")) {
      response = middleware(
        new NextRequest(url, { headers: { host: "reading-advantage.com", ...headers } }),
      );
    }
    const location = response.headers.get("location");
    if (!location) return hops;
    const target = new URL(location, url);
    hops.push({ status: response.status, target: `${target.pathname}${target.search}` });
    url = `${ORIGIN}${target.pathname}${target.search}`;
  }
  return hops;
}

describe.each(OFF)("$from goes to $to", ({ from, to }) => {
  it.each(LOCALES)("keeps the locale %s in one temporary hop", async (locale) => {
    expect(await walk(`/${locale}${from}`)).toEqual([{ status: 307, target: `/${locale}${to}` }]);
  });

  it.each(LOCALES)("keeps the query string with the locale %s", async (locale) => {
    expect(await walk(`/${locale}${from}?ref=qr&n=2`)).toEqual([
      { status: 307, target: `/${locale}${to}?ref=qr&n=2` },
    ]);
  });

  it.each(LOCALES)("takes a trailing slash with the locale %s", async (locale) => {
    expect(await walk(`/${locale}${from}/?ref=qr`)).toEqual([
      { status: 308, target: `/${locale}${from}?ref=qr` },
      { status: 307, target: `/${locale}${to}?ref=qr` },
    ]);
  });

  it("works without a locale, with the query string, and the proxy adds the locale", async () => {
    expect(await walk(`${from}?ref=qr`)).toEqual([
      { status: 307, target: `${to}?ref=qr` },
      { status: 307, target: `/en${to}?ref=qr` },
    ]);
  });

  it.each(LOCALES)("keeps the visitor language %s without a locale", async (locale) => {
    const hops = await walk(from, { "accept-language": locale });
    expect(hops.at(-1)).toEqual({ status: 307, target: `/${locale}${to}` });
    expect(hops).toHaveLength(2);
  });

  it("takes a trailing slash without a locale", async () => {
    expect(await walk(`${from}/`)).toEqual([
      { status: 308, target: from },
      { status: 307, target: to },
      { status: 307, target: `/en${to}` },
    ]);
  });
});

describe("addresses that stay", () => {
  it.each([
    "/en/products/science-advantage",
    "/en/services/managed-service",
    "/th/services/blended-learning",
    "/en/blog/stem-vs-steam",
    "/en/products",
    "/th/blog",
  ])("%s has no redirect", async (path) => {
    expect(await walk(path)).toEqual([]);
  });

  it("does not redirect the cover picture of the post", async () => {
    const response = await unstable_getResponseFromNextConfig({
      url: `${ORIGIN}/blog/future-education-ai.webp`,
      nextConfig,
    });
    expect(response.headers.get("location")).toBeNull();
  });
});
