/** The highest number of bridge spans that the Math home shows. */
const BRIDGE_MAX_SPANS = 14;

/**
 * Renders the Math home bridge: one span per finished lesson, up to fourteen (FR-5).
 * @param props.finished The count of finished lessons.
 * @returns The bridge progress.
 */
export function BridgeProgress({ finished }: { finished: number }) {
  const spans = Math.max(0, Math.min(finished, BRIDGE_MAX_SPANS));
  return (
    <div data-testid="bridge-progress" className="flex items-center gap-1">
      {Array.from({ length: spans }, (_, index) => (
        <span key={index} data-testid="bridge-span" className="subject-bridge-span inline-block h-2 flex-1 rounded bg-current" />
      ))}
    </div>
  );
}
