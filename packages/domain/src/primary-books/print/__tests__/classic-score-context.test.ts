import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { printLessonSchema, type PrintLesson } from "../contracts.js";

vi.mock("../kit.generated.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../kit.generated.js")>();
  return {
    ...actual,
    PRINT_KIT: {
      ...actual.PRINT_KIT,
      template: "{{score_total}}|{{score_good}}|{{score_review}}",
    },
  };
});

import { renderPrintLesson } from "../render.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "__fixtures__");
const printLesson = printLessonSchema.parse(JSON.parse(readFileSync(join(dir, "origins-3.2-5@08bb160.json"), "utf8")));

describe("classic print score context", () => {
  it.each([
    ["inferred classic look", printLesson],
    ["explicit classic look", { ...printLesson, seriesName: "Quest 6.2", look: "classic" as const }],
  ])("leaves all score values undefined for an %s", (_label, lesson) => {
    const html = renderPrintLesson({ printLesson: lesson as PrintLesson });
    expect(html).toContain(">||</div>");
  });
});
