/**
 * The state of a student cell on a covered or missed day (M-15, DSH-12, DSH-13). A run covers its
 * own day only, so a day without a run stays `no_data`.
 */
import type { BangkokDay, DirectoryProgram } from "@reading-advantage/types/directory";
import { assertBangkokDay, type FactRef, type FeedDayIn } from "./metrics.js";

/**
 * Gives the cell of one student for one school, program and day (P-9). A day fact row gives
 * `values`. A covered day with no row gives `zero`. A day that no run covered gives `no_data`.
 * @param params.schoolId The school.
 * @param params.program The program.
 * @param params.day The day.
 * @param params.personId The student.
 * @param params.rows The day fact rows.
 * @param params.feedDays The covered feed days.
 * @returns Whether a run covered the day, its row count (null when not covered), and the cell state.
 * @throws {RangeError} When a day argument is not a real calendar date.
 */
export function feedDayState(params: {
  schoolId: string;
  program: DirectoryProgram;
  day: BangkokDay;
  personId: string;
  rows: readonly FactRef[];
  feedDays: readonly FeedDayIn[];
}): { covered: boolean; rowsWritten: number | null; cell: "values" | "zero" | "no_data" } {
  assertBangkokDay(params.day);
  const feedDay = params.feedDays.find(
    (entry) =>
      entry.schoolId === params.schoolId && entry.program === params.program && entry.day === params.day,
  );
  const hasRow = params.rows.some(
    (row) =>
      row.schoolId === params.schoolId &&
      row.program === params.program &&
      row.day === params.day &&
      row.personId === params.personId,
  );
  const covered = feedDay !== undefined;
  const rowsWritten = feedDay?.rowsWritten ?? null;
  if (hasRow) return { covered, rowsWritten, cell: "values" };
  return { covered, rowsWritten, cell: covered ? "zero" : "no_data" };
}
