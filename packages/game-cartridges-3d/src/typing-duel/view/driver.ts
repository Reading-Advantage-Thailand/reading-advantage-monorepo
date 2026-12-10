/**
 * The Typing Duel event player, shared by the 3D view and the 2D view. The core decides every rule;
 * this driver reads the events of each command in order and asks a `Presentation` to show them (the
 * cue, the tiles, the enemy walk, the strike). The driver has no three.js and no Phaser: each view
 * gives it the `Presentation` of its renderer, and the tests give it a recorder.
 *
 * The player never drops a command. It runs each command on the sim at once and plays the events in
 * command order, so a fast typist keeps every letter. Magic Defense ignores a tap while it is busy;
 * a typing game must not. Nothing is timed: no clock decides a result.
 *
 * The shared key handlers sit here too (`pressKey`, `attachKeyboard`, `requirePracticeInput`), so
 * the two views use one copy and a Node test can reach it.
 */
import type { GameResults, PracticeInput, StoryGameEvidence, StoryGameOutcome } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { practiceInputSchema, storyInputSchema } from '@reading-advantage/advantage-play-kit-3d/contracts';
import {
  classifyKey,
  enemyKindOf,
  modeAfterKey,
  resultsOf,
  type EnemyKind,
  type KeyEventLike,
  type TypingDuelCommand,
  type TypingDuelEvent,
  type TypingDuelSimulation,
  type TypingMode,
} from '../core/index.js';

export type Sfx = 'pick' | 'correct' | 'wrong' | 'hit' | 'defeat' | 'victory' | 'combo';

/** The `Sfx` key of each event that plays a sound (the P5 map). The keys are driver names, not audio event names. */
const SFX_OF = {
  letterEntered: 'pick',
  wordCompleted: 'correct',
  attemptFailed: 'wrong',
  setback: 'hit',
  comboFired: 'combo',
  enemyDefeated: 'defeat',
  victory: 'victory',
} as const satisfies Partial<Record<TypingDuelEvent['type'], Sfx>>;

type EventOf<T extends TypingDuelEvent['type']> = Extract<TypingDuelEvent, { type: T }>;

/** What `showItem` receives: the item event with the text fields of the saved item and its enemy. */
export interface ItemView {
  itemIndex: number;
  itemId: string;
  kind: 'word' | 'sentence';
  label: string;
  translation: string;
  definition?: string;
  /** The words of the item: one token for a word item, the sentence words for a sentence. */
  tokens: readonly string[];
  tokenCount: number;
  enemyId: string;
  enemyKind: EnemyKind;
}

type Beat = void | Promise<void>;

/** What a renderer shows. Every method that animates returns a promise the driver awaits. */
export interface Presentation {
  /** The cue of a new item and its enemy at the start place. */
  showItem(item: ItemView): Beat;
  /** The tile tray of the current word, or the reset tray after a wrong attempt. */
  showTray(event: EventOf<'tileTrayShown'>): Beat;
  /** A right letter or tile: the prefix grows. */
  markLetter(event: EventOf<'letterEntered'>): Beat;
  /** Backspace: the prefix shrinks. */
  markRemoved(event: EventOf<'letterRemoved'>): Beat;
  /** A word is typed right: the enemy takes a hit and steps back. */
  wordDone(event: EventOf<'wordCompleted'>): Beat;
  /** A wrong letter: the right word shows, the prefix clears, and the enemy steps nearer. */
  attemptFailed(event: EventOf<'attemptFailed'>): Beat;
  /** The enemy reached the avatar: a courage point is lost and the enemy resets to its start place. */
  setback(setback: EventOf<'setback'>, reset: EventOf<'enemyReset'> | null): Beat;
  /** The avatar rests at courage 0 and courage returns. */
  restShow(event: EventOf<'rest'>): Beat;
  /** The item is solved: the avatar strikes. */
  itemSolved(event: EventOf<'itemSolved'>): Beat;
  /** The cosmetic combo attack. */
  combo(event: EventOf<'comboFired'>): Beat;
  /** The enemy falls. */
  enemyDown(event: EventOf<'enemyDefeated'>): Beat;
  /** The typing mode changed. */
  setMode(event: EventOf<'modeChanged'>): Beat;
  /** The run is won. */
  victoryShow(): Beat;
  /** A floating text in the scene. The driver never calls it, so the call order stays the event order. */
  popup(text: string): void;
  sfx(name: Sfx): void;
  /** Resolves when every running stage animation is over. */
  settle(): Beat;
}

export interface PlayerOptions {
  sim: TypingDuelSimulation;
  story: { id: string; level: StoryGameEvidence['level'] };
  seed: number;
  presentation: Presentation;
  /** Reports the run once to the host. */
  complete: (results: GameResults, outcome: StoryGameOutcome, evidence: StoryGameEvidence) => void;
  now?: () => number;
  /** Shows (true) or hides (false) the switch-to-English hint. */
  hint?: (visible: boolean) => void;
}

/** The life of the player: it starts, plays, finishes once, or is destroyed. */
type Life = { kind: 'idle' } | { kind: 'playing' } | { kind: 'finished' } | { kind: 'destroyed' };
type LifeEvent = 'start' | 'finish' | 'destroy';

/** The one life transition. A finished run stays finished, and a destroyed player stays destroyed. */
function nextLife(life: Life, event: LifeEvent): Life {
  switch (event) {
    case 'start':
      return life.kind === 'idle' ? { kind: 'playing' } : life;
    case 'finish':
      return life.kind === 'idle' || life.kind === 'playing' ? { kind: 'finished' } : life;
    case 'destroy':
      return life.kind === 'finished' ? life : { kind: 'destroyed' };
  }
}

type HintState = { kind: 'hidden' } | { kind: 'shown' };

export class TypingDuelPlayer {
  private readonly sim: TypingDuelSimulation;
  private readonly p: Presentation;
  private life: Life = { kind: 'idle' };
  private hintState: HintState = { kind: 'hidden' };
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;
  /** Tray events queued on the sim but not yet shown: while it is above 0 the displayed tray is stale. */
  private trayPending = 0;
  private readonly startedAt: number;
  private readonly now: () => number;

  constructor(private readonly o: PlayerOptions) {
    this.sim = o.sim;
    this.p = o.presentation;
    this.now = o.now ?? (() => performance.now());
    this.startedAt = this.now();
  }

  /** True while queued events are still being shown. */
  get isBusy(): boolean {
    return this.pending > 0;
  }

  get finished(): boolean {
    return this.life.kind === 'finished';
  }

  /** True while the run plays: a key or a tap can still change it. */
  get acceptsInput(): boolean {
    return this.life.kind === 'playing';
  }

  /** Plays the opening events (the first item and its tray). An empty round completes at once and shows nothing. */
  async start(): Promise<void> {
    if (this.life.kind !== 'idle') return;
    if (this.sim.state.phase === 'victory') {
      this.finish();
      return;
    }
    this.life = nextLife(this.life, 'start');
    await this.enqueue(this.sim.dispatch({ type: 'start' }));
  }

  /**
   * Runs one command on the sim now and queues its events for the presentation. A tile tap names a
   * tile of the displayed tray, and a tile id repeats in the next tray. While a newer tray is
   * queued the displayed tray is stale, so the tap is ignored and cannot act on the next word.
   * Keys are never dropped.
   */
  async dispatch(command: TypingDuelCommand): Promise<void> {
    if (this.life.kind === 'finished' || this.life.kind === 'destroyed') return;
    if (command.type === 'tile' && this.trayPending > 0) return;
    await this.enqueue(this.sim.dispatch(command));
  }

  /**
   * One key from the keyboard. A letter or Backspace in touch mode sends `setMode` first, then the
   * command. A non-Latin key sends nothing and shows the hint; the next accepted key hides it.
   */
  async pressKey(event: KeyEventLike): Promise<void> {
    if (this.life.kind === 'destroyed') return;
    const key = classifyKey(event);
    switch (key.kind) {
      case 'ignore':
        return;
      case 'nonLatin':
        this.setHint(true);
        return;
      case 'letter':
      case 'backspace': {
        if (this.life.kind === 'finished') return;
        this.setHint(false);
        const mode = this.sim.state.mode;
        const next = modeAfterKey(mode, key);
        const sent: Promise<void>[] = [];
        if (next !== mode) sent.push(this.dispatch({ type: 'setMode', mode: next }));
        sent.push(this.dispatch(key.kind === 'letter' ? { type: 'letter', letter: key.letter } : { type: 'backspace' }));
        await Promise.all(sent);
        return;
      }
    }
  }

  destroy(): void {
    this.life = nextLife(this.life, 'destroy');
  }

  private setHint(visible: boolean): void {
    const want: HintState['kind'] = visible ? 'shown' : 'hidden';
    if (this.hintState.kind === want) return;
    this.hintState = { kind: want };
    this.o.hint?.(visible);
  }

  /** Queues the events behind the ones before them; a failed link never stops the next one. */
  private enqueue(events: readonly TypingDuelEvent[]): Promise<void> {
    if (events.every((ev) => ev.type === 'rejected')) return Promise.resolve();
    this.pending++;
    this.trayPending += events.filter((ev) => ev.type === 'tileTrayShown').length;
    const run = this.tail.then(() => this.play(events)).finally(() => void this.pending--);
    this.tail = run.catch(() => undefined);
    return run;
  }

  private async play(events: readonly TypingDuelEvent[]): Promise<void> {
    let owed = events.filter((ev) => ev.type === 'tileTrayShown').length;
    try {
      for (let i = 0; i < events.length; i++) {
        if (this.life.kind === 'destroyed') return;
        const next = events[i + 1];
        const ev = events[i]!;
        if (ev.type === 'setback' && next?.type === 'enemyReset') {
          this.p.sfx(SFX_OF.setback);
          await this.p.setback(ev, next);
          i++;
        } else {
          await this.show(ev);
          if (ev.type === 'tileTrayShown') {
            owed--;
            this.trayPending--;
          }
        }
      }
      if (this.life.kind !== 'destroyed') await this.p.settle();
      // A queued beat may have cleared the line: the driver state is the one source of the hint.
      if (this.life.kind !== 'destroyed' && this.hintState.kind === 'shown') this.o.hint?.(true);
    } finally {
      this.trayPending -= owed;
    }
  }

  private itemViewOf(ev: EventOf<'itemShown'>): ItemView {
    const item = this.sim.state.items[ev.itemIndex];
    const enemyKind = enemyKindOf(ev.itemIndex);
    const view: ItemView = {
      itemIndex: ev.itemIndex,
      itemId: ev.itemId,
      kind: ev.kind,
      label: ev.label,
      translation: ev.translation,
      tokens: item?.tokens ?? [ev.label],
      tokenCount: ev.tokenCount,
      enemyId: `e-${ev.itemIndex}-${enemyKind}`,
      enemyKind,
    };
    if (item?.definition) view.definition = item.definition;
    return view;
  }

  // ---------------------------------------------------------------- one event

  private async show(ev: TypingDuelEvent): Promise<void> {
    const p = this.p;
    switch (ev.type) {
      case 'itemShown':
        await p.showItem(this.itemViewOf(ev));
        break;
      case 'tileTrayShown':
        await p.showTray(ev);
        break;
      case 'letterEntered':
        p.sfx(SFX_OF.letterEntered);
        await p.markLetter(ev);
        break;
      case 'letterRemoved':
        await p.markRemoved(ev);
        break;
      case 'wordCompleted':
        p.sfx(SFX_OF.wordCompleted);
        await p.wordDone(ev);
        break;
      case 'attemptFailed':
        p.sfx(SFX_OF.attemptFailed);
        await p.attemptFailed(ev);
        break;
      case 'setback':
        // A setback with no reset event after it (the core never sends one) still shows the hit;
        // the normal pair plays its sound in `play`.
        p.sfx(SFX_OF.setback);
        await p.setback(ev, null);
        break;
      case 'enemyReset':
        break;
      case 'rest':
        await p.restShow(ev);
        break;
      case 'itemSolved':
        await p.itemSolved(ev);
        break;
      case 'comboFired':
        p.sfx(SFX_OF.comboFired);
        await p.combo(ev);
        break;
      case 'enemyDefeated':
        p.sfx(SFX_OF.enemyDefeated);
        await p.enemyDown(ev);
        break;
      case 'modeChanged':
        await p.setMode(ev);
        break;
      case 'rejected':
        break;
      case 'victory':
        await p.settle();
        p.sfx(SFX_OF.victory);
        await p.victoryShow();
        this.finish();
        break;
    }
  }

  /** Reports the run once. The life is finished before `complete` runs, so a throw cannot report twice. */
  private finish(): void {
    if (this.life.kind !== 'idle' && this.life.kind !== 'playing') return;
    this.life = nextLife(this.life, 'finish');
    const { evidence, results, outcome } = resultsOf(this.sim.state, this.o.story, this.o.seed, this.now() - this.startedAt);
    this.o.complete(results, outcome, evidence);
  }
}

// ---------------------------------------------------------------- shared handlers

/** The part of a DOM key event the listener reads. */
interface KeyEventSource {
  key: string;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: unknown;
  preventDefault?: () => void;
}

/** What `attachKeyboard` needs from its target: the global keyboard target of a page, or a fake. */
export interface KeyTarget {
  addEventListener(type: 'keydown', listener: (event: KeyboardEvent) => void): void;
  removeEventListener?(type: 'keydown', listener: (event: KeyboardEvent) => void): void;
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** True when the event comes from an input, a textarea, a select, or an editable element. */
function isEditable(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: unknown; isContentEditable?: unknown };
  return (typeof el.tagName === 'string' && EDITABLE_TAGS.has(el.tagName.toUpperCase())) || el.isContentEditable === true;
}

/**
 * Adds one `keydown` listener to `target` and gives each key to `player.pressKey`. Only `event.key`
 * is read, never the physical key code. Returns the function that removes the same listener; a
 * second call does nothing.
 */
export function attachKeyboard(
  target: KeyTarget,
  player: { pressKey(event: KeyEventLike): Promise<unknown>; readonly acceptsInput?: boolean },
): () => void {
  const onKey = (event: KeyEventSource): void => {
    let editable = false;
    try {
      editable = isEditable(event.target);
    } catch {
      editable = false;
    }
    const like: KeyEventLike = { key: event.key, targetEditable: editable };
    if (event.repeat !== undefined) like.repeat = event.repeat;
    if (event.isComposing !== undefined) like.isComposing = event.isComposing;
    if (event.ctrlKey !== undefined) like.ctrlKey = event.ctrlKey;
    if (event.metaKey !== undefined) like.metaKey = event.metaKey;
    if (event.altKey !== undefined) like.altKey = event.altKey;
    // Backspace would leave the page in an old browser: cancel it only for a key the game takes.
    if (classifyKey(like).kind === 'backspace' && player.acceptsInput !== false) event.preventDefault?.();
    void player.pressKey(like);
  };
  const listener = (event: KeyboardEvent): void => onKey(event);
  target.addEventListener('keydown', listener);
  let remove: (() => void) | null = () => target.removeEventListener?.('keydown', listener);
  return () => {
    const run = remove;
    remove = null;
    run?.();
  };
}

/**
 * The input guard: Typing Duel reads a `PracticeInput`. A vocabulary array (the APK derived input)
 * and any malformed nested field throw. A valid `StoryInput` (the standalone host) passes unchanged.
 */
export function requirePracticeInput(input: unknown): PracticeInput {
  if (!practiceInputSchema.safeParse(input).success && !storyInputSchema.safeParse(input).success) {
    throw new Error('Typing Duel needs a practice input.');
  }
  return input as PracticeInput;
}

/** The first mode of a run: the choice of the briefing, else touch on a coarse pointer, else keyboard. */
export function resolveInitialMode(choice: TypingMode | undefined, coarsePointer: boolean): TypingMode {
  return choice === 'keyboard' || choice === 'touch' ? choice : coarsePointer ? 'touch' : 'keyboard';
}
