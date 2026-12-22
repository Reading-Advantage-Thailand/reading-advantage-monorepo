import { readFile } from "node:fs/promises";
import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";

import { contractFixture, extendableFixture } from "./fixtures/contract-fixture";

/**
 * The contract modules are loaded inside each row with a dynamic import whose
 * specifier is a variable. A literal specifier is resolved during the
 * transform, and a missing module would then fail the whole file as one unit,
 * so no row could report its own reason.
 */
type ContractModule = typeof import("../contract");
type CheckMappingModule = typeof import("../check-mapping");

const CONTRACT_SPECIFIER = "../contract";
const CHECK_MAPPING_SPECIFIER = "../check-mapping";

/** Loads `src/contract.ts`, or fails this row with the load error. */
async function contract(): Promise<ContractModule> {
  try {
    return (await import(/* @vite-ignore */ CONTRACT_SPECIFIER)) as ContractModule;
  } catch (error) {
    throw new Error(
      `src/contract.ts did not load (the Red state has no contract): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Loads `src/check-mapping.ts`, or fails this row with the load error. */
async function checkMapping(): Promise<CheckMappingModule> {
  try {
    return (await import(/* @vite-ignore */ CHECK_MAPPING_SPECIFIER)) as CheckMappingModule;
  } catch (error) {
    throw new Error(
      `src/check-mapping.ts did not load (the Red state has no mapping): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Deep-copies a fixture as a mutable record tree, for a structural mutation. */
function mutable(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

/** Reads the steps of a mutable fixture copy. */
function stepsOf(fixture: Record<string, unknown>): Record<string, unknown>[] {
  const lesson = fixture.lesson as Record<string, unknown>;
  return lesson.steps as Record<string, unknown>[];
}

/** Reads issue paths as `lesson.steps.0.visual` style strings. */
function pathsOf(error: z.ZodError): string[] {
  return error.issues.map((issue) =>
    issue.path.length ? issue.path.map(String).join(".") : "root",
  );
}

/** True when an issue path names the `steps` array of the lesson. */
function namesSteps(paths: string[]): boolean {
  return paths.some((path) => path.split(".").includes("steps"));
}

/** The step schema of the second shape. Its `number` max covers step 14, so a
 * 14-step lesson fails on the count alone and never on the step type. */
const miniStep = z.object({
  id: z.string(),
  number: z.number().int().min(1).max(14),
  prompt: z.string().min(1),
});

/** The spec config of the second shape: `shape`, `count`, `step`, `lessonFields`,
 * `metaFields`. `step` is the schema of one step, not an array. */
const miniConfig = {
  shape: "mini-13",
  count: 13,
  step: miniStep,
  lessonFields: { grade_band: z.string(), headwords: z.array(z.string()) },
  metaFields: { grade_band: z.string() },
};

/** The private lesson path of a local run; empty when the variable is absent. */
const realLessonPath = process.env.REAL_LESSON_PATH ?? "";

describe("S2 lesson contract", () => {
  it("accepts the science-12 shape with steps 1 to 12 in order", async () => {
    const { scienceEnvelope } = await contract();
    const result = scienceEnvelope.safeParse(contractFixture);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.lesson.steps).toHaveLength(12);
    // The optional script fields of the shared bilingual type survive the parse.
    expect(result.data.lesson.lesson_title).toEqual(contractFixture.lesson.lesson_title);
    // `grade` and `indicator` come from `lessonFields` and `metaFields`. An
    // unlisted field is stripped in silence, so the parsed result must keep them.
    const parsedLesson = result.data.lesson as unknown as Record<string, unknown>;
    const parsedMeta = result.data.meta as unknown as Record<string, unknown>;
    expect(parsedLesson.grade).toBe(contractFixture.lesson.grade);
    expect(parsedLesson.indicator).toBe(contractFixture.lesson.indicator);
    expect(parsedMeta.grade).toBe(contractFixture.meta.grade);
    expect(parsedMeta.indicator).toBe(contractFixture.meta.indicator);
  });

  it("rejects a wrong step order", async () => {
    const { scienceEnvelope } = await contract();
    const swapped = mutable(contractFixture);
    const steps = stepsOf(swapped);
    [steps[0], steps[1]] = [steps[1], steps[0]];
    const result = scienceEnvelope.safeParse(swapped);
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(namesSteps(pathsOf(result.error))).toBe(true);
  });

  it("accepts a Thai marker in a th field", async () => {
    const { scienceEnvelope } = await contract();
    const marked = mutable(contractFixture);
    const title = stepsOf(marked)[0].title as Record<string, unknown>;
    title.th = "[TH: FIXTURE-marker only]";
    expect(scienceEnvelope.safeParse(marked).success).toBe(true);
  });

  it("keeps the objectives of every step unchanged", async () => {
    const { scienceEnvelope } = await contract();
    const result = scienceEnvelope.safeParse(contractFixture);
    expect(result.success).toBe(true);
    if (!result.success) return;
    result.data.lesson.steps.forEach((step, index) => {
      expect(step.objectives).toEqual(contractFixture.lesson.steps[index].objectives);
    });
  });

  it("rejects the older lesson copy naming the missing field", async () => {
    const { scienceEnvelope } = await contract();
    const older = mutable(contractFixture);
    const first = stepsOf(older)[0];
    delete first.visual;
    delete first.do;
    const result = scienceEnvelope.safeParse(older);
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(pathsOf(result.error).some((path) => path.endsWith("steps.0.visual"))).toBe(true);
  });

  it("loads a lesson with unknown extra fields", async () => {
    const { scienceEnvelope } = await contract();
    const withExtras = mutable(contractFixture);
    withExtras.extra_root = "FIXTURE-extra root";
    const lesson = withExtras.lesson as Record<string, unknown>;
    lesson.extra_lesson = "FIXTURE-extra lesson";
    const words = stepsOf(withExtras)[1].words as Record<string, unknown>[];
    words[0].extra_word = "FIXTURE-extra word";
    const result = scienceEnvelope.safeParse(withExtras);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect("extra_root" in result.data).toBe(false);
    expect("extra_lesson" in result.data.lesson).toBe(false);
    const parsedWords = result.data.lesson.steps[1] as unknown as { words: unknown[] };
    const firstWord = parsedWords.words[0] as Record<string, unknown>;
    expect("extra_word" in firstWord).toBe(false);
  });

  it("accepts word_th as an optional field on a vocabulary word", async () => {
    const { scienceEnvelope } = await contract();

    const withWordTh = mutable(contractFixture);
    const added = stepsOf(withWordTh)[1].words as Record<string, unknown>[];
    added[1].word_th = "FIXTURE-word two th";
    expect(scienceEnvelope.safeParse(withWordTh).success).toBe(true);

    const withoutWordTh = mutable(contractFixture);
    const removed = stepsOf(withoutWordTh)[1].words as Record<string, unknown>[];
    delete removed[0].word_th;
    expect(scienceEnvelope.safeParse(withoutWordTh).success).toBe(true);
  });

  it("narrows kind per step variant", async () => {
    const { scienceEnvelope } = await contract();
    const wrongKind = mutable(contractFixture);
    stepsOf(wrongKind)[0].kind = "inquiry";
    const result = scienceEnvelope.safeParse(wrongKind);
    expect(result.success).toBe(false);
    if (result.success) return;
    // The failure sits on the steps, because row 1 proves the untouched fixture
    // parses. A free `kind` string would accept this copy.
    expect(namesSteps(pathsOf(result.error))).toBe(true);
  });

  it("rejects a lesson_shape of another subject", async () => {
    const { scienceEnvelope } = await contract();
    const foreign = mutable(contractFixture);
    (foreign.lesson as Record<string, unknown>).lesson_shape = "math-12";
    const result = scienceEnvelope.safeParse(foreign);
    expect(result.success).toBe(false);
    if (result.success) return;
    // The failure sits on the lesson, because row 1 proves the untouched fixture
    // parses. An unlocked `lesson_shape` string would accept this copy.
    expect(pathsOf(result.error).some((path) => path.startsWith("lesson"))).toBe(true);
  });

  it("the envelope stays extendable for contract-math", async () => {
    const { scienceEnvelope, lessonOf } = await contract();
    expect(typeof scienceEnvelope.extend).toBe("function");
    expect(typeof lessonOf).toBe("function");

    // Type-level probe, never called: a step schema without `number` must not
    // satisfy the `lessonOf` constraint. An unused `@ts-expect-error` fails
    // `tsc`, so this one line also proves that the constraint exists.
    function probeLessonOfConstraint() {
      // @ts-expect-error — the step schema of `lessonOf` must carry `number`.
      return lessonOf({ shape: "probe", count: 1, step: z.object({ id: z.string() }), lessonFields: {}, metaFields: {} });
    }
    expect(typeof probeLessonOfConstraint).toBe("function");

    // A second shape built only with the spec config of `lessonOf`: 13 steps,
    // two lesson fields and one meta field the science shape does not have, and
    // a root field added with `.extend`. Math and Zhongwen need no edit of
    // `contract.ts` for this.
    const miniEnvelope = lessonOf(miniConfig);
    expect(typeof miniEnvelope.extend).toBe("function");

    const withApproval = miniEnvelope.extend({
      approval: z.object({ by: z.string() }),
    });
    const approved = { ...extendableFixture, approval: { by: "FIXTURE-approver" } };
    const accepted = withApproval.safeParse(approved);
    expect(accepted.success).toBe(true);
    if (accepted.success) {
      // An unlisted field is stripped in silence, so these three assertions are
      // what prove that `lessonFields` and `metaFields` were applied.
      const miniLesson = accepted.data.lesson as unknown as Record<string, unknown>;
      const miniMeta = accepted.data.meta as unknown as Record<string, unknown>;
      expect(miniLesson.grade_band).toBe("FIXTURE-grade band");
      expect(miniLesson.headwords).toEqual(["FIXTURE-headword one", "FIXTURE-headword two"]);
      expect(miniMeta.grade_band).toBe("FIXTURE-grade band");
    }

    // Without `metaFields` the missing meta field would be accepted in silence.
    const noMetaBand = mutable(approved);
    delete (noMetaBand.meta as Record<string, unknown>).grade_band;
    expect(withApproval.safeParse(noMetaBand).success).toBe(false);

    const swapped = mutable(approved);
    const steps = stepsOf(swapped);
    [steps[0], steps[1]] = [steps[1], steps[0]];
    expect(withApproval.safeParse(swapped).success).toBe(false);
  });

  it("rejects a lesson with a missing or an extra step", async () => {
    const { scienceEnvelope, lessonOf } = await contract();

    // The science lesson of 11 steps.
    const shortScience = mutable(contractFixture);
    stepsOf(shortScience).pop();
    const shortScienceResult = scienceEnvelope.safeParse(shortScience);
    expect(shortScienceResult.success).toBe(false);
    if (!shortScienceResult.success) {
      expect(namesSteps(pathsOf(shortScienceResult.error))).toBe(true);
    }

    // The mini lesson of 12 and of 14 steps. `count` alone rejects both.
    const miniEnvelope = lessonOf(miniConfig);

    const shortMini = mutable(extendableFixture);
    stepsOf(shortMini).pop();
    const shortMiniResult = miniEnvelope.safeParse(shortMini);
    expect(shortMiniResult.success).toBe(false);
    if (!shortMiniResult.success) {
      expect(namesSteps(pathsOf(shortMiniResult.error))).toBe(true);
    }

    const longMini = mutable(extendableFixture);
    stepsOf(longMini).push({
      id: "FIXTURE-mini-step-14",
      number: 14,
      prompt: "FIXTURE-mini prompt 14",
    });
    const longMiniResult = miniEnvelope.safeParse(longMini);
    expect(longMiniResult.success).toBe(false);
    if (!longMiniResult.success) {
      expect(namesSteps(pathsOf(longMiniResult.error))).toBe(true);
    }
  });

  it("type level: z.infer keeps the typed step union of the envelope", async () => {
    const { scienceEnvelope } = await contract();
    expect(typeof scienceEnvelope.safeParse).toBe("function");

    // Checked by `tsc` in `pnpm --filter @reading-advantage/subject-lesson run
    // check-types`; `expectTypeOf` does nothing at runtime.
    type ScienceStep = z.infer<ContractModule["scienceEnvelope"]>["lesson"]["steps"][number];
    // Every step schema carries `number`, which is the generic constraint of
    // `lessonOf`.
    expectTypeOf<ScienceStep>().toExtend<{ number: number }>();
    // The element type is a union, so `kind` narrows it. One wide object type
    // with `kind: "english" | "inquiry"` would narrow to `never` and fail here.
    expectTypeOf<Extract<ScienceStep, { kind: "inquiry" }>>().not.toBeNever();
    expectTypeOf<Extract<ScienceStep, { kind: "english" }>>().not.toBeNever();
  });

  it.skipIf(realLessonPath === "")(
    "local only: REAL_LESSON_PATH gives a verdict of paths and codes; not run when absent",
    async () => {
      const { scienceEnvelope } = await contract();
      const raw = await readFile(realLessonPath, "utf8");
      const parsed: unknown = JSON.parse(raw);
      const result = scienceEnvelope.safeParse(parsed);
      if (result.success) return;
      // Only issue paths and issue codes go into the message, never a value.
      const lines = result.error.issues.map((issue) => {
        const where = issue.path.length ? issue.path.map(String).join(".") : "root";
        return `${where} ${issue.code}`;
      });
      for (const line of lines) {
        expect(line).toMatch(/^[A-Za-z0-9_.[\]-]+ [a-z_]+$/);
      }
      throw new Error(`scienceEnvelope rejected the REAL_LESSON_PATH file:\n${lines.join("\n")}`);
    },
  );
});

describe("S2 check mapping", () => {
  it("maps the Science form and the Math form to one shared form", async () => {
    const { toSharedChecks } = await checkMapping();
    const options = [
      { id: "FIXTURE-opt-1", text: { en: "FIXTURE-option one", th: "[TH: FIXTURE-option one]" } },
      { id: "FIXTURE-opt-2", text: { en: "FIXTURE-option two", th: "[TH: FIXTURE-option two]" } },
    ];
    const question = { en: "FIXTURE-check question", th: "[TH: FIXTURE-check question]" };

    const science = toSharedChecks({
      questions: [{ number: 1, question, options, answer_option_id: "FIXTURE-opt-2" }],
    });
    const math = toSharedChecks({
      items: [
        { id: "FIXTURE-math-1", prompt: question, options, answer_option_id: "FIXTURE-opt-2" },
      ],
    });

    expect(science).toHaveLength(1);
    expect(math).toHaveLength(1);
    // One shared form: both results carry the same fields.
    expect(Object.keys(science[0])).toEqual(Object.keys(math[0]));
    expect(science[0].options).toEqual(math[0].options);
    expect(science[0].options).toEqual(options);
    expect(science[0].answer_option_id).toBe("FIXTURE-opt-2");
    expect(science[0].answer_option_id).toBe(math[0].answer_option_id);
    expect(science[0].question).toEqual(math[0].question);
    // The Science form keeps its `number`; the Math form keeps its `id`.
    expect(science[0].number).toBe(1);
    expect(math[0].number).toBeNull();
    expect(math[0].id).toBe("FIXTURE-math-1");
    expect(typeof science[0].id).toBe("string");
    expect(science[0].id.length).toBeGreaterThan(0);
  });
});
