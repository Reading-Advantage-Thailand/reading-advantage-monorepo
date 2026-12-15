import type { SampleSyllable } from "@/lib/rpg/subject-packs/zhongwen-sample";
import { HANZI_SIZE_CARD_PX } from "./script-stack";

/**
 * Renders one Zhongwen word card: the hanzi, the pinyin with its tone colour class, and the
 * gloss slot of one fixture syllable. Only the pinyin part takes the tone colour class. The card sits on
 * its own cream tile, so the tone colours keep their contrast on every scene backdrop.
 * @param props.syllable The syllable to show.
 * @returns The word card.
 */
export function WordCard({ syllable }: { syllable: SampleSyllable }) {
  return (
    <div data-testid="word-card" data-tone={String(syllable.tone)} className="subject-word-tile flex flex-col items-center gap-1 rounded-lg p-3">
      <div data-part="hanzi" style={{ fontSize: `${HANZI_SIZE_CARD_PX}px` }}>
        {syllable.hanzi}
      </div>
      <div data-part="pinyin" className={`subject-tone-${syllable.tone}`}>
        {syllable.pinyin}
      </div>
      <div data-part="gloss">{syllable.gloss}</div>
    </div>
  );
}
