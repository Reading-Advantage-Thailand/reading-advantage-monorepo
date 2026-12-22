import { Coins } from "./chrome";
import { LiveGem } from "./live-gem";

/**
 * The header HUD of a student: the coin purse (GP) and the XP gem. A null GP hides the purse
 * and keeps the gem.
 * @param props.gp The GP balance, or null to hide the purse.
 * @param props.xp The XP.
 * @param props.gpLabel The accessible name of the purse.
 * @param props.gemLabel Builds the accessible name of the gem from its XP.
 * @returns The two chips.
 */
export function StudentHud({ gp, xp, gpLabel, gemLabel }: { gp: number | null; xp: number; gpLabel: string; gemLabel: (xp: number) => string }) {
  return (
    <div className="flex items-center gap-2" data-student-hud>
      {gp !== null ? <Coins gp={gp} label={gpLabel} /> : null}
      <LiveGem xp={xp} label={gemLabel} className="hidden sm:inline-flex" />
    </div>
  );
}
