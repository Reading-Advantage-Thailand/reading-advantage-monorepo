import { QuestionState } from "@/components/models/questions-model";

/**
 * Converts a numeric or named question state from the endpoint to the enum.
 * @param value The state value returned by a question endpoint.
 * @returns The matching question state, or ERROR when unrecognized.
 */
export function normalizeQuestionState(value: unknown): QuestionState {
  if (typeof value === "number") {
    return value as QuestionState;
  }
  if (typeof value === "string") {
    const key = value.toUpperCase() as keyof typeof QuestionState;
    const resolved = QuestionState[key];
    if (typeof resolved === "number") {
      return resolved;
    }
  }
  return QuestionState.ERROR;
}
