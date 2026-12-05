/**
 * P5.3 Red correction (Review A F1): legacy text references to remapped
 * PKs must be remapped too.
 *
 * Runtime readers prove the contract: stories-question-controller reads
 * questions by the new chapter id; question-controller resolves activity
 * details (`details.articleId`, `details.questionId || targetId`) and
 * ledger ids (`xpLogs.activityId` in the activity and target ids);
 * user-controller resolves ledger ids the same way; flashcards, insights,
 * and xp history read the same mapped ids. Fixture rows below use
 * NON-UUID legacy ids, so any kept text reference fails the assertions.
 * Non-reference keys stay byte-identical.
 */
import { describe, expect, it } from "vitest";
import {
  expectTable,
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type LegacyRow,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function setupCtx(api: TransformApi): TransformContext {
  return api.createTransformContext({ hashPassword: fakeHashPassword });
}

async function mapped(
  api: TransformApi,
  legacyTable: string,
  row: LegacyRow,
  ctx: TransformContext,
): Promise<Record<string, unknown>> {
  const out: unknown = await expectTable(api, legacyTable).mapRow(row, ctx);
  expect(out !== null && typeof out === "object" ? 1 : 0).toBe(1);
  return out as Record<string, unknown>;
}

describe("P5.3 F1 chapter references", () => {
  it("RED: question chapter ids reference the mapped chapter", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const chapter = await mapped(api, "chapters", F.chapterRow(), ctx);
    for (const [legacy, row] of [
      ["MultipleChoiceQuestion", F.mcqRow({ chapter_id: F.IDS.chapter1 })],
      ["ShortAnswerQuestion", F.saqRow({ chapter_id: F.IDS.chapter1 })],
      ["LongAnswerQuestion", F.laqRow({ chapter_id: F.IDS.chapter1 })],
    ] as const) {
      const out = await mapped(api, legacy, row, ctx);
      expect(out["chapterId"]).toBe(chapter["id"]);
    }
  });
});

describe("P5.3 F1 activity and ledger references", () => {
  it("RED: activity target and typed detail ids reference mapped rows", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const article = await mapped(api, "article", F.articleRow(), ctx);
    const mcq = await mapped(
      api,
      "MultipleChoiceQuestion",
      F.mcqRow(),
      ctx,
    );
    const out = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({
        target_id: F.IDS.article1,
        details: { articleId: F.IDS.article1, questionId: F.IDS.mcq1, pages: 3, isCorrect: true },
      }),
      ctx,
    );
    expect(out["targetId"]).toBe(article["id"]);
    const details = out["details"] as Record<string, unknown>;
    expect(details["articleId"]).toBe(article["id"]);
    expect(details["questionId"]).toBe(mcq["id"]);
    expect(details["pages"]).toBe(3);
    expect(details["isCorrect"]).toBe(true);
  });

  it("RED: ledger rows reference the mapped activity row", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const activity = await mapped(api, "UserActivity", F.userActivityRow(), ctx);
    const out = await mapped(api, "XPLogs", F.xpLogRow(), ctx);
    expect(out["activityId"]).toBe(activity["id"]);
  });
});

describe("P5.3 F1 flashcard and insight references", () => {
  it("RED: flashcard story references are remapped, learner data stays", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const story = await mapped(api, "stories", F.storyRow(), ctx);
    const word = await mapped(
      api,
      "user_word_records",
      F.wordRecordRow({ story_id: F.IDS.story1 }),
      ctx,
    );
    expect(word["storyId"]).toBe(story["id"]);
    expect((word["word"] as Record<string, unknown>)["vocabulary"]).toBe(
      "classroom",
    );
    const sentence = await mapped(
      api,
      "user_sentence_records",
      F.sentenceRecordRow({ story_id: F.IDS.story1 }),
      ctx,
    );
    expect(sentence["storyId"]).toBe(story["id"]);
    expect(sentence["sentence"]).toBe("Once upon a time.");
  });

  it("RED: insight classroom and license references are remapped, the user stays", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const classroom = await mapped(api, "classrooms", F.classroomRow(), ctx);
    const license = await mapped(api, "licenses", F.licenseRow(), ctx);
    const out = await mapped(
      api,
      "ai_insights",
      F.aiInsightRow({ license_id: F.IDS.license1, user_id: F.IDS.user1 }),
      ctx,
    );
    expect(out["classroomId"]).toBe(classroom["id"]);
    expect(out["licenseId"]).toBe(license["id"]);
    expect(out["userId"]).toBe(F.IDS.user1);
  });

  it("RED: a null insight license stays null", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = await mapped(api, "ai_insights", F.aiInsightRow(), ctx);
    expect(out["licenseId"]).toBe(null);
    expect(out["classroomId"]).toBeDefined();
  });
});
