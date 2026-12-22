import type { ComponentType } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { scienceEnvelope } from "../contract";
import { LessonPlayer, initialState, transition } from "../player";
import type { PlayerLesson, PlayerState } from "../player";
import type { ScreenProps, StepAnswer } from "../screen-props";

afterEach(cleanup);

/** A bilingual pair of made-up text. */
const bi = (value: string) => ({ en: `FIXTURE-${value}`, th: `FIXTURE-${value} thai` });

/** A visual of any kind; the player never reads its values. */
const visual = { kind: "word-card", values: {} };

/** A do instruction of the write action. */
const doIt = { action: "write", text: "FIXTURE-do the task" } as const;

/**
 * The 12 Science steps with the shape of the real lesson: steps 5 and 6 carry
 * an open answer, 8 and 10 a model answer, 7 has questions, and the others have
 * no answer field. Every text is invented and carries the FIXTURE- prefix.
 */
const fullLesson = {
  version: 1,
  meta: {
    book: "FIXTURE-book",
    lesson_number: 1,
    title: "FIXTURE-meta title",
    release_label: "FIXTURE-release",
    grade: 3,
    indicator: "FIXTURE-indicator",
  },
  release: { label: "FIXTURE-release", knowledge_space_sha256: "FIXTURE-sha" },
  lesson: {
    lesson_shape: "science-12",
    lesson_number: 1,
    lesson_title: bi("lesson title"),
    grade: 3,
    indicator: "FIXTURE-indicator",
    pictures: [],
    steps: [
      {
        id: "before-you-explore",
        number: 1,
        kind: "english",
        title: bi("step one title"),
        objectives: ["FIXTURE-objective one"],
        question: bi("question one"),
        prediction_prompt: bi("prediction one"),
        visual,
        do: doIt,
      },
      {
        id: "key-vocabulary",
        number: 2,
        kind: "english",
        title: bi("step two title"),
        objectives: ["FIXTURE-objective two"],
        words: [
          {
            word: "FIXTURE-word one",
            word_th: "FIXTURE-word one thai",
            definition: bi("definition one"),
            visual,
            do: doIt,
          },
        ],
      },
      {
        id: "read-the-article",
        number: 3,
        kind: "english",
        title: bi("step three title"),
        objectives: ["FIXTURE-objective three"],
        paragraphs: [{ number: 1, text: bi("paragraph one"), visual, do: doIt }],
      },
      {
        id: "collect-vocabulary",
        number: 4,
        kind: "english",
        title: bi("step four title"),
        objectives: ["FIXTURE-objective four"],
        prompt: bi("collect prompt"),
        rows: 2,
        visual,
        do: doIt,
      },
      {
        id: "investigate",
        number: 5,
        kind: "inquiry",
        title: bi("step five title"),
        objectives: ["FIXTURE-objective five"],
        materials: [bi("material one")],
        safety: bi("safety one"),
        procedure: [bi("procedure one")],
        answer: { kind: "open" },
        visual,
        do: doIt,
      },
      {
        id: "record-data",
        number: 6,
        kind: "inquiry",
        title: bi("step six title"),
        objectives: ["FIXTURE-objective six"],
        mode: "table",
        columns: [bi("column one"), bi("column two"), bi("column three"), bi("column four")],
        rows: 6,
        answer: { kind: "open" },
        visual,
        do: doIt,
      },
      {
        id: "comprehension-check",
        number: 7,
        kind: "english",
        title: bi("step seven title"),
        objectives: ["FIXTURE-objective seven"],
        questions: [
          {
            number: 1,
            question: bi("check question one"),
            options: [
              { id: "FIXTURE-opt-1", text: bi("option one") },
              { id: "FIXTURE-opt-2", text: bi("option two") },
            ],
            answer_option_id: "FIXTURE-opt-2",
            visual,
            do: doIt,
          },
          {
            number: 2,
            question: bi("check question two"),
            options: [
              { id: "FIXTURE-opt-1", text: bi("option one") },
              { id: "FIXTURE-opt-2", text: bi("option two") },
            ],
            answer_option_id: "FIXTURE-opt-2",
            visual,
            do: doIt,
          },
        ],
      },
      {
        id: "explain",
        number: 8,
        kind: "inquiry",
        title: bi("step eight title"),
        objectives: ["FIXTURE-objective eight"],
        claim_frame: bi("claim frame"),
        evidence_frame: bi("evidence frame"),
        reasoning_frame: bi("reasoning frame"),
        answer: { kind: "model", text: bi("model answer") },
        visual,
        do: doIt,
      },
      {
        id: "vocabulary-practice",
        number: 9,
        kind: "english",
        title: bi("step nine title"),
        objectives: ["FIXTURE-objective nine"],
        match: [
          {
            id: "FIXTURE-match-1",
            number: 1,
            word: "FIXTURE-match word one",
            definition: bi("match definition one"),
            visual,
            do: doIt,
          },
        ],
        definition_order: ["FIXTURE-match definition one"],
        fill: [
          {
            number: 1,
            sentence: bi("fill sentence one"),
            answer_word: "FIXTURE-answer word one",
            visual,
            do: doIt,
          },
        ],
        word_bank: ["FIXTURE-bank word one"],
      },
      {
        id: "apply",
        number: 10,
        kind: "inquiry",
        title: bi("step ten title"),
        objectives: ["FIXTURE-objective ten"],
        question: bi("apply question"),
        answer: { kind: "model", text: bi("apply model answer") },
        visual,
        do: doIt,
      },
      {
        id: "language-questions",
        number: 11,
        kind: "english",
        title: bi("step eleven title"),
        objectives: ["FIXTURE-objective eleven"],
        questions: [
          {
            number: 1,
            question: bi("language question one"),
            model_answer: bi("language answer one"),
            visual,
            do: doIt,
          },
        ],
      },
      {
        id: "lesson-reflection",
        number: 12,
        kind: "english",
        title: bi("step twelve title"),
        objectives: ["FIXTURE-objective twelve"],
        prompts: [bi("reflection prompt one")],
        visual,
        do: doIt,
      },
    ],
  },
};

/** The lesson as the player reads it. */
const lesson = fullLesson as unknown as PlayerLesson;
const steps = lesson.lesson.steps;

/** Six rows and four columns, one cell with text. */
const oneFilledCell: string[][] = Array.from({ length: 6 }, (_, row) =>
  Array.from({ length: 4 }, (_, column) =>
    row === 0 && column === 0 ? "FIXTURE-cell one" : "",
  ),
);

/** Six rows and four columns, no cell with text. */
const emptyCells: string[][] = Array.from({ length: 6 }, () =>
  Array.from({ length: 4 }, () => " "),
);

/** The answer of each step of the walk, in the order of the brief. */
const walkAnswers: Record<string, StepAnswer> = {
  "before-you-explore": { kind: "text", text: "FIXTURE-answer one" },
  "key-vocabulary": { kind: "continue" },
  "read-the-article": { kind: "continue" },
  "collect-vocabulary": { kind: "table", cells: [["FIXTURE-collected word one"]] },
  investigate: { kind: "text", text: "FIXTURE-open answer" },
  "record-data": { kind: "table", cells: oneFilledCell },
  "comprehension-check": {
    kind: "choice",
    optionIds: { q1: "FIXTURE-opt-2", q2: "FIXTURE-opt-2" },
  },
  explain: { kind: "text", text: "FIXTURE-claim\nFIXTURE-evidence\nFIXTURE-reasoning" },
  "vocabulary-practice": {
    kind: "choice",
    optionIds: { "FIXTURE-match-1": "FIXTURE-match-1", fill1: "FIXTURE-answer word one" },
  },
  apply: { kind: "text", text: "FIXTURE-apply answer" },
  "language-questions": { kind: "table", cells: [["FIXTURE-language cell"]] },
  "lesson-reflection": { kind: "table", cells: [["FIXTURE-reflection cell"]] },
};

/** The index of the state, or "done". */
function position(state: PlayerState): number | "done" {
  return state.view === "step" ? state.index : "done";
}

/** Walks the lesson in transition, one answer then one advance per step. */
function walk(
  answers: Record<string, StepAnswer>,
): Array<number | "done"> {
  let state = initialState();
  const positions: Array<number | "done"> = [];
  for (const step of steps) {
    const answer = answers[step.id];
    if (answer) state = transition(state, { type: "answer", answer }, lesson);
    state = transition(state, { type: "advance" }, lesson);
    positions.push(position(state));
  }
  return positions;
}

/** The props of each screen at its last render. */
type Captured = Map<string, ScreenProps>;

/** Builds one small test screen per step, with overridable answers. */
function makeScreens(
  captured: Captured,
  answers: Record<string, StepAnswer>,
): Record<string, ComponentType<ScreenProps>> {
  function TestScreen(props: ScreenProps) {
    captured.set(props.step.id, props);
    return (
      <div data-testid={`screen-${props.step.id}`}>
        <span data-testid="status">{props.status}</span>
        <span data-testid="next-disabled">{String(props.nextDisabled)}</span>
        <span data-testid="answer">{props.answer ? JSON.stringify(props.answer) : "null"}</span>
        <button
          type="button"
          onClick={() => props.onAnswer(answers[props.step.id] ?? { kind: "continue" })}
        >
          Answer
        </button>
        <button type="button" onClick={() => props.onNext?.()}>
          Next
        </button>
        {props.onBack ? (
          <button type="button" onClick={() => props.onBack?.()}>
            Back
          </button>
        ) : null}
      </div>
    );
  }
  const screens: Record<string, ComponentType<ScreenProps>> = {};
  for (const step of steps) screens[step.id] = TestScreen;
  return screens;
}

describe("S4 full lesson", () => {
  it("the fixture lesson passes the science contract", () => {
    const result = scienceEnvelope.safeParse(fullLesson);
    expect(result.success).toBe(true);
    expect(lesson.lesson.steps).toHaveLength(12);
  });

  it("the transition walk runs steps 1 to 12 in order to done", () => {
    expect(walk(walkAnswers)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, "done"]);
  });

  it("the rendered player walks the full lesson and calls onDone once", () => {
    const captured: Captured = new Map();
    const onDone = vi.fn();
    const view = render(
      <LessonPlayer lesson={lesson} screens={makeScreens(captured, walkAnswers)} onDone={onDone} />,
    );
    for (const step of steps) {
      expect(view.getByTestId(`screen-${step.id}`)).toBeTruthy();
      fireEvent.click(view.getByRole("button", { name: "Answer" }));
      fireEvent.click(view.getByRole("button", { name: "Next" }));
    }
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(view.getByText("Lesson complete")).toBeTruthy();
  });

  it("step 6 with only empty cells keeps Next disabled", () => {
    const captured: Captured = new Map();
    const answers: Record<string, StepAnswer> = { ...walkAnswers, "record-data": { kind: "table", cells: emptyCells } };
    const view = render(<LessonPlayer lesson={lesson} screens={makeScreens(captured, answers)} />);
    steps.slice(0, 5).forEach(() => {
      fireEvent.click(view.getByRole("button", { name: "Answer" }));
      fireEvent.click(view.getByRole("button", { name: "Next" }));
    });
    expect(captured.get("record-data")?.step.id).toBe("record-data");
    fireEvent.click(view.getByRole("button", { name: "Answer" }));
    expect(captured.get("record-data")?.status).toBe("unanswered");
    expect(captured.get("record-data")?.nextDisabled).toBe(true);
    fireEvent.click(view.getByRole("button", { name: "Next" }));
    expect(captured.get("record-data")?.step.id).toBe("record-data");
  });

  it("Back from step 7 shows the table answer of step 6 again", () => {
    const captured: Captured = new Map();
    const view = render(
      <LessonPlayer lesson={lesson} screens={makeScreens(captured, walkAnswers)} />,
    );
    for (const step of steps.slice(0, 6)) {
      expect(captured.get(step.id)?.step.id).toBe(step.id);
      fireEvent.click(view.getByRole("button", { name: "Answer" }));
      fireEvent.click(view.getByRole("button", { name: "Next" }));
    }
    expect(captured.get("comprehension-check")?.step.id).toBe("comprehension-check");
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    const back = captured.get("record-data");
    expect(back?.step.id).toBe("record-data");
    expect(back?.status).toBe("submitted");
    expect(back?.answer).toEqual({ kind: "table", cells: oneFilledCell });
    expect(back?.nextDisabled).toBe(false);
  });

  it("steps 5, 6, 7, 8 and 10 refuse to advance without an answer", () => {
    for (const index of [4, 5, 6, 7, 9]) {
      const one = { lesson: { steps: [steps[index]] } } as unknown as PlayerLesson;
      const initial = initialState();
      expect(transition(initial, { type: "advance" }, one)).toEqual(initial);
    }
  });
});
