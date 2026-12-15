/** The five Mandarin tones in table order: the four marked tones and the neutral tone. */
export const TONE_NUMBERS = [1, 2, 3, 4, "neutral"] as const;

/** One Mandarin tone. */
export type Tone = (typeof TONE_NUMBERS)[number];

/** The tone colour table (spec FR-5). The colour never carries a tone alone: the tone mark always shows. */
export const TONE_COLORS: Readonly<Record<Tone, string>> = {
  1: "#1d4ed8",
  2: "#92400e",
  3: "#115e59",
  4: "#86198f",
  neutral: "#4b5563",
};
