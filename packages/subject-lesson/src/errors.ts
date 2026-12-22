/**
 * The named errors of the shared lesson loader.
 *
 * Every failure of the loader is a {@link LessonError} with one code from
 * {@link LessonErrorCode}. The message names the lesson ids only: never lesson
 * text and never an absolute path.
 */

/**
 * The code of one lesson load failure.
 *
 * - `invalid_path`: the book or lesson id is unsafe, or the file leaves the content folder.
 * - `missing_source`: the lesson file is absent or cannot be read.
 * - `invalid_json`: the lesson file holds no JSON.
 * - `contract_error`: the lesson breaks the shape contract.
 * - `not_ready`: the lesson still holds Thai markers in release mode.
 */
export type LessonErrorCode =
  | "invalid_path"
  | "missing_source"
  | "invalid_json"
  | "contract_error"
  | "not_ready";

/**
 * A named lesson load failure.
 *
 * The message holds the lesson ids and the failing issue paths only. It holds
 * no lesson text and no absolute path.
 */
export class LessonError extends Error {
  /** The named code of the failure. */
  readonly code: LessonErrorCode;

  /**
   * @param code The named code of the failure.
   * @param message The message, with lesson ids and issue paths only.
   */
  constructor(code: LessonErrorCode, message: string) {
    super(message);
    this.name = "LessonError";
    this.code = code;
  }
}
