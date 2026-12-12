/**
 * Checks that every internal path in the EP article files reaches a real route.
 * Track www_managed_service_link_20261212 (finding F-03). Uses real file reads.
 *
 * The test reads four kinds of targets from three files:
 * - `product`: the `product` frontmatter value of each Markdown file.
 * - `link`: each Markdown link target in a Markdown body.
 * - `bold`: each bold span in a Markdown body that starts with `/`.
 * - `segment`: each whitespace token that starts with `/` in each `text` value
 *   of the Thai segments file.
 * It skips `coverImage` and `imageDescription`. The route set comes from the
 * `page.tsx` files under `src/app/[locale]/(marketing)`. Paths are plain, with
 * no locale prefix, as `ProductCTA` (the `Link` of `@/locales/navigation`) and
 * `en/the-paperwork-trap.md:68` write them.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

// ─── Constants ───────────────────────────────────────────────────────────────

const APP_DIR = path.join(process.cwd(), "src/app");
const MARKETING_DIR = path.join(APP_DIR, "[locale]/(marketing)");
const POSTS_DIR = path.join(MARKETING_DIR, "blog/posts");

const EN_MD = "en/ep-programs-is-the-roi-worth-it.md";
const TH_MD = "th/ep-programs-is-the-roi-worth-it.md";
const TH_JSON = "th/ep-programs-is-the-roi-worth-it-segments.json";

/** The broken path of the review (F-03) and the path of the fix. */
const BROKEN_PATH = "/products/managed-services";
const FIXED_PATH = "/services/managed-service";

/** An internal path, after the trim of `*`, `(`, `)`, `.`, and `,`. */
const INTERNAL_PATH_RE = /^\/[a-z0-9-]+(\/[a-z0-9-]+)*$/;

/** The kinds of target the test reads. */
type TargetKind = "product" | "link" | "bold" | "segment";

/** One path found in a file, with the file and the kind that held it. */
interface Target {
  readonly file: string;
  readonly kind: TargetKind;
  readonly path: string;
}

/** The five targets the review found, in read order. Paths are not pinned here. */
const EXPECTED_TARGETS: ReadonlyArray<readonly [string, TargetKind]> = [
  [EN_MD, "product"],
  [EN_MD, "bold"],
  [TH_MD, "product"],
  [TH_MD, "bold"],
  [TH_JSON, "segment"],
];

// ─── Read rule ───────────────────────────────────────────────────────────────

/**
 * Trims the characters `*`, `(`, `)`, `.`, and `,` from both ends of a token.
 * @param token The raw token.
 * @returns The token without those characters at either end.
 */
function trimToken(token: string): string {
  return token.replace(/^[*().,]+|[*().,]+$/g, "");
}

/**
 * Reads the targets of one Markdown file: the `product` value, each link
 * target, and each bold span that starts with `/`. Frontmatter fields other
 * than `product` (`coverImage` among them) are not read.
 * @param file The label of the file.
 * @param raw The raw Markdown text.
 * @returns The targets in read order. A target may fail the internal path form.
 */
function markdownTargets(file: string, raw: string): Target[] {
  const { data, content } = matter(raw);
  const targets: Target[] = [];

  if (typeof data.product === "string") {
    targets.push({ file, kind: "product", path: trimToken(data.product) });
  }
  for (const match of content.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)/g)) {
    const target = trimToken(match[1]);
    if (target.startsWith("/")) targets.push({ file, kind: "link", path: target });
  }
  for (const match of content.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    const span = trimToken(match[1]);
    if (span.startsWith("/")) targets.push({ file, kind: "bold", path: span });
  }
  return targets;
}

/**
 * Reads the targets of the segments file: each whitespace token that starts
 * with `/` in each `text` value. Other keys (`imageDescription`) are not read.
 * @param file The label of the file.
 * @param raw The raw JSON text.
 * @returns The targets in read order.
 * @throws When the JSON is not an array of objects.
 */
function segmentTargets(file: string, raw: string): Target[] {
  const segments: unknown = JSON.parse(raw);
  if (!Array.isArray(segments)) throw new Error(`${file}: not an array`);
  const targets: Target[] = [];
  for (const segment of segments as Array<{ text?: unknown }>) {
    if (typeof segment.text !== "string") continue;
    for (const token of segment.text.split(/\s+/)) {
      const trimmed = trimToken(token);
      if (trimmed.startsWith("/")) targets.push({ file, kind: "segment", path: trimmed });
    }
  }
  return targets;
}

/**
 * Reads one post file and returns its raw text.
 * @param file The file label under the posts directory.
 * @returns The raw text.
 */
function readPost(file: string): string {
  return fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
}

/**
 * Reads the targets of the three article files.
 * @returns The targets of the two Markdown files, then the segments file.
 */
function articleTargets(): Target[] {
  return [
    ...markdownTargets(EN_MD, readPost(EN_MD)),
    ...markdownTargets(TH_MD, readPost(TH_MD)),
    ...segmentTargets(TH_JSON, readPost(TH_JSON)),
  ];
}

// ─── Route set ───────────────────────────────────────────────────────────────

/**
 * Lists every `page.tsx` under a directory.
 * @param dir The directory to walk.
 * @returns The absolute paths of the page files.
 */
function pageFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return pageFiles(full);
    return entry.name === "page.tsx" ? [full] : [];
  });
}

/**
 * Builds the route set. It drops each `(group)` segment and the `[locale]`
 * segment. A `[param]` segment stays in the route and matches one path segment.
 * @returns The routes as paths such as `/services/managed-service`.
 */
function routeSet(): string[] {
  return pageFiles(MARKETING_DIR).map((file) => {
    const segments = path
      .relative(APP_DIR, path.dirname(file))
      .split(path.sep)
      .filter((s) => s !== "" && s !== "[locale]" && !/^\(.+\)$/.test(s));
    return `/${segments.join("/")}`;
  });
}

/**
 * Checks whether a path reaches a route. A path outside the internal form
 * (trailing slash, query, capital letter) does not resolve.
 * @param route The path to check, plain and without a locale prefix.
 * @param routes The route set.
 * @returns True when the path equals a route, with each `[param]` as one segment.
 */
function resolves(route: string, routes: readonly string[]): boolean {
  if (!INTERNAL_PATH_RE.test(route)) return false;
  const parts = route.split("/");
  return routes.some((candidate) => {
    const pattern = candidate.split("/");
    return (
      pattern.length === parts.length &&
      pattern.every((p, i) => (/^\[[^\]]+\]$/.test(p) && parts[i] !== "") || p === parts[i])
    );
  });
}

/**
 * Collects one line for each unresolved target.
 * @param targets The targets to check.
 * @param routes The route set.
 * @returns One "<file>: <path>" line for each unresolved target, in read order.
 */
function unresolvedLines(targets: readonly Target[], routes: readonly string[]): string[] {
  return targets
    .filter((target) => !resolves(target.path, routes))
    .map((target) => `${target.file}: ${target.path}`);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("internal links: route set (control)", () => {
  const routes = routeSet();

  it("holds the Managed Service route and not the broken product route", () => {
    expect(routes.length).toBeGreaterThan(0);
    expect(routes).toContain(FIXED_PATH);
    expect(routes).not.toContain(BROKEN_PATH);
    expect(routes).not.toContain("/products/managed-services/");
  });

  it("drops (group) and [locale] segments and keeps [param] segments", () => {
    expect(routes).toContain("/"); // (home)/page.tsx
    expect(routes).toContain("/products/reading-advantage");
    expect(routes).toContain("/blog/[slug]");
    expect(routes).toContain("/blog/page/[page]");
    expect(routes.filter((r) => r.includes("(") || r.includes("[locale]"))).toEqual([]);
  });

  it("resolves /blog/some-slug through /blog/[slug] (positive control)", () => {
    expect(resolves("/blog/some-slug", routes)).toBe(true);
  });

  it("lets a [param] segment match exactly one path segment", () => {
    expect(resolves("/blog/page/2", routes)).toBe(true);
    expect(resolves("/blog/a/b", routes)).toBe(false);
    expect(resolves("/services/managed-service/extra", routes)).toBe(false);
  });
});

describe("internal links: negative controls for the resolver", () => {
  const routes = routeSet();

  it("reports a made-up path as unresolved", () => {
    expect(resolves("/products/nope", routes)).toBe(false);
    expect(
      unresolvedLines([{ file: "x.md", kind: "link", path: "/products/nope" }], routes),
    ).toEqual(["x.md: /products/nope"]);
  });

  it("reports a locale-prefixed path as unresolved (plain paths only)", () => {
    expect(resolves(FIXED_PATH, routes)).toBe(true);
    expect(resolves(`/en${FIXED_PATH}`, routes)).toBe(false);
    expect(resolves(`/th${FIXED_PATH}`, routes)).toBe(false);
    expect(
      unresolvedLines([{ file: "x.md", kind: "link", path: `/en${FIXED_PATH}` }], routes),
    ).toEqual([`x.md: /en${FIXED_PATH}`]);
  });

  it("reports the plural typo, the trailing slash, and a capital as unresolved", () => {
    expect(resolves("/services/managed-services", routes)).toBe(false);
    expect(resolves(`${FIXED_PATH}/`, routes)).toBe(false);
    expect(resolves("/Services/Managed-Service", routes)).toBe(false);
    expect(resolves(BROKEN_PATH, routes)).toBe(false);
  });
});

describe("internal links: read rule (control)", () => {
  it("reads exactly the five targets of the review, one per file and kind", () => {
    const targets = articleTargets();
    expect(targets.map((t) => [t.file, t.kind])).toEqual(EXPECTED_TARGETS);
    for (const target of targets) {
      expect([BROKEN_PATH, FIXED_PATH], `${target.file} ${target.kind}`).toContain(target.path);
    }
  });

  it("reads each product value as written on line 7 of the Markdown files", () => {
    for (const file of [EN_MD, TH_MD]) {
      const raw = readPost(file);
      expect(raw.split("\n")[6], `${file} line 7`).toMatch(/^product: "\/[^"]*"$/);
      const product = articleTargets().filter((t) => t.file === file && t.kind === "product");
      expect(product).toHaveLength(1);
      expect(raw.split("\n")[6]).toBe(`product: "${product[0].path}"`);
    }
  });

  it("trims ** from the bold path (en line 122, th line 96)", () => {
    const lines = { [EN_MD]: 122, [TH_MD]: 96 };
    for (const [file, lineNo] of Object.entries(lines)) {
      const bold = articleTargets().filter((t) => t.file === file && t.kind === "bold");
      expect(bold, `${file} bold spans`).toHaveLength(1);
      expect(bold[0].path).not.toContain("*");
      const line = readPost(file).split("\n")[lineNo - 1];
      expect(line).toMatch(/\*\*\//); // the line holds a bold span that starts with /
      expect(line).toContain(bold[0].path);
    }
  });

  it("finds the path after Thai text in the segments value and skips the Thai text", () => {
    const segment = articleTargets().filter((t) => t.kind === "segment");
    expect(segment).toHaveLength(1);
    expect(segment[0].path).toMatch(/^\/[\x21-\x7e]+$/); // ASCII, no space, no Thai
    const line = readPost(TH_JSON).split("\n")[30];
    expect(line).toMatch(/[\u0e00-\u0e7f]/); // line 31 holds Thai text before the path
    expect(line).toContain(` ${segment[0].path}`);
  });

  it("skips coverImage and imageDescription", () => {
    for (const file of [EN_MD, TH_MD]) {
      const cover: unknown = matter(readPost(file)).data.coverImage;
      if (typeof cover !== "string") throw new Error(`${file}: coverImage is not a string`);
      expect(cover.startsWith("/")).toBe(true);
      expect(articleTargets().map((t) => t.path)).not.toContain(cover);
    }
    const descriptions = (JSON.parse(readPost(TH_JSON)) as Array<{ imageDescription: string }>).map(
      (s) => s.imageDescription,
    );
    expect(descriptions.length).toBeGreaterThan(0);
    const synthetic = segmentTargets(
      "s.json",
      JSON.stringify([{ text: "none", imageDescription: "see /hidden/path now" }]),
    );
    expect(synthetic).toEqual([]);
    const syntheticMd = markdownTargets("s.md", '---\ncoverImage: "/hidden/cover"\n---\nBody.\n');
    expect(syntheticMd).toEqual([]);
  });

  it("reads each kind from a synthetic file, with the trim and the external skip", () => {
    const md = [
      "---",
      'product: "/pricing"',
      'coverImage: "/hidden/cover"',
      "---",
      "See [one](/services/managed-service), [two](https://example.com/a), ![img](/hidden/img).",
      "Start at **/contact**. Also **plain bold** and (**/about**).",
    ].join("\n");
    expect(markdownTargets("s.md", md)).toEqual([
      { file: "s.md", kind: "product", path: "/pricing" },
      { file: "s.md", kind: "link", path: "/services/managed-service" },
      { file: "s.md", kind: "bold", path: "/contact" },
      { file: "s.md", kind: "bold", path: "/about" },
    ]);
    const json = JSON.stringify([
      { text: "ไทย /services/managed-service, ต่อ a/b" },
      { text: "no path here" },
    ]);
    expect(segmentTargets("s.json", json)).toEqual([
      { file: "s.json", kind: "segment", path: "/services/managed-service" },
    ]);
  });
});

describe("internal links: EP article paths", () => {
  it("resolves every internal path of the three article files to a route", () => {
    const targets = articleTargets();
    // A loop over zero targets would pass; the five known targets must be present.
    expect(targets.map((t) => [t.file, t.kind])).toEqual(
      expect.arrayContaining(EXPECTED_TARGETS.map((e) => [...e])),
    );
    expect(unresolvedLines(targets, routeSet())).toEqual([]);
  });
});
