/** The highest number of bridge spans that the Math home shows. */
const BRIDGE_MAX_SPANS = 14;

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
 * Renders the Math home bridge: one span per finished lesson, up to fourteen (FR-5).
 * @param props.finished The count of finished lessons.
 * @returns The bridge progress.
 */
export function BridgeProgress({ finished }: { finished: number }) {
  const spans = Math.max(0, Math.min(finished, BRIDGE_MAX_SPANS));
  return (
    <div
      data-testid="bridge-progress"
      role="progressbar"
      aria-label="Lessons finished"
      aria-valuemin={0}
      aria-valuemax={BRIDGE_MAX_SPANS}
      aria-valuenow={spans}
      aria-valuetext={finishedText(finished)}
      className="flex items-center gap-1"
    >
      {Array.from({ length: spans }, (_, index) => (
        <span key={index} data-testid="bridge-span" className="subject-bridge-span inline-block h-2 flex-1 rounded bg-current" />
      ))}
    </div>
  );
}
