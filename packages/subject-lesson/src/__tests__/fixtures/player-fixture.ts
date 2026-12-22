/**
 * Fixtures for the S4 lesson player and the S4 overlap test.
 *
 * Every text value carries the fixed prefix `FIXTURE-`. A `th` value is either
 * plain fixture text or the marker form `[TH: FIXTURE-...]`. No text of the real
 * lesson file appears in this file. The prefix rule is checked by
 * `../fixture-prefix.test.ts`.
 */
import type { PlayerLesson } from "../../player";
import { contractFixture } from "./contract-fixture";

/** Builds a bilingual pair of made-up strings. */
const bi = (en: string, th: string) => ({ en, th });

/** Builds a Thai marker that holds made-up text. */
const marker = (text: string) => `[TH: FIXTURE-${text}]`;

type MutableStep = {
  id: string;
  number: number;
  kind: string;
  title: { en: string; th: string; zh?: string; pinyin?: string };
  objectives: string[];
  answer?: {
    kind: string;
    columns?: unknown[];
    rows?: number;
  };
  [key: string]: unknown;
};

type MutableLesson = {
  version: number;
  lesson: {
    steps: MutableStep[];
  };
  [key: string]: unknown;
};

/** Deep-clones the Science contract fixture as a mutable tree. */
function cloneContract(): MutableLesson {
  return JSON.parse(JSON.stringify(contractFixture)) as MutableLesson;
}

const playerRaw = cloneContract();
playerRaw.lesson.steps[0].title.zh = "FIXTURE-step one title zh";
playerRaw.lesson.steps[0].title.pinyin = "FIXTURE-step one title pinyin";

/**
 * The 12-step Science fixture with markers in every `th` field. Step 1 carries
 * `zh` and `pinyin` so the marker display row can prove that both pass through.
 */
export const playerLesson = playerRaw as unknown as PlayerLesson;

const tableRaw = cloneContract();
const investigate = tableRaw.lesson.steps.find((step) => step.id === "investigate");
if (!investigate) throw new Error("FIXTURE-investigate step missing");
investigate.answer = {
  kind: "table",
  columns: [
    bi("FIXTURE-table column one", marker("table column one")),
    bi("FIXTURE-table column two", marker("table column two")),
  ],
  rows: 2,
};

/** The 12-step fixture with a 2 x 2 table answer on step 5. */
export const tableLesson = tableRaw as unknown as PlayerLesson;

const thirteenSteps = Array.from({ length: 13 }, (_, index) => {
  const number = index + 1;
  return {
    id: `FIXTURE-thirteen-step-${number}`,
    number,
    kind: "english",
    title: {
      en: `FIXTURE-thirteen step title ${number}`,
      th: marker(`thirteen step title ${number}`),
    },
    objectives: [`FIXTURE-thirteen objective ${number}`],
  };
});

/** A 13-step lesson of a second shape, like the Zhongwen shape. */
export const thirteenStepLesson = {
  version: 1,
  lesson: { steps: thirteenSteps },
} as unknown as PlayerLesson;

/** A two-step lesson with one step id that a screens map does not cover. */
export const unknownStepLesson = {
  version: 1,
  lesson: {
    steps: [
      {
        id: "FIXTURE-known-step",
        number: 1,
        kind: "english",
        title: bi("FIXTURE-known step title", marker("known step title")),
        objectives: ["FIXTURE-known objective"],
      },
      {
        id: "FIXTURE-missing-screen",
        number: 2,
        kind: "english",
        title: bi("FIXTURE-missing step title", marker("missing step title")),
        objectives: ["FIXTURE-missing objective"],
      },
    ],
  },
} as unknown as PlayerLesson;

/** A two-step lesson whose array order swaps the Science step ids. */
export const reorderedLesson = {
  version: 1,
  lesson: {
    steps: [
      {
        id: "key-vocabulary",
        number: 1,
        kind: "english",
        title: bi("FIXTURE-reordered first title", marker("reordered first title")),
        objectives: ["FIXTURE-reordered first objective"],
      },
      {
        id: "before-you-explore",
        number: 2,
        kind: "english",
        title: bi("FIXTURE-reordered second title", marker("reordered second title")),
        objectives: ["FIXTURE-reordered second objective"],
      },
    ],
  },
} as unknown as PlayerLesson;

/** A one-step lesson with plain Thai fixture text in `th`, not a marker. */
export const plainThaiLesson = {
  version: 1,
  lesson: {
    steps: [
      {
        id: "before-you-explore",
        number: 1,
        kind: "english",
        title: { en: "FIXTURE-plain step title", th: "FIXTURE-plain thai title" },
        objectives: ["FIXTURE-plain objective"],
      },
    ],
  },
} as unknown as PlayerLesson;

/** Builds a lesson from the given steps, for a focused transition test. */
export function lessonWithSteps(steps: PlayerLesson["lesson"]["steps"]): PlayerLesson {
  return { lesson: { steps } } as unknown as PlayerLesson;
}
