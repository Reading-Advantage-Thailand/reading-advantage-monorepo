import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { PRINT_KIT } from "../kit.generated.js";
import { printLessonSchema, type PrintLesson } from "../contracts.js";
import { renderPrintLesson } from "../render.js";

// Track primary_print_kit_look_sync_r3_20261213, round 3 third Workbooks commit. These tests pin
// f32514b1b99f189c485403440a0f8e8c6d7c3d6e (track primary_v2_look_20261020, phase S9 task S9.F4,
// "the score box for few items"). The commit changes two files:
//   dashboard/templates/partials/primary/comprehension-check.html (a kit path): the score box and the
//     rating strip sit in `{{#if score_show}}`; the "Good" row sits in `{{#if score_show_good}}`.
//   dashboard/lib/template-renderer.ts (not a kit path): `prepareLessonData` sets
//     `score_show: !chibiQuest || scoreTotal > 0` and `score_show_good: !chibiQuest || scoreTotal > 1`.
// So the chibi look prints no score box and no rating strip for 0 scored items, no "Good" row for 1
// scored item, and all three rows for 2 or more. The classic look sets both flags to true, so its
// output does not change. Every expected value comes from that Workbooks diff, the 508a40e1 partial
// text, and the pre-port classic partial, all read only. No expected value comes from a run of the
// code under test.

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "..", "__fixtures__");
const printLesson = printLessonSchema.parse(JSON.parse(readFileSync(join(dir, "origins-3.2-5@08bb160.json"), "utf8")));
const kitFileText = readFileSync(join(here, "..", "kit.generated.ts"), "utf8");

/** The Workbooks commit of the port and its commit date (`git show -s --format=%cI`). */
const PIN = "f32514b1b99f189c485403440a0f8e8c6d7c3d6e";
const PIN_DATE = "2026-12-13T19:03:42+07:00";

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();
const occurrences = (text: string, part: string): number => text.split(part).length - 1;
const withoutStyles = (html: string): string => html.replace(/<style[\s\S]*?<\/style>/g, "");

/** The chibi series of the print kit. */
const CHIBI_SERIES = ["Quest 5", "Quest 6.1", "Quest 6.2", "Adventure 7.1", "Adventure 7.2", "Adventure 8.1", "Adventure 8.2", "Adventure 8.3", "Adventure 9.1", "Adventure 9.2", "Adventure 9.3"];

/** The score box and the rating strip of the partial after the commit, whitespace collapsed (Workbooks file at f32514b1). */
const PARTIAL_BLOCK = [
  "{{#if score_show}}",
  ' <div class="score-box mt-4"> <span class="score-label">MY SCORE:</span> <div class="score-circles">',
  ' <span class="score-circle"></span>',
  ' <span class="score-divider">/ {{#if chibi_quest}}{{score_total}}{{else}}5{{/if}}</span> </div> </div>',
  ' <div class="performance-check">',
  ' <div class="perf-option"><span class="checkbox"></span> Excellent ({{#if chibi_quest}}{{score_total}}/{{score_total}}{{else}}5/5{{/if}})</div>',
  " {{#if score_show_good}}",
  ' <div class="perf-option"><span class="checkbox"></span> Good ({{#if chibi_quest}}{{score_good}}/{{score_total}}{{else}}4/5{{/if}})</div>',
  " {{/if}}",
  ' <div class="perf-option"><span class="checkbox"></span> Review needed ({{#if chibi_quest}}{{score_review}}{{else}}3{{/if}} or less)</div>',
  " </div>",
  " {{/if}}",
].join("");

/** What the chibi look prints for the score box by count of scored items: divider, then the rows. Null means: no box and no strip. */
const CHIBI_ROWS: Record<number, { divider: string; labels: string[] } | null> = {
  0: null,
  // One item: the "Good" band (0/1) equals the "Review needed" band, so the commit omits the "Good" row.
  1: { divider: "/ 1", labels: ["Excellent (1/1)", "Review needed (0 or less)"] },
  2: { divider: "/ 2", labels: ["Excellent (2/2)", "Good (1/2)", "Review needed (0 or less)"] },
  3: { divider: "/ 3", labels: ["Excellent (3/3)", "Good (2/3)", "Review needed (1 or less)"] },
  4: { divider: "/ 4", labels: ["Excellent (4/4)", "Good (3/4)", "Review needed (2 or less)"] },
  5: { divider: "/ 5", labels: ["Excellent (5/5)", "Good (4/5)", "Review needed (3 or less)"] },
  6: { divider: "/ 6", labels: ["Excellent (6/6)", "Good (5/6)", "Review needed (4 or less)"] },
};
/** The fixed rows of the classic look: the same for every count. */
const CLASSIC_ROWS = { divider: "/ 5", labels: ["Excellent (5/5)", "Good (4/5)", "Review needed (3 or less)"] };

/** The expected block text (whitespace collapsed) for a divider and its rows. */
function expectedBlock({ divider, labels }: { divider: string; labels: string[] }): string {
  return [
    '<div class="score-box mt-4"> <span class="score-label">MY SCORE:</span> <div class="score-circles">',
    ' <span class="score-circle"></span>',
    ` <span class="score-divider">${divider}</span> </div> </div>`,
    ' <div class="performance-check">',
    ...labels.map((label) => ` <div class="perf-option"><span class="checkbox"></span> ${label}</div>`),
    " </div>",
  ].join("");
}

/** What the lesson HTML prints for the score box: dividers, labels, question boxes, and the collapsed block (empty when absent). */
function readScoreBox(html: string) {
  const body = withoutStyles(html);
  const dividers = [...body.matchAll(/<span class="score-divider">([^<]*)<\/span>/g)].map((m) => squash(m[1]!));
  const labels = [...body.matchAll(/<div class="perf-option"><span class="checkbox"><\/span>([^<]*)<\/div>/g)].map((m) => squash(m[1]!));
  const start = body.indexOf('<div class="score-box');
  const strip = body.indexOf('<div class="performance-check">');
  let block = "";
  if (start >= 0 && strip > start) {
    // The strip ends at its own closing div: count the divs from its opening tag.
    let depth = 0;
    let end = strip;
    const pattern = /<div\b|<\/div>/g;
    pattern.lastIndex = strip;
    for (let hit = pattern.exec(body); hit; hit = pattern.exec(body)) {
      depth += hit[0] === "<div" ? 1 : -1;
      if (depth === 0) {
        end = pattern.lastIndex;
        break;
      }
    }
    block = squash(body.slice(start, end));
  }
  return {
    dividers,
    labels,
    block,
    questionBoxes: occurrences(body, 'class="question-box"'),
    // Counts of the words that name the assessment, wherever they sit in the document.
    scoreBoxes: occurrences(body, 'class="score-box'),
    strips: occurrences(body, 'class="performance-check"'),
    myScore: occurrences(body, "MY SCORE"),
  };
}

/** A copy of the print data with exactly N scored items (the questions cycle, numbered 1..N). */
function withScoredItems(print: PrintLesson, count: number): PrintLesson {
  const copy = structuredClone(print) as PrintLesson & { lesson: { comprehension_questions: Array<Record<string, unknown>> } };
  const questions = copy.lesson.comprehension_questions;
  copy.lesson.comprehension_questions = Array.from({ length: count }, (_, i) => ({ ...questions[i % questions.length]!, number: i + 1 }));
  return copy as PrintLesson;
}
/** A copy of the print data with no `comprehension_questions` key. */
function withoutQuestionList(print: PrintLesson): PrintLesson {
  const copy = structuredClone(print) as PrintLesson & { lesson: { comprehension_questions?: unknown } };
  delete copy.lesson.comprehension_questions;
  return copy as PrintLesson;
}
const withSeries = (print: PrintLesson, seriesName: string, extra: Record<string, unknown> = {}): PrintLesson =>
  ({ ...structuredClone(print), seriesName, ...extra }) as PrintLesson;
const renderOf = (print: PrintLesson): string => renderPrintLesson({ printLesson: print });

describe("Workbooks f32514b1: the pin and the partial", () => {
  it("R-f32514b1-1 kit is pinned at the Workbooks commit f32514b1 (commit, date, header)", () => {
    expect(PRINT_KIT.commit).toBe(PIN);
    expect(PRINT_KIT.commitDate).toBe(PIN_DATE);
    expect(kitFileText.split("\n")[1]).toBe(`// Source: ${PRINT_KIT.sourceRepo} at ${PIN} (${PIN_DATE}).`);
    expect(PRINT_KIT.sourceRepo).toBe("https://github.com/bodangren/advantage-workbooks.git");
  });

  it("R-f32514b1-2 partial: the score box and the strip sit in score_show and the Good row sits in score_show_good", () => {
    const partial = squash(PRINT_KIT.partials["primary/comprehension-check"]!);
    expect(occurrences(partial, PARTIAL_BLOCK), "the block of the Workbooks partial, once").toBe(1);
    expect(occurrences(partial, "{{#if score_show}}")).toBe(1);
    expect(occurrences(partial, "{{#if score_show_good}}")).toBe(1);
    // The 508a40e1 N11 text stays inside: chibi branches read the total, classic branches keep 5, 5/5, 4/5, 3.
    for (const text of ["{{else}}5{{/if}}</span>", "{{else}}5/5{{/if}})", "{{else}}4/5{{/if}})", "{{else}}3{{/if}} or less)"]) expect(partial).toContain(text);
    // The Turn & Talk block follows the score block.
    expect(partial.indexOf("{{/if}} {{#if discussion_question}}")).toBeGreaterThan(partial.indexOf("{{#if score_show}}"));
    // Control: a partial without the guard is found.
    expect(occurrences(partial.replace("{{#if score_show}}", ""), PARTIAL_BLOCK)).toBe(0);
  });
});

describe("Workbooks f32514b1: the chibi score box for few items", () => {
  it.each([0, 1, 2, 3, 4, 5, 6])("R-f32514b1-3 chibi %i scored items prints the rows of that count", (count) => {
    const html = renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2"), count));
    expect(html).toContain('<body class="look-chibi-quest">');
    const read = readScoreBox(html);
    const rows = CHIBI_ROWS[count];
    expect(read.questionBoxes, "question boxes").toBe(count);
    if (rows === null) {
      // Zero items: no box, no strip, no label. The page does not print a score of nothing.
      expect(read.scoreBoxes, "score boxes").toBe(0);
      expect(read.strips, "rating strips").toBe(0);
      expect(read.myScore, "MY SCORE").toBe(0);
      expect(read.dividers).toEqual([]);
      expect(read.labels).toEqual([]);
      expect(read.block).toBe("");
      const body = withoutStyles(html);
      for (const text of ["Excellent (", "Good (", "Review needed (", "score-divider", "score-circle", "perf-option"]) expect(body, text).not.toContain(text);
      return;
    }
    expect(read.scoreBoxes, "score boxes").toBe(1);
    expect(read.strips, "rating strips").toBe(1);
    expect(read.myScore, "MY SCORE").toBe(1);
    expect(read.dividers).toEqual([rows.divider]);
    expect(read.labels).toEqual(rows.labels);
    expect(read.block).toBe(expectedBlock(rows));
  });

  it("R-f32514b1-4 chibi with no comprehension_questions list prints no score box and does not throw", () => {
    const html = renderOf(withSeries(withoutQuestionList(printLesson), "Quest 6.2"));
    const read = readScoreBox(html);
    expect(read.questionBoxes).toBe(0);
    expect(read.scoreBoxes).toBe(0);
    expect(read.strips).toBe(0);
    expect(read.myScore).toBe(0);
    expect(read.labels).toEqual([]);
    const body = withoutStyles(html);
    for (const text of ["Excellent (", "Good (", "Review needed (", "/ 0"]) expect(body, text).not.toContain(text);
  });

  it("R-f32514b1-5 the one-item box keeps Excellent and Review needed, and the labels cover each score once", () => {
    const read = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2"), 1)));
    expect(read.labels).toEqual(["Excellent (1/1)", "Review needed (0 or less)"]);
    expect(read.labels.some((label) => label.startsWith("Good"))).toBe(false);
    expect(read.block).toContain('<span class="score-divider">/ 1</span>');
    // Two items: all three rows, and Good no longer equals Review needed.
    const two = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2"), 2)));
    expect(two.labels).toEqual(["Excellent (2/2)", "Good (1/2)", "Review needed (0 or less)"]);
  });

  it("R-f32514b1-6 the 11 chibi series print no box for 0 items and the two-row strip for 1 item", () => {
    for (const name of CHIBI_SERIES) {
      const zero = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, name), 0)));
      expect([zero.scoreBoxes, zero.strips, zero.myScore], `${name} with 0`).toEqual([0, 0, 0]);
      const one = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, name), 1)));
      expect(one.dividers, `${name} with 1`).toEqual(["/ 1"]);
      expect(one.labels, `${name} with 1`).toEqual(["Excellent (1/1)", "Review needed (0 or less)"]);
    }
  });

  it("R-f32514b1-7 an explicit look decides, and no state stays between renders", () => {
    // look chibi-quest on an Origins series: no box for 0, two rows for 1. look classic on a Quest series: the fixed box.
    const forcedZero = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Origins 3.2", { look: "chibi-quest" }), 0)));
    expect([forcedZero.scoreBoxes, forcedZero.strips]).toEqual([0, 0]);
    const forcedOne = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Origins 3.2", { look: "chibi-quest" }), 1)));
    expect(forcedOne.block).toBe(expectedBlock(CHIBI_ROWS[1]!));
    const plainZero = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2", { look: "classic" }), 0)));
    expect(plainZero.block).toBe(expectedBlock(CLASSIC_ROWS));
    // Order: chibi 0, chibi 1, classic 0, chibi 2, chibi 0, chibi 1, classic 1.
    const chibi = (count: number) => readScoreBox(renderOf(withScoredItems(withSeries(printLesson, "Quest 6.2"), count))).block;
    const classic = (count: number) => readScoreBox(renderOf(withScoredItems(printLesson, count))).block;
    expect(chibi(0)).toBe("");
    expect(chibi(1)).toBe(expectedBlock(CHIBI_ROWS[1]!));
    expect(classic(0)).toBe(expectedBlock(CLASSIC_ROWS));
    expect(chibi(2)).toBe(expectedBlock(CHIBI_ROWS[2]!));
    expect(chibi(0)).toBe("");
    expect(chibi(1)).toBe(expectedBlock(CHIBI_ROWS[1]!));
    expect(classic(1)).toBe(expectedBlock(CLASSIC_ROWS));
  });

  it("R-f32514b1-8 the page stays well formed and the Turn & Talk block stays when the box is hidden", () => {
    for (const count of [0, 1, 2]) {
      const lesson = { ...withScoredItems(withSeries(printLesson, "Quest 6.2"), count) } as PrintLesson;
      (lesson.lesson as Record<string, unknown>).discussion_question = "Which part did you like most?";
      const body = withoutStyles(renderOf(lesson));
      expect(occurrences(body, "<div"), `${count}: open divs`).toBe(occurrences(body, "</div>"));
      expect(occurrences(body, "<section"), `${count}: open sections`).toBe(occurrences(body, "</section>"));
      expect(body, `${count}: no template text left`).not.toContain("{{");
      expect(body, `${count}: no flag text left`).not.toContain("score_show");
      expect(occurrences(body, "Turn & Talk"), `${count}: Turn & Talk`).toBe(1);
      expect(body, `${count}: the question`).toContain("Which part did you like most?");
    }
  });
});

describe("Workbooks f32514b1: the classic look keeps its score box (controls)", () => {
  it.each([0, 1, 2, 3, 4, 5, 6])("R-f32514b1-9 classic %i scored items: / 5 and the three fixed rows", (count) => {
    const html = renderOf(withScoredItems(printLesson, count));
    expect(html).toContain("<body>");
    const read = readScoreBox(html);
    expect(read.questionBoxes, "question boxes").toBe(count);
    expect([read.scoreBoxes, read.strips, read.myScore]).toEqual([1, 1, 1]);
    expect(read.dividers).toEqual(["/ 5"]);
    expect(read.labels).toEqual(CLASSIC_ROWS.labels);
    expect(read.block).toBe(expectedBlock(CLASSIC_ROWS));
  });

  it("R-f32514b1-10 classic with no comprehension_questions list keeps the fixed box", () => {
    const read = readScoreBox(renderOf(withoutQuestionList(printLesson)));
    expect(read.block).toBe(expectedBlock(CLASSIC_ROWS));
  });

  it("R-f32514b1-11 classic: the 5 series with print data keep the fixed box for 0, 1, 2 items", () => {
    for (const name of ["Origins 1", "Origins 2", "Origins 3.1", "Origins 3.2", "Quest 4"]) {
      for (const count of [0, 1, 2]) {
        const read = readScoreBox(renderOf(withScoredItems(withSeries(printLesson, name), count)));
        expect(read.block, `${name} with ${count}`).toBe(expectedBlock(CLASSIC_ROWS));
      }
    }
    // The classic document holds no template text and no flag name.
    const body = withoutStyles(renderOf(printLesson));
    expect(body).not.toContain("{{");
    expect(body).not.toContain("score_show");
  });
});

// The kit template is replaced with the two flags, so the test reads the flags themselves. The Workbooks
// code sets them for both looks: `score_show: !chibiQuest || scoreTotal > 0`,
// `score_show_good: !chibiQuest || scoreTotal > 1`. The classic look reads both as true.
describe("Workbooks f32514b1: the two template flags", () => {
  it("R-f32514b1-12 sets score_show and score_show_good by look and by count of scored items", async () => {
    vi.resetModules();
    vi.doMock("../kit.generated.js", async (importOriginal) => {
      const actual = await importOriginal<typeof import("../kit.generated.js")>();
      return { ...actual, PRINT_KIT: { ...actual.PRINT_KIT, template: "{{score_show}}|{{score_show_good}}" } };
    });
    try {
      const { renderPrintLesson: render } = await import("../render.js");
      const flags = (print: PrintLesson): string => /<div id="lesson-0" class="lesson-section">([^<]*)<\/div>/.exec(render({ printLesson: print }))?.[1] ?? "none";
      const expectedChibi: Record<string, string> = { missing: "false|false", 0: "false|false", 1: "true|false", 2: "true|true", 3: "true|true", 4: "true|true", 5: "true|true", 6: "true|true" };
      const make = (count: string): PrintLesson => (count === "missing" ? withoutQuestionList(printLesson) : withScoredItems(printLesson, Number(count)));
      for (const [count, expected] of Object.entries(expectedChibi)) {
        expect(flags(withSeries(make(count), "Quest 6.2")), `chibi series, ${count} items`).toBe(expected);
        expect(flags(withSeries(make(count), "Origins 3.2", { look: "chibi-quest" })), `explicit chibi look, ${count} items`).toBe(expected);
        // The classic look always reads true, whatever the count.
        expect(flags(make(count)), `classic series, ${count} items`).toBe("true|true");
        expect(flags(withSeries(make(count), "Quest 6.2", { look: "classic" })), `explicit classic look, ${count} items`).toBe("true|true");
      }
    } finally {
      vi.doUnmock("../kit.generated.js");
      vi.resetModules();
    }
  });
});
