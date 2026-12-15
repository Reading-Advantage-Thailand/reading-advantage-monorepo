import { cn } from "@/lib/utils";

/** The ticks of the number-line fixture: 0 to 10. */
const TICKS = Array.from({ length: 11 }, (_, index) => index);

/** The selected value of the number-line fixture. */
const SELECTED_VALUE = 7;

/**
 * Renders the Math flat work surface: a plain cream box outside the skin chrome (FR-3, D-6).
 * It holds no skin decoration and one number-line fixture from 0 to 10 with the value 7.
 * @param props.className Extra classes for the surface.
 * @returns The work surface.
 */
export function WorkSurface({ className }: { className?: string }) {
  return (
    <div className={cn("subject-work-surface rounded-lg p-4", className)} style={{ backgroundColor: "#fff7ed" }}>
      <div data-testid="number-line" role="group" aria-label="Number line from 0 to 10" className="flex items-end justify-between gap-1">
        {TICKS.map((tick) => (
          <span
            key={tick}
            data-tick={String(tick)}
            data-selected={tick === SELECTED_VALUE ? "true" : undefined}
            aria-current={tick === SELECTED_VALUE ? "true" : undefined}
            className={cn("flex min-w-4 flex-col items-center text-sm", tick === SELECTED_VALUE && "subject-tick--selected")}
          >
            <span className="block h-4 w-px bg-current" aria-hidden="true" />
            {tick}
          </span>
        ))}
      </div>
    </div>
  );
}
