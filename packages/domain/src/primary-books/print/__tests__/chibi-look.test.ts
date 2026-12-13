import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { assertPrintKitSafe } from "../kit-guard.js";
import { PRINT_KIT } from "../kit.generated.js";
import { PRINT_KIT_PATHS, printLessonSchema, renderPrintLessonOutputSchema, type PrintLesson } from "../contracts.js";
import * as render from "../render.js";

// Track primary_print_kit_look_sync_20261127, task 1.1. These tests pin the Chibi Quest look that the
// Workbooks commits 160dc453 (badge fit), d9a83b24 (table of contents), and 714893dc (keep container)
// changed. Every expected value comes from the Workbooks diff of those commits, not from the kit. The
// kit fields, the look input, and `printLookOf` do not exist before the port (task 1.2), so the tests
// read them through casts and fail at run time with a plain message.

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "__fixtures__");
const printLesson = printLessonSchema.parse(JSON.parse(readFileSync(join(dir, "origins-3.2-5@08bb160.json"), "utf8")));

/** The kit fields that the port adds, read through a cast so that the file compiles before the port. */
const kit = PRINT_KIT as unknown as { chibiCss?: unknown; chibiTheme?: unknown; partials?: unknown; commit: string; fonts: string[] };
const printLookOf = (render as unknown as { printLookOf?: (print: unknown) => unknown }).printLookOf;

/**
 * The Workbooks commit that the port pins. Round 3 (track primary_print_kit_look_sync_r3_20261213) moves it from
 * d9a83b24e981c754364b7fe919456b1e0abad243 to the newest commit that touches a kit path.
 */
const PIN = "508a40e1f47e43bab2cda8c29310ae5488e0e3ec";

/** The 11 book series that print in the Chibi Quest look: Workbooks `CHIBI_QUEST_BOOKS` as series names. */
const CHIBI_SERIES = [
  "Quest 5", "Quest 6.1", "Quest 6.2",
  "Adventure 7.1", "Adventure 7.2", "Adventure 8.1", "Adventure 8.2", "Adventure 8.3",
  "Adventure 9.1", "Adventure 9.2", "Adventure 9.3",
];
/** The 5 books that have print data today. All print in the classic look. */
const CLASSIC_SERIES = ["Origins 1", "Origins 2", "Origins 3.1", "Origins 3.2", "Quest 4"];

/** The partial names of the kit: 13 primary section partials and 2 shared ones (Workbooks `ls-tree` at the pin). */
const PRIMARY_PARTIALS = [
  "before-you-read", "collect-sentences", "collect-vocabulary", "comprehension-check", "deep-reading-notes",
  "key-vocabulary", "language-questions", "lesson-reflection", "read-the-article", "sentence-practice",
  "short-answer", "vocabulary-practice", "writing-practice",
];
const SHARED_PARTIALS = ["crossword", "word-search"];
const PARTIAL_NAMES = [...PRIMARY_PARTIALS.map((n) => `primary/${n}`), ...SHARED_PARTIALS.map((n) => `shared/${n}`)];

/** The 9 chibi font faces (Workbooks `CHIBI_QUEST_FONT_FACES`): family, file, weight, optional unicode range. */
const THAI = "U+0E01-0E5B, U+200C-200D, U+25CC";
const CHIBI_FACES: Array<[family: string, file: string, weight: number, range?: string]> = [
  ["Fredoka", "fredoka-latin-500-normal.woff2", 500], ["Fredoka", "fredoka-latin-600-normal.woff2", 600], ["Fredoka", "fredoka-latin-700-normal.woff2", 700],
  ["Mitr", "mitr-thai-400-normal.woff2", 400, THAI], ["Mitr", "mitr-thai-500-normal.woff2", 500, THAI], ["Mitr", "mitr-thai-700-normal.woff2", 700, THAI],
  ["Quicksand", "quicksand-latin-400-normal.woff2", 400], ["Quicksand", "quicksand-latin-500-normal.woff2", 500], ["Quicksand", "quicksand-latin-700-normal.woff2", 700],
];
/** The 17 classic font faces (Workbooks `PRINT_FONT_FACES`), in document order. */
const CLASSIC_FACE_FILES = [
  "merriweather-latin-300-normal.woff2", "merriweather-latin-400-normal.woff2", "merriweather-latin-400-italic.woff2",
  "merriweather-latin-600-normal.woff2", "merriweather-latin-700-normal.woff2", "merriweather-latin-700-italic.woff2",
  "open-sans-latin-400-normal.woff2", "open-sans-latin-400-italic.woff2", "open-sans-latin-600-normal.woff2",
  "open-sans-latin-700-normal.woff2", "open-sans-latin-700-italic.woff2", "open-sans-latin-800-normal.woff2",
  "sarabun-thai-400-normal.woff2", "sarabun-thai-400-italic.woff2", "sarabun-thai-600-normal.woff2",
  "sarabun-thai-700-normal.woff2", "sarabun-thai-700-italic.woff2",
];
const chibiFaceLine = ([family, file, weight, range]: (typeof CHIBI_FACES)[number]): string =>
  `@font-face { font-family: '${family}'; font-weight: ${weight}; font-style: normal; src: url(/print-fonts/${file}) format('woff2');${range ? ` unicode-range: ${range};` : ""} }`;

/** Workbooks `CHIBI_QUEST_THEME`: the three theme values of the Chibi Quest look. */
const CHIBI_THEME = { primary: "#5c391a", secondary: "#a8781a", gradient: "#5c391a" };

// ---------------------------------------------------------------------------------------------
// CSS helpers: parse flat rules (the chibi CSS holds no at-rule) and compare exact declarations.
// ---------------------------------------------------------------------------------------------

/** Splits at a separator outside round brackets (a selector list holds commas inside `:is(...)`). */
function splitTop(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (ch === separator && depth === 0) {
      parts.push(current);
      current = "";
    } else current += ch;
  }
  parts.push(current);
  return parts;
}
const squash = (text: string): string => text.replace(/\s+/g, " ").trim();

type CssRule = { selectors: string[]; decls: string[] };
/** The rules of a flat CSS text, in order. Comments go first. A rule has a selector list and its declarations. */
function cssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  for (const [, head, body] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    rules.push({
      selectors: splitTop(head!, ",").map(squash),
      decls: splitTop(body!, ";").map(squash).filter((d) => d !== ""),
    });
  }
  return rules;
}

/**
 * The problems of one rule: none when exactly one rule names the selector and its declarations equal
 * the expected list in order.
 */
function ruleProblems(css: string, selector: string, expected: string[]): string[] {
  const hits = cssRules(css).filter((rule) => rule.selectors.includes(selector));
  if (hits.length === 0) return [`no rule for "${selector}"`];
  if (hits.length > 1) return [`${hits.length} rules for "${selector}"`];
  const got = hits[0]!.decls;
  return JSON.stringify(got) === JSON.stringify(expected) ? [] : [`"${selector}" holds [${got.join("; ")}], expected [${expected.join("; ")}]`];
}

/** The problems of rule order: each selector must have a rule, and the first rules must come in the given order. */
function orderProblems(css: string, selectors: string[]): string[] {
  const rules = cssRules(css);
  const at = selectors.map((selector) => rules.findIndex((rule) => rule.selectors.includes(selector)));
  if (at.some((i) => i < 0)) return [`a rule is missing: [${at.join(", ")}]`];
  return at.every((i, n) => n === 0 || i > at[n - 1]!) ? [] : [`rules are out of order: [${at.join(", ")}]`];
}

/** Changes a text and fails when the pattern does not match, so that a control cannot pass by doing nothing. */
function mutate(text: string, pattern: RegExp | string, replacement: string | ((...groups: string[]) => string)): string {
  const out = typeof replacement === "string" ? text.replace(pattern, replacement) : text.replace(pattern, replacement);
  if (out === text) throw new Error(`control did not change the text: ${String(pattern)}`);
  return out;
}

/** The chibi CSS of the kit. Fails with a plain message before the port. */
function chibiCss(): string {
  expect(typeof kit.chibiCss, "PRINT_KIT.chibiCss").toBe("string");
  expect((kit.chibiCss as string).length, "PRINT_KIT.chibiCss length").toBeGreaterThan(1000);
  return kit.chibiCss as string;
}

// ---------------------------------------------------------------------------------------------
// HTML helpers: the keep container checks of Workbooks row R31, without the digest.
// ---------------------------------------------------------------------------------------------

const KEEP_OPEN = '<div class="chibi-step3-keep">';
const SPLIT_SEQUENCE = '</div></div><div class="article-container"><div class="article-text">';
const SECTION_OPEN = '<section class="section phase-1 read-article-step">';

/** One run of whitespace becomes one space; a space that touches `<` or `>` goes (Workbooks `normaliseHtml`). */
const normaliseHtml = (html: string): string => html.replace(/\s+/g, " ").replace(/ ?([<>]) ?/g, "$1");
const occurrences = (text: string, part: string): number => text.split(part).length - 1;

/** The div opens and closes of the step 3 section, the lowest depth, and the final depth (Workbooks `step3DivWalk`). */
function step3DivWalk(html: string): { opens: number; closes: number; lowest: number; depth: number; closed: boolean } {
  const walk = { opens: 0, closes: 0, lowest: 0, depth: 0, closed: false };
  const start = html.indexOf(SECTION_OPEN);
  if (start < 0) return walk;
  const pattern = /<section\b|<\/section>|<div\b|<\/div>/g;
  pattern.lastIndex = start;
  let sections = 0;
  for (let hit = pattern.exec(html); hit; hit = pattern.exec(html)) {
    if (hit[0] === "<section") sections += 1;
    else if (hit[0] === "</section>") {
      sections -= 1;
      if (sections === 0) {
        walk.closed = true;
        break;
      }
    } else if (hit[0] === "<div") {
      walk.opens += 1;
      walk.depth += 1;
    } else {
      walk.closes += 1;
      walk.depth -= 1;
      walk.lowest = Math.min(walk.lowest, walk.depth);
    }
  }
  return walk;
}

/** The step 3 section: from its opening tag to its closing tag. Empty when the section is absent. */
function step3Of(html: string): string {
  const start = html.indexOf(SECTION_OPEN);
  return start < 0 ? "" : html.slice(start, html.indexOf("</section>", start) + "</section>".length);
}

/** The text of the first keep container, from its opening tag to its matching closing tag. Empty when absent. */
function keepOf(html: string): string {
  const start = html.indexOf(KEEP_OPEN);
  if (start < 0) return "";
  const pattern = /<div\b|<\/div>/g;
  pattern.lastIndex = start;
  let depth = 0;
  for (let hit = pattern.exec(html); hit; hit = pattern.exec(html)) {
    depth += hit[0] === "<div" ? 1 : -1;
    if (depth === 0) return html.slice(start, pattern.lastIndex);
  }
  return "";
}

/** The head of the document: up to the first closing head tag (the template holds a second, nested document). */
const headOf = (html: string): string => html.slice(0, html.indexOf("</head>"));
/** The body tag of the document: the first body tag. The template body is nested in the lesson div. */
const bodyTagOf = (html: string): string => /^<body[^>]*>/.exec(html.slice(html.indexOf("<body")))?.[0] ?? "";
const bodyOf = (html: string): string => html.slice(html.indexOf(">", html.indexOf("<body")) + 1, html.lastIndexOf("</body>"));
const faceFiles = (html: string): string[] => [...html.matchAll(/@font-face \{[^}]*url\(\/print-fonts\/([^)]+)\)/g)].map((m) => m[1]!);
const titlesOf = (html: string): string[] => [...html.matchAll(/<h2 class="section-title">([^<]+)<\/h2>/g)].map((m) => m[1]!);

/** The print data of the fixture lesson with another series name and extra fields (for example `look`). */
const withSeries = (seriesName: string, extra: Record<string, unknown> = {}): PrintLesson =>
  ({ ...structuredClone(printLesson), seriesName, ...extra }) as PrintLesson;
const renderOf = (print: PrintLesson): string => render.renderPrintLesson({ printLesson: print });

describe("chibi look: the kit", () => {
  it("kit is pinned at the Workbooks commit of the port", () => {
    expect(kit.commit).toBe(PIN);
  });

  it("kit carries the chibi CSS and the partials", () => {
    const paths = PRINT_KIT_PATHS as Record<string, string>;
    expect(paths.chibiStyles).toBe("dashboard/lib/document-wrapper/chibi-quest-styles.ts");
    expect(paths.partialsDir).toBe("dashboard/templates/partials/primary/");
    expect(paths.sharedPartialsDir).toBe("dashboard/templates/partials/shared/");

    const css = chibiCss();
    expect(css).not.toContain("__THEME_");
    expect(css.startsWith(":root {")).toBe(true);
    expect(css).toContain("--cq-wood-dark: #5c391a;");
    expect(css).toContain("body.look-chibi-quest {");
    expect(kit.chibiTheme).toEqual(CHIBI_THEME);

    expect(typeof kit.partials, "PRINT_KIT.partials").toBe("object");
    const partials = kit.partials as Record<string, unknown>;
    expect(PARTIAL_NAMES).toHaveLength(15);
    expect(Object.keys(partials).sort()).toEqual([...PARTIAL_NAMES].sort());
    for (const name of PARTIAL_NAMES) {
      expect(typeof partials[name], `partial ${name}`).toBe("string");
      expect((partials[name] as string).length, `partial ${name} length`).toBeGreaterThan(100);
    }
    // The step 3 partial holds the keep container once (Workbooks 714893dc).
    const article = partials["primary/read-the-article"] as string;
    expect(occurrences(article, KEEP_OPEN)).toBe(1);
    expect(occurrences(article, "{{#if chibi_quest}}")).toBeGreaterThanOrEqual(2);
    // Control: the counter sees a second container.
    expect(occurrences(article.replace(KEEP_OPEN, KEEP_OPEN + KEEP_OPEN), KEEP_OPEN)).toBe(2);
  });

  it("print data carries an optional look", () => {
    const raw = JSON.parse(readFileSync(join(dir, "origins-3.2-5@08bb160.json"), "utf8")) as Record<string, unknown>;
    expect(printLessonSchema.parse(raw)).not.toHaveProperty("look");
    expect((printLessonSchema.parse({ ...raw, look: "chibi-quest" }) as { look?: string }).look).toBe("chibi-quest");
    expect((printLessonSchema.parse({ ...raw, look: "classic" }) as { look?: string }).look).toBe("classic");
    // Control: an unknown look is refused, not dropped.
    expect(printLessonSchema.safeParse({ ...raw, look: "neon" }).success).toBe(false);
  });
});

describe("chibi look: the CSS of the four Workbooks commits", () => {
  const BADGE = ".look-chibi-quest .badge";
  const BADGE_DECLS = [
    "display: inline-block", "background: var(--cq-wood)", "color: var(--cq-on-wood)", "border: 2px solid var(--cq-wood-dark)",
    "border-radius: 999px", "padding: 1px 10px", "font-size: 11px", "font-weight: 600", "white-space: nowrap",
  ];
  const BADGES = ".look-chibi-quest .level-badges";

  it("badge fit: .badge has white-space: nowrap and .level-badges has flex-shrink: 0 (160dc453)", () => {
    const css = chibiCss();
    expect(ruleProblems(css, BADGE, BADGE_DECLS)).toEqual([]);
    expect(ruleProblems(css, BADGES, ["flex-shrink: 0"])).toEqual([]);
    // Controls: the helper finds a missing declaration, a wrong value, a missing rule, and a doubled rule.
    expect(ruleProblems(mutate(css, " white-space: nowrap;", ""), BADGE, BADGE_DECLS)).toHaveLength(1);
    expect(ruleProblems(mutate(css, "white-space: nowrap", "white-space: normal"), BADGE, BADGE_DECLS)).toHaveLength(1);
    expect(ruleProblems(mutate(css, `${BADGES} { flex-shrink: 0; }`, ""), BADGES, ["flex-shrink: 0"])).toEqual([`no rule for "${BADGES}"`]);
    expect(ruleProblems(mutate(css, `${BADGES} { flex-shrink: 0; }`, `${BADGES} { flex-shrink: 1; }`), BADGES, ["flex-shrink: 0"])).toHaveLength(1);
    expect(ruleProblems(`${css}\n${BADGES} { flex-shrink: 0; }`, BADGES, ["flex-shrink: 0"])).toEqual([`2 rules for "${BADGES}"`]);
  });

  const TOC = ".look-chibi-quest .section-toc";
  const TOC_HEADER = ".look-chibi-quest .section-toc h2.section-header";
  const TOC_LIST = ".look-chibi-quest .section-toc ul.toc-list";

  it("table of contents: the 3 .section-toc rules after the h2.section-header block (d9a83b24)", () => {
    const css = chibiCss();
    expect(ruleProblems(css, TOC, ["line-height: 1.65"])).toEqual([]);
    expect(ruleProblems(css, TOC_HEADER, ["margin-top: 0", "margin-bottom: 16px"])).toEqual([]);
    expect(ruleProblems(css, TOC_LIST, ["margin: 0", "padding-bottom: 17mm"])).toEqual([]);
    // The block comes after the back matter heading rules (Workbooks places it after `h2.section-header::after`).
    const heading = ".look-chibi-quest h2.section-header::after";
    expect(orderProblems(css, [heading, TOC, TOC_HEADER, TOC_LIST])).toEqual([]);
    // Controls: a wrong number, a missing rule, and a wrong order are found.
    expect(ruleProblems(mutate(css, "line-height: 1.65", "line-height: 1.6"), TOC, ["line-height: 1.65"])).toHaveLength(1);
    expect(ruleProblems(mutate(css, /(\.section-toc h2\.section-header \{[^}]*margin-bottom: )16px/, (_match, head) => `${head}15px`), TOC_HEADER, ["margin-top: 0", "margin-bottom: 16px"])).toHaveLength(1);
    expect(ruleProblems(mutate(css, "padding-bottom: 17mm", "padding-bottom: 16mm"), TOC_LIST, ["margin: 0", "padding-bottom: 17mm"])).toHaveLength(1);
    expect(ruleProblems(mutate(css, `${TOC_LIST} {`, ".look-chibi-quest .section-toc ul.other {"), TOC_LIST, ["margin: 0", "padding-bottom: 17mm"])).toEqual([`no rule for "${TOC_LIST}"`]);
    expect(orderProblems(css, [TOC_LIST, TOC_HEADER, TOC, heading])).toHaveLength(1);
  });

  const KEEP = ".look-chibi-quest .chibi-step3-keep";
  const STEP_HEADER = ".look-chibi-quest .read-article-step .section-header";
  const STEP_QR = ".look-chibi-quest .read-article-step .qr-box";
  const KEEP_DECLS = ["break-inside: avoid", "page-break-inside: avoid"];
  const HEADER_DECLS = ["margin-bottom: 4px", "break-after: avoid", "page-break-after: avoid"];
  const QR_DECLS = ["margin: 2px 0 4px", "padding: 4px 8px", "break-after: avoid", "page-break-after: avoid"];

  it("keep container CSS: .chibi-step3-keep, and break-after: avoid on the step header and the QR box (714893dc)", () => {
    const css = chibiCss();
    expect(ruleProblems(css, KEEP, KEEP_DECLS)).toEqual([]);
    expect(ruleProblems(css, STEP_HEADER, HEADER_DECLS)).toEqual([]);
    expect(ruleProblems(css, STEP_QR, QR_DECLS)).toEqual([]);
    // No keep rule goes on the hero wrappers (Workbooks row R21).
    for (const hero of [".look-chibi-quest .article-image-area", ".look-chibi-quest .hero-img-box"]) {
      expect(cssRules(css).filter((r) => r.selectors.includes(hero) && r.decls.some((d) => d.startsWith("break-inside")))).toEqual([]);
    }
    // Controls.
    expect(ruleProblems(mutate(css, `${KEEP} { break-inside: avoid; page-break-inside: avoid; }`, ""), KEEP, KEEP_DECLS)).toEqual([`no rule for "${KEEP}"`]);
    expect(ruleProblems(mutate(css, `${KEEP} { break-inside: avoid;`, `${KEEP} { break-inside: auto;`), KEEP, KEEP_DECLS)).toHaveLength(1);
    expect(ruleProblems(mutate(css, "margin-bottom: 4px; break-after: avoid; page-break-after: avoid;", "margin-bottom: 4px;"), STEP_HEADER, HEADER_DECLS)).toHaveLength(1);
    expect(ruleProblems(mutate(css, "padding: 4px 8px; break-after: avoid;", "padding: 4px 8px;"), STEP_QR, QR_DECLS)).toHaveLength(1);
  });
});

describe("chibi look: render", () => {
  const chibiPrint = withSeries("Quest 6.2");
  const classicHtml = renderOf(printLesson);

  it("chibi render: one keep container, div balance in step 3", () => {
    const html = renderOf(chibiPrint);
    const text = normaliseHtml(html);
    expect(occurrences(text, KEEP_OPEN), "keep tag count").toBe(1);
    expect(occurrences(text, SPLIT_SEQUENCE), "split sequence count").toBe(1);
    const walk = step3DivWalk(html);
    expect(walk.closed, "step 3 section closed").toBe(true);
    expect(walk.opens, "div opens equal closes").toBe(walk.closes);
    expect(walk.opens, "step 3 holds divs").toBeGreaterThan(20);
    expect(walk.lowest, "lowest div depth").toBe(0);
    expect(walk.depth, "final div depth").toBe(0);

    // The container holds the header, the QR box, the marking key, and the hero row (with paragraph 1), in this order.
    const keep = keepOf(html);
    const parts = ['class="section-header"', 'class="qr-box"', 'class="marking-legend"', 'class="chibi-hero-row"'];
    const at = parts.map((part) => keep.indexOf(part));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(occurrences(keep, 'class="para-number"'), "paragraph numbers in the container").toBe(1);
    expect(keep).not.toContain('class="article-text"');
    // Paragraphs 2 and 3 follow the container, in the second article container.
    const rest = step3Of(html).slice(step3Of(html).indexOf(keep) + keep.length);
    expect(occurrences(rest, 'class="article-container"'), "second article container").toBe(1);
    expect(occurrences(rest, 'class="article-text"')).toBe(1);
    expect(occurrences(rest, 'class="para-number"'), "paragraphs after the container").toBe(printLesson.lesson.article_paragraphs!.length - 1);
    expect(occurrences(step3Of(html), 'class="article-container"')).toBe(2);
    expect(occurrences(step3Of(html), 'class="section-header"')).toBe(1);
    // The render passes the output contract and the kit guard.
    expect(() => renderPrintLessonOutputSchema.parse(html)).not.toThrow();
    expect(() => assertPrintKitSafe(PRINT_KIT)).not.toThrow();
    expect((html.match(/<script\b/g) ?? []).length).toBe((classicHtml.match(/<script\b/g) ?? []).length);

    // Controls: the helpers see a doubled container, a missing close, and an extra close.
    expect(occurrences(normaliseHtml(html.replace(KEEP_OPEN, KEEP_OPEN + KEEP_OPEN)), KEEP_OPEN)).toBe(2);
    const closeAt = html.indexOf("</div>", html.indexOf(KEEP_OPEN));
    const missing = step3DivWalk(html.slice(0, closeAt) + html.slice(closeAt + "</div>".length));
    expect(missing.opens).toBe(missing.closes + 1);
    expect(step3DivWalk(html.replace(SECTION_OPEN, `${SECTION_OPEN}</div>`)).lowest).toBe(-1);
    expect(keepOf(html.replace(KEEP_OPEN, "<div>"))).toBe("");
  });

  it("chibi render: look class, style order, fonts, theme", () => {
    const html = renderOf(chibiPrint);
    expect(bodyTagOf(html)).toBe('<body class="look-chibi-quest">');
    expect(occurrences(html, "look-chibi-quest\"")).toBe(1);
    expect(occurrences(html, 'data-look="chibi-quest"')).toBe(1);
    expect(occurrences(headOf(html), "<style")).toBe(3);

    // Style order: classic faces, classic CSS (it holds @page), then the chibi style.
    const classicCssAt = html.indexOf("@page");
    const chibiAt = html.indexOf('<style data-look="chibi-quest">');
    expect(classicCssAt).toBeGreaterThan(0);
    expect(chibiAt).toBeGreaterThan(classicCssAt);
    const block = /<style data-look="chibi-quest">([\s\S]*?)<\/style>/.exec(html)?.[1] ?? "";
    const faceLines = CHIBI_FACES.map(chibiFaceLine);
    expect(block).toContain(faceLines.join("\n"));
    expect(block).toContain(chibiCss());
    expect(block.indexOf(faceLines.join("\n"))).toBeLessThan(block.indexOf(chibiCss()));
    expect(block.replace(faceLines.join("\n"), "").replace(chibiCss(), "").trim(), "nothing else in the chibi style").toBe("");

    // Fonts: 17 classic faces, then the 9 chibi faces, all in the kit.
    const files = faceFiles(html);
    expect(CHIBI_FACES).toHaveLength(9);
    expect(CLASSIC_FACE_FILES).toHaveLength(17);
    expect(files).toHaveLength(26);
    expect(files).toEqual([...CLASSIC_FACE_FILES, ...CHIBI_FACES.map((face) => face[1])]);
    for (const file of files) expect(kit.fonts).toContain(file);
    expect(html).not.toContain("data:font/");
    expect(html).not.toContain("unpkg.com");
    expect(html).toContain("workbook:print");

    // Theme: the classic CSS takes the chibi theme, not the series colors.
    const expectedClassic = (theme: { primary: string; secondary: string; gradient: string }) =>
      PRINT_KIT.css.replaceAll("__THEME_PRIMARY__", theme.primary).replaceAll("__THEME_SECONDARY__", theme.secondary).replaceAll("__THEME_GRADIENT__", theme.gradient);
    expect(PRINT_KIT.css).toContain("__THEME_PRIMARY__");
    expect(html).toContain(expectedClassic(CHIBI_THEME));
    expect(html).not.toContain("__THEME_");
    // Controls: the series colors of Quest ("#0284c7" and gradient) and of Origins are not in the document.
    const questTheme = { primary: "#0284c7", secondary: "#eab308", gradient: "linear-gradient(135deg, #0ea5e9, #eab308)" };
    expect(html).not.toContain(expectedClassic(questTheme));
    expect(html).not.toContain(expectedClassic({ primary: "#228b22", secondary: "#8b4513", gradient: "linear-gradient(135deg, #228b22, #8b4513)" }));
    expect(classicHtml).toContain(expectedClassic({ primary: "#228b22", secondary: "#8b4513", gradient: "linear-gradient(135deg, #228b22, #8b4513)" }));
    expect(faceFiles(classicHtml)).toHaveLength(17);
  });

  it("chibi render: app step names", () => {
    const chibi = titlesOf(renderOf(chibiPrint));
    expect(chibi).toEqual([
      "Introduction", "Preview Vocabulary", "First Reading", "Vocabulary Collection", "Deep Reading",
      "Sentence Collection", "Multiple Choice", "Short Answer", "Vocabulary Practice", "Sentence Practice",
      "Guided Writing", "Language Questions", "Lesson Summary",
    ]);
    // Control: the classic render keeps its 13 titles, and step 3 is "Read the Article".
    const classic = titlesOf(classicHtml);
    expect(classic).toHaveLength(13);
    expect(classic[2]).toBe("Read the Article");
    expect(classic).not.toContain("First Reading");
  });

  it("render: an explicit look wins over the series name", () => {
    const forced = renderOf(withSeries("Origins 3.2", { look: "chibi-quest" }));
    expect(bodyTagOf(forced)).toBe('<body class="look-chibi-quest">');
    expect(occurrences(normaliseHtml(forced), KEEP_OPEN)).toBe(1);
    expect(faceFiles(forced)).toHaveLength(26);
    expect(titlesOf(forced)[2]).toBe("First Reading");
    const plain = renderOf(withSeries("Quest 6.2", { look: "classic" }));
    expect(plain).not.toContain("look-chibi-quest");
    expect(plain).not.toContain("data-look");
    expect(faceFiles(plain)).toHaveLength(17);
    expect(titlesOf(plain)[2]).toBe("Read the Article");
    // Control: with no look, Quest 6.2 is chibi and Origins 3.2 is classic.
    expect(renderOf(chibiPrint)).toContain("look-chibi-quest");
    expect(classicHtml).not.toContain("look-chibi-quest");
  });

  it("classic render: no chibi trace", () => {
    /** The chibi traces in a document: look class, look style, keep container, hero row, tokens, and fonts. */
    const traces = (html: string): string[] =>
      ["look-chibi-quest", "data-look", "chibi-step3-keep", "chibi-hero-row", "--cq-", "Fredoka", "Mitr", "Quicksand"].filter((trace) => html.includes(trace));
    expect(CLASSIC_SERIES).toHaveLength(5);
    for (const series of CLASSIC_SERIES) {
      const html = renderOf(withSeries(series));
      expect(traces(html), series).toEqual([]);
      expect(bodyTagOf(html), series).toBe("<body>");
      expect(occurrences(headOf(html), "<style"), series).toBe(2);
      expect(faceFiles(html), series).toEqual(CLASSIC_FACE_FILES);
      expect(titlesOf(html)[2], series).toBe("Read the Article");
    }
    // Controls: the check finds each planted trace, so it can fail.
    const planted = classicHtml.replace("<body>", '<body class="look-chibi-quest">').replace("</head>", '<style data-look="chibi-quest">.x{font-family:Fredoka}</style></head>');
    expect(traces(planted)).toEqual(["look-chibi-quest", "data-look", "Fredoka"]);
    expect(traces(classicHtml.replace("</body>", '<div class="chibi-step3-keep"></div></body>'))).toEqual(["chibi-step3-keep"]);
    expect(bodyTagOf(planted)).not.toBe("<body>");
  });

  it("lesson print has no preface and no table of contents", () => {
    const check = (html: string): string[] => {
      const body = bodyOf(html);
      return [/section-toc/, /toc-list/, /class="[^"]*preface/i, /Your Journey Starts Here/, /Your Quest Awaits/, /Adventure's in Sight/]
        .filter((pattern) => pattern.test(body) || pattern.test(html.replace(/<style[\s\S]*?<\/style>/g, "")))
        .map(String);
    };
    expect(check(classicHtml)).toEqual([]);
    expect(check(renderOf(chibiPrint))).toEqual([]);
    // Controls: the check finds each planted trace.
    const planted = classicHtml.replace("</body>", '<div class="section-toc"><ul class="toc-list"></ul></div><div class="preface-page">Quest — Your Quest Awaits</div></body>');
    expect(check(planted)).toEqual(["/section-toc/", "/toc-list/", '/class="[^"]*preface/i', "/Your Quest Awaits/"]);
  });
});

describe("chibi look: selection", () => {
  it("look selection: printLookOf takes the series name and an explicit look wins", () => {
    expect(typeof printLookOf, "export printLookOf of render.ts").toBe("function");
    const look = printLookOf as (print: unknown) => unknown;
    expect(CHIBI_SERIES).toHaveLength(11);
    expect(CLASSIC_SERIES).toHaveLength(5);
    for (const series of CHIBI_SERIES) expect(look(withSeries(series)), series).toBe("chibi-quest");
    for (const series of CLASSIC_SERIES) expect(look(withSeries(series)), series).toBe("classic");
    // An explicit look wins in both directions.
    expect(look(withSeries("Origins 3.2", { look: "chibi-quest" }))).toBe("chibi-quest");
    expect(look(withSeries("Quest 6.2", { look: "classic" }))).toBe("classic");
    expect(look(withSeries("Quest 6.2", { look: "chibi-quest" }))).toBe("chibi-quest");
    expect(look(withSeries("Origins 3.2", { look: "classic" }))).toBe("classic");
    // Controls: a series that is in neither list is classic, and the two lists do not overlap.
    expect(look(withSeries("Quest 4"))).toBe("classic");
    expect(look(withSeries("Adventure 7.3"))).toBe("classic");
    expect(CHIBI_SERIES.filter((series) => CLASSIC_SERIES.includes(series))).toEqual([]);
  });
});
