"use client";

/**
 * The lesson player: one pure state machine and one React view for any shape
 * the contract validated.
 *
 * The state is one discriminated union on `view` with `answers` in the same
 * state, in memory only. `transition` is the only place that changes it. A step
 * with an answer field, or a check step, is gated: Next stays disabled until the
 * gate passes. A step with no gate never blocks Next.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType, ReactElement, ReactNode } from "react";

import { toSharedChecks } from "./check-mapping";
import type { MathCheckSource, ScienceCheckSource } from "./check-mapping";
import type { ScreenProps, StepAnswer, StepStatus } from "./screen-props";
import { StepRail } from "./step-rail";

/**
 * A bilingual text value, marker included. `zh` and `pinyin` are the optional
 * script fields of Zhongwen.
 */
export type Bilingual = { en: string; th: string; zh?: string; pinyin?: string };

/**
 * One step as the player reads it: the validated fields the player uses, and
 * every other field of the step.
 */
export type PlayerStep = {
  id: string;
  number: number;
  title: Bilingual;
  objectives: ReadonlyArray<string>;
  answer?:
    | { kind: "open" }
    | { kind: "model"; text: Bilingual }
    | { kind: "table"; columns: Bilingual[]; rows: number };
  questions?: Array<{
    number: number;
    question: Bilingual;
    options: Array<{ id: string; text: Bilingual }>;
    answer_option_id: string;
  }>;
  items?: Array<{
    id: string;
    prompt: Bilingual;
    options: Array<{ id: string; text: Bilingual }>;
    answer_option_id: string;
  }>;
  [key: string]: unknown;
};

/**
 * The validated lesson envelope the player runs: steps in file order.
 */
export type PlayerLesson = { lesson: { steps: ReadonlyArray<PlayerStep> } };

/**
 * The player state: one discriminated union on `view`.
 *
 * The step view carries the index, the status of the step, its answer when one
 * passed the gate, and `answers`, the gate-passing answer of each step id. The
 * done view keeps the answers for a restart.
 */
export type PlayerState =
  | {
      view: "step";
      index: number;
      status: StepStatus;
      answer?: StepAnswer;
      answers: Record<string, StepAnswer>;
    }
  | { view: "done"; answers: Record<string, StepAnswer> };

/**
 * One player event: a new answer, advance, back, or restart.
 */
export type PlayerEvent =
  | { type: "answer"; answer: StepAnswer }
  | { type: "advance" }
  | { type: "back" }
  | { type: "restart" };

/**
 * The props of the player.
 *
 * `screens` maps a step id to its screen. `pages` maps a step id to its
 * workbook page, for a step with no screen. `onDone` runs one time when the
 * last step advances. It is typed loosely because a caller may pass any
 * function value; the player calls it only when it is a function.
 */
export type LessonPlayerProps = {
  lesson: PlayerLesson;
  screens: Record<string, ComponentType<ScreenProps>>;
  pages?: Record<string, ReactNode>;
  onDone?: unknown;
};

/** The gate of one step: the kind of answer it needs, or none. */
type Gate = "none" | "open" | "model" | "table" | "check";

/** The Thai marker form: a `th` string that starts with `[TH:` and ends with `]`. */
const MARKER = /^\[TH:.*\]$/s;

/** True for a text that is not blank. */
function hasText(text: string): boolean {
  return text.trim() !== "";
}

/** Reads the check questions of a check step through the shared mapping. */
function sharedChecksOf(step: PlayerStep) {
  if (step.questions) return toSharedChecks(step as unknown as ScienceCheckSource);
  if (step.items) return toSharedChecks(step as unknown as MathCheckSource);
  return [];
}

/** The gate of one step, from its id and its answer field. */
function gateOf(step: PlayerStep): Gate {
  if (step.id === "comprehension-check" || step.id === "check") return "check";
  const kind = step.answer?.kind;
  if (kind === "open") return "open";
  if (kind === "model") return "model";
  if (kind === "table") return "table";
  return "none";
}

/**
 * The one gate function: does this answer pass the gate of this step?
 *
 * `transition` and the `nextDisabled` prop both call it. A step with no gate
 * accepts any answer that is not an empty text. An `open` or `model` gate
 * accepts a text answer with text, or a table answer with at least one filled
 * cell: a record-data step is open with a table mode, and its screen sends the
 * table. A `table` gate stays strict: every cell of `rows × columns` is filled.
 */
function gatePasses(step: PlayerStep, answer: StepAnswer | undefined): boolean {
  const gate = gateOf(step);
  if (gate === "none") {
    if (!answer) return false;
    return !(answer.kind === "text" && !hasText(answer.text));
  }
  if (!answer) return false;
  if (gate === "open" || gate === "model") {
    if (answer.kind === "text") return hasText(answer.text);
    if (answer.kind === "table") {
      return answer.cells.some((row) => row.some((cell) => hasText(cell)));
    }
    return false;
  }
  if (gate === "table") {
    if (answer.kind !== "table" || step.answer?.kind !== "table") return false;
    const { rows, columns } = step.answer;
    if (answer.cells.length !== rows) return false;
    return answer.cells.every(
      (row) => row.length === columns.length && row.every((cell) => hasText(cell)),
    );
  }
  if (answer.kind !== "choice") return false;
  const checks = sharedChecksOf(step);
  if (checks.length === 0) return false;
  return checks.every((check) => {
    const selected = answer.optionIds[check.id];
    return selected !== undefined && check.options.some((option) => option.id === selected);
  });
}

/** The state of one step view, from its index and the stored answers. */
function stepState(
  index: number,
  answers: Record<string, StepAnswer>,
  steps: ReadonlyArray<PlayerStep>,
): PlayerState {
  const step = steps[index];
  const stored = step ? answers[step.id] : undefined;
  if (stored) return { view: "step", index, status: "submitted", answer: stored, answers };
  return { view: "step", index, status: "unanswered", answers };
}

/**
 * The start state: step 1, unanswered, no answers.
 *
 * @returns The initial player state.
 */
export function initialState(): PlayerState {
  return { view: "step", index: 0, status: "unanswered", answers: {} };
}

/**
 * The one pure transition of the player.
 *
 * It never changes its input: a refused event returns the input state, and
 * every change builds new objects. `back` is refused on step 1, `advance` is
 * refused on a gated step that is unanswered, and `restart` clears the answers.
 *
 * @param state The current state.
 * @param event The event to apply.
 * @param lesson The validated lesson, for its step order and gates.
 * @returns The next state.
 */
export function transition(
  state: PlayerState,
  event: PlayerEvent,
  lesson: PlayerLesson,
): PlayerState {
  const steps = lesson.lesson.steps;
  if (event.type === "restart") return initialState();
  if (state.view !== "step") return state;
  const step = steps[state.index];
  if (!step) return state;
  if (event.type === "answer") {
    const answers = { ...state.answers };
    if (gatePasses(step, event.answer)) {
      answers[step.id] = event.answer;
      return { view: "step", index: state.index, status: "submitted", answer: event.answer, answers };
    }
    delete answers[step.id];
    return { view: "step", index: state.index, status: "unanswered", answers };
  }
  if (event.type === "back") {
    if (state.index === 0) return state;
    return stepState(state.index - 1, state.answers, steps);
  }
  // advance
  const gated = gateOf(step) !== "none";
  if (gated && !gatePasses(step, state.answers[step.id])) return state;
  const answers = { ...state.answers };
  if (!answers[step.id]) answers[step.id] = { kind: "continue" };
  if (state.index + 1 >= steps.length) return { view: "done", answers };
  return stepState(state.index + 1, answers, steps);
}

/** Copies a value and replaces every marker `th` with its sibling `en`. */
function sanitize<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => sanitize(item)) as unknown as T;
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = sanitize(item);
    }
    if (typeof out.th === "string" && MARKER.test(out.th) && typeof out.en === "string") {
      out.th = out.en;
    }
    return out as T;
  }
  return value;
}

/**
 * The lesson player view.
 *
 * It shows the rail and the screen of the current step, or the workbook page or
 * the titled panel for a step with no screen, or the done view. The player
 * gives the navigation props to each screen and renders no button of its own
 * for a step with a screen. Progress stays in this component: a reload starts at
 * step 1.
 *
 * @param props The validated lesson, the screens, optional workbook pages, and an optional done callback.
 * @returns The player element.
 */
export function LessonPlayer({ lesson, screens, pages, onDone }: LessonPlayerProps): ReactElement {
  const [state, setState] = useState<PlayerState>(initialState);
  const container = useRef<HTMLDivElement>(null);
  const doneCalled = useRef(false);
  const steps = lesson.lesson.steps;
  const cleanSteps = useMemo(() => steps.map((step) => sanitize(step)), [steps]);
  const stepKey = state.view === "step" ? `step:${state.index}` : "done";
  const done = state.view === "done";

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    node.focus();
    node.scrollTop = 0;
  }, [stepKey]);

  useEffect(() => {
    if (!done) {
      doneCalled.current = false;
      return;
    }
    if (doneCalled.current) return;
    doneCalled.current = true;
    if (typeof onDone === "function") onDone();
  }, [done, onDone]);

  /** Sends one event through the pure transition. */
  const dispatch = (event: PlayerEvent): void => {
    setState((current) => transition(current, event, lesson));
  };

  /** The content of the current view. */
  const renderView = (): ReactElement | null => {
    if (state.view === "done") {
      return (
        <section data-part="done">
          <h2>Lesson complete</h2>
          <button type="button" data-action="restart" onClick={() => dispatch({ type: "restart" })}>
            Restart
          </button>
        </section>
      );
    }
    const step = steps[state.index];
    const cleanStep = cleanSteps[state.index];
    if (!step || !cleanStep) return null;
    const stored = state.answers[step.id];
    const nextDisabled = gateOf(step) !== "none" && !gatePasses(step, stored);
    const nav = {
      onAnswer: (answer: StepAnswer) => dispatch({ type: "answer", answer }),
      onNext: () => dispatch({ type: "advance" }),
      nextDisabled,
      ...(state.index > 0 ? { onBack: () => dispatch({ type: "back" }) } : {}),
    };
    const Screen = screens[step.id];
    if (Screen) {
      return (
        <Screen
          step={cleanStep as ScreenProps["step"]}
          status={state.status}
          answer={stored ?? null}
          {...nav}
        />
      );
    }
    const page = pages?.[step.id];
    return (
      <section data-part="workbook">
        {page ?? (
          <div data-part="workbook-panel">
            <h2>Step {step.number}</h2>
            <p>{cleanStep.title.en}</p>
            <p>This is the workbook page of the demo. No workbook image is in this build.</p>
          </div>
        )}
        <div data-part="controls">
          {state.index > 0 ? (
            <button type="button" data-action="back" onClick={() => dispatch({ type: "back" })}>
              Back
            </button>
          ) : null}
          <button
            type="button"
            data-action="next"
            disabled={nextDisabled}
            onClick={() => dispatch({ type: "advance" })}
          >
            Next
          </button>
        </div>
      </section>
    );
  };

  return (
    <div ref={container} tabIndex={-1} data-player="lesson" data-view={state.view}>
      {state.view === "step" ? <StepRail steps={steps} currentIndex={state.index} /> : null}
      {renderView()}
    </div>
  );
}
