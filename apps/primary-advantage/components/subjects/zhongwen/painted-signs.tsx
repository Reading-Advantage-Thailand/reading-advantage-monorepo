/** The highest number of painted signs that the Zhongwen home shows. */
const SIGNS_MAX_COUNT = 14;

/**
 * Renders the Zhongwen home painted signs: one sign per finished lesson, up to fourteen.
 * Each sign shows the lesson number only and no headword (FR-5, D-21).
 * @param props.finished The count of finished lessons.
 * @returns The painted signs.
 */
export function PaintedSigns({ finished }: { finished: number }) {
  const signs = Math.max(0, Math.min(finished, SIGNS_MAX_COUNT));
  return (
    <div data-testid="painted-signs" className="flex flex-wrap gap-2">
      {Array.from({ length: signs }, (_, index) => (
        <span key={index} data-testid="painted-sign" className="subject-painted-sign inline-flex min-w-8 justify-center rounded px-2 py-1">
          {index + 1}
        </span>
      ))}
    </div>
  );
}
