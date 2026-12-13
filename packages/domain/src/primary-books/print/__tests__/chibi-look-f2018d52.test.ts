import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { printLessonSchema, type PrintLesson } from "../contracts.js";
import { renderPrintLesson } from "../render.js";

// Track primary_print_kit_look_sync_r3_20261213, addendum Red round. These tests pin the second Workbooks
// commit f2018d52d2e3be401807fa24cc23b959c4e85545 (track primary_v2_look_20261020, phase S9 fix round 3):
// dashboard/lib/template-renderer.ts changes `lesson.comprehension_questions.length` to
// `lesson.comprehension_questions?.length ?? 0`. A lesson with no questions then has the score total 0.
// Every expected value comes from that Workbooks diff, the 508a40e1 partial text (chibi branch), and the
// pre-port kit partial of 4432b443c^ (classic branch), all read only. No expected value comes from a run
// of the code under test. The Workbooks commit is not on a kit path, so the kit pin stays at 508a40e1.
// The commit 118bc0fad of this track wrongly read `comprehension_questions!.length` (the 508a40e1 code
// before f2018d52). That read throws a TypeError for an absent list. These tests fail at 118bc0fad.

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "__fixtures__");
const printLesson = printLessonSchema.parse(JSON.parse(readFileSync(join(dir, "origins-3.2-5@08bb160.json"), "utf8")));

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();
const withoutStyles = (html: string): string => html.replace(/<style[\s\S]*?<\/style>/g, "");
/** The score box and the performance check of a rendered lesson, whitespace squashed. */
const scoreBlock = (html: string): string =>
  squash(withoutStyles(html).match(/<div class="score-box[\s\S]*?<div class="performance-check">[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? "");

/** The score block of the chibi look for a total, a good value, and a review value (508a40e1 partial). */
const chibiBlock = (total: string, good: string, review: string): string =>
  `<div class="score-box mt-4"> <span class="score-label">MY SCORE:</span> <div class="score-circles"> <span class="score-circle"></span> <span class="score-divider">/ ${total}</span> </div> </div> <div class="performance-check"> <div class="perf-option"><span class="checkbox"></span> Excellent (${total}/${total})</div> <div class="perf-option"><span class="checkbox"></span> Good (${good}/${total})</div> <div class="perf-option"><span class="checkbox"></span> Review needed (${review} or less)</div> </div>`;

/** The fixed score block of the classic print (pre-port kit partial, 4432b443c^). */
const CLASSIC_BLOCK =
  '<div class="score-box mt-4"> <span class="score-label">MY SCORE:</span> <div class="score-circles"> <span class="score-circle"></span> <span class="score-divider">/ 5</span> </div> </div> <div class="performance-check"> <div class="perf-option"><span class="checkbox"></span> Excellent (5/5)</div> <div class="perf-option"><span class="checkbox"></span> Good (4/5)</div> <div class="perf-option"><span class="checkbox"></span> Review needed (3 or less)</div> </div>';

/** The zero block: f2018d52 reads a lesson with no questions as total 0, and the minimum of the bands is 0. */
const ZERO_BLOCK = chibiBlock("0", "0", "0");

/** A lesson whose comprehension list is absent. */
function withoutQuestions(): PrintLesson {
  const copy = structuredClone(printLesson) as PrintLesson & { lesson: { comprehension_questions?: unknown } };
  delete copy.lesson.comprehension_questions;
  return copy as PrintLesson;
}

/** A lesson whose comprehension list is empty. */
function withEmptyQuestions(): PrintLesson {
  const copy = structuredClone(printLesson);
  copy.lesson.comprehension_questions = [];
  return copy;
}

const CHIBI_SERIES = "Quest 6.2";

describe("Workbooks f2018d52: the score total of a lesson with no questions", () => {
  it("R-f2018d52-1 prints the chibi total 0 for an absent list and does not throw", () => {
    const html = renderPrintLesson({ printLesson: { ...withoutQuestions(), seriesName: CHIBI_SERIES } });
    expect(html).toContain('<body class="look-chibi-quest">');
    const block = scoreBlock(html);
    expect(block).toContain('<span class="score-divider">/ 0</span>');
    expect(block).toContain("Excellent (0/0)");
    expect(block).toContain("Good (0/0)");
    expect(block).toContain("Review needed (0 or less)");
    expect(block).toBe(ZERO_BLOCK);
  });

  it("R-f2018d52-2 prints the chibi total 0 for an empty list and does not throw", () => {
    const html = renderPrintLesson({ printLesson: { ...withEmptyQuestions(), seriesName: CHIBI_SERIES } });
    expect(html).toContain('<body class="look-chibi-quest">');
    const block = scoreBlock(html);
    expect(block).toContain('<span class="score-divider">/ 0</span>');
    expect(block).toContain("Excellent (0/0)");
    expect(block).toContain("Good (0/0)");
    expect(block).toContain("Review needed (0 or less)");
    expect(block).toBe(ZERO_BLOCK);
  });

  it("R-f2018d52-3 keeps the classic fixed score box for an absent list and does not throw", () => {
    const html = renderPrintLesson({ printLesson: withoutQuestions() });
    expect(html).toContain("<body>");
    const block = scoreBlock(html);
    expect(block).toContain('<span class="score-divider">/ 5</span>');
    expect(block).not.toContain("/ 0");
    expect(block).toBe(CLASSIC_BLOCK);
  });

  it("R-f2018d52-4 keeps the classic fixed score box for an empty list and does not throw", () => {
    const html = renderPrintLesson({ printLesson: withEmptyQuestions() });
    expect(html).toContain("<body>");
    const block = scoreBlock(html);
    expect(block).toContain('<span class="score-divider">/ 5</span>');
    expect(block).not.toContain("/ 0");
    expect(block).toBe(CLASSIC_BLOCK);
  });

  it("R-f2018d52-5 gives an explicit look the same score block as the series name look", () => {
    for (const make of [withoutQuestions, withEmptyQuestions]) {
      const bySeries = scoreBlock(renderPrintLesson({ printLesson: { ...make(), seriesName: CHIBI_SERIES } }));
      const byLook = scoreBlock(renderPrintLesson({ printLesson: { ...make(), seriesName: "Origins 3.2", look: "chibi-quest" } }));
      expect(byLook).toBe(bySeries);
      expect(byLook).toBe(ZERO_BLOCK);

      const classicBySeries = scoreBlock(renderPrintLesson({ printLesson: make() }));
      const classicByLook = scoreBlock(renderPrintLesson({ printLesson: { ...make(), seriesName: CHIBI_SERIES, look: "classic" } }));
      expect(classicByLook).toBe(classicBySeries);
      expect(classicByLook).toBe(CLASSIC_BLOCK);
    }
  });

  // The kit template is replaced with the three context fields, so the test reads the fields themselves.
  // The Workbooks code sets the three fields for the chibi look only (`chibiQuest ? value : undefined`).
  it("R-f2018d52-6 sets the three score fields to 0 for the chibi look and leaves them unset for the classic look", async () => {
    vi.resetModules();
    vi.doMock("../kit.generated.js", async (importOriginal) => {
      const actual = await importOriginal<typeof import("../kit.generated.js")>();
      return { ...actual, PRINT_KIT: { ...actual.PRINT_KIT, template: "{{score_total}}|{{score_good}}|{{score_review}}" } };
    });
    try {
      const { renderPrintLesson: render } = await import("../render.js");
      for (const make of [withoutQuestions, withEmptyQuestions]) {
        expect(render({ printLesson: { ...make(), seriesName: CHIBI_SERIES } })).toContain(">0|0|0</div>");
        expect(render({ printLesson: { ...make(), look: "chibi-quest" } })).toContain(">0|0|0</div>");
        expect(render({ printLesson: make() })).toContain(">||</div>");
        expect(render({ printLesson: { ...make(), seriesName: CHIBI_SERIES, look: "classic" } })).toContain(">||</div>");
      }
    } finally {
      vi.doUnmock("../kit.generated.js");
      vi.resetModules();
    }
  });
});
