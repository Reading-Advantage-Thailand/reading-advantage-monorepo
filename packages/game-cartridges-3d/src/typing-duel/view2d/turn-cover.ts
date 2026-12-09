/**
 * The 2D turn cover: a landscape viewport shorter than the shared line (`TURN_COVER_BELOW_CSS_PX`
 * of ../view/layout.ts, the same line as the cartridge `turnCoverBelow`) shows the kit turn cover
 * and takes the input off. The state is a union with one transition, and the line lives in one
 * place only.
 *
 * The cover element is the one the kit factory made for the cartridge (`apk3d-turn`): it carries
 * the accessible instruction and the cover look. The 2D view shows it and gives the input back when
 * the viewport leaves that range.
 */
import { TURN_COVER_BELOW_CSS_PX } from '../view/layout.js';

export { TURN_COVER_BELOW_CSS_PX };

/** The cover state of the 2D view: hidden, or shown for a short landscape. */
export type TurnCoverState = { kind: 'hidden' } | { kind: 'shown'; reason: 'narrow-landscape' };

/** What changes the cover state: the live viewport size in CSS px. */
export interface TurnCoverEvent {
  kind: 'viewport';
  width: number;
  height: number;
}

/**
 * The one transition: a landscape viewport below the line is out of play and shows the cover;
 * every other size hides it and leaves the round as it was.
 */
export function nextTurnCover(_state: TurnCoverState, event: TurnCoverEvent): TurnCoverState {
  if (event.width > event.height && event.height < TURN_COVER_BELOW_CSS_PX)
    return { kind: 'shown', reason: 'narrow-landscape' };
  return { kind: 'hidden' };
}

/** Shows and hides the kit cover element that sits in the game container. */
export class TurnCover2D {
  private cover: HTMLElement | null = null;
  private applied: TurnCoverState['kind'] | null = null;

  constructor(private readonly container: HTMLElement) {}

  /**
   * Writes the state to the kit cover. The kit adds the element after the mount, so the lookup
   * repeats until it finds it. The writes happen only when the value moves.
   */
  apply(state: TurnCoverState): void {
    if (!this.cover || !this.cover.isConnected)
      this.cover = this.container.querySelector<HTMLElement>('.apk3d-turn');
    const cover = this.cover;
    if (!cover) return;
    const shown = state.kind === 'shown';
    const display = shown ? 'flex' : 'none';
    if (cover.style.display !== display) cover.style.display = display;
    const hidden = String(!shown);
    if (cover.getAttribute('aria-hidden') !== hidden) cover.setAttribute('aria-hidden', hidden);
    const changed = this.applied !== state.kind;
    this.applied = state.kind;
    // The keyboard user lands on the instruction when the cover shows.
    if (changed && shown && document.activeElement instanceof HTMLElement) {
      if (this.container.contains(document.activeElement)) cover.focus();
    }
  }

  dispose(): void {
    this.cover = null;
    this.applied = null;
  }
}
