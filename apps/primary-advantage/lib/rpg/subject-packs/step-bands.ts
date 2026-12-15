/** The four step-family band shapes. Both subject packs share them (spec FR-2). */
export const BAND_SHAPES = ["circle", "triangle", "square", "hexagon"] as const;

/** One band shape. */
export type BandShape = (typeof BAND_SHAPES)[number];
