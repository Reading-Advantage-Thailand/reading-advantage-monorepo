import type { Pack } from "./schema";

/** The ten Math item ids (spec FR-1). */
const MATH_ITEM_IDS = [
  "abacus-shield",
  "balance-scale",
  "bead-belt",
  "builders-apron",
  "carpenters-square",
  "drawing-compass",
  "folding-ruler",
  "paper-kite",
  "sand-timer",
  "tally-stick",
] as const;

/**
 * The Math pack, Tally Town. Seven base places map to seven scenes. The four wave 2 places
 * (archive, library, inn, observatory) hold a mapping and no page (D-26).
 */
export const MATH_PACK: Pack = {
  id: "math",
  title: "Tally Town",
  places: {
    "guild-hall": "market-square",
    clearing: "carpenter-yard",
    "wizard-tower": "counting-house",
    archive: "tile-works",
    library: "weigh-pier",
    inn: "clock-tower",
    observatory: "tally-hall",
  },
  items: Object.fromEntries(MATH_ITEM_IDS.map((id) => [id, `/rpg/subjects/math/items/${id}.png`])),
  bands: [
    { key: "see", name: "See", shape: "circle", fill: "#fed7aa", text: "#7c2d12", steps: [1, 2] },
    { key: "learn", name: "Learn", shape: "triangle", fill: "#dbeafe", text: "#1e3a8a", steps: [3, 4] },
    { key: "do", name: "Do", shape: "square", fill: "#ccfbf1", text: "#134e4a", steps: [5, 6, 9, 10] },
    { key: "tell", name: "Tell", shape: "hexagon", fill: "#ede9fe", text: "#4c1d95", steps: [7, 8, 11, 12] },
  ],
  progress: { kind: "bridge", total: 14 },
  tones: [],
  workSurface: "work-surface",
  labels: {
    "home.lessonReady": "[TH: lesson N is ready]",
    "home.bridge": "[TH: the bridge grows one span for each finished lesson]",
    "guide.name": "[TH: Tik, the name of the guide]",
  },
};
