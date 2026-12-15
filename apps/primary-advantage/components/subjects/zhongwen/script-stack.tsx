"use client";

import { useState } from "react";
import { ZHONGWEN_SAMPLE, type ZhongwenSample } from "@/lib/rpg/subject-packs/zhongwen-sample";

/** The hanzi size of the reading column, in px (FR-4). */
export const HANZI_SIZE_READING_PX = 32;

/** The hanzi size of a word card, in px (FR-4). */
export const HANZI_SIZE_CARD_PX = 96;

/** The pinyin size, in px (FR-4). */
export const PINYIN_SIZE_PX = 20;

/** The smallest tap target, in px, for the pinyin toggle (WCAG 2.5.5 and the 44 px touch norm). */
const TOUCH_TARGET_PX = 44;

/** The shared cell style: equal-width cells sit side by side, and a word never splits across lines. */
const CELL_STYLE = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  flex: "0 0 48px",
  width: "48px",
  minWidth: "48px",
} as const;

/**
 * Renders the Zhongwen script stack: pinyin above, hanzi in the middle and the Thai gloss slot
 * below each syllable. The pinyin toggle hides the pinyin layer with `visibility` and never moves
 * the hanzi. Each hanzi is a button, so the keyboard selects a syllable too. A tap on a hanzi selects that syllable and shows its pinyin and gloss in place; the
 * tap plays no audio.
 * @param props.sample The sample sentence. Defaults to the committed fixture.
 * @returns The script stack.
 */
export function ScriptStack({ sample = ZHONGWEN_SAMPLE }: { sample?: ZhongwenSample }) {
  const [pinyinVisible, setPinyinVisible] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <div data-testid="script-stack" className="subject-script flex flex-col gap-2">
      <button
        type="button"
        data-testid="pinyin-toggle"
        aria-pressed={pinyinVisible ? "true" : "false"}
        onClick={() => setPinyinVisible((visible) => !visible)}
        className="self-start text-sm"
        style={{ minHeight: `${TOUCH_TARGET_PX}px`, minWidth: `${TOUCH_TARGET_PX}px` }}
      >
        Pinyin
      </button>
      <div className="flex flex-wrap gap-2">
        {sample.syllables.map((syllable, index) => {
          const isSelected = selected === index;
          const showPinyin = pinyinVisible || isSelected;
          return (
            <div key={`${syllable.hanzi}-${index}`} data-testid="syllable" data-selected={isSelected ? "true" : undefined} style={CELL_STYLE}>
              <div data-layer="pinyin" style={{ fontSize: `${PINYIN_SIZE_PX}px`, visibility: showPinyin ? "visible" : "hidden" }}>
                {syllable.pinyin}
              </div>
              <button
                type="button"
                data-layer="hanzi"
                style={{ fontSize: `${HANZI_SIZE_READING_PX}px`, cursor: "pointer", fontFamily: "inherit", color: "inherit", background: "none", border: 0, padding: 0 }}
                onClick={() => setSelected(index)}
              >
                {syllable.hanzi}
              </button>
              <div data-layer="gloss" style={{ visibility: isSelected ? "visible" : "hidden" }}>
                {syllable.gloss}
              </div>
            </div>
          );
        })}
      </div>
      <div data-testid="sentence-gloss">{sample.gloss}</div>
    </div>
  );
}
