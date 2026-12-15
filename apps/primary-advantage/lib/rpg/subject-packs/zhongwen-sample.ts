/*
 * The Zhongwen sample sentence for the script stack and the word cards (track subject_skin_packs_20261215).
 *
 * This is unreviewed fixture text. A Chinese speaker has not checked the sentence, the pinyin or
 * the tone marks. The review starts on 2027-02-01 and is not a gate of this card.
 *
 * Source: zhongwen-yct1-2-knowledge-space.json (handoff zhongwen-b1 snapshot), the `skill` nodes
 * for the words 我, 喜欢, 吃 and 米饭, each with its `word` and its `pinyinTone`. No probe
 * sentence file exists. The sentence reads "I like to eat rice".
 *
 * Every gloss is a `[TH: ...]` slot. The file holds no Thai character.
 */

/** One syllable of the sample sentence. */
export type SampleSyllable = {
  hanzi: string;
  pinyin: string;
  tone: 1 | 2 | 3 | 4 | "neutral";
  gloss: string;
};

/** The sample sentence: its syllables and the gloss of the whole sentence. */
export type ZhongwenSample = { syllables: SampleSyllable[]; gloss: string };

/** The one sample sentence: 我喜欢吃米饭. */
export const ZHONGWEN_SAMPLE: ZhongwenSample = {
  syllables: [
    { hanzi: "我", pinyin: "wǒ", tone: 3, gloss: "[TH: gloss of the word 我]" },
    { hanzi: "喜", pinyin: "xǐ", tone: 3, gloss: "[TH: gloss of the word 喜欢]" },
    { hanzi: "欢", pinyin: "huan", tone: "neutral", gloss: "[TH: gloss of the word 喜欢]" },
    { hanzi: "吃", pinyin: "chī", tone: 1, gloss: "[TH: gloss of the word 吃]" },
    { hanzi: "米", pinyin: "mǐ", tone: 3, gloss: "[TH: gloss of the word 米饭]" },
    { hanzi: "饭", pinyin: "fàn", tone: 4, gloss: "[TH: gloss of the word 米饭]" },
  ],
  gloss: "[TH: gloss of the sentence 我喜欢吃米饭]",
};
