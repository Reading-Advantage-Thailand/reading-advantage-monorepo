import type { Pack } from "./schema";
import { TONE_COLORS, TONE_NUMBERS } from "./tones";

/** The ten Zhongwen item ids (spec FR-1). The abacus shield is the same file as in the Math pack. */
const ZHONGWEN_ITEM_IDS = [
  "abacus-shield",
  "bun-basket",
  "enamel-cup",
  "festival-drum",
  "ink-stone",
  "name-seal",
  "painters-apron",
  "paper-fan",
  "teapot",
  "writing-brush",
] as const;

/**
 * The Zhongwen pack, Shophouse Lane. Seven base places map to six scenes: `shophouse-lane` fills
 * `guild-hall` and `clearing`. The three wave 2 places (archive, library, inn) hold a mapping and
 * no page (D-26).
 */
export const ZHONGWEN_PACK: Pack = {
  id: "zhongwen",
  title: "Shophouse Lane",
  places: {
    "guild-hall": "shophouse-lane",
    clearing: "shophouse-lane",
    "wizard-tower": "sign-shop",
    arena: "fresh-market",
    archive: "river-pier",
    library: "tea-house",
    inn: "breakfast-shop",
  },
  items: Object.fromEntries(ZHONGWEN_ITEM_IDS.map((id) => [id, `/rpg/subjects/zhongwen/items/${id}.png`])),
  bands: [
    { key: "meet", name: "Meet", shape: "circle", fill: "#f5d0fe", text: "#701a75", steps: [1, 2] },
    { key: "read", name: "Read", shape: "triangle", fill: "#99f6e4", text: "#134e4a", steps: [3, 5, 7] },
    { key: "do", name: "Do", shape: "square", fill: "#fde68a", text: "#78350f", steps: [4, 6, 9, 10, 11] },
    { key: "tell", name: "Tell", shape: "hexagon", fill: "#e7e5e4", text: "#1c1917", steps: [8, 12, 13] },
  ],
  progress: { kind: "painted-signs", total: 14 },
  tones: TONE_NUMBERS.map((tone) => ({ tone, color: TONE_COLORS[tone] })),
  workSurface: null,
  labels: {
    "home.lessonReady": "[TH: lesson N is ready]",
    "home.signs": "[TH: one sign of the lane is painted for each finished lesson]",
    "guide.lin": "[TH: Lin, the name of the guide]",
    "guide.mimi": "[TH: Mimi, the name of the cat]",
  },
};
