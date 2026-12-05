/**
 * P5.3 Red correction (Review A r3 F1c): ambiguous references inside
 * JSON-string details must propagate, not be swallowed.
 *
 * remapDetails remaps string details through a JSON parse so they match
 * the object path, but the catch-all also swallows the ambiguous-reference
 * error (tables.ts remapDetails). An ambiguous typed id inside a JSON
 * string must throw exactly like the object form; unparseable strings
 * stay as they are.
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

describe("P5.3 F1c string details", () => {
  it("RED: an ambiguous reference in a JSON string propagates", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapped(
      api,
      "MultipleChoiceQuestion",
      F.mcqRow({ id: "dup-str-q", question: "Dup?" }),
      ctx,
    );
    await mapped(
      api,
      "ShortAnswerQuestion",
      F.saqRow({ id: "dup-str-q", question: "Dup too?" }),
      ctx,
    );
    await expect(
      expectTable(api, "UserActivity").mapRow(
        F.userActivityRow({
          details: JSON.stringify({ questionId: "dup-str-q", pages: 1 }),
        }),
        ctx,
      ),
    ).rejects.toThrow();
  });

  it("RED: an ambiguous reference in an object throws", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await mapped(
      api,
      "MultipleChoiceQuestion",
      F.mcqRow({ id: "dup-obj-q", question: "Dup?" }),
      ctx,
    );
    await mapped(
      api,
      "ShortAnswerQuestion",
      F.saqRow({ id: "dup-obj-q", question: "Dup too?" }),
      ctx,
    );
    await expect(
      expectTable(api, "UserActivity").mapRow(
        F.userActivityRow({
          details: { questionId: "dup-obj-q", pages: 1 },
        }),
        ctx,
      ),
    ).rejects.toThrow();
  });

  it("RED: string details get the same remap as object details", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const article = await mapped(api, "article", F.articleRow(), ctx);
    const fromString = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({
        id: "activity-string-1",
        details: JSON.stringify({ articleId: F.IDS.article1, pages: 2 }),
      }),
      ctx,
    );
    expect(typeof fromString["details"]).toBe("string");
    expect(
      (JSON.parse(fromString["details"] as string) as Record<string, unknown>)[
        "articleId"
      ],
    ).toBe(article["id"]);
  });

  it("RED: an unparseable details string stays as is", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = await mapped(
      api,
      "UserActivity",
      F.userActivityRow({ details: "not-json{{{", target_id: F.IDS.article1 }),
      ctx,
    );
    expect(out["details"]).toBe("not-json{{{");
  });
});
