/**
 * The types a step screen reads and writes.
 *
 * Types only: this file has no runtime code.
 */
import type { ScienceStep } from "./contract";

/**
 * The status of one step screen.
 */
export type StepStatus = "unanswered" | "submitted";

/**
 * The answer of one step, one variant per answer kind.
 *
 * `choice` holds a check id to option id map.
 */
export type StepAnswer =
  | { kind: "continue" }
  | { kind: "text"; text: string }
  | { kind: "table"; cells: string[][] }
  | { kind: "choice"; optionIds: Record<string, string> };

/**
 * The props of one step screen.
 *
 * @property step The step to show.
 * @property status Whether the step is answered.
 * @property answer The current answer, or null before one.
 * @property onAnswer Reports a new answer to the player.
 * @property onBack Goes to the previous step; the player gives it on every step but the first.
 * @property onNext Goes to the next step.
 * @property nextDisabled True until the gate of the step passes.
 */
export type ScreenProps<Step = ScienceStep> = {
  step: Step;
  status: StepStatus;
  answer: StepAnswer | null;
  onAnswer: (answer: StepAnswer) => void;
  onBack?: () => void;
  onNext?: () => void;
  nextDisabled?: boolean;
};
