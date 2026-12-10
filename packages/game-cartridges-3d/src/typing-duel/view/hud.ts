/**
 * The Typing Duel HUD: the top panel (progress, courage, the two mode buttons, the cue of the item
 * with its typed prefix, the hint line) and the letter tile tray. Text from a saved item is always
 * set as text, never as HTML. One layout (`tileTrayLayout`) places the panel and the tray, and the
 * scene gets the free area between them.
 */
import type { ScopedI18n } from '@reading-advantage/advantage-play-kit-3d/contracts';
import type { HostServices } from '@reading-advantage/advantage-play-kit-3d/factory';
import { esc } from '@reading-advantage/advantage-play-kit-3d/hud';
import type { Tile, TypingMode } from '../core/index.js';
import type { ItemView } from './driver.js';
import { tileTrayLayout, type Rect } from './layout.js';
import typing_duelCss from './typing-duel.css.js';
import { installCss } from '@reading-advantage/advantage-play-kit-3d/hud';
installCss('typing-duel', typing_duelCss);

/**
 * What the HUD needs from its renderer: the element it fills, a banner, and (for the 3D view) a
 * floating text. The 3D `HudRoot` fits this shape; the 2D view gives a Phaser banner.
 */
export interface HudHost {
  el: HTMLElement;
  banner: { show(title: string, text: string, seconds?: number): Promise<void> };
  popup?(at: { x: number; y: number; visible: boolean }, text: string, kind?: 'miss' | 'good' | ''): void;
}

/** The scene area the layout leaves free, as shares of the HUD size (left, top, right, bottom). */
export type FreeShare = readonly [number, number, number, number];

const isTypable = (ch: string): boolean => ch >= 'a' && ch <= 'z';

export class TypingHud {
  private readonly panel: HTMLElement;
  private readonly progressEl: HTMLElement;
  private readonly courageEl: HTMLElement;
  private readonly cueEl: HTMLElement;
  private readonly translationEl: HTMLElement;
  private readonly definitionEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly tray: HTMLElement;
  private readonly modeButtons: Record<TypingMode, HTMLButtonElement>;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly t: ScopedI18n['t'];
  private item: ItemView | null = null;
  private tokenIndex = 0;
  private prefix = '';
  private tiles: Tile[] = [];
  private mode: TypingMode;
  private layoutKey = '';
  /** The switch hint for a non-Latin key. Only the driver turns it on and off (one source of truth). */
  private hint = false;
  /** The wrong-letter note under the cue; the next item or the next letter clears it. */
  private wrong = false;
  /** The item count of the round, for the progress line. */
  total = 1;
  /** Called with a tapped tile id. */
  onTile: ((tileId: string) => void) | null = null;
  /** Set by dispose: a retained button then does nothing. */
  private disposed = false;
  /** Called with the mode a button asks for. */
  onMode: ((mode: TypingMode) => void) | null = null;
  /** Called when the free scene area moves. */
  onLayout: ((free: FreeShare) => void) | null = null;

  constructor(
    private readonly root: HudHost,
    i18n: ScopedI18n,
    host: HostServices,
    mode: TypingMode,
    touchPx = 44,
  ) {
    this.t = i18n.scope('hud').t;
    const t = this.t;
    this.mode = mode;
    root.el.classList.add('td-game');
    root.el.style.setProperty('--td-touch', `${touchPx}px`);

    this.panel = document.createElement('div');
    this.panel.className = 'td-panel hud-top';
    this.panel.innerHTML = `
      <div class="td-status">
        <span class="td-progress" data-progress></span>
        <span class="td-courage" data-courage></span>
        <span class="td-modes">
          <button class="book td-mode" data-mode="keyboard" aria-pressed="false">${esc(t('modeKeyboard'))}</button>
          <button class="book td-mode" data-mode="touch" aria-pressed="false">${esc(t('modeTouch'))}</button>
        </span>
        ${host.openStory ? `<button class="book" data-story aria-label="${esc(t('story'))}">${esc(t('story'))}</button>` : ''}
        ${host.toggleMute ? `<button class="book" data-mute aria-label="${esc(t('mute'))}" aria-pressed="true">🔊</button>` : ''}
      </div>
      <div class="td-cue" data-cue></div>
      <div class="td-translation" data-translation></div>
      <div class="td-definition" data-definition></div>
      <div class="td-hint" data-hint role="status" hidden></div>`;
    this.tray = document.createElement('div');
    this.tray.className = 'td-tray';
    this.tray.hidden = true;
    root.el.prepend(this.panel);
    root.el.append(this.tray);

    const q = <E extends HTMLElement>(selector: string): E => this.panel.querySelector<E>(selector)!;
    this.progressEl = q('[data-progress]');
    this.courageEl = q('[data-courage]');
    this.cueEl = q('[data-cue]');
    this.translationEl = q('[data-translation]');
    this.definitionEl = q('[data-definition]');
    this.hintEl = q('[data-hint]');
    this.modeButtons = { keyboard: q('[data-mode="keyboard"]'), touch: q('[data-mode="touch"]') };

    for (const m of ['keyboard', 'touch'] as const) {
      this.modeButtons[m].addEventListener('click', () => this.disposed || this.onMode?.(m));
    }
    this.tray.addEventListener('click', (e) => {
      if (this.disposed) return;
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-tile]');
      if (!b || b.classList.contains('used')) return;
      this.onTile?.(b.dataset.tile!);
    });
    this.panel.querySelector('[data-story]')?.addEventListener('click', () => this.disposed || host.openStory?.());
    const mute = this.panel.querySelector<HTMLButtonElement>('[data-mute]');
    mute?.addEventListener('click', () => {
      if (this.disposed) return;
      const muted = host.toggleMute?.() ?? false;
      mute.textContent = muted ? '🔇' : '🔊';
      mute.setAttribute('aria-pressed', String(!muted));
    });
    this.resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.arrange());
    this.resizeObserver?.observe(root.el);
    this.setMode(mode);
  }

  // ---------------------------------------------------------------- status

  setProgress(current: number, total: number): void {
    this.progressEl.textContent = this.t('progress', { current, total });
  }

  setCourage(courage: number, max: number): void {
    this.courageEl.textContent = `${'❤'.repeat(Math.max(0, courage))}${'♡'.repeat(Math.max(0, max - courage))} ${this.t('courage', { courage, max })}`;
  }

  setMode(mode: TypingMode): void {
    this.mode = mode;
    for (const m of ['keyboard', 'touch'] as const) {
      this.modeButtons[m].setAttribute('aria-pressed', String(m === mode));
      this.modeButtons[m].classList.toggle('on', m === mode);
    }
    this.tray.hidden = mode !== 'touch' || this.tiles.length === 0;
    this.layoutKey = '';
    this.arrange();
  }

  /** The hint line for a key that is not an English letter. */
  showHint(): void {
    this.hint = true;
    this.renderLine();
  }

  hideHint(): void {
    this.hint = false;
    this.renderLine();
  }

  private setWrong(wrong: boolean): void {
    this.wrong = wrong;
    this.renderLine();
  }

  /** The line shows the switch hint first, else the wrong-letter note. */
  private renderLine(): void {
    this.hintEl.textContent = this.hint ? this.t('switchHint') : this.wrong ? this.t('wrong') : '';
    this.hintEl.hidden = !this.hint && !this.wrong;
    this.cueEl.classList.toggle('wrong', this.wrong);
  }

  // ---------------------------------------------------------------- the item and its prefix

  showItem(item: ItemView): void {
    this.setWrong(false);
    this.item = item;
    this.tokenIndex = 0;
    this.prefix = '';
    this.translationEl.textContent = item.translation;
    this.definitionEl.textContent = item.definition ?? '';
    this.definitionEl.hidden = !item.definition;
    this.setProgress(item.itemIndex + 1, this.total);
    this.renderCue();
  }

  /** The tray of the current word; it also clears the typed prefix (a new word or a wrong attempt). */
  showTray(tokenIndex: number, tray: readonly Tile[]): void {
    this.tokenIndex = tokenIndex;
    this.prefix = '';
    this.tiles = tray.map((tile) => ({ ...tile }));
    this.renderTray();
    this.renderCue();
  }

  /** A right letter: the prefix grows, and the consumed tile (when one exists) is marked used. */
  markLetter(prefix: string, tileId: string | null): void {
    if (this.wrong) this.setWrong(false);
    this.prefix = prefix;
    const tile = this.tiles.find((x) => x.id === tileId);
    if (tile) tile.used = true;
    this.renderTray();
    this.renderCue();
  }

  /** Backspace: the prefix shrinks and the first used tile with the removed letter is free again. */
  markRemoved(prefix: string): void {
    if (this.wrong) this.setWrong(false);
    const removed = this.prefix.slice(prefix.length);
    this.prefix = prefix;
    const tile = this.tiles.find((x) => x.used && x.letter === removed);
    if (tile) tile.used = false;
    this.renderTray();
    this.renderCue();
  }

  /** A wrong attempt: the cue shows the right word at once, and the wrong mark stays until the next letter. */
  markWrong(): void {
    this.setWrong(true);
  }

  private renderCue(): void {
    const item = this.item;
    this.cueEl.replaceChildren();
    if (!item) return;
    let currentWord: HTMLElement | null = null;
    item.tokens.forEach((token, index) => {
      const word = document.createElement('span');
      if (index === this.tokenIndex) currentWord = word;
      word.className = `td-word${index === this.tokenIndex ? ' current' : index < this.tokenIndex ? ' done' : ''}`;
      let typable = 0;
      for (const ch of token) {
        const mark = document.createElement('span');
        const isTyped = index < this.tokenIndex || (index === this.tokenIndex && isTypable(ch) && typable < this.prefix.length);
        if (isTypable(ch)) typable++;
        mark.className = `td-ch${isTyped ? ' typed' : ''}${isTypable(ch) ? ' key' : ' free'}`;
        mark.textContent = ch;
        word.append(mark);
      }
      this.cueEl.append(word);
      if (index < item.tokens.length - 1) this.cueEl.append(' ');
    });
    if (currentWord) this.keepInView(currentWord);
  }

  /** Scrolls the cue panel (only the panel) so the current word is whole in view. */
  private keepInView(word: HTMLElement): void {
    const panel = this.panel.getBoundingClientRect();
    const box = word.getBoundingClientRect();
    if (panel.height <= 0 || box.height <= 0) return;
    if (box.bottom > panel.bottom) this.panel.scrollTop += box.bottom - panel.bottom + 4;
    else if (box.top < panel.top) this.panel.scrollTop -= panel.top - box.top + 4;
  }

  private renderTray(): void {
    this.tray.replaceChildren();
    for (const tile of this.tiles) {
      const b = document.createElement('button');
      b.className = `td-tile${tile.used ? ' used' : ''}`;
      b.dataset.tile = tile.id;
      b.textContent = tile.letter;
      b.setAttribute('aria-label', tile.letter);
      this.tray.append(b);
    }
    this.tray.hidden = this.mode !== 'touch' || this.tiles.length === 0;
    this.arrange();
  }

  // ---------------------------------------------------------------- layout

  /** Places the panel and the tray from the shared layout, and reports the free scene area. */
  arrange(): void {
    const w = this.root.el.clientWidth;
    const h = this.root.el.clientHeight;
    if (w <= 0 || h <= 0) return;
    const touch = this.mode === 'touch' && this.tiles.length > 0;
    const layout = tileTrayLayout(w, h, touch ? this.tiles.length : 0);
    const at = (el: HTMLElement, r: Rect): void => {
      el.style.left = `${r.left}px`;
      el.style.top = `${r.top}px`;
      el.style.width = `${r.right - r.left}px`;
      el.style.height = `${r.bottom - r.top}px`;
    };
    at(this.panel, layout.panel);
    if (touch) {
      at(this.tray, layout.tray);
      this.tray.style.setProperty('--td-tile', `${layout.tilePx}px`);
      this.tray.style.setProperty('--td-gap', `${layout.gapPx}px`);
      this.tray.style.setProperty('--td-pad', `${layout.paddingPx}px`);
      this.tray.style.setProperty('--td-cols', String(layout.perRow));
    }
    const bottom = touch ? layout.scene.bottom : h;
    const key = `${w}x${h}|${layout.panel.bottom}|${bottom}`;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    this.onLayout?.([0, layout.panel.bottom / h, 1, bottom / h]);
  }

  // ---------------------------------------------------------------- messages

  banner(key: 'rest' | 'victory', seconds = 2.2): Promise<void> {
    return this.root.banner.show(this.t(`${key}.title`), this.t(`${key}.text`), seconds);
  }

  /** A floating text over the cue panel (setback, combo). */
  popupAt(at: { x: number; y: number; visible: boolean }, text: string, kind: 'miss' | 'good' | '' = ''): void {
    this.root.popup?.(at, text, kind);
  }

  label(key: 'combo' | 'setback'): string {
    return this.t(key);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver?.disconnect();
    this.panel.remove();
    this.tray.remove();
    this.root.el.classList.remove('td-game');
  }
}
