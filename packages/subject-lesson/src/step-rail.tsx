"use client";

/**
 * The step rail: the step list of the lesson with the current step marked for a
 * screen reader.
 *
 * It is a reading aid only: the items are plain list items, with no link and no
 * button, so a student never jumps a step. The English title is the only text,
 * so no Thai marker can reach it.
 */
import type { ReactElement } from "react";

import type { PlayerStep } from "./player";

/**
 * The props of the step rail.
 *
 * `steps` is the step list in file order. `currentIndex` marks one step with
 * `aria-current="step"`.
 */
export type StepRailProps = {
  steps: ReadonlyArray<PlayerStep>;
  currentIndex: number;
};

/**
 * The step rail view.
 *
 * @param props The steps and the index of the current step.
 * @returns A labelled navigation list of the steps.
 */
export function StepRail({ steps, currentIndex }: StepRailProps): ReactElement {
  return (
    <nav aria-label="Lesson steps" data-rail="steps">
      <ol>
        {steps.map((step, index) => (
          <li
            key={step.id}
            aria-current={index === currentIndex ? "step" : undefined}
            data-state={index === currentIndex ? "current" : index < currentIndex ? "past" : "upcoming"}
          >
            {step.title.en}
          </li>
        ))}
      </ol>
    </nav>
  );
}
