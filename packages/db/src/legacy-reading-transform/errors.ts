/** Error thrown by the legacy transform. The message holds table, column, enum, and id names only, never a row value. */
export class LegacyTransformError extends Error {
  /** Creates the error. @param message Safe text without row values. */
  constructor(message: string) {
    super(message);
    this.name = "LegacyTransformError";
  }
}
