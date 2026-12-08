import readability from "text-readability-ts";

interface IReadability {
  raLevel: number;
  cefrLevel: string;
}

const levels = [
  "A1-",
  "A1",
  "A1+",
  "A2-",
  "A2",
  "A2+",
  "B1-",
  "B1",
  "B1+",
  "B2-",
  "B2",
  "B2+",
  "C1-",
  "C1",
  "C1+",
  "C2-",
  "C2",
  "C2+",
];

const baseLevels = ["A1", "A2", "B1", "B2", "C1", "C2"];

function calculateLevel(text: string, cefrLevelInput: string): IReadability {
  const textStandard = Math.max(
    1,
    Math.min(readability.textStandard(text, true) as number, levels.length)
  );
  const inputLevelNum = levels.indexOf(cefrLevelInput) + 1;

  let adjustedLevel = textStandard;

  if (inputLevelNum > textStandard) {
    adjustedLevel = inputLevelNum - 1;
  } else if (inputLevelNum < textStandard) {
    adjustedLevel = inputLevelNum + 1;
  }

  // Ensure adjusted level is within valid range
  adjustedLevel = Math.max(1, Math.min(adjustedLevel, levels.length));

  const adjustedCefrLevel = levels[adjustedLevel - 1];

  return { raLevel: adjustedLevel, cefrLevel: adjustedCefrLevel };
}

/**
 * Returns the base CEFR level of the raw readability score, without the
 * display clamping in `calculateLevel`.
 * @param text The text to evaluate.
 * @returns A1, A2, B1, B2, C1, C2, or null when the raw score is not finite.
 */
function rawCefrBaseLevel(text: string): string | null {
  const raw = readability.textStandard(text, true) as number;
  if (!Number.isFinite(raw)) return null;
  const ordinal = Math.max(1, Math.min(raw, levels.length));
  const baseIndex = Math.floor((ordinal - 1) / 3);
  return baseLevels[baseIndex] ?? null;
}

export { calculateLevel, rawCefrBaseLevel };
