import { MATH_PACK } from "@/lib/rpg/subject-packs/math";
import type { Pack, PackId } from "@/lib/rpg/subject-packs/schema";
import { ZHONGWEN_PACK } from "@/lib/rpg/subject-packs/zhongwen";

/** The packs by id, for the step-family band lookup. */
const PACKS: Readonly<Record<PackId, Pack>> = { math: MATH_PACK, zhongwen: ZHONGWEN_PACK };

/**
 * Renders the band of one lesson step: its shape, fill colour, text colour and step number.
 * It renders nothing when the pack is off, when the step has no family in the pack, or when
 * the step is outside 1 to 14.
 * @param props.pack The subject pack id, or `off`.
 * @param props.step The base lesson step, from 1 to 14.
 * @returns The band element, or null.
 */
export function StepBand({ pack, step }: { pack: PackId | "off"; step: number }) {
  if (pack === "off" || !Number.isInteger(step) || step < 1 || step > 14) return null;
  const band = PACKS[pack].bands.find((entry) => entry.steps.includes(step));
  if (!band) return null;
  return (
    <span
      data-testid="step-band"
      data-band={band.key}
      data-shape={band.shape}
      data-step={step}
      className={`subject-band--${band.shape}`}
      style={{ backgroundColor: band.fill, color: band.text }}
    >
      {step}
    </span>
  );
}
