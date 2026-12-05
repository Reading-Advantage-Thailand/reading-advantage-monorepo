/**
 * P5.3 Red correction (Review A F6): chapter_trackings.status holds a
 * real QuizStatus label, and Status-only labels fail closed.
 *
 * The production schema excludes IN_PROGRESS from this column. The old
 * Red fixture wrongly used IN_PROGRESS; the fixture now uses COMPLETED.
 * A Status-only label (NOT_STARTED, IN_PROGRESS) must fail closed, while
 * every real QuizStatus label maps.
 */
import { describe, expect, it } from "vitest";
import {
  expectTable,
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

const QUIZ_STATUS_LABELS = [
  "READ",
  "COMPLETED",
  "COMPLETED_MCQ",
  "COMPLETED_SAQ",
  "COMPLETED_LAQ",
];

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function setupCtx(api: TransformApi): TransformContext {
  return api.createTransformContext({ hashPassword: fakeHashPassword });
}

describe("P5.3 F6 chapter tracking status", () => {
  it("RED: Status-only labels fail closed on chapter_trackings", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const table = expectTable(api, "chapter_trackings");
    for (const status of ["NOT_STARTED", "IN_PROGRESS"]) {
      await expect(
        table.mapRow(F.chapterTrackingRow({ status }), ctx),
      ).rejects.toThrow();
    }
  });

  it("RED: every real QuizStatus label maps", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    expect(QUIZ_STATUS_LABELS.length).toBe(5);
    for (const status of QUIZ_STATUS_LABELS) {
      const out = (await expectTable(api, "chapter_trackings").mapRow(
        F.chapterTrackingRow({ status }),
        ctx,
      )) as Record<string, unknown>;
      expect(out["status"]).toBe(status);
    }
  });
});
