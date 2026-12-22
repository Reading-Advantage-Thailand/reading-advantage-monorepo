import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { ComponentType, ReactNode } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ScreenProps, StepAnswer } from "../screen-props";
import type { PlayerLesson } from "../player";
import {
  lessonWithSteps,
  playerLesson,
  plainThaiLesson,
  reorderedLesson,
  tableLesson,
  thirteenStepLesson,
  unknownStepLesson,
} from "./fixtures/player-fixture";

/**
 * The player, rail and package entry are loaded inside each row with a dynamic
 * import whose specifier is a variable. A literal specifier is resolved during
 * the transform, and a missing module would then fail the whole file as one
 * unit, so no row could report its own reason.
 */
type PlayerModule = typeof import("../player");
type StepRailModule = typeof import("../step-rail");
type IndexModule = typeof import("../index");

const PLAYER_SPECIFIER = "../player";
const STEP_RAIL_SPECIFIER = "../step-rail";
const INDEX_SPECIFIER = "../index";

/** Loads `src/player.tsx`, or fails this row with the load error. */
async function loadPlayer(): Promise<PlayerModule> {
  try {
    return (await import(/* @vite-ignore */ PLAYER_SPECIFIER)) as PlayerModule;
  } catch (error) {
    throw new Error(
      `src/player.tsx did not load (the Red state has no player): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Loads `src/step-rail.tsx`, or fails this row with the load error. */
async function loadStepRail(): Promise<StepRailModule> {
  try {
    return (await import(/* @vite-ignore */ STEP_RAIL_SPECIFIER)) as StepRailModule;
  } catch (error) {
    throw new Error(
      `src/step-rail.tsx did not load (the Red state has no rail): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Loads `src/index.ts`, or fails this row with the load error. */
async function loadIndex(): Promise<IndexModule> {
  try {
    return (await import(/* @vite-ignore */ INDEX_SPECIFIER)) as IndexModule;
  } catch (error) {
    throw new Error(
      `src/index.ts did not load: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

type Capture = { props: ScreenProps | null };
type LessonStep = PlayerLesson["lesson"]["steps"][number];
type PlayerContext = {
  view: ReturnType<typeof render>;
  capture: Capture;
  lesson: PlayerLesson;
  onDone: ReturnType<typeof vi.fn>;
};

/**
 * The probe screen renders every bilingual field and the whole step in an
 * attribute. A marker that reaches the screen is visible in text and in an
 * attribute.
 */
function makeProbe(): { Probe: ComponentType<ScreenProps>; capture: Capture } {
  const capture: Capture = { props: null };
  function Probe(props: ScreenProps) {
    capture.props = props;
    const title = props.step.title;
    return (
      <div
        data-testid="probe"
        data-step-id={props.step.id}
        data-step-number={props.step.number}
        data-status={props.status}
        data-next-disabled={String(props.nextDisabled)}
        data-th={title.th}
        data-step={JSON.stringify(props.step)}
      >
        <span data-testid="probe-title">{title.en}</span>
        <span data-testid="probe-th">{title.th}</span>
        {title.zh ? <span data-testid="probe-zh">{title.zh}</span> : null}
        {title.pinyin ? <span data-testid="probe-pinyin">{title.pinyin}</span> : null}
        <span data-testid="probe-answer">
          {props.answer ? JSON.stringify(props.answer) : "null"}
        </span>
        <span data-testid="probe-objectives">{JSON.stringify(props.step.objectives)}</span>
      </div>
    );
  }
  return { Probe, capture };
}

/** Builds a screens map that sends every step id of the lesson to the probe. */
function screensFor(
  lesson: PlayerLesson,
  Probe: ComponentType<ScreenProps>,
): Record<string, ComponentType<ScreenProps>> {
  const map: Record<string, ComponentType<ScreenProps>> = {};
  for (const step of lesson.lesson.steps) map[step.id] = Probe;
  return map;
}

/** Renders the player with a fresh probe and a fresh `onDone` spy. */
async function renderPlayer(
  options: {
    lesson?: PlayerLesson;
    omitScreens?: string[];
    pages?: Record<string, ReactNode>;
    onDone?: ReturnType<typeof vi.fn>;
  } = {},
): Promise<PlayerContext> {
  const { LessonPlayer } = await loadPlayer();
  const lesson = options.lesson ?? playerLesson;
  const { Probe, capture } = makeProbe();
  const screens = screensFor(lesson, Probe);
  for (const id of options.omitScreens ?? []) delete screens[id];
  const onDone = options.onDone ?? vi.fn();
  const view = render(
    <LessonPlayer lesson={lesson} screens={screens} pages={options.pages} onDone={onDone} />,
  );
  return { view, capture, lesson, onDone };
}

/** Reads the props of the current screen. */
function current(capture: Capture): ScreenProps {
  if (!capture.props) throw new Error("no screen props captured");
  return capture.props;
}

/** Sends one answer to the current screen. */
function callAnswer(capture: Capture, answer: StepAnswer): void {
  const props = current(capture);
  act(() => {
    props.onAnswer(answer);
  });
}

/** Calls the Next callback of the current screen. */
function callNext(capture: Capture): void {
  const props = current(capture);
  if (!props.onNext) throw new Error("the player supplied no onNext");
  act(() => {
    props.onNext!();
  });
}

/** Calls the Next callback when present, for a refusal check. */
function tryNext(capture: Capture): void {
  const props = current(capture);
  act(() => {
    props.onNext?.();
  });
}

/** Calls the Back callback of the current screen. */
function callBack(capture: Capture): void {
  const props = current(capture);
  if (!props.onBack) throw new Error("the player supplied no onBack");
  act(() => {
    props.onBack!();
  });
}

/** Builds a passing answer for a gated step, or null for a no-gate step. */
function answerFor(step: LessonStep): StepAnswer | null {
  const raw = step as unknown as {
    id: string;
    answer?: { kind: string; rows?: number; columns?: unknown[] };
    questions?: Array<{ number: number; options: Array<{ id: string }> }>;
  };
  if (raw.id === "comprehension-check" && Array.isArray(raw.questions)) {
    const optionIds: Record<string, string> = {};
    for (const question of raw.questions) {
      optionIds[`q${question.number}`] = question.options[0].id;
    }
    return { kind: "choice", optionIds };
  }
  if (raw.answer) {
    if (raw.answer.kind === "table") {
      const rows = raw.answer.rows ?? 1;
      const columns = raw.answer.columns?.length ?? 1;
      const cells = Array.from({ length: rows }, (_, row) =>
        Array.from({ length: columns }, (_, column) => `FIXTURE-cell-${row}-${column}`),
      );
      return { kind: "table", cells };
    }
    return { kind: "text", text: "FIXTURE-answer" };
  }
  return null;
}

/** Answers the current step when it is gated, then advances one step. */
function passCurrent(ctx: PlayerContext, step: LessonStep): void {
  const answer = answerFor(step);
  if (answer) callAnswer(ctx.capture, answer);
  callNext(ctx.capture);
}

/** Advances from the current step to `targetIndex` in file order. */
function advanceTo(ctx: PlayerContext, targetIndex: number): void {
  const steps = ctx.lesson.lesson.steps;
  let index = steps.findIndex((step) => step.id === current(ctx.capture).step.id);
  if (index < 0) throw new Error("current step is not in the lesson");
  while (index < targetIndex) {
    passCurrent(ctx, steps[index]);
    index += 1;
  }
  expect(current(ctx.capture).step.id).toBe(steps[targetIndex].id);
}

/** Text of the container with the step rail removed, for panel checks. */
function textOutsideRail(view: ReturnType<typeof render>): string {
  const clone = view.container.cloneNode(true) as HTMLElement;
  clone.querySelector('nav[aria-label="Lesson steps"]')?.remove();
  return clone.textContent ?? "";
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("S4 lesson player", () => {
  it("renders the 12 steps in the order of the validated lesson", async () => {
    const ctx = await renderPlayer();
    expect(ctx.lesson.lesson.steps).toHaveLength(12);
    expect(current(ctx.capture).step.id).toBe("before-you-explore");
    expect(current(ctx.capture).step.number).toBe(1);
    expect(ctx.view.getByTestId("probe-title").textContent).toBe("FIXTURE-step one title");

    passCurrent(ctx, ctx.lesson.lesson.steps[0]);
    expect(current(ctx.capture).step.id).toBe("key-vocabulary");
    expect(current(ctx.capture).step.number).toBe(2);
    expect(ctx.view.getByTestId("probe-title").textContent).toBe("FIXTURE-step two title");

    passCurrent(ctx, ctx.lesson.lesson.steps[1]);
    expect(current(ctx.capture).step.number).toBe(3);
    passCurrent(ctx, ctx.lesson.lesson.steps[2]);
    expect(current(ctx.capture).step.number).toBe(4);
    passCurrent(ctx, ctx.lesson.lesson.steps[3]);
    expect(current(ctx.capture).step.id).toBe("investigate");
    expect(current(ctx.capture).step.number).toBe(5);
  });

  it("follows the array order of the lesson, not a hardcoded id list", async () => {
    const ctx = await renderPlayer({ lesson: reorderedLesson });
    expect(current(ctx.capture).step.id).toBe("key-vocabulary");
    expect(ctx.view.getByTestId("probe-title").textContent).toBe(
      "FIXTURE-reordered first title",
    );
    passCurrent(ctx, reorderedLesson.lesson.steps[0]);
    expect(current(ctx.capture).step.id).toBe("before-you-explore");
    expect(ctx.view.getByTestId("probe-title").textContent).toBe(
      "FIXTURE-reordered second title",
    );
  });

  it("gates an open step on one submitted answer", async () => {
    const ctx = await renderPlayer();
    advanceTo(ctx, 4); // step 5 investigate, answer kind open
    expect(current(ctx.capture).step.id).toBe("investigate");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    tryNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("investigate");
    expect(current(ctx.capture).status).toBe("unanswered");

    callAnswer(ctx.capture, { kind: "text", text: "   " });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, { kind: "text", text: "" });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, { kind: "text", text: "FIXTURE-open answer" });
    const answered = current(ctx.capture);
    expect(answered.status).toBe("submitted");
    expect(answered.nextDisabled).toBe(false);
    expect(answered.answer).toEqual({ kind: "text", text: "FIXTURE-open answer" });

    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("record-data");
  });

  it("gates a model step on a non-empty answer and records it without a score", async () => {
    const ctx = await renderPlayer();
    advanceTo(ctx, 7); // step 8 explain, answer kind model
    expect(current(ctx.capture).step.id).toBe("explain");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, { kind: "text", text: "" });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, { kind: "text", text: "FIXTURE-model answer" });
    const answered = current(ctx.capture);
    expect(answered.status).toBe("submitted");
    expect(answered.nextDisabled).toBe(false);
    expect(answered.answer).toEqual({ kind: "text", text: "FIXTURE-model answer" });
    expect(Object.keys(answered.answer ?? {}).sort()).toEqual(["kind", "text"]);
    expect("score" in (answered.answer ?? {})).toBe(false);

    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("vocabulary-practice");
    callBack(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("explain");
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).answer).toEqual({ kind: "text", text: "FIXTURE-model answer" });
  });

  it("gates a table step until every cell is filled", async () => {
    const ctx = await renderPlayer({ lesson: tableLesson });
    advanceTo(ctx, 4); // step 5 investigate with a 2 x 2 table answer
    expect(current(ctx.capture).step.id).toBe("investigate");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, {
      kind: "table",
      cells: [["FIXTURE-cell-0-0", "FIXTURE-cell-0-1"]],
    });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, {
      kind: "table",
      cells: [
        ["FIXTURE-cell-0-0", "FIXTURE-cell-0-1"],
        ["FIXTURE-cell-1-0", ""],
      ],
    });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, {
      kind: "table",
      cells: [
        ["FIXTURE-cell-0-0", "FIXTURE-cell-0-1"],
        ["FIXTURE-cell-1-0", "   "],
      ],
    });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, {
      kind: "table",
      cells: [
        ["FIXTURE-cell-0-0", "FIXTURE-cell-0-1"],
        ["FIXTURE-cell-1-0", "FIXTURE-cell-1-1"],
      ],
    });
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).nextDisabled).toBe(false);

    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("record-data");
  });

  it("gates a check step on one selected option via the check mapping", async () => {
    const ctx = await renderPlayer();
    advanceTo(ctx, 6); // step 7 comprehension-check, questions q1 and q2
    expect(current(ctx.capture).step.id).toBe("comprehension-check");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    callAnswer(ctx.capture, { kind: "choice", optionIds: { q1: "FIXTURE-opt-1" } });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);

    // q1 and q2 come from toSharedChecks. An existing option that is not
    // answer_option_id still passes, because the demo does not score.
    callAnswer(ctx.capture, {
      kind: "choice",
      optionIds: { q1: "FIXTURE-opt-1", q2: "FIXTURE-opt-4" },
    });
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).nextDisabled).toBe(false);

    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("explain");
  });

  it("refuses a check answer with an option id that does not exist", async () => {
    const ctx = await renderPlayer();
    advanceTo(ctx, 6);
    callAnswer(ctx.capture, {
      kind: "choice",
      optionIds: { q1: "FIXTURE-opt-missing", q2: "FIXTURE-opt-4" },
    });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);
    tryNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("comprehension-check");
  });

  it("status returns to unanswered when a gated input is cleared", async () => {
    const ctx = await renderPlayer();
    advanceTo(ctx, 4); // step 5 open
    callAnswer(ctx.capture, { kind: "text", text: "FIXTURE-open answer" });
    expect(current(ctx.capture).status).toBe("submitted");
    callAnswer(ctx.capture, { kind: "text", text: "" });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).answer).toBeNull();
    expect(current(ctx.capture).nextDisabled).toBe(true);

    advanceTo(ctx, 6); // step 7 comprehension-check
    callAnswer(ctx.capture, {
      kind: "choice",
      optionIds: { q1: "FIXTURE-opt-1", q2: "FIXTURE-opt-4" },
    });
    expect(current(ctx.capture).status).toBe("submitted");
    callAnswer(ctx.capture, {
      kind: "choice",
      optionIds: { q1: "FIXTURE-opt-1" },
    });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).nextDisabled).toBe(true);
  });

  it("shows the workbook page view for a step with no screen", async () => {
    const ctx = await renderPlayer({
      omitScreens: ["key-vocabulary"],
      pages: {
        "key-vocabulary": <div data-testid="workbook-page">FIXTURE-workbook-page</div>,
      },
    });
    passCurrent(ctx, ctx.lesson.lesson.steps[0]);
    expect(ctx.view.getByTestId("workbook-page").textContent).toBe("FIXTURE-workbook-page");
    expect(ctx.view.queryByTestId("probe")).toBeNull();
    const rail = ctx.view.container.querySelector('nav[aria-label="Lesson steps"]');
    expect(rail?.querySelector('[aria-current="step"]')?.textContent).toContain(
      "FIXTURE-step two title",
    );

    fireEvent.click(ctx.view.getByRole("button", { name: /^next$/i }));
    expect(current(ctx.capture).step.id).toBe("read-the-article");
  });

  it("shows a titled panel when a step has no screen and no page image", async () => {
    const ctx = await renderPlayer({ omitScreens: ["key-vocabulary"] });
    passCurrent(ctx, ctx.lesson.lesson.steps[0]);
    expect(ctx.view.queryByTestId("probe")).toBeNull();
    const panelText = textOutsideRail(ctx.view);
    // textContent joins block elements without spaces, so check that the step
    // number is not part of a longer number.
    expect(panelText).toMatch(/(?:^|\D)2(?:\D|$)/);
    expect(panelText).toContain("FIXTURE-step two title");
    expect(panelText).toMatch(/workbook/i);
    expect(panelText).toMatch(/demo/i);
    expect(ctx.view.container.innerHTML).not.toMatch(/\[TH:/);

    fireEvent.click(ctx.view.getByRole("button", { name: /^next$/i }));
    expect(current(ctx.capture).step.id).toBe("read-the-article");
  });

  it("never renders marker text, also in attributes", async () => {
    const ctx = await renderPlayer();
    const html = ctx.view.container.innerHTML;
    expect(html).not.toMatch(/\[TH:/);
    const text = ctx.view.container.textContent ?? "";
    expect(text).toContain("FIXTURE-step one title");
    expect(text).toContain("FIXTURE-step one title zh");
    expect(text).toContain("FIXTURE-step one title pinyin");
    const dataTh = ctx.view.getByTestId("probe").getAttribute("data-th") ?? "";
    expect(dataTh).not.toMatch(/\[TH:/);
  });

  it("keeps a non-marker th value unchanged", async () => {
    const ctx = await renderPlayer({ lesson: plainThaiLesson });
    expect(current(ctx.capture).step.title.th).toBe("FIXTURE-plain thai title");
  });

  it("completes after the last step and calls onDone one time", async () => {
    const ctx = await renderPlayer();
    for (let index = 0; index < ctx.lesson.lesson.steps.length; index++) {
      expect(current(ctx.capture).step.number).toBe(index + 1);
      passCurrent(ctx, ctx.lesson.lesson.steps[index]);
    }
    expect(ctx.onDone).toHaveBeenCalledTimes(1);
    expect(ctx.view.queryByTestId("probe")).toBeNull();

    fireEvent.click(ctx.view.getByRole("button", { name: /restart/i }));
    expect(current(ctx.capture).step.number).toBe(1);
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).answer).toBeNull();
    expect(ctx.onDone).toHaveBeenCalledTimes(1);
  });

  it("reaches done from a gated last step and restart returns to step 1", async () => {
    const { initialState, transition } = await loadPlayer();
    const lastGated = lessonWithSteps([playerLesson.lesson.steps[4]]);
    const initial = initialState();
    const refused = transition(initial, { type: "advance" }, lastGated);
    expect(refused).toEqual(initial);

    const answered = transition(
      initial,
      { type: "answer", answer: { kind: "text", text: "FIXTURE-last answer" } },
      lastGated,
    );
    const done = transition(answered, { type: "advance" }, lastGated);
    expect(done.view).toBe("done");
    if (done.view === "done") {
      expect(done.answers.investigate).toEqual({
        kind: "text",
        text: "FIXTURE-last answer",
      });
    }

    const restarted = transition(done, { type: "restart" }, lastGated);
    expect(restarted).toEqual({ view: "step", index: 0, status: "unanswered", answers: {} });
  });

  it("keeps progress in memory only", async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    const ctx = await renderPlayer();
    passCurrent(ctx, ctx.lesson.lesson.steps[0]);
    expect(current(ctx.capture).step.number).toBe(2);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    ctx.view.unmount();

    const again = await renderPlayer();
    expect(current(again.capture).step.number).toBe(1);

    const source = await readFile(resolve(process.cwd(), "src/player.tsx"), "utf8");
    expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB/);
    expect(source).not.toMatch(/@reading-advantage\/(db|domain)/);
  });

  it("passes step objectives to the screen unchanged", async () => {
    const ctx = await renderPlayer();
    expect(current(ctx.capture).step.objectives).toEqual(["FIXTURE-objective one"]);
    advanceTo(ctx, 4);
    expect(current(ctx.capture).step.objectives).toEqual([
      "FIXTURE-objective five a",
      "FIXTURE-objective five b",
    ]);
  });

  it("transition is a pure function of state and event", async () => {
    const { initialState, transition } = await loadPlayer();
    const oneStep = lessonWithSteps([playerLesson.lesson.steps[4]]);
    const initial = initialState();
    const snapshot = JSON.parse(JSON.stringify(initial)) as unknown;

    const answered = transition(
      initial,
      { type: "answer", answer: { kind: "text", text: "FIXTURE-pure answer" } },
      oneStep,
    );
    expect(initial).toEqual(snapshot);

    const answeredAgain = transition(
      initial,
      { type: "answer", answer: { kind: "text", text: "FIXTURE-pure answer" } },
      oneStep,
    );
    expect(answeredAgain).toEqual(answered);
    expect(answered.view).toBe("step");
    if (answered.view === "step") {
      expect(answered.status).toBe("submitted");
      expect(answered.answer).toEqual({ kind: "text", text: "FIXTURE-pure answer" });
      expect(answered.answers.investigate).toEqual({
        kind: "text",
        text: "FIXTURE-pure answer",
      });
    }

    const refused = transition(initial, { type: "advance" }, oneStep);
    expect(refused).toEqual(initial);
    const backRefused = transition(initial, { type: "back" }, oneStep);
    expect(backRefused).toEqual(initial);
    expect(initial).toEqual(snapshot);
  });

  it("supplies onBack, onNext and nextDisabled; step 1 has no onBack", async () => {
    const ctx = await renderPlayer();
    const step1 = current(ctx.capture);
    expect(typeof step1.onNext).toBe("function");
    expect(typeof step1.nextDisabled).toBe("boolean");
    expect(step1.nextDisabled).toBe(false);
    expect(step1.onBack).toBeUndefined();

    callNext(ctx.capture);
    const step2 = current(ctx.capture);
    expect(step2.step.id).toBe("key-vocabulary");
    expect(typeof step2.onBack).toBe("function");
    expect(typeof step2.onNext).toBe("function");
    expect(step2.nextDisabled).toBe(false);

    advanceTo(ctx, 4);
    const step5 = current(ctx.capture);
    expect(step5.step.id).toBe("investigate");
    expect(step5.nextDisabled).toBe(true);
    expect(typeof step5.onNext).toBe("function");
    expect(typeof step5.onBack).toBe("function");
  });

  it("ScreenProps declares optional onBack, onNext and nextDisabled", async () => {
    const source = await readFile(resolve(process.cwd(), "src/screen-props.ts"), "utf8");
    for (const name of ["onBack", "onNext", "nextDisabled"]) {
      expect(source).toMatch(new RegExp(`${name}\\?:`));
    }
  });

  it("back goes to the step before and is refused on step 1", async () => {
    const { initialState, transition } = await loadPlayer();
    const initial = initialState();
    const refused = transition(initial, { type: "back" }, playerLesson);
    expect(refused).toEqual(initial);

    const ctx = await renderPlayer();
    expect(current(ctx.capture).onBack).toBeUndefined();
    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("key-vocabulary");
    expect(typeof current(ctx.capture).onBack).toBe("function");
    callBack(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("before-you-explore");
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).answer).toEqual({ kind: "continue" });
  });

  it("keeps each step answer in memory and shows it after Back", async () => {
    const ctx = await renderPlayer();
    advanceTo(ctx, 4); // step 5 open
    callAnswer(ctx.capture, { kind: "text", text: "FIXTURE-first answer" });
    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("record-data");
    callBack(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("investigate");
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).answer).toEqual({ kind: "text", text: "FIXTURE-first answer" });
    expect(current(ctx.capture).nextDisabled).toBe(false);

    callAnswer(ctx.capture, { kind: "text", text: "FIXTURE-second answer" });
    expect(current(ctx.capture).answer).toEqual({ kind: "text", text: "FIXTURE-second answer" });
    callNext(ctx.capture);
    callBack(ctx.capture);
    expect(current(ctx.capture).answer).toEqual({ kind: "text", text: "FIXTURE-second answer" });
  });

  it("restart clears the answers in memory", async () => {
    const { initialState, transition } = await loadPlayer();
    const oneStep = lessonWithSteps([playerLesson.lesson.steps[4]]);
    const initial = initialState();
    const answered = transition(
      initial,
      { type: "answer", answer: { kind: "text", text: "FIXTURE-restart answer" } },
      oneStep,
    );
    const done = transition(answered, { type: "advance" }, oneStep);
    const restarted = transition(done, { type: "restart" }, oneStep);
    expect(restarted).toEqual({ view: "step", index: 0, status: "unanswered", answers: {} });
  });

  it("a step with no gate enables Next from the start and records continue", async () => {
    const ctx = await renderPlayer();
    expect(current(ctx.capture).nextDisabled).toBe(false);
    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("key-vocabulary");
    callBack(ctx.capture);
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).answer).toEqual({ kind: "continue" });
  });

  it("an input on a no-gate step reports through onAnswer and does not block Next", async () => {
    const ctx = await renderPlayer();
    expect(current(ctx.capture).nextDisabled).toBe(false);
    callAnswer(ctx.capture, { kind: "text", text: "FIXTURE-prediction" });
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).answer).toEqual({ kind: "text", text: "FIXTURE-prediction" });
    expect(current(ctx.capture).nextDisabled).toBe(false);

    callAnswer(ctx.capture, { kind: "text", text: "" });
    expect(current(ctx.capture).status).toBe("unanswered");
    expect(current(ctx.capture).answer).toBeNull();
    expect(current(ctx.capture).nextDisabled).toBe(false);

    callAnswer(ctx.capture, { kind: "text", text: "FIXTURE-prediction two" });
    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("key-vocabulary");
    callBack(ctx.capture);
    expect(current(ctx.capture).status).toBe("submitted");
    expect(current(ctx.capture).answer).toEqual({
      kind: "text",
      text: "FIXTURE-prediction two",
    });
  });

  it("does not gate a language-questions step that has questions without options", async () => {
    const ctx = await renderPlayer();
    advanceTo(ctx, 10); // step 11 language-questions
    expect(current(ctx.capture).step.id).toBe("language-questions");
    expect(current(ctx.capture).nextDisabled).toBe(false);
    callNext(ctx.capture);
    expect(current(ctx.capture).step.id).toBe("lesson-reflection");
  });

  it("the rail shows the current step for a screen reader and has no way to jump", async () => {
    const { StepRail } = await loadStepRail();
    const view = render(<StepRail steps={playerLesson.lesson.steps} currentIndex={0} />);
    const rail = view.container.querySelector('nav[aria-label="Lesson steps"]');
    expect(rail).not.toBeNull();
    if (!rail) return;
    expect(rail.querySelectorAll("li")).toHaveLength(12);
    expect(rail.querySelector('[aria-current="step"]')?.textContent).toContain(
      "FIXTURE-step one title",
    );
    expect(rail.querySelectorAll("a, button, [role='button'], [role='link']")).toHaveLength(0);
    expect(rail.innerHTML).not.toMatch(/\[TH:/);

    view.rerender(<StepRail steps={playerLesson.lesson.steps} currentIndex={1} />);
    expect(view.container.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
    expect(view.container.querySelector('[aria-current="step"]')?.textContent).toContain(
      "FIXTURE-step two title",
    );

    const ctx = await renderPlayer();
    const playerRail = ctx.view.container.querySelector('nav[aria-label="Lesson steps"]');
    expect(playerRail?.querySelector('[aria-current="step"]')?.textContent).toContain(
      "FIXTURE-step one title",
    );
    callNext(ctx.capture);
    expect(playerRail?.querySelector('[aria-current="step"]')?.textContent).toContain(
      "FIXTURE-step two title",
    );
  });

  it("a 13-step fixture runs to the end", async () => {
    const ctx = await renderPlayer({ lesson: thirteenStepLesson });
    expect(ctx.lesson.lesson.steps).toHaveLength(13);
    for (let index = 0; index < 13; index++) {
      const props = current(ctx.capture);
      expect(props.step.number).toBe(index + 1);
      expect(props.step.id).toBe(`FIXTURE-thirteen-step-${index + 1}`);
      expect(props.nextDisabled).toBe(false);
      callNext(ctx.capture);
    }
    expect(ctx.onDone).toHaveBeenCalledTimes(1);
    expect(ctx.view.queryByTestId("probe")).toBeNull();
  });

  it("a step id that is not in screens runs to the end", async () => {
    const ctx = await renderPlayer({
      lesson: unknownStepLesson,
      omitScreens: ["FIXTURE-missing-screen"],
    });
    expect(current(ctx.capture).step.id).toBe("FIXTURE-known-step");
    callNext(ctx.capture);
    expect(ctx.view.queryByTestId("probe")).toBeNull();
    const panelText = textOutsideRail(ctx.view);
    expect(panelText).toContain("FIXTURE-missing step title");
    expect(panelText).toMatch(/workbook/i);
    expect(panelText).toMatch(/demo/i);
    expect(ctx.view.container.innerHTML).not.toMatch(/\[TH:/);

    fireEvent.click(ctx.view.getByRole("button", { name: /^next$/i }));
    expect(ctx.onDone).toHaveBeenCalledTimes(1);
  });

  it("the package entry exports the player and the rail", async () => {
    const index = await loadIndex();
    expect(typeof index.LessonPlayer).toBe("function");
    expect(typeof index.StepRail).toBe("function");
    expect(typeof index.initialState).toBe("function");
    expect(typeof index.transition).toBe("function");
  });
});
