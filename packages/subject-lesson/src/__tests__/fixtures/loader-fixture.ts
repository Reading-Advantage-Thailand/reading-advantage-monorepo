/**
 * Fixtures for the S3 private lesson loader.
 *
 * Every text value carries the fixed prefix `FIXTURE-`. The marker fixture uses
 * the marker form `[TH: FIXTURE-...]`. No text of the real lesson file appears
 * in this file. The prefix rule is checked by `../fixture-prefix.test.ts`.
 */
import { contractFixture } from "./contract-fixture";

/** Deep-copies a fixture value as a mutable JSON tree. */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Replaces every Thai marker with the plain fixture text it holds. */
function plainThai(value: unknown): unknown {
  if (typeof value === "string") {
    const match = /^\[TH: (.*)\]$/s.exec(value);
    return match ? match[1] : value;
  }
  if (Array.isArray(value)) {
    return value.map(plainThai);
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, plainThai(child)]),
    );
  }
  return value;
}

/** A lesson with markers in its `th` fields, for the release and demo rows. */
export const markerLessonFixture = clone(contractFixture);

/** A lesson whose Thai fields hold plain fixture text, ready for release. */
export const readyLessonFixture = plainThai(
  clone(contractFixture),
) as typeof contractFixture;

/** An older lesson copy: the first step has neither `visual` nor `do`. */
export const oldStyleLessonFixture = (() => {
  const copy = clone(readyLessonFixture) as unknown as Record<string, unknown>;
  const lesson = copy.lesson as Record<string, unknown>;
  const steps = lesson.steps as Record<string, unknown>[];
  delete steps[0].visual;
  delete steps[0].do;
  return copy;
})();

/** A file body that is not JSON, for the invalid_json row. */
export const INVALID_JSON_FIXTURE = "FIXTURE-this file is not JSON {";
