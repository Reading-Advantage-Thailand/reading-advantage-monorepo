import { describe, expect, it } from "vitest";

import { contractFixture } from "./fixtures/contract-fixture";

/**
 * The keys that hold human text. Ids, kinds, actions and enum values are not in
 * this list, so a step id such as `before-you-explore` and a visual kind such as
 * `word-card` are never read as text.
 */
const TEXT_KEYS = new Set([
  // bilingual and single-line text
  "en",
  "th",
  "zh",
  "pinyin",
  "text",
  "title",
  "word",
  "word_th",
  "definition",
  "sentence",
  "answer_word",
  "prompt",
  "question",
  "model_answer",
  "prediction_prompt",
  "claim_frame",
  "evidence_frame",
  "reasoning_frame",
  "safety",
  "forge_brief",
  "then",
  "name_cell",
  "caption",
  "headwords",
  // arrays of human text
  "objectives",
  "materials",
  "procedure",
  "prompts",
  "word_bank",
  "definition_order",
  "labels",
]);

/** The marker form a `th` fixture value may take instead of the plain prefix. */
const FIXTURE_MARKER = /^\[TH: FIXTURE-.*\]$/;

type TextField = { path: string; key: string; value: string };

/** Collects every string that sits under a key of `TEXT_KEYS`. */
function collect(value: unknown, key: string | null, path: string, out: TextField[]): void {
  if (typeof value === "string") {
    if (key !== null && TEXT_KEYS.has(key)) out.push({ path, key, value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collect(item, key, `${path}[${index}]`, out));
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [childKey, childValue] of Object.entries(value)) {
      collect(childValue, childKey, path ? `${path}.${childKey}` : childKey, out);
    }
  }
}

/** Collects the text fields of one value, rooted at `root`. */
function fieldsOf(value: unknown, root: string): TextField[] {
  const out: TextField[] = [];
  collect(value, root, root, out);
  return out;
}

/** The paths of the text fields that hold no `FIXTURE-` prefix. */
function unprefixed(fields: TextField[]): string[] {
  return fields
    .filter(
      (field) =>
        !field.value.startsWith("FIXTURE-") &&
        !(field.key === "th" && FIXTURE_MARKER.test(field.value)),
    )
    .map((field) => field.path);
}

/** Every fixture module of `src/__tests__/fixtures/`. */
const fixtureModules = import.meta.glob<Record<string, unknown>>("./fixtures/*.ts", {
  eager: true,
});

/** The text fields of every export of every fixture module. */
function allFixtureFields(): TextField[] {
  const out: TextField[] = [];
  for (const module of Object.values(fixtureModules)) {
    for (const [name, value] of Object.entries(module)) {
      out.push(...fieldsOf(value, name));
    }
  }
  return out;
}

describe("S2 fixture prefix", () => {
  it("every fixture text field has the FIXTURE- prefix", () => {
    const fields = allFixtureFields();
    const bad = unprefixed(fields);
    // A labelled count, parsed by the reader, so an empty walk cannot pass.
    console.log(`fixture text fields checked: ${fields.length}`);
    expect(fields.length).toBeGreaterThanOrEqual(60);
    expect(bad).toEqual([]);
  });

  it("the prefix rule fails for one field without the prefix", () => {
    const broken = JSON.parse(JSON.stringify(contractFixture)) as Record<string, unknown>;
    const lesson = broken.lesson as Record<string, unknown>;
    const steps = lesson.steps as Record<string, unknown>[];
    const title = steps[0].title as Record<string, unknown>;
    title.en = "lesson text without the prefix";

    const fields = fieldsOf(broken, "contractFixture");
    expect(unprefixed(fields)).toEqual(["contractFixture.lesson.steps[0].title.en"]);
  });
});
