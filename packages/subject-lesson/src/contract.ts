/**
 * The shared lesson contract of Science, Math and Zhongwen.
 *
 * The Science envelope is built here. `contract-math.ts` and
 * `contract-zhongwen.ts` import this base and call `lessonOf` with their own
 * shape, count, step union and fields; they never edit this file.
 *
 * Every object uses the default `z.object` behaviour: an unknown extra field is
 * stripped and never breaks the load. No schema uses `.strict()`.
 */
import { z } from "zod";

/**
 * A bilingual text value.
 *
 * `zh` and `pinyin` are optional script fields for Zhongwen. Science and Math
 * files do not carry them. A `th` value may be a Thai marker.
 */
export const bilingual = z.object({
  en: z.string().min(1),
  th: z.string().min(1),
  zh: z.string().optional(),
  pinyin: z.string().optional(),
});

/**
 * The Thai marker form: a `th` string that starts with `[TH:` and ends with `]`.
 *
 * It means the Thai text is not yet present. The contract accepts markers. The
 * loader reports a lesson with markers as not ready only in a release build.
 */
export const thaiMarker = z.string().regex(/^\[TH:.*\]$/s);

/**
 * The fields every step of every shape carries.
 *
 * `number` has no upper bound, so Zhongwen can have 13 steps. `kind` is a plain
 * string here; each step variant narrows it with `z.literal(...)`. `objectives`
 * passes through the loader and the player unchanged.
 */
export const stepBase = z.object({
  id: z.string().min(1),
  number: z.number().int().min(1),
  kind: z.string().min(1),
  title: bilingual,
  objectives: z.array(z.string().min(1)).min(1),
});

/**
 * A picture slot of a lesson.
 */
export const picture = z.object({
  slot_id: z.string(),
  step: z.string(),
  caption: bilingual,
  forge_brief: z.string(),
});

/**
 * The release record of a lesson.
 */
export const release = z.object({ label: z.string(), knowledge_space_sha256: z.string() });

/**
 * The shared word entry fields.
 *
 * `word` stays a plain string. `word_th` is optional and holds the Thai of the
 * word itself.
 */
export const wordFields = { word: z.string().min(1), word_th: z.string().min(1).optional() };

/**
 * A "do" instruction: the action, an optional follow-up, and the text.
 */
export const doInstruction = z.object({
  action: z.enum(["circle", "tick", "match", "colour", "trace", "write", "draw", "count"]),
  then: z.string().optional(),
  text: z.string(),
});

/**
 * The answer of an inquiry step: open, a model answer, or a table.
 */
export const answer = z.union([
  z.object({ kind: z.literal("open") }),
  z.object({ kind: z.literal("model"), text: bilingual }),
  z.object({ kind: z.literal("table"), columns: z.array(bilingual), rows: z.number().int() }),
]);

/**
 * One choice option of a check question.
 */
export const option = z.object({ id: z.string(), text: bilingual });

/**
 * The visual of a step: a kind and a keyed record of values.
 */
export const visual = z.object({
  kind: z.string().min(1),
  values: z.record(z.string(), z.unknown()),
});

/** Builds one step variant: the step base, the fixed `id` and `kind`, and the fields. */
function variant<I extends string, K extends string, F extends z.ZodRawShape>(
  id: I,
  kind: K,
  fields: F,
) {
  return stepBase.extend({ id: z.literal(id), kind: z.literal(kind), ...fields });
}

/**
 * The union of the 12 Science step types, told apart by `id`.
 */
export const step = z.discriminatedUnion("id", [
  // 1 before-you-explore
  variant("before-you-explore", "english", {
    question: bilingual,
    prediction_prompt: bilingual,
    visual,
    do: doInstruction,
  }),
  // 2 key-vocabulary
  variant("key-vocabulary", "english", {
    words: z.array(
      z.object({ ...wordFields, definition: bilingual, visual, do: doInstruction }),
    ),
  }),
  // 3 read-the-article
  variant("read-the-article", "english", {
    paragraphs: z.array(
      z.object({
        number: z.number().int().min(1),
        text: bilingual,
        visual,
        do: doInstruction,
      }),
    ),
  }),
  // 4 collect-vocabulary
  variant("collect-vocabulary", "english", {
    prompt: bilingual,
    rows: z.number().int().min(1),
    visual,
    do: doInstruction,
  }),
  // 5 investigate
  variant("investigate", "inquiry", {
    materials: z.array(bilingual),
    safety: bilingual,
    procedure: z.array(bilingual),
    answer,
    visual,
    do: doInstruction,
  }),
  // 6 record-data
  variant("record-data", "inquiry", {
    mode: z.literal("table"),
    columns: z.array(bilingual),
    rows: z.number().int().min(1),
    answer,
    visual,
    do: doInstruction,
  }),
  // 7 comprehension-check
  variant("comprehension-check", "english", {
    questions: z.array(
      z.object({
        number: z.number().int().min(1),
        question: bilingual,
        options: z.array(option),
        answer_option_id: z.string().min(1),
        visual,
        do: doInstruction,
      }),
    ),
  }),
  // 8 explain
  variant("explain", "inquiry", {
    claim_frame: bilingual,
    evidence_frame: bilingual,
    reasoning_frame: bilingual,
    answer,
    visual,
    do: doInstruction,
  }),
  // 9 vocabulary-practice
  variant("vocabulary-practice", "english", {
    match: z.array(
      z.object({
        id: z.string().min(1),
        number: z.number().int().min(1),
        word: z.string().min(1),
        definition: bilingual,
        visual,
        do: doInstruction,
      }),
    ),
    definition_order: z.array(z.string().min(1)),
    fill: z.array(
      z.object({
        number: z.number().int().min(1),
        sentence: bilingual,
        answer_word: z.string().min(1),
        visual,
        do: doInstruction,
      }),
    ),
    word_bank: z.array(z.string().min(1)),
  }),
  // 10 apply
  variant("apply", "inquiry", {
    question: bilingual,
    answer,
    visual,
    do: doInstruction,
  }),
  // 11 language-questions
  variant("language-questions", "english", {
    questions: z.array(
      z.object({
        number: z.number().int().min(1),
        question: bilingual,
        model_answer: bilingual,
        visual,
        do: doInstruction,
      }),
    ),
  }),
  // 12 lesson-reflection
  variant("lesson-reflection", "english", {
    prompts: z.array(bilingual),
    visual,
    do: doInstruction,
  }),
]);

/**
 * One step of the Science shape.
 */
export type ScienceStep = z.infer<typeof step>;

/**
 * Builds one shape-specific lesson envelope.
 *
 * The factory holds the literal shape name, the step count with the order
 * check, the schema of one step, and the lesson-only and meta-only fields. The
 * steps array is fixed to `count` entries whose `number` runs 1..count in order,
 * so a wrong length and a wrong order both give an issue under `steps`.
 *
 * @param cfg The shape name, the step count, the step schema, and the extra lesson and meta fields.
 * @returns A Zod object envelope, extendable with `.extend(...)`.
 */
export function lessonOf<
  T extends z.ZodType<{ number: number }, z.ZodTypeDef, unknown>,
  S extends string,
  L extends z.ZodRawShape,
  M extends z.ZodRawShape,
>(cfg: {
  shape: S;
  count: number;
  step: T;
  lessonFields: L;
  metaFields: M;
}) {
  const steps = z
    .array(cfg.step)
    .length(cfg.count)
    .refine((ss) => ss.every((s, i) => s.number === i + 1), {
      message: "steps must run 1..count in order",
    });
  return z.object({
    version: z.number().int(),
    meta: z.object({
      book: z.string().min(1),
      lesson_number: z.number().int(),
      title: z.string().min(1),
      release_label: z.string().min(1),
      ...cfg.metaFields,
    }),
    release,
    lesson: z.object({
      lesson_shape: z.literal(cfg.shape),
      lesson_number: z.number().int(),
      lesson_title: bilingual,
      steps,
      pictures: z.array(picture),
      ...cfg.lessonFields,
    }),
  });
}

/**
 * The Science envelope: 12 steps in order, with grade and indicator in the
 * lesson and in the meta.
 */
export const scienceEnvelope = lessonOf({
  shape: "science-12",
  count: 12,
  step,
  lessonFields: { grade: z.number().int(), indicator: z.string().min(1) },
  metaFields: { grade: z.number().int(), indicator: z.string().min(1) },
});

/**
 * One Science lesson, as the envelope parses it.
 */
export type ScienceLesson = z.infer<typeof scienceEnvelope>;
