/** The highest number of painted signs that the Zhongwen home shows. */
const SIGNS_MAX_COUNT = 14;

/**
 * Words the count of finished lessons for a screen reader.
 * @param finished The count of finished lessons.
 * @returns The text, such as "6 lessons finished".
 */
function finishedText(finished: number): string {
  const count = Math.max(0, finished);
  return `${count} ${count === 1 ? "lesson" : "lessons"} finished`;
}

/**
 * Renders the Zhongwen home painted signs: one sign per finished lesson, up to fourteen.
 * Each sign shows the lesson number only and no headword (FR-5, D-21).
 * @param props.finished The count of finished lessons.
 * @returns The painted signs.
 */
export function PaintedSigns({ finished }: { finished: number }) {
  const signs = Math.max(0, Math.min(finished, SIGNS_MAX_COUNT));
  return (
    <div
      data-testid="painted-signs"
      role="progressbar"
      aria-label="Lessons finished"
      aria-valuemin={0}
      aria-valuemax={SIGNS_MAX_COUNT}
      aria-valuenow={signs}
      aria-valuetext={finishedText(finished)}
      className="flex flex-wrap gap-2"
    >
      {Array.from({ length: signs }, (_, index) => (
        <span key={index} data-testid="painted-sign" className="subject-painted-sign inline-flex min-w-8 justify-center rounded px-2 py-1">
          {index + 1}
        </span>
      ))}
    </div>
  );
}
