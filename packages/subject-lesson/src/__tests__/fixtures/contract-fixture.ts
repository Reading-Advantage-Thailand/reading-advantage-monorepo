/**
 * Fixtures for the S2 lesson contract.
 *
 * Every text value carries the fixed prefix `FIXTURE-`. A `th` value is either
 * plain fixture text or the marker form `[TH: FIXTURE-...]`. No text of the real
 * lesson file appears in this file. The prefix rule is checked by
 * `../fixture-prefix.test.ts`.
 */

/** Builds a bilingual pair of made-up strings. */
const bi = (en: string, th: string) => ({ en, th });

/** Builds a Thai marker that holds made-up text. */
const marker = (text: string) => `[TH: FIXTURE-${text}]`;

/**
 * The science-12 lesson shape: 12 steps in order, one of each step type.
 * The plan and the spec describe the same shape, so this file is the input of
 * every contract row.
 */
export const contractFixture = {
  version: 1,
  meta: {
    book: "FIXTURE-book",
    lesson_number: 1,
    title: "FIXTURE-meta title",
    grade: 3,
    release_label: "FIXTURE-release-r01",
    indicator: "FIXTURE-indicator-1",
  },
  release: {
    label: "FIXTURE-release-r01",
    knowledge_space_sha256: "FIXTURE-sha-0000",
  },
  lesson: {
    lesson_shape: "science-12",
    lesson_number: 1,
    // `zh` and `pinyin` are the optional script fields of the shared bilingual
    // type. The real file carries neither, so the local-only row proves they are
    // optional and this fixture proves they survive the parse.
    lesson_title: {
      en: "FIXTURE-lesson title",
      th: marker("lesson title"),
      zh: "FIXTURE-lesson title zh",
      pinyin: "FIXTURE-lesson title pinyin",
    },
    grade: 3,
    indicator: "FIXTURE-indicator-1",
    steps: [
      // 1 before-you-explore
      {
        id: "before-you-explore",
        number: 1,
        kind: "english",
        title: bi("FIXTURE-step one title", marker("step one title")),
        objectives: ["FIXTURE-objective one"],
        question: bi("FIXTURE-question", marker("question")),
        prediction_prompt: bi("FIXTURE-prediction prompt", marker("prediction prompt")),
        visual: {
          kind: "picture-choice",
          values: { photo: true, choices: 3, picture_slot: "FIXTURE-pic-1" },
        },
        do: { action: "circle", then: "FIXTURE-then circle", text: "FIXTURE-do text" },
      },
      // 2 key-vocabulary
      {
        id: "key-vocabulary",
        number: 2,
        kind: "english",
        title: bi("FIXTURE-step two title", marker("step two title")),
        objectives: ["FIXTURE-objective two"],
        words: [
          {
            word: "FIXTURE-word one",
            word_th: "FIXTURE-word one th",
            definition: bi("FIXTURE-definition one", marker("definition one")),
            visual: { kind: "word-card", values: {} },
            do: { action: "write", text: "FIXTURE-do text" },
          },
          {
            word: "FIXTURE-word two",
            definition: bi("FIXTURE-definition two", marker("definition two")),
            visual: { kind: "word-card", values: {} },
            do: { action: "write", text: "FIXTURE-do text" },
          },
        ],
      },
      // 3 read-the-article
      {
        id: "read-the-article",
        number: 3,
        kind: "english",
        title: bi("FIXTURE-step three title", marker("step three title")),
        objectives: ["FIXTURE-objective three"],
        paragraphs: [
          {
            number: 1,
            text: bi("FIXTURE-paragraph one", marker("paragraph one")),
            visual: {
              kind: "diagram",
              values: {
                labels: ["FIXTURE-label a", "FIXTURE-label b"],
                paragraph: 1,
                picture_slot: "FIXTURE-pic-3",
              },
            },
            do: { action: "circle", text: "FIXTURE-do text" },
          },
          {
            number: 2,
            text: bi("FIXTURE-paragraph two", marker("paragraph two")),
            visual: { kind: "word-card", values: {} },
            do: { action: "count", text: "FIXTURE-do text" },
          },
        ],
      },
      // 4 collect-vocabulary
      {
        id: "collect-vocabulary",
        number: 4,
        kind: "english",
        title: bi("FIXTURE-step four title", marker("step four title")),
        objectives: ["FIXTURE-objective four"],
        prompt: bi("FIXTURE-collect prompt", marker("collect prompt")),
        rows: 4,
        visual: { kind: "word-lines", values: { rows: 4 } },
        do: { action: "write", text: "FIXTURE-do text" },
      },
      // 5 investigate
      {
        id: "investigate",
        number: 5,
        kind: "inquiry",
        title: bi("FIXTURE-step five title", marker("step five title")),
        objectives: ["FIXTURE-objective five a", "FIXTURE-objective five b"],
        materials: [
          bi("FIXTURE-material one", marker("material one")),
          bi("FIXTURE-material two", marker("material two")),
        ],
        safety: bi("FIXTURE-safety line", marker("safety line")),
        procedure: [
          bi("FIXTURE-procedure one", marker("procedure one")),
          bi("FIXTURE-procedure two", marker("procedure two")),
        ],
        answer: { kind: "open" },
        visual: {
          kind: "investigate-strip",
          values: {
            boxes: 2,
            materials: 2,
            safety: true,
            picture_slot: "FIXTURE-pic-5",
          },
        },
        do: { action: "match", text: "FIXTURE-do text" },
      },
      // 6 record-data
      {
        id: "record-data",
        number: 6,
        kind: "inquiry",
        title: bi("FIXTURE-step six title", marker("step six title")),
        objectives: ["FIXTURE-objective six a", "FIXTURE-objective six b"],
        mode: "table",
        columns: [
          bi("FIXTURE-column one", marker("column one")),
          bi("FIXTURE-column two", marker("column two")),
          bi("FIXTURE-column three", marker("column three")),
        ],
        rows: 6,
        answer: { kind: "open" },
        visual: {
          kind: "table",
          values: { columns: 3, name_cell: "FIXTURE-name cell", rows: 6 },
        },
        do: { action: "tick", text: "FIXTURE-do text" },
      },
      // 7 comprehension-check
      {
        id: "comprehension-check",
        number: 7,
        kind: "english",
        title: bi("FIXTURE-step seven title", marker("step seven title")),
        objectives: ["FIXTURE-objective seven"],
        questions: [
          {
            number: 1,
            question: bi("FIXTURE-check question one", marker("check question one")),
            options: [
              { id: "FIXTURE-opt-1", text: bi("FIXTURE-option one", marker("option one")) },
              { id: "FIXTURE-opt-2", text: bi("FIXTURE-option two", marker("option two")) },
              { id: "FIXTURE-opt-3", text: bi("FIXTURE-option three", marker("option three")) },
            ],
            answer_option_id: "FIXTURE-opt-2",
            visual: { kind: "choice-row", values: { options: 3, pictures: 3 } },
            do: { action: "circle", text: "FIXTURE-do text" },
          },
          {
            number: 2,
            question: bi("FIXTURE-check question two", marker("check question two")),
            options: [
              { id: "FIXTURE-opt-4", text: bi("FIXTURE-option four", marker("option four")) },
              { id: "FIXTURE-opt-5", text: bi("FIXTURE-option five", marker("option five")) },
            ],
            answer_option_id: "FIXTURE-opt-4",
            visual: { kind: "choice-row", values: { options: 2, pictures: 2 } },
            do: { action: "tick", text: "FIXTURE-do text" },
          },
        ],
      },
      // 8 explain
      {
        id: "explain",
        number: 8,
        kind: "inquiry",
        title: bi("FIXTURE-step eight title", marker("step eight title")),
        objectives: ["FIXTURE-objective eight a", "FIXTURE-objective eight b"],
        claim_frame: bi("FIXTURE-claim frame", marker("claim frame")),
        evidence_frame: bi("FIXTURE-evidence frame", marker("evidence frame")),
        reasoning_frame: bi("FIXTURE-reasoning frame", marker("reasoning frame")),
        answer: {
          kind: "model",
          text: bi("FIXTURE-model answer", marker("model answer")),
        },
        visual: {
          kind: "diagram",
          values: {
            labels: ["FIXTURE-evidence label"],
            paragraph: 2,
            picture_slot: "FIXTURE-pic-8",
          },
        },
        do: { action: "write", text: "FIXTURE-do text" },
      },
      // 9 vocabulary-practice
      {
        id: "vocabulary-practice",
        number: 9,
        kind: "english",
        title: bi("FIXTURE-step nine title", marker("step nine title")),
        objectives: ["FIXTURE-objective nine"],
        match: [
          {
            id: "FIXTURE-match-1",
            number: 1,
            word: "FIXTURE-match word one",
            definition: bi("FIXTURE-match definition one", marker("match definition one")),
            visual: { kind: "match-card", values: { number: 1 } },
            do: { action: "match", text: "FIXTURE-do text" },
          },
          {
            id: "FIXTURE-match-2",
            number: 2,
            word: "FIXTURE-match word two",
            definition: bi("FIXTURE-match definition two", marker("match definition two")),
            visual: { kind: "match-card", values: { number: 2 } },
            do: { action: "match", text: "FIXTURE-do text" },
          },
        ],
        definition_order: ["FIXTURE-definition one", "FIXTURE-definition two"],
        fill: [
          {
            number: 1,
            sentence: bi("FIXTURE-fill sentence one", marker("fill sentence one")),
            answer_word: "FIXTURE-answer word one",
            visual: { kind: "fill-line", values: { bank: true, number: 2 } },
            do: { action: "write", text: "FIXTURE-do text" },
          },
          {
            number: 2,
            sentence: bi("FIXTURE-fill sentence two", marker("fill sentence two")),
            answer_word: "FIXTURE-answer word two",
            visual: { kind: "fill-line", values: { bank: true, number: 2 } },
            do: { action: "write", text: "FIXTURE-do text" },
          },
        ],
        word_bank: ["FIXTURE-bank word one", "FIXTURE-bank word two"],
      },
      // 10 apply
      {
        id: "apply",
        number: 10,
        kind: "inquiry",
        title: bi("FIXTURE-step ten title", marker("step ten title")),
        objectives: ["FIXTURE-objective ten"],
        question: bi("FIXTURE-apply question", marker("apply question")),
        answer: {
          kind: "model",
          text: bi("FIXTURE-apply model answer", marker("apply model answer")),
        },
        visual: { kind: "picture-problem", values: {} },
        do: { action: "draw", then: "FIXTURE-then draw", text: "FIXTURE-do text" },
      },
      // 11 language-questions
      {
        id: "language-questions",
        number: 11,
        kind: "english",
        title: bi("FIXTURE-step eleven title", marker("step eleven title")),
        objectives: ["FIXTURE-objective eleven"],
        questions: [
          {
            number: 1,
            question: bi("FIXTURE-language question one", marker("language question one")),
            model_answer: bi("FIXTURE-language answer one", marker("language answer one")),
            visual: {
              kind: "sentence-line",
              values: { lines: 2, picture_cue: true },
            },
            do: { action: "trace", text: "FIXTURE-do text" },
          },
          {
            number: 2,
            question: bi("FIXTURE-language question two", marker("language question two")),
            model_answer: bi("FIXTURE-language answer two", marker("language answer two")),
            visual: {
              kind: "sentence-line",
              values: { lines: 2, picture_cue: true },
            },
            do: { action: "trace", text: "FIXTURE-do text" },
          },
        ],
      },
      // 12 lesson-reflection
      {
        id: "lesson-reflection",
        number: 12,
        kind: "english",
        title: bi("FIXTURE-step twelve title", marker("step twelve title")),
        objectives: ["FIXTURE-objective twelve a", "FIXTURE-objective twelve b"],
        prompts: [
          bi("FIXTURE-reflection prompt one", marker("reflection prompt one")),
          bi("FIXTURE-reflection prompt two", marker("reflection prompt two")),
        ],
        visual: { kind: "draw-box", values: { prompts: 2 } },
        do: { action: "draw", then: "FIXTURE-then draw", text: "FIXTURE-do text" },
      },
    ],
    pictures: [
      {
        slot_id: "FIXTURE-pic-1",
        step: "before-you-explore",
        caption: bi("FIXTURE-picture caption", marker("picture caption")),
        forge_brief: "FIXTURE-forge brief",
      },
    ],
  },
};

/**
 * A second, small lesson shape for row 10. It has 13 steps, lesson fields and a
 * meta field that the science shape does not have, and it proves that `lessonOf`
 * builds an envelope that still takes `.extend`. Math and Zhongwen call
 * `lessonOf` this way and never edit `contract.ts`.
 */
export const extendableFixture = {
  version: 1,
  meta: {
    book: "FIXTURE-mini-book",
    lesson_number: 1,
    title: "FIXTURE-mini meta title",
    release_label: "FIXTURE-mini-r01",
    grade_band: "FIXTURE-grade band",
  },
  release: {
    label: "FIXTURE-mini-r01",
    knowledge_space_sha256: "FIXTURE-sha-mini",
  },
  lesson: {
    lesson_shape: "mini-13",
    lesson_number: 1,
    lesson_title: bi("FIXTURE-mini lesson title", marker("mini lesson title")),
    grade_band: "FIXTURE-grade band",
    headwords: ["FIXTURE-headword one", "FIXTURE-headword two"],
    steps: [
      { id: "FIXTURE-mini-step-1", number: 1, prompt: "FIXTURE-mini prompt 1" },
      { id: "FIXTURE-mini-step-2", number: 2, prompt: "FIXTURE-mini prompt 2" },
      { id: "FIXTURE-mini-step-3", number: 3, prompt: "FIXTURE-mini prompt 3" },
      { id: "FIXTURE-mini-step-4", number: 4, prompt: "FIXTURE-mini prompt 4" },
      { id: "FIXTURE-mini-step-5", number: 5, prompt: "FIXTURE-mini prompt 5" },
      { id: "FIXTURE-mini-step-6", number: 6, prompt: "FIXTURE-mini prompt 6" },
      { id: "FIXTURE-mini-step-7", number: 7, prompt: "FIXTURE-mini prompt 7" },
      { id: "FIXTURE-mini-step-8", number: 8, prompt: "FIXTURE-mini prompt 8" },
      { id: "FIXTURE-mini-step-9", number: 9, prompt: "FIXTURE-mini prompt 9" },
      { id: "FIXTURE-mini-step-10", number: 10, prompt: "FIXTURE-mini prompt 10" },
      { id: "FIXTURE-mini-step-11", number: 11, prompt: "FIXTURE-mini prompt 11" },
      { id: "FIXTURE-mini-step-12", number: 12, prompt: "FIXTURE-mini prompt 12" },
      { id: "FIXTURE-mini-step-13", number: 13, prompt: "FIXTURE-mini prompt 13" },
    ],
    pictures: [
      {
        slot_id: "FIXTURE-mini-pic",
        step: "FIXTURE-mini-step-1",
        caption: bi("FIXTURE-mini caption", marker("mini caption")),
        forge_brief: "FIXTURE-mini forge brief",
      },
    ],
  },
};
