/**
 * Adversarial checks for the EP article links.
 * Track www_managed_service_link_20261212 (finding F-03).
 *
 * `internal-links.test.ts` reads five known targets with a fixed read rule.
 * These checks attack what that read rule can miss:
 * - every slash token anywhere in the three files, in every string of the JSON;
 * - the HTML that the real post loader renders from each Markdown file;
 * - the link that `ProductCTA` builds from the `product` value, with the real
 *   localized `Link` and the real catalogs;
 * - an independent route walk that does not reuse the route set of the first test;
 * - the exact edited lines, the segments structure, and the file hygiene.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { createTranslator } from "next-intl";
import matter from "gray-matter";
import en from "@/locales/en";
import th from "@/locales/th";
import { getScopedI18n } from "@/locales/server";
import { getBlogPost } from "@/lib/blog";
import { LocaleProvider } from "@/providers/locale-provider";
import { ProductCTA } from "@/components/blog/product-cta";

vi.unmock("@/locales/navigation");

// ─── Constants ───────────────────────────────────────────────────────────────

const APP_DIR = path.join(process.cwd(), "src/app");
const POSTS_DIR = path.join(APP_DIR, "[locale]/(marketing)/blog/posts");

const SLUG = "ep-programs-is-the-roi-worth-it";
const EN_MD = `en/${SLUG}.md`;
const TH_MD = `th/${SLUG}.md`;
const TH_JSON = `th/${SLUG}-segments.json`;
const ALL_FILES = [EN_MD, TH_MD, TH_JSON] as const;

const FIXED_PATH = "/services/managed-service";
const COVER_PATH = "/blog/day44-ep-programs-is-the-roi-worth-it_001_001.jpg";

/** The bold line of the English article, as edited by the fix. */
const EN_BOLD_LINE =
  "The path to genuine EP value is not mysterious. It requires the right tools, the right data, and the commitment to measure what matters. For schools ready to demonstrate real outcomes, the path begins at **/services/managed-service**.";
/** The bold line of the Thai article, as edited by the fix. */
const TH_BOLD_LINE =
  "สำรวจโซลูชันและเริ่มต้นเส้นทางสู่การเรียนรู้ภาษาอังกฤษที่มีประสิทธิภาพได้ที่ **/services/managed-service**";
/** The text of the edited Thai segment (the last one). */
const TH_SEGMENT_TEXT = "สำรวจโซลูชันที่ช่วยยกระดับการศึกษาได้ที่ /services/managed-service";

const FRONT_MATTER_KEYS = [
  "author",
  "coverImage",
  "date",
  "excerpt",
  "product",
  "readingTime",
  "tags",
  "title",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Reads one post file.
 * @param file The file label under the posts directory.
 * @returns The raw text.
 */
function readPost(file: string): string {
  return fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
}

/**
 * Lists every token of a text that holds a slash. A token ends at white space,
 * a quote, a bracket, `*`, `,`, `;`, `|`, or `=`. A trailing `.`, `:`, `!`, or `?`
 * is cut. The list is wider than any read rule on purpose: link syntax, bold
 * syntax, code spans, HTML attributes, and reference links all show up.
 * @param text The text to scan.
 * @returns The tokens that hold a slash, in text order.
 */
function slashTokens(text: string): string[] {
  return text
    .split(/[\s"'`()[\]<>{}*,;|=]+/)
    .map((token) => token.replace(/[.:!?]+$/, ""))
    .filter((token) => token.includes("/"));
}

/**
 * Lists every string in a parsed JSON value, keys included.
 * @param value The parsed JSON value.
 * @returns The strings, in document order.
 */
function stringLeaves(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringLeaves);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => [key, ...stringLeaves(item)]);
  }
  return [];
}

/**
 * Walks the app tree to check that a plain path reaches a `page.tsx`. A `(group)`
 * directory adds no segment. A `[param]` directory matches one segment. A
 * `[...rest]` directory matches nothing. The walk starts inside `[locale]`.
 * @param dir The directory to look in.
 * @param segments The path segments that are left to match.
 * @returns True when a page file ends the path.
 */
function hasPage(dir: string, segments: readonly string[]): boolean {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  if (segments.length === 0 && entries.some((e) => e.isFile() && e.name === "page.tsx")) {
    return true;
  }
  return entries.some((entry) => {
    if (!entry.isDirectory()) return false;
    const next = path.join(dir, entry.name);
    if (/^\(.+\)$/.test(entry.name)) return hasPage(next, segments);
    if (segments.length === 0) return false;
    const isParam = /^\[[^\].]+\]$/.test(entry.name);
    return (isParam || entry.name === segments[0]) && hasPage(next, segments.slice(1));
  });
}

/**
 * Checks that a plain path reaches a page of the `[locale]` tree.
 * @param route The path, with no locale prefix and no trailing slash.
 * @returns True when the path reaches a page.
 */
function reachesPage(route: string): boolean {
  if (!route.startsWith("/")) return false;
  const segments = route === "/" ? [] : route.split("/").slice(1);
  if (segments.some((segment) => segment === "")) return false;
  return hasPage(path.join(APP_DIR, "[locale]"), segments);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

afterEach(cleanup);

describe("EP article files: every slash token", () => {
  it.each([EN_MD, TH_MD])("%s holds only the cover, the product, and the bold path", (file) => {
    expect(slashTokens(readPost(file))).toEqual([COVER_PATH, FIXED_PATH, FIXED_PATH]);
  });

  it("th segments JSON holds one slash token in its raw text", () => {
    expect(slashTokens(readPost(TH_JSON))).toEqual([FIXED_PATH]);
  });

  it("th segments JSON holds one slash token in its decoded strings and keys", () => {
    const parsed: unknown = JSON.parse(readPost(TH_JSON));
    expect(stringLeaves(parsed).flatMap(slashTokens)).toEqual([FIXED_PATH]);
  });

  it.each(ALL_FILES)("%s holds no broken, plural, prefixed, or capitalized form", (file) => {
    const raw = readPost(file);
    const pathsEndingInManagedService = raw.match(/\/[\w/-]*managed-service[\w-]*\/?/gi) ?? [];
    const expected = file === TH_JSON ? [FIXED_PATH] : [FIXED_PATH, FIXED_PATH];
    expect(pathsEndingInManagedService).toEqual(expected);
    expect(raw).not.toContain("/products/");
    expect(raw).not.toContain("/services/managed-services");
    expect(raw).not.toMatch(/\/(?:en|th|zh)\//);
  });

  it("the test sees a planted bad path in each shape the first test cannot read", () => {
    const shapes = [
      "[ref]: /products/nope",
      "<a href='/products/nope'>x</a>",
      "[x](</products/nope>)",
      "`/products/nope`",
      "__/products/nope__",
      "[x]( /products/nope)",
      "[x](products/nope)",
    ];
    for (const shape of shapes) {
      expect(slashTokens(`Text ${shape} text.`), shape).toContainEqual(
        expect.stringMatching(/products\/nope/),
      );
    }
    expect(slashTokens("Text [x](https://example.com/a) text.")).toEqual(["https://example.com/a"]);
  });
});

describe("EP article files: exact edited lines", () => {
  it.each([
    [EN_MD, EN_BOLD_LINE],
    [TH_MD, TH_BOLD_LINE],
  ])("%s holds one bold path line with the exact text", (file, expected) => {
    const raw = readPost(file);
    expect(raw.split("\n").filter((line) => line.includes("**/"))).toEqual([expected]);
    expect(raw.split(`**${FIXED_PATH}**`)).toHaveLength(2);
  });

  it.each([EN_MD, TH_MD])("%s keeps one product line and the front matter keys", (file) => {
    const raw = readPost(file);
    expect(raw.split("\n").filter((line) => line.startsWith("product:"))).toEqual([
      `product: "${FIXED_PATH}"`,
    ]);
    const { data } = matter(raw);
    expect(Object.keys(data).sort()).toEqual(FRONT_MATTER_KEYS);
    expect(data.product).toBe(FIXED_PATH);
    expect(data.coverImage).toBe(COVER_PATH);
    expect(fs.existsSync(path.join(process.cwd(), "public", COVER_PATH))).toBe(true);
  });

  it("holds no trailing space on a line with the path", () => {
    for (const file of ALL_FILES) {
      const lines = readPost(file).split("\n").filter((line) => line.includes(FIXED_PATH));
      expect(lines.length, file).toBeGreaterThan(0);
      for (const line of lines) expect(line, file).toBe(line.trimEnd());
    }
  });
});

describe("Thai segments file: structure", () => {
  const raw = readPost(TH_JSON);
  const parsed: unknown = JSON.parse(raw);

  it("is an array of eight objects with the keys text and imageDescription", () => {
    expect(Array.isArray(parsed)).toBe(true);
    const segments = parsed as Array<Record<string, unknown>>;
    expect(segments).toHaveLength(8);
    for (const [index, segment] of segments.entries()) {
      expect(Object.keys(segment).sort(), `segment ${index}`).toEqual(["imageDescription", "text"]);
      for (const value of Object.values(segment)) {
        expect(typeof value, `segment ${index}`).toBe("string");
        expect((value as string).trim().length, `segment ${index}`).toBeGreaterThan(0);
      }
    }
  });

  it("edits only the last segment and keeps its Thai text before the path", () => {
    const segments = parsed as Array<{ text: string }>;
    expect(segments.map((s) => s.text.includes("/"))).toEqual([
      false, false, false, false, false, false, false, true,
    ]);
    expect(segments[7].text).toBe(TH_SEGMENT_TEXT);
  });

  it("keeps the two-space format of the file", () => {
    expect(`${JSON.stringify(parsed, null, 2)}\n`).toBe(raw);
  });
});

describe("EP article files: bytes", () => {
  it.each(ALL_FILES)("%s has no CR, no BOM, no bad bytes, and one final newline", (file) => {
    const raw = readPost(file);
    expect(raw).not.toContain("\r");
    expect(raw.charCodeAt(0)).not.toBe(0xfeff);
    expect(raw).not.toContain("�");
    expect(raw.endsWith("\n")).toBe(true);
    expect(raw.endsWith("\n\n")).toBe(false);
  });
});

describe("EP article paths: independent route walk", () => {
  it("resolves and rejects the right shapes (control)", () => {
    expect(reachesPage("/")).toBe(true);
    expect(reachesPage(FIXED_PATH)).toBe(true);
    expect(reachesPage("/blog/any-slug")).toBe(true);
    expect(reachesPage("/blog/page/2")).toBe(true);
    expect(reachesPage("/products/managed-services")).toBe(false);
    expect(reachesPage("/services/managed-services")).toBe(false);
    expect(reachesPage(`${FIXED_PATH}/`)).toBe(false);
    expect(reachesPage(`/en${FIXED_PATH}`)).toBe(false);
    expect(reachesPage("/blog/a/b")).toBe(false);
    expect(reachesPage("services/managed-service")).toBe(false);
  });

  it("reaches a page for each internal path of the three files", () => {
    for (const file of ALL_FILES) {
      const text = file === TH_JSON ? stringLeaves(JSON.parse(readPost(file))).join(" ") : readPost(file);
      const paths = slashTokens(text).filter((token) => token !== COVER_PATH);
      expect(paths.length, file).toBeGreaterThan(0);
      for (const route of paths) expect(reachesPage(route), `${file}: ${route}`).toBe(true);
    }
  });

  it("points at a real Managed Service page, not a stub that redirects or hides", () => {
    const pageFile = path.join(APP_DIR, "[locale]/(marketing)/services/managed-service/page.tsx");
    const source = fs.readFileSync(pageFile, "utf8");
    expect(source).toMatch(/export default async function \w+/);
    expect(source).toContain(`path: "${FIXED_PATH}"`);
    expect(source).not.toMatch(/\b(?:notFound|redirect|permanentRedirect)\s*\(/);
  });
});

describe.each([
  { locale: "en", messages: en },
  { locale: "th", messages: th },
] as const)("EP article ($locale): rendered by the real loader", ({ locale, messages }) => {
  it("loads the product value and a body whose only path is the bold text", async () => {
    const post = await getBlogPost(SLUG, locale);
    expect(post).not.toBeNull();
    expect(post?.product).toBe(FIXED_PATH);
    const html = post?.content ?? "";
    expect(html.match(/<strong>\/[^<]*<\/strong>/g)).toEqual([`<strong>${FIXED_PATH}</strong>`]);
    const targets = [...html.matchAll(/\b(?:href|src)\s*=\s*["']([^"']*)["']/gi)].map((m) => m[1]);
    expect(targets.filter((target) => !target.startsWith("#"))).toEqual([]);
  });

  it("builds a CTA link that reaches the localized Managed Service page", async () => {
    const post = await getBlogPost(SLUG, locale);
    vi.mocked(getScopedI18n).mockResolvedValueOnce(
      createTranslator({ locale, messages, namespace: "components.blog.productCta" }) as never,
    );
    const cta = await ProductCTA({ product: post?.product, locale });
    const view = render(LocaleProvider({ locale, messages, children: cta }));
    const links = Array.from(view.container.querySelectorAll("a"));
    const hrefs = links.map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual([`/${locale}${FIXED_PATH}`]);
    const action = messages.components.blog.productCta.action.replace("{product}", "Managed Service");
    expect(links[0].textContent).toBe(action);
    expect(reachesPage((hrefs[0] ?? "").slice(`/${locale}`.length))).toBe(true);
  });
});
