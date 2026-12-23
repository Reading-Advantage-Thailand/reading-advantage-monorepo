/**
 * The errors of the directory writers (FR-11).
 * A failed permission check throws `DirectoryPermissionError` with the code
 * `actor_not_allowed`. A refused rule returns a value with its reason.
 */

/** The code of a failed permission check (FR-11). */
export const DIRECTORY_PERMISSION_CODE = "actor_not_allowed" as const;

/** A directory writer throws this error when the actor may not call it. */
export class DirectoryPermissionError extends Error {
  readonly code = DIRECTORY_PERMISSION_CODE;

  constructor(message = "The actor is not allowed to run this directory operation") {
    super(message);
    this.name = "DirectoryPermissionError";
  }
}
