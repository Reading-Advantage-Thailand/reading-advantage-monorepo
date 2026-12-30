import { describe, expect, it } from "vitest";
import { headFaults, oneTitle } from "../../../scripts/pages-head-check.mjs";
import nextConfig from "../../../next.config";

const METADATA = [
  "<title>Page</title>",
  '<meta name="description" content="About a > b"/>',
  '<link rel="canonical" href="https://example.com/en"/>',
  '<meta property="og:image" content="https://example.com/a.png"/>',
  '<link rel="alternate" hrefLang="en" href="https://example.com/en"/>',
  '<link rel="alternate" hrefLang="th" href="https://example.com/th"/>',
].join("");

const page = (head: string, body = "") => `<html><head>${head}</head><body>${body}</body></html>`;

describe("headFaults", () => {
  it("accepts metadata that is in the head one time", () => {
    const body = '<svg><title>Icon</title></svg><script>"<title>x</title>"</script><!-- <title> -->';
    expect(headFaults(page(METADATA, body))).toEqual([]);
  });

  it("finds each kind of metadata in the body", () => {
    expect(headFaults(page("", METADATA))).toEqual(
      ["title", "description", "canonical", "og:image", "hreflang en", "hreflang th"].map(
        (kind) => `${kind} is outside <head>`,
      ),
    );
  });

  it("finds metadata that is there two times", () => {
    const again = '<title>Two</title><link rel="alternate" hrefLang="th" href="https://example.com/th"/>';
    expect(headFaults(page(METADATA + again))).toEqual(["title is there two times", "hreflang th is there two times"]);
  });

  it("finds a page without a title", () => {
    expect(headFaults(page(""))).toEqual(["no title"]);
  });
});

describe("oneTitle", () => {
  const notFound = "<title>404: This page could not be found.</title>";

  it("keeps the first title of a 404 page", () => {
    expect(oneTitle(page(`<title>Site</title><meta name="x"/>${notFound}`))).toBe(page('<title>Site</title><meta name="x"/>'));
  });

  it("keeps the 404 title when it is the only title", () => {
    expect(oneTitle(page(notFound))).toBe(page(notFound));
  });
});

describe("streaming metadata", () => {
  it("is off for every visitor, so that a saved page holds its metadata in the head", () => {
    for (const userAgent of ["node", "undici", "Mozilla/5.0"]) {
      expect((nextConfig as { htmlLimitedBots?: RegExp }).htmlLimitedBots?.test(userAgent)).toBe(true);
    }
  });
});
