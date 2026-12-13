import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PRINT_KIT } from "../kit.generated.js";
import { printLessonSchema, type PrintLesson } from "../contracts.js";
import { renderPrintLesson } from "../render.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtureDir = join(dir, "__fixtures__");
const printLesson = printLessonSchema.parse(JSON.parse(readFileSync(join(fixtureDir, "origins-3.2-5@08bb160.json"), "utf8")));
const classicCssBeforePort = readFileSync(join(fixtureDir, "classic-css-pre-port.txt"), "utf8");
const renderSource = readFileSync(join(dir, "render.ts"), "utf8");

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();
const textWithoutStyles = (html: string): string => html.replace(/<style[\s\S]*?<\/style>/g, "");
const scoreBlock = (html: string): string => textWithoutStyles(html).match(/<div class="score-box[\s\S]*?<div class="performance-check">[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? "";

/** Makes a lesson with the requested number of questions. */
function withQuestionCount(count: number): PrintLesson {
  const copy = structuredClone(printLesson);
  const questions = copy.lesson.comprehension_questions ?? [];
  copy.lesson.comprehension_questions = Array.from({ length: count }, (_, index) => ({
    ...questions[index % questions.length]!,
    number: index + 1,
  }));
  return copy;
}

/** Splits a CSS selector list outside parentheses. */
function splitSelectors(text: string): string[] {
  const selectors: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      selectors.push(current.trim());
      current = "";
    } else current += char;
  }
  selectors.push(current.trim());
  return selectors;
}

/** Reads flat CSS rules in source order. */
function parseRules(css: string): Array<{ selectors: string[]; declarations: Map<string, string> }> {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, head, body]) => {
    const declarations = new Map<string, string>();
    for (const declaration of body!.split(";")) {
      const separator = declaration.indexOf(":");
      if (separator < 0) continue;
      declarations.set(declaration.slice(0, separator).trim(), declaration.slice(separator + 1).trim());
    }
    return { selectors: splitSelectors(head!), declarations };
  });
}

describe("round 3 review remediation", () => {
  // Workbooks 508a40e1 reads comprehension_questions.length directly, so an absent list throws.
  // Workbooks f2018d52 later adds ?? [] and prints zero; this test pins the requested 508a40e1 behavior.
  it("pins the 508a40e1 absent-list behavior and the score above six questions", () => {
    const absent = structuredClone(printLesson) as PrintLesson & { lesson: { comprehension_questions?: PrintLesson["lesson"]["comprehension_questions"] } };
    delete absent.lesson.comprehension_questions;
    expect(() => renderPrintLesson({ printLesson: { ...absent, seriesName: "Quest 6.2" } })).toThrow(TypeError);
    expect(() => renderPrintLesson({ printLesson: absent })).toThrow(TypeError);

    const html = renderPrintLesson({ printLesson: { ...withQuestionCount(120), seriesName: "Quest 6.2" } });
    expect(squash(scoreBlock(html))).toContain(
      "score-divider\">/ 120</span> </div> </div> <div class=\"performance-check\"> <div class=\"perf-option\"><span class=\"checkbox\"></span> Excellent (120/120)</div> <div class=\"perf-option\"><span class=\"checkbox\"></span> Good (119/120)</div> <div class=\"perf-option\"><span class=\"checkbox\"></span> Review needed (118 or less)",
    );
  });

  // This fixture is the decoded PRINT_KIT.css from git show 4432b443c^, not a live render.
  it("keeps the classic print CSS equal to the pre-port kit CSS", () => {
    const html = renderPrintLesson({ printLesson });
    const styleBlocks = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((match) => match[1]!.trim());
    const expected = classicCssBeforePort.trim()
      .replaceAll("__THEME_PRIMARY__", "#228b22")
      .replaceAll("__THEME_SECONDARY__", "#8b4513")
      .replaceAll("__THEME_GRADIENT__", "linear-gradient(135deg, #228b22, #8b4513)");
    expect(styleBlocks[1]).toBe(expected);
    expect(styleBlocks[1]).not.toContain("chibi-hero-row");
    expect(styleBlocks[1]).not.toContain("break-inside: auto");
  });

  it("has no later avoid declaration for either B-4 selector", () => {
    const rules = parseRules(PRINT_KIT.chibiCss);
    const targets = [
      { label: "hero row", match: (selector: string) => /\.chibi-hero-row\b/.test(selector) && !/\.paragraph\b/.test(selector) },
      { label: "hero paragraph", match: (selector: string) => /\.chibi-hero-row\b/.test(selector) && /\.paragraph\b/.test(selector) },
    ];
    for (const target of targets) {
      const matched = rules.filter((rule) => rule.selectors.some(target.match));
      expect(matched.length, target.label).toBeGreaterThan(0);
      for (const rule of matched) {
        expect(rule.declarations.get("break-inside"), target.label).not.toBe("avoid");
        expect(rule.declarations.get("page-break-inside"), target.label).not.toBe("avoid");
      }
      for (const property of ["break-inside", "page-break-inside"]) {
        const last = matched.map((rule) => rule.declarations.get(property)).filter((value) => value !== undefined).at(-1);
        expect(last, `${target.label} ${property}`).toBe("auto");
      }
    }
  });

  it("supplies score fields only for the chibi look", () => {
    const fields = /\.\.\.\(look === "chibi-quest"\s*\?\s*\{([^}]*)\}\s*:\s*\{\}\)/s.exec(renderSource)?.[1] ?? "";
    expect(fields).toContain("score_total: scoreTotal");
    expect(fields).toContain("score_good: Math.max(scoreTotal - 1, 0)");
    expect(fields).toContain("score_review: Math.max(scoreTotal - 2, 0)");
    expect(renderSource).not.toMatch(/^\s+score_total:\s*scoreTotal,/m);
  });
});
