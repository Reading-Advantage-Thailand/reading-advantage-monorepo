/**
 * The correction guard (DSH-11, PRV-4, P-8). Track 5 calls it before a correction run. The
 * collector never calls it.
 */
import type { BangkokDay } from "@reading-advantage/types/directory";
import { assertBangkokDay, type CorrectionTerm } from "./metrics.js";

/** Why a day cannot be corrected. */
export type DayCorrectionCode = "term_frozen" | "term_completed" | "beyond_retention";

/** Thrown when a day cannot be corrected. */
export class DayCorrectionError extends Error {
  /**
   * Builds the error.
   * @param code The reason.
   */
  constructor(public readonly code: DayCorrectionCode) {
    super(`The day cannot be corrected: ${code}`);
    this.name = "DayCorrectionError";
  }
}

/**
 * Adds one calendar year to a day. 29 February gives 28 February.
 * @param day The day.
 * @returns The same date one year later.
 */
function plusOneYear(day: BangkokDay): BangkokDay {
  const rest = day.slice(4);
  return `${String(Number(day.slice(0, 4)) + 1).padStart(4, "0")}${rest === "-02-29" ? "-02-28" : rest}`;
}

/**
 * Refuses a correction of a day. A `completed` term gives `term_completed`. A `frozen` term gives
 * `term_frozen`. For an `open` term the retention day is one year after the term end, or after
 * `day` when the term has no end (term key `none`). A `today` after the retention day gives
 * `beyond_retention` (QM-9).
 * @param params.day The day to correct.
 * @param params.today The current Bangkok day.
 * @param params.term The state and end day of the term that holds the day.
 * @returns Nothing when the day can be corrected.
 * @throws {DayCorrectionError} When the term or the retention refuses the correction.
 * @throws {RangeError} When a day is not a real calendar date.
 */
export function assertDayCorrectable(params: {
  day: BangkokDay;
  today: BangkokDay;
  term: CorrectionTerm;
}): void {
  assertBangkokDay(params.day);
  assertBangkokDay(params.today);
  if (params.term.state === "completed") throw new DayCorrectionError("term_completed");
  if (params.term.state === "frozen") throw new DayCorrectionError("term_frozen");
  const anchor = params.term.termEndsOn ?? params.day;
  assertBangkokDay(anchor);
  if (params.today > plusOneYear(anchor)) throw new DayCorrectionError("beyond_retention");
}
