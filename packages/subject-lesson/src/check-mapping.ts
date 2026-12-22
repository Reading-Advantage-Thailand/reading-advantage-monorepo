/**
 * Maps the check steps of Science and Math to one shared form.
 *
 * Science `comprehension-check` uses `questions[]` with `number` and
 * `question`. Math `check` uses `items[]` with `id` and `prompt`. Both carry
 * `options[]{id,text}`, `answer_option_id`, `visual` and `do`. The shared player
 * reads either form. This file is the only place of the mapping.
 */

/**
 * A bilingual text value of a check step.
 */
export type CheckText = { en: string; th: string; zh?: string; pinyin?: string };

/**
 * One choice option of a check step.
 */
export type CheckOption = { id: string; text: CheckText };

/**
 * The shared form of one check question.
 *
 * `number` is the Science step number, or null for a Math item. `id` is
 * `"q" + number` for Science and the item id for Math.
 */
export type SharedCheck = {
  id: string;
  number: number | null;
  question: CheckText;
  options: CheckOption[];
  answer_option_id: string;
};

/**
 * The Science form of a check step: `questions[]`.
 */
export type ScienceCheckSource = {
  questions: Array<{
    number: number;
    question: CheckText;
    options: CheckOption[];
    answer_option_id: string;
  }>;
};

/**
 * The Math form of a check step: `items[]`.
 */
export type MathCheckSource = {
  items: Array<{
    id: string;
    prompt: CheckText;
    options: CheckOption[];
    answer_option_id: string;
  }>;
};

/**
 * A check step of either subject.
 */
export type CheckSource = ScienceCheckSource | MathCheckSource;

/**
 * Maps a Science or Math check step to the shared form.
 *
 * @param step A check step with `questions[]` (Science) or `items[]` (Math).
 * @returns One shared check per question, in file order.
 */
export function toSharedChecks(step: CheckSource): SharedCheck[] {
  if ("questions" in step) {
    return step.questions.map((question) => ({
      id: `q${question.number}`,
      number: question.number,
      question: question.question,
      options: question.options,
      answer_option_id: question.answer_option_id,
    }));
  }
  return step.items.map((item) => ({
    id: item.id,
    number: null,
    question: item.prompt,
    options: item.options,
    answer_option_id: item.answer_option_id,
  }));
}
