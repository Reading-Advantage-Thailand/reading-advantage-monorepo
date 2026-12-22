import { StrictMode } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LessonPlayer } from "../player";
import type { ScreenProps } from "../screen-props";
import { lessonWithSteps, playerLesson } from "./fixtures/player-fixture";

afterEach(cleanup);

describe("S4 player buttons", () => {
  it("a screen that renders one Next gives exactly one Next button in the page", () => {
    function OneNext(props: ScreenProps) {
      return (
        <div>
          <button type="button" onClick={props.onNext}>
            Next
          </button>
        </div>
      );
    }
    const step = playerLesson.lesson.steps[0];
    const lesson = lessonWithSteps([step]);
    const view = render(<LessonPlayer lesson={lesson} screens={{ [step.id]: OneNext }} />);
    expect(view.getAllByRole("button", { name: /^next$/i })).toHaveLength(1);
  });

  it("calls onDone one time per completion in strict mode", () => {
    const onDone = vi.fn();
    const step = playerLesson.lesson.steps[0];
    const lesson = lessonWithSteps([step]);
    function OneNext(props: ScreenProps) {
      return (
        <button type="button" onClick={props.onNext}>
          Next
        </button>
      );
    }
    const view = render(
      <StrictMode>
        <LessonPlayer lesson={lesson} screens={{ [step.id]: OneNext }} onDone={onDone} />
      </StrictMode>,
    );
    fireEvent.click(view.getByRole("button", { name: /^next$/i }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
