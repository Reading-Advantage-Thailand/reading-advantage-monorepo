import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PRINT_KIT } from "../kit.generated.js";
import { printLessonSchema, type PrintLesson } from "../contracts.js";
import { renderPrintLesson } from "../render.js";

// Track primary_print_kit_look_sync_r3_20261213, task 1.1. These tests pin the two Workbooks changes of
// commit 508a40e1f47e43bab2cda8c29310ae5488e0e3ec (fix round 3 of track primary_v2_look_20261020):
// rule B-4 (the step 3 hero row and paragraph 1 may split, so the step 3 group stays on one page) and
// N11 (the chibi look score box reads the number of questions of the lesson). Every expected value comes
// from the Workbooks diff of that commit and the Workbooks files at that commit, read only. No expected
// value comes from a run of the kit. The tests need no new export: they fail today on kit content and
// on the text that `renderPrintLesson` prints.

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "__fixtures__");
const printLesson = printLessonSchema.parse(JSON.parse(readFileSync(join(dir, "origins-3.2-5@08bb160.json"), "utf8")));
const kitFileText = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "kit.generated.ts"), "utf8");

/** The Workbooks commit of the port and its commit date (`git show -s --format=%cI`). The pin moved from 508a40e1 to f32514b1 (the only later commit on a kit path). */
const PIN = "f32514b1b99f189c485403440a0f8e8c6d7c3d6e";
const PIN_DATE = "2026-12-13T19:03:42+07:00";

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();
const occurrences = (text: string, part: string): number => text.split(part).length - 1;
const withoutStyles = (html: string): string => html.replace(/<style[\s\S]*?<\/style>/g, "");

// ---------------------------------------------------------------------------------------------
// CSS helpers: flat rules, exact declarations.
// ---------------------------------------------------------------------------------------------

/** Splits at a separator outside round brackets. */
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

type CssRule = { selectors: string[]; decls: string[] };
/** The rules of a flat CSS text, in order. Comments go first. */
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

/** The problems of one rule: none when exactly one rule names the selector and its declarations equal the list in order. */
function ruleProblems(css: string, selector: string, expected: string[]): string[] {
  const hits = cssRules(css).filter((rule) => rule.selectors.includes(selector));
  if (hits.length === 0) return [`no rule for "${selector}"`];
  if (hits.length > 1) return [`${hits.length} rules for "${selector}"`];
  const got = hits[0]!.decls;
  return JSON.stringify(got) === JSON.stringify(expected) ? [] : [`"${selector}" holds [${got.join("; ")}], expected [${expected.join("; ")}]`];
}

/** Changes a text and fails when the pattern does not match, so that a control cannot pass by doing nothing. */
function mutate(text: string, part: string, replacement: string): string {
  const out = text.replace(part, replacement);
  if (out === text) throw new Error(`control did not change the text: ${part}`);
  return out;
}

// ---------------------------------------------------------------------------------------------
// The B-4 values of the Workbooks diff of 508a40e1 (chibi-quest-styles.ts).
// ---------------------------------------------------------------------------------------------

const HERO_ROW = ".look-chibi-quest .chibi-hero-row";
const HERO_ROW_DECLS = [
  "display: grid", "grid-template-columns: 84.8mm 1fr", "column-gap: 6mm", "float: none",
  "break-inside: auto", "page-break-inside: auto",
];
const HERO_PARAGRAPH = ".look-chibi-quest .chibi-hero-row .paragraph";
const HERO_PARAGRAPH_DECLS = ["font-size: 12pt", "line-height: 2", "margin-bottom: 0", "break-inside: auto", "page-break-inside: auto"];

/** The comment above `.inline-img-box` after the commit. */
const INLINE_COMMENT = [
  "/* The inline picture keeps its caption on one page (review A F5). The keep rule sits on",
  "   the chibi-hero-row wrapper, not on the hero wrappers: Paged.js dropped a tall hero area",
  "   under break-inside: avoid on those wrappers (P11, round 2). The step 3 keep container",
  "   .chibi-step3-keep keeps the whole group (header, QR box, key, hero row) together. A group",
  "   taller than a page splits inside paragraph 1, so the step 3 header stays on the page of",
  "   the picture (fix round 3, rule B-4). Two lessons prove the row. */",
].join("\n");
/** The comment above `.chibi-hero-row` after the commit. */
const ROW_COMMENT = [
  "/* UX2-3 option B (PM decision 2026-11-20): the hero and paragraph 1 share one two-column row in",
  "   the chibi-quest look only. The hero column takes 84.8 mm on the left, with its caption under it.",
  "   Paragraph 1 fills the right column; paragraphs 2+ follow the row. The step 3 keep container keeps",
  "   the whole group (header, QR box, key, hero row) together. The row and paragraph 1 may split, so",
  "   a group taller than a page splits inside paragraph 1 and the step 3 header stays on the page of",
  "   the picture (fix round 3, rule B-4). A grid, not a float, is required: Paged.js does not flow",
  "   paragraph 1 beside a float. The classic float rule is overridden inside the row. */",
].join("\n");

// ---------------------------------------------------------------------------------------------
// The N11 values of the Workbooks diff of 508a40e1 (comprehension-check.html, template-renderer.ts).
// ---------------------------------------------------------------------------------------------

/** The four partial lines after the commit (each is one source line of the partial, without its indent). */
const PARTIAL_LINES = [
  '<span class="score-divider">/ {{#if chibi_quest}}{{score_total}}{{else}}5{{/if}}</span>',
  '<div class="perf-option"><span class="checkbox"></span> Excellent ({{#if chibi_quest}}{{score_total}}/{{score_total}}{{else}}5/5{{/if}})</div>',
  '<div class="perf-option"><span class="checkbox"></span> Good ({{#if chibi_quest}}{{score_good}}/{{score_total}}{{else}}4/5{{/if}})</div>',
  '<div class="perf-option"><span class="checkbox"></span> Review needed ({{#if chibi_quest}}{{score_review}}{{else}}3{{/if}} or less)</div>',
];
/** The four partial lines before the commit. They must be gone. */
const OLD_PARTIAL_LINES = [
  '<span class="score-divider">/ 5</span>',
  '<div class="perf-option"><span class="checkbox"></span> Excellent (5/5)</div>',
  '<div class="perf-option"><span class="checkbox"></span> Good (4/5)</div>',
  '<div class="perf-option"><span class="checkbox"></span> Review needed (3 or less)</div>',
];

/** The score box text of the chibi look by count of scored items: divider, then the three labels. The numbers are literal. */
const CHIBI_SCORE: Record<number, [divider: string, excellent: string, good: string, review: string]> = {
  // Workbooks clamps the two bands at 0 (`Math.max(total - 1, 0)`, `Math.max(total - 2, 0)`). The counts 0 and 1 are
  // superseded by f32514b1 (S9.F4): 0 prints no box and 1 prints no Good row. Their rows are in chibi-look-f32514b1.test.ts.
  2: ["/ 2", "Excellent (2/2)", "Good (1/2)", "Review needed (0 or less)"],
  3: ["/ 3", "Excellent (3/3)", "Good (2/3)", "Review needed (1 or less)"],
  4: ["/ 4", "Excellent (4/4)", "Good (3/4)", "Review needed (2 or less)"],
  5: ["/ 5", "Excellent (5/5)", "Good (4/5)", "Review needed (3 or less)"],
  6: ["/ 6", "Excellent (6/6)", "Good (5/6)", "Review needed (4 or less)"],
};
/** The score box text of the classic look: the same for every count. */
const CLASSIC_SCORE: [string, string, string, string] = ["/ 5", "Excellent (5/5)", "Good (4/5)", "Review needed (3 or less)"];

/** The score box and the performance strip as the lesson HTML prints them, whitespace collapsed (Workbooks `scoreBlock`). */
function expectedBlock([divider, excellent, good, review]: readonly string[]): string {
  return [
    '<div class="score-box mt-4"> <span class="score-label">MY SCORE:</span> <div class="score-circles">',
    ' <span class="score-circle"></span>',
    ` <span class="score-divider">${divider}</span> </div> </div>`,
    ' <div class="performance-check">',
    ` <div class="perf-option"><span class="checkbox"></span> ${excellent}</div>`,
    ` <div class="perf-option"><span class="checkbox"></span> ${good}</div>`,
    ` <div class="perf-option"><span class="checkbox"></span> ${review}</div> </div>`,
  ].join("");
}

/** What the lesson HTML prints for the score box: divider, labels, question boxes, and the collapsed block. */
function readScoreBox(html: string) {
  const body = withoutStyles(html);
  const dividers = [...body.matchAll(/<span class="score-divider">([^<]*)<\/span>/g)].map((m) => squash(m[1]!));
  const labels = [...body.matchAll(/<div class="perf-option"><span class="checkbox"><\/span>([^<]*)<\/div>/g)].map((m) => squash(m[1]!));
  const start = body.indexOf('<div class="score-box');
  const strip = body.indexOf('class="performance-check"');
  let block = "";
  if (start >= 0 && strip > start) {
    let cursor = strip;
    for (let i = 0; i < 4; i++) cursor = body.indexOf("</div>", cursor) + "</div>".length;
    block = squash(body.slice(start, cursor));
  }
  return { dividers, labels, block, questionBoxes: occurrences(body, 'class="question-box"') };
}

/** A copy of the print data with exactly N scored items (Workbooks `withScoredItems`: the questions cycle, numbered 1..N). */
function withScoredItems(print: PrintLesson, count: number, extra: Record<string, unknown> = {}): PrintLesson {
  const copy = structuredClone(print) as PrintLesson & { lesson: { comprehension_questions: Array<Record<string, unknown>> } };
  const questions = copy.lesson.comprehension_questions;
  copy.lesson.comprehension_questions = Array.from({ length: count }, (_, i) => ({ ...questions[i % questions.length]!, number: i + 1 }));
  return { ...copy, ...extra } as PrintLesson;
}
const renderOf = (print: PrintLesson): string => renderPrintLesson({ printLesson: print });
const withSeries = (print: PrintLesson, seriesName: string, extra: Record<string, unknown> = {}): PrintLesson =>
  ({ ...structuredClone(print), seriesName, ...extra }) as PrintLesson;

describe("kit round 3: the pin", () => {
  it("kit is pinned at the Workbooks commit f32514b1 (commit, date, header)", () => {
    expect(PRINT_KIT.commit).toBe(PIN);
    expect(PRINT_KIT.commitDate).toBe(PIN_DATE);
    expect(kitFileText.split("\n")[1]).toBe(`// Source: ${PRINT_KIT.sourceRepo} at ${PIN} (${PIN_DATE}).`);
    // Control: the source repository is the Workbooks repository.
    expect(PRINT_KIT.sourceRepo).toBe("https://github.com/bodangren/advantage-workbooks.git");
  });
});

describe("B-4: the hero row and paragraph 1 may split (kit CSS)", () => {
  it("B-4 rules: .chibi-hero-row and its .paragraph have break-inside: auto and page-break-inside: auto", () => {
    const css = PRINT_KIT.chibiCss;
    expect(ruleProblems(css, HERO_ROW, HERO_ROW_DECLS)).toEqual([]);
    expect(ruleProblems(css, HERO_PARAGRAPH, HERO_PARAGRAPH_DECLS)).toEqual([]);
    // Controls: the helper finds the old values, a dropped declaration, and a wrong selector.
    expect(ruleProblems(mutate(css, `${HERO_ROW} {\n  display: grid;\n  grid-template-columns: 84.8mm 1fr;\n  column-gap: 6mm;\n  float: none;\n  break-inside: auto;`, `${HERO_ROW} {\n  display: grid;\n  grid-template-columns: 84.8mm 1fr;\n  column-gap: 6mm;\n  float: none;\n  break-inside: avoid;`), HERO_ROW, HERO_ROW_DECLS)).toHaveLength(1);
    expect(ruleProblems(mutate(css, " break-inside: auto; page-break-inside: auto; }", " }"), HERO_PARAGRAPH, HERO_PARAGRAPH_DECLS)).toHaveLength(1);
    expect(ruleProblems(mutate(css, `${HERO_PARAGRAPH} {`, ".look-chibi-quest .chibi-hero-row .para {"), HERO_PARAGRAPH, HERO_PARAGRAPH_DECLS)).toEqual([`no rule for "${HERO_PARAGRAPH}"`]);
  });

  it("B-4 comments: the two comments of the hero rules carry the rule B-4 text of the Workbooks commit", () => {
    const css = PRINT_KIT.chibiCss;
    expect(css).toContain(INLINE_COMMENT);
    expect(css).toContain(ROW_COMMENT);
    expect(occurrences(css, "(fix round 3, rule B-4)")).toBe(2);
    // The old comment text is gone.
    expect(css).not.toContain("The row keeps picture, caption, and first paragraph together");
    expect(css).not.toContain("Residual risk (F29)");
    expect(css).not.toContain("The row keeps picture, caption, and first paragraph together\n   on one page");
    // Control: the comment checks can fail.
    expect(mutate(css, "(fix round 3, rule B-4). Two lessons", "Two lessons")).not.toContain(INLINE_COMMENT);
  });

  it("B-4 control: the rest of the step 3 group keeps its rules (keep container, header, QR box, key, inline picture)", () => {
    const css = PRINT_KIT.chibiCss;
    expect(ruleProblems(css, ".look-chibi-quest .chibi-step3-keep", ["break-inside: avoid", "page-break-inside: avoid"])).toEqual([]);
    expect(ruleProblems(css, ".look-chibi-quest .read-article-step .section-header", ["margin-bottom: 4px", "break-after: avoid", "page-break-after: avoid"])).toEqual([]);
    expect(ruleProblems(css, ".look-chibi-quest .read-article-step .qr-box", ["margin: 2px 0 4px", "padding: 4px 8px", "break-after: avoid", "page-break-after: avoid"])).toEqual([]);
    expect(ruleProblems(css, ".look-chibi-quest .read-article-step .marking-legend", ["margin-bottom: 4px", "padding: 2px 10px"])).toEqual([]);
    expect(ruleProblems(css, ".look-chibi-quest .inline-img-box", ["break-inside: avoid", "page-break-inside: avoid"])).toEqual([]);
    expect(ruleProblems(css, ".look-chibi-quest .chibi-hero-row .article-image-area", ["float: none", "width: 100%", "margin: 0"])).toEqual([]);
    expect(ruleProblems(css, ".look-chibi-quest .hero-img-box img", ["width: 84.8mm", "max-width: 100%", "height: auto"])).toEqual([]);
    // The classic print keeps its `.paragraph` keep rule: the B-4 override sits under `.look-chibi-quest` only.
    expect(PRINT_KIT.template).toContain(".paragraph { break-inside: avoid; page-break-inside: avoid; }");
    expect(PRINT_KIT.template).not.toContain("chibi-hero-row {");
    expect(cssRules(PRINT_KIT.css).filter((r) => r.selectors.some((s) => s.includes("chibi")))).toEqual([]);
    // Control: a changed keep rule is found.
    expect(ruleProblems(mutate(css, ".look-chibi-quest .chibi-step3-keep { break-inside: avoid;", ".look-chibi-quest .chibi-step3-keep { break-inside: auto;"), ".look-chibi-quest .chibi-step3-keep", ["break-inside: avoid", "page-break-inside: avoid"])).toHaveLength(1);
  });
});

describe("B-4: the render", () => {
  const classicHtml = renderOf(printLesson);
  const chibiHtml = renderOf(withSeries(printLesson, "Quest 6.2"));

  it("B-4 render: the chibi look style holds the splitting hero row rules and the classic render holds none", () => {
    const block = /<style data-look="chibi-quest">([\s\S]*?)<\/style>/.exec(chibiHtml)?.[1] ?? "";
    expect(block.length, "chibi look style").toBeGreaterThan(1000);
    expect(ruleProblems(block, HERO_ROW, HERO_ROW_DECLS)).toEqual([]);
    expect(ruleProblems(block, HERO_PARAGRAPH, HERO_PARAGRAPH_DECLS)).toEqual([]);
    expect(block).toContain(ROW_COMMENT);
    // Control: the classic document has no hero row rule and keeps its `.paragraph` rule.
    expect(classicHtml).not.toContain("chibi-hero-row");
    expect(classicHtml).not.toContain("rule B-4");
    expect(classicHtml).toContain(".paragraph { break-inside: avoid; page-break-inside: avoid; }");
  });

  it("B-4 control: step 3 keeps one keep container that holds the header, the QR box, the key, and the hero row", () => {
    const text = chibiHtml.replace(/\s+/g, " ").replace(/ ?([<>]) ?/g, "$1");
    const open = '<div class="chibi-step3-keep">';
    expect(occurrences(text, open)).toBe(1);
    const start = text.indexOf(open);
    let depth = 0;
    let end = -1;
    const pattern = /<div\b|<\/div>/g;
    pattern.lastIndex = start;
    for (let hit = pattern.exec(text); hit; hit = pattern.exec(text)) {
      depth += hit[0] === "<div" ? 1 : -1;
      if (depth === 0) {
        end = pattern.lastIndex;
        break;
      }
    }
    const keep = text.slice(start, end);
    expect(end).toBeGreaterThan(start);
    const parts = ['class="section-header"', 'class="qr-box"', 'class="marking-legend"', 'class="chibi-hero-row"'].map((part) => keep.indexOf(part));
    expect(parts.every((i) => i > 0)).toBe(true);
    expect([...parts].sort((a, b) => a - b)).toEqual(parts);
    // Control: the classic print has no keep container.
    expect(classicHtml).not.toContain("chibi-step3-keep");
  });
});

describe("N11: the score box total follows the questions (kit partial)", () => {
  it("N11 partial: comprehension-check prints the total from score_total, score_good, and score_review in the chibi look", () => {
    const partial = PRINT_KIT.partials["primary/comprehension-check"]!;
    expect(typeof partial).toBe("string");
    for (const line of PARTIAL_LINES) expect(occurrences(partial, line), line).toBe(1);
    for (const line of OLD_PARTIAL_LINES) expect(partial, line).not.toContain(line);
    // The classic branch keeps its fixed text.
    for (const text of ["{{else}}5{{/if}}</span>", "{{else}}5/5{{/if}})", "{{else}}4/5{{/if}})", "{{else}}3{{/if}} or less)"]) expect(partial).toContain(text);
    // Control: a partial that holds the old line is found.
    expect(occurrences(mutate(partial, PARTIAL_LINES[0]!, OLD_PARTIAL_LINES[0]!), PARTIAL_LINES[0]!)).toBe(0);
  });
});

describe("N11: the score box in the chibi look", () => {
  it("N11 chibi 4 questions: the box prints / 4, Excellent (4/4), Good (3/4), Review needed (2 or less)", () => {
    const html = renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2"), 4));
    const read = readScoreBox(html);
    expect(read.questionBoxes, "question boxes").toBe(4);
    expect(read.dividers).toEqual(["/ 4"]);
    expect(read.labels).toEqual(["Excellent (4/4)", "Good (3/4)", "Review needed (2 or less)"]);
    expect(read.block).toBe(expectedBlock(CHIBI_SCORE[4]!));
    // The fixed totals of the classic print are gone.
    const body = withoutStyles(html);
    for (const text of ["/ 5<", "(5/5)", "(4/5)", "3 or less"]) expect(body, text).not.toContain(text);
    // Control: the reader sees a block that differs.
    expect(readScoreBox(html.replace("Good (3/4)", "Good (3/5)")).block).not.toBe(expectedBlock(CHIBI_SCORE[4]!));
  });

  it("N11 chibi, the lesson of the fixture (4 questions): the totals follow the questions of the print data", () => {
    const lessonQuestions = printLesson.lesson.comprehension_questions!.length;
    expect(lessonQuestions).toBe(4);
    const read = readScoreBox(renderOf(withSeries(printLesson, "Quest 6.2")));
    expect(read.questionBoxes).toBe(4);
    expect(read.block).toBe(expectedBlock(CHIBI_SCORE[4]!));
  });

  it.each([2, 3, 5, 6])("N11 chibi %i scored items: the box and the three labels use that total", (count) => {
    const read = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2"), count)));
    expect(read.questionBoxes, "question boxes").toBe(count);
    expect(read.dividers, "score box divider").toEqual([CHIBI_SCORE[count]![0]]);
    expect(read.labels, "performance labels").toEqual(CHIBI_SCORE[count]!.slice(1));
    expect(read.block).toBe(expectedBlock(CHIBI_SCORE[count]!));
  });

  it("N11 chibi: the 11 chibi series each print the total of their questions", () => {
    const series = [
      "Quest 5", "Quest 6.1", "Quest 6.2", "Adventure 7.1", "Adventure 7.2", "Adventure 8.1",
      "Adventure 8.2", "Adventure 8.3", "Adventure 9.1", "Adventure 9.2", "Adventure 9.3",
    ];
    for (const name of series) {
      const read = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, name), 3)));
      expect(read.dividers, name).toEqual(["/ 3"]);
      expect(read.labels, name).toEqual(["Excellent (3/3)", "Good (2/3)", "Review needed (1 or less)"]);
    }
  });

  it("N11 explicit look: chibi-quest on an Origins series follows the questions, classic on a Quest series does not", () => {
    const forced = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Origins 3.2", { look: "chibi-quest" }), 3)));
    expect(forced.block).toBe(expectedBlock(CHIBI_SCORE[3]!));
    const plain = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2", { look: "classic" }), 3)));
    expect(plain.block).toBe(expectedBlock(CLASSIC_SCORE));
  });

  it("N11 no state between renders: 3, 6, 3 questions, and a classic render between two chibi renders", () => {
    const chibi = (count: number) => readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2"), count))).block;
    const classic = (count: number) => readScoreBox(renderOf(withScoredItems(printLesson, count))).block;
    expect(chibi(3)).toBe(expectedBlock(CHIBI_SCORE[3]!));
    expect(chibi(6)).toBe(expectedBlock(CHIBI_SCORE[6]!));
    expect(classic(3)).toBe(expectedBlock(CLASSIC_SCORE));
    expect(chibi(3)).toBe(expectedBlock(CHIBI_SCORE[3]!));
    expect(chibi(4)).toBe(expectedBlock(CHIBI_SCORE[4]!));
  });
});

describe("N11: the classic look keeps its fixed score box (controls)", () => {
  it.each([0, 1, 3, 4, 5, 6])("N11 classic Origins 3.2 with %i scored items: / 5 and the three fixed labels", (count) => {
    const read = readScoreBox(renderOf(withScoredItems(printLesson, count)));
    expect(read.questionBoxes, "question boxes").toBe(count);
    expect(read.dividers).toEqual(["/ 5"]);
    expect(read.labels).toEqual(["Excellent (5/5)", "Good (4/5)", "Review needed (3 or less)"]);
    expect(read.block).toBe(expectedBlock(CLASSIC_SCORE));
  });

  it("N11 classic: the 5 series with print data keep the fixed box, also with 4 and 3 questions", () => {
    for (const name of ["Origins 1", "Origins 2", "Origins 3.1", "Origins 3.2", "Quest 4"]) {
      for (const count of [4, 3]) {
        const read = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, name), count)));
        expect(read.block, `${name} with ${count}`).toBe(expectedBlock(CLASSIC_SCORE));
      }
    }
    // The unchanged fixture lesson (4 questions, Origins 3.2) keeps the box of the golden file.
    expect(readScoreBox(renderOf(printLesson)).block).toBe(expectedBlock(CLASSIC_SCORE));
  });

  it("N11 classic: the score fields are not in the classic document at all", () => {
    const html = renderOf(printLesson);
    expect(html).not.toContain("score_total");
    expect(html).not.toContain("{{");
    expect(readScoreBox(html).dividers).toEqual(["/ 5"]);
  });
});
