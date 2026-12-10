import { afterEach, expect, it, vi } from 'vitest';
import { createI18n } from '@reading-advantage/advantage-play-kit-3d/i18n';
import strings from '../../src/typing-duel/strings.en.js';
import { TypingHud } from '../../src/typing-duel/view/hud.js';
import { practiceWith } from './helpers.js';
import { flushPlayer, makePlayer } from './view-helpers.js';

// Node has no DOM library. Use real EventTarget listeners and read the attributes
// from the HUD's actual markup. This fixture does not simulate browser accessibility.
class ElementFixture extends EventTarget {
  private readonly attributes = new Map<string, string>();
  private children: ElementFixture[] = [];
  private parent: ElementFixture | undefined;
  readonly style = { setProperty() {} };
  readonly classList = new Set<string>() as Set<string> & {
    remove(name: string): void;
    toggle(name: string, enabled: boolean): void;
  };
  readonly clientWidth = 0;
  readonly clientHeight = 0;
  textContent = '';

  constructor() {
    super();
    this.classList.remove = (name) => { this.classList.delete(name); };
    this.classList.toggle = (name, enabled) => {
      if (enabled) this.classList.add(name);
      else this.classList.delete(name);
    };
  }

  set innerHTML(markup: string) {
    this.children = [];
    for (const match of markup.matchAll(/<(?:button|div|span)\b([^>]*)>/g)) {
      const child = new ElementFixture();
      for (const attr of match[1]!.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
        child.setAttribute(attr[1]!, attr[2] ?? '');
      }
      this.append(child);
    }
  }

  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  querySelectorAll(selector: string): ElementFixture[] {
    const [, name, value] = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(selector)!;
    return this.children.flatMap((child) => [
      ...(child.attributes.has(name!) && (value === undefined || child.getAttribute(name!) === value) ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] ?? null; }
  append(child: ElementFixture) { child.parent = this; this.children.push(child); }
  prepend(child: ElementFixture) { child.parent = this; this.children.unshift(child); }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = undefined;
  }
  click() { this.dispatchEvent(new Event('click')); }
}

function mountSound() {
  const root = new ElementFixture();
  vi.stubGlobal('document', { createElement: () => new ElementFixture() });
  vi.stubGlobal('ResizeObserver', undefined);
  let muted = false;
  const toggleMute = vi.fn(() => (muted = !muted));
  const hud = new TypingHud(
    { el: root as unknown as HTMLElement, banner: { show: async () => {} } },
    createI18n([strings]).scope('typingDuel'),
    { toggleMute },
    'touch',
  );
  const buttons = root.querySelectorAll('[data-mute]');
  expect(buttons).toHaveLength(1);
  return { root, hud, button: buttons[0]!, toggleMute, muted: () => muted };
}

afterEach(() => vi.unstubAllGlobals());

it('F1 (P4-A1): one click toggles sound once and the name stays Sound', () => {
  const { hud, button, toggleMute, muted } = mountSound();
  expect(button.getAttribute('aria-label')).toBe('Sound');
  expect(button.getAttribute('aria-pressed')).toBe('true');
  for (const count of [1, 2, 3, 4, 5, 6]) {
    hud.setMode(count % 2 ? 'keyboard' : 'touch');
    button.click();
    const off = count % 2 === 1;
    expect(toggleMute).toHaveBeenCalledTimes(count);
    expect(muted()).toBe(off);
    expect(button.getAttribute('aria-label')).toBe('Sound');
    expect(button.getAttribute('aria-pressed')).toBe(String(!off));
    expect(button.textContent).toBe(off ? '🔇' : '🔊');
  }
  hud.dispose();
});

it('P4-A2: a retained sound button cannot toggle the host after dispose', () => {
  const { root, hud, button, toggleMute, muted } = mountSound();
  button.click();
  expect(muted()).toBe(true);
  hud.dispose();
  hud.dispose();
  expect(root.querySelectorAll('[data-mute]')).toHaveLength(0);
  button.click();
  expect(toggleMute).toHaveBeenCalledTimes(1);
  expect(muted()).toBe(true);
  expect(button.getAttribute('aria-pressed')).toBe('false');
});

async function touchPlayer() {
  const input = practiceWith([{ id: 'w-ab', term: 'ab', translation: 'first' }], []);
  const game = await makePlayer(input, { mode: 'touch' });
  await game.player.start();
  return game;
}

it('P4-A3: a retry on a stale reset tray counts nothing until it shows', async () => {
  const { player, sim, rec } = await touchPlayer();
  const current = sim.state.current!;
  const wrong = current.tray.find((tile) => tile.letter !== 'a')!;
  const right = current.tray.find((tile) => tile.letter === 'a')!;
  rec.holdBeats('attemptFailed');
  const first = player.dispatch({ type: 'tile', tileId: wrong.id });
  const retries: Promise<void>[] = [];
  try {
    await flushPlayer(0);
    expect(rec.beatsHeld()).toBe(1);
    expect(sim.state.items[0]?.wrongAttempts).toBe(1);
    const before = structuredClone(sim.state);
    // Both retries name valid, unused tile ids. Neither may reach the new tray yet.
    retries.push(player.dispatch({ type: 'tile', tileId: wrong.id }));
    retries.push(player.dispatch({ type: 'tile', tileId: right.id }));
    expect(sim.state).toEqual(before);
    expect(rec.names().filter((name) => name === 'showTray')).toHaveLength(1);
  } finally {
    rec.releaseBeats();
    await Promise.all([first, ...retries]);
  }
  expect(rec.names().filter((name) => name === 'showTray')).toHaveLength(2);
  // The QC retry now counts once, and a right tap on its reset enters one letter.
  await player.dispatch({ type: 'tile', tileId: wrong.id });
  expect(sim.state.items[0]?.wrongAttempts).toBe(2);
  await player.dispatch({ type: 'tile', tileId: right.id });
  expect(sim.state.current?.prefix).toBe('a');
  expect(sim.state.current?.tray.filter((tile) => tile.used).map((tile) => tile.id)).toEqual([right.id]);
  expect(sim.state.items[0]?.wrongAttempts).toBe(2);
  expect(rec.names().filter((name) => name === 'markLetter')).toHaveLength(1);
});

it('P4-A4: the QC key fallback still counts once during a stale tray', async () => {
  const { player, sim, rec } = await touchPlayer();
  const wrong = sim.state.current!.tray.find((tile) => tile.letter !== 'a')!;
  rec.holdBeats('attemptFailed');
  const first = player.dispatch({ type: 'tile', tileId: wrong.id });
  let fallback: Promise<void> | undefined;
  let retry: Promise<void> | undefined;
  try {
    await flushPlayer(0);
    expect(rec.beatsHeld()).toBe(1);
    const before = structuredClone(sim.state);
    retry = player.dispatch({ type: 'tile', tileId: wrong.id });
    expect(sim.state).toEqual(before);
    fallback = player.pressKey({ key: 'z' });
    expect(sim.state.mode).toBe('keyboard');
    expect(sim.state.items[0]?.wrongAttempts).toBe(2);
  } finally {
    rec.releaseBeats();
    await Promise.all([first, retry, fallback]);
  }
  expect(sim.state.items[0]?.wrongAttempts).toBe(2);
  expect(rec.names().filter((name) => name === 'attemptFailed')).toHaveLength(2);
});
