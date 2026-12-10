/**
 * Adversarial tests for Phase 3 of Typing Duel (the Part C candidates M101 to M134 of
 * `measure/tracks/game_typing_duel_20261009/test-strategy.md`, section 44).
 *
 * Every row names the candidate it attacks. A row with several cases keeps one contract.
 * The rows here cover the risks that the rows of the Red and Green files do not kill: the
 * stale-tray guard under a burst, the mode switch, the hint source, the Backspace default, the
 * practice input guard, the tile tray layout at extreme sizes, the shared host mode switch, and
 * the hostile inputs of section 44.
 *
 * The tests run in Node. No browser and no DOM library is used. The host briefing rows use a
 * small fake element instead of a browser DOM.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { Catalog } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { createI18n } from '@reading-advantage/advantage-play-kit-3d/i18n';
import { loadBot, loadCore, practiceWith, type TypingCommand, type TypingSim } from './helpers.js';
import {
  FIXTURE,
  flushPlayer,
  loadBriefing,
  loadDriver,
  loadLayout,
  loadManifest,
  loadScene,
  loadStrings,
  makePlayer,
  makeRecorder,
  normRect,
  presentationNames,
  rectsOverlap,
  requireGameFile,
  type DriverModule,
  type PresentationRecorder,
} from './view-helpers.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------- shared helpers

/** The tray of the last `showTray` call of a recorder. */
function shownTray(rec: PresentationRecorder): { id: string; letter: string; used: boolean }[] {
  const call = rec.calls.filter((c) => c.name === 'showTray').at(-1);
  if (!call) throw new Error('the recorder holds no showTray call');
  const event = call.args[0] as { tray: { id: string; letter: string; used: boolean }[] };
  return event.tray;
}

/** A rectangle stays inside the viewport. */
function insideViewport(rect: ReturnType<typeof normRect>, width: number, height: number): boolean {
  const epsilon = 1e-9;
  return (
    rect.left >= -epsilon &&
    rect.top >= -epsilon &&
    rect.right <= width + epsilon &&
    rect.bottom <= height + epsilon
  );
}

/** Every number of a rectangle is a real number. */
function allFinite(rect: ReturnType<typeof normRect>): boolean {
  return [rect.left, rect.top, rect.right, rect.bottom, rect.width, rect.height].every((n) =>
    Number.isFinite(n),
  );
}

/** Records every command that reaches the sim. */
function spyDispatch(sim: TypingSim): TypingCommand[] {
  const seen: TypingCommand[] = [];
  const original = sim.dispatch.bind(sim);
  sim.dispatch = (command: TypingCommand) => {
    seen.push(command);
    return original(command);
  };
  return seen;
}

/** Taps the next expected letter of the current token until the prefix grows. */
async function tapExpectedLetter(
  player: { dispatch(command: TypingCommand): Promise<void> },
  sim: TypingSim,
): Promise<boolean> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const current = sim.state.current;
    if (!current) return false;
    const letter = current.expectedLetters[current.prefix.length];
    if (letter === undefined) return false;
    const tile = current.tray.find((t) => !t.used && t.letter === letter);
    if (!tile) return false;
    const before = current.prefix.length;
    await player.dispatch({ type: 'tile', tileId: tile.id });
    if ((sim.state.current?.prefix.length ?? 0) > before) return true;
    await flushPlayer(0);
  }
  return false;
}

// ---------------------------------------------------------------- the stale tray under a burst

describe('M114: the stale-tray guard under a burst of taps', () => {
  it('M114 (stale-tray burst): fifty taps during one transition change no state and the fresh tray works after it', async () => {
    const input = practiceWith(
      [
        { id: 'w-ab', term: 'ab', translation: 'first' },
        { id: 'w-xy', term: 'xy', translation: 'second' },
      ],
      [],
    );
    const { player, sim, rec } = await makePlayer(input, { mode: 'touch' });
    await player.start();
    const oldTray = shownTray(rec);
    const tapLetter = async (letter: string): Promise<void> => {
      const tile = sim.state.current!.tray.find((t) => !t.used && t.letter === letter)!;
      await player.dispatch({ type: 'tile', tileId: tile.id });
    };
    await tapLetter('a');

    // The transition to the next item waits on a held beat.
    rec.holdBeats('enemyDown');
    const finishing = player.dispatch({
      type: 'tile',
      tileId: sim.state.current!.tray.find((t) => !t.used && t.letter === 'b')!.id,
    });
    await flushPlayer(0);
    await flushPlayer(0);
    expect(sim.state.current?.itemId, 'the sim moved to the next item').toBe('w-xy');

    // Fifty taps on the stale tray arrive during that one transition.
    for (let i = 0; i < 50; i++) {
      const stale = oldTray.find((t) => !t.used)!;
      await player.dispatch({ type: 'tile', tileId: stale.id });
    }
    expect(sim.state.items[1]?.attempts, 'the burst counts no attempt on the next item').toBe(0);
    expect(sim.state.items[1]?.wrongAttempts, 'the burst counts no wrong attempt').toBe(0);
    expect(sim.state.current?.prefix, 'the burst enters no letter of the next item').toBe('');
    expect(sim.state.courage, 'the burst costs no courage').toBe(5);
    expect(presentationNames(rec).filter((n) => n === 'showTray'), 'the tray shows once').toHaveLength(1);

    rec.releaseBeats('enemyDown');
    await finishing;
    await flushPlayer();
    expect(presentationNames(rec).filter((n) => n === 'showTray'), 'the new tray shows').toHaveLength(2);

    // The fresh tray takes a tap again.
    const fresh = sim.state.current!.tray.find((t) => !t.used && t.letter === 'x')!;
    await player.dispatch({ type: 'tile', tileId: fresh.id });
    expect(sim.state.current?.prefix, 'the fresh tray enters its letter').toBe('x');
  });

  it('M114 (stale-tray burst): a tap that arrives while the tray event plays is ignored', async () => {
    const driver = await loadDriver();
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    const rec = makeRecorder();
    const base = rec.presentation['showTray']!;
    const taps: string[] = [];
    let player: InstanceType<DriverModule['TypingDuelPlayer']> | undefined;
    rec.presentation['showTray'] = (event: unknown) => {
      const tray = (event as { tray: { id: string; letter: string }[] }).tray;
      const tile = tray.find((t) => t.letter === 'b');
      if (tile) {
        taps.push(tile.id);
        // The tap arrives in the same call as the tray drawing.
        void player?.dispatch({ type: 'tile', tileId: tile.id });
      }
      return base(event);
    };
    player = new driver.TypingDuelPlayer({
      sim,
      story: { id: 'saved', level: 'A0' },
      seed: 7,
      presentation: rec.presentation,
      complete: () => undefined,
      now: () => 0,
    });
    await player.start();
    await flushPlayer();
    expect(taps.length, 'the tray drew at least one time').toBeGreaterThan(0);
    expect(sim.state.current?.prefix, 'the tap of the tray drawing enters no letter').toBe('');
    expect(sim.state.items[0]?.attempts, 'the tap of the tray drawing counts no attempt').toBe(0);
    expect(sim.state.courage, 'the tap of the tray drawing costs no courage').toBe(5);

    // The shown tray takes a tap.
    const tile = sim.state.current!.tray.find((t) => !t.used && t.letter === 'b')!;
    await player.dispatch({ type: 'tile', tileId: tile.id });
    expect(sim.state.current?.prefix, 'the shown tray enters its letter').toBe('b');
  });

  it('M114 (stale-tray guard): a tap-only run reaches the victory, so the guard never sticks', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE, { mode: 'touch' });
    await player.start();
    let taps = 0;
    while (!player.finished && taps < 500) {
      const grew = await tapExpectedLetter(player, sim);
      if (!grew) break;
      taps++;
    }
    expect(player.finished, 'the tap-only run ends').toBe(true);
    expect(sim.state.phase, 'the tap-only run wins').toBe('victory');
    expect(sim.state.items.every((item) => item.solved), 'every item is solved').toBe(true);
    expect(sim.state.items.every((item) => item.wrongAttempts === 0), 'no item took a wrong attempt').toBe(
      true,
    );
    const shown = presentationNames(rec).filter((n) => n === 'showTray').length;
    expect(shown, 'every token shows its tray').toBeGreaterThanOrEqual(sim.state.items.length);
  });

  it('M114 (flood): ten thousand dispatches drain in command order and the run still ends', async () => {
    const { player, sim } = await makePlayer(FIXTURE);
    await player.start();
    const seen = spyDispatch(sim);
    const pending: Promise<unknown>[] = [];
    const started = Date.now();
    for (let i = 0; i < 10000; i++) {
      pending.push(player.dispatch({ type: 'letter', letter: i % 2 === 0 ? 'b' : 'z' }));
    }
    await Promise.all(pending);
    const elapsed = Date.now() - started;
    expect(elapsed, 'the queue drains in 5 s').toBeLessThan(5000);
    expect(seen, 'every command reached the sim').toHaveLength(10000);
    expect(seen.every((name) => name.type === 'letter'), 'the queue keeps the command order').toBe(true);
    expect(player.isBusy, 'the queue drains').toBe(false);
    expect(['b', '']).toContain(sim.state.current?.prefix);
    expect(sim.state.courage).toBeGreaterThanOrEqual(1);

    // The run still completes with right letters.
    const bot = await loadBot();
    for (let step = 0; step < 400 && !player.finished; step++) {
      const command = bot.nextCommand(sim.state);
      if (!command) break;
      await player.dispatch(command);
    }
    expect(player.finished, 'the run ends after the flood').toBe(true);
    expect(sim.state.phase).toBe('victory');
    expect(sim.state.items.every((item) => item.solved)).toBe(true);
  });
});

// ---------------------------------------------------------------- the mode switch

describe('M121 M122: the mode switch', () => {
  it('M122 (unknown mode): an unknown options.mode starts in keyboard mode and an unknown briefing choice resolves to keyboard', async () => {
    const core = await loadCore();
    for (const mode of ['gamepad', '', 'KEYBOARD', 'touch ', 7, null, {}]) {
      const sim = core.createTypingDuel(FIXTURE, {
        seed: 7,
        ...(mode === null || mode === undefined
          ? {}
          : { mode: mode as 'keyboard' }),
      });
      expect(sim.state.mode, `the mode for ${JSON.stringify(mode)} is keyboard`).toBe('keyboard');
    }
    const driver = await loadDriver();
    const resolve = driver.resolveInitialMode!;
    expect(resolve('gamepad' as 'keyboard', false)).toBe('keyboard');
    expect(resolve('gamepad' as 'keyboard', true)).toBe('touch');
    expect(resolve(undefined, false)).toBe('keyboard');
    expect(resolve(undefined, true)).toBe('touch');
  });

  it('M121 (unknown mode): a setMode command with an unknown mode is rejected and the mode never changes', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE);
    await player.start();
    const before = structuredClone(sim.state);
    for (const mode of ['gamepad', '', 'KEYBOARD', 7, null, undefined]) {
      await player.dispatch({ type: 'setMode', mode: mode as 'touch' });
    }
    expect(sim.state.mode, 'the mode stays keyboard').toBe('keyboard');
    expect(presentationNames(rec), 'no mode switch is presented').not.toContain('setMode');
    expect(sim.state.current?.prefix, 'the prefix holds').toBe('');
    expect(sim.state.items[0]?.attempts, 'the command counts no attempt').toBe(0);
    expect(sim.state.current?.tray, 'the tray holds no change').toEqual(before.current?.tray);
  });

  it('M121 (mode order): a letter in touch mode presents setMode before the letter', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE, { mode: 'touch' });
    await player.start();
    const seen = spyDispatch(sim);
    await player.pressKey({ key: 'b' });
    expect(seen, 'the sim takes setMode before the letter').toEqual([
      { type: 'setMode', mode: 'keyboard' },
      { type: 'letter', letter: 'b' },
    ]);
    const names = presentationNames(rec);
    const modeAt = names.indexOf('setMode');
    const letterAt = names.indexOf('markLetter');
    expect(modeAt, 'the mode switch reaches the presentation').toBeGreaterThanOrEqual(0);
    expect(letterAt, 'the letter reaches the presentation').toBeGreaterThanOrEqual(0);
    expect(modeAt, 'the mode switch comes before the letter').toBeLessThan(letterAt);
    expect(sim.state.mode, 'the mode changed to keyboard').toBe('keyboard');
    expect(sim.state.current?.prefix, 'the letter entered the prefix').toBe('b');
  });

  it('M121 (mode during an animation): a mode switch during a queued animation keeps the prefix, the attempts, and the tray', async () => {
    const { player, sim, rec } = await makePlayer(FIXTURE);
    await player.start();
    await player.dispatch({ type: 'letter', letter: 'b' });
    expect(sim.state.current?.prefix).toBe('b');

    rec.holdBeats('markLetter');
    const typing = player.dispatch({ type: 'letter', letter: 'r' });
    await flushPlayer(0);
    const switching = player.dispatch({ type: 'setMode', mode: 'touch' });
    await flushPlayer(0);

    expect(sim.state.mode, 'the sim holds the new mode at once').toBe('touch');
    expect(sim.state.current?.prefix, 'the switch keeps the prefix').toBe('br');
    expect(sim.state.items[0]?.attempts, 'the switch keeps the attempts').toBe(0);
    expect(
      sim.state.current?.tray.filter((t) => t.used).length,
      'the switch keeps the tray state',
    ).toBe(2);

    rec.releaseBeats('markLetter');
    await typing;
    await switching;
    await flushPlayer();
    const names = presentationNames(rec);
    expect(names, 'the mode switch reaches the presentation').toContain('setMode');
    expect(names.indexOf('setMode'), 'the switch shows after the held letter').toBeGreaterThan(
      names.indexOf('markLetter'),
    );
  });
});

// ---------------------------------------------------------------- the hint source

describe('M119 M120: the hint source under many non-Latin keys', () => {
  const NON_LATIN = ['ก', 'ข', 'あ', '한', 'ß', 'ñ', 'Ω', '×', '€', 'ж'];

  it('M119 (non-Latin burst): many non-Latin keys in a held beat dispatch nothing and change no state', async () => {
    const { player, sim, rec, hints } = await makePlayer(FIXTURE);
    rec.holdBeats('showItem');
    const starting = player.start();
    await flushPlayer(0);
    const seen = spyDispatch(sim);
    const before = structuredClone(sim.state);
    for (let round = 0; round < 5; round++) {
      for (const key of NON_LATIN) {
        await player.pressKey({ key });
      }
    }
    expect(hints, 'the hint shows once for the held beat').toEqual([true]);
    expect(seen, 'the non-Latin keys dispatch no command').toEqual([]);
    expect(sim.state, 'the non-Latin keys change no state').toEqual(before);
    expect(presentationNames(rec), 'the non-Latin keys call no beat').toEqual(['showItem']);

    rec.releaseBeats('showItem');
    await starting;
    await flushPlayer();
    expect(hints.at(-1), 'the hint shows again after the held beat').toBe(true);
    expect(hints, 'the driver state is the one source of the hint').toEqual([true, true]);
  });

  it('M120 (hint): the hint hides after the next accepted key and stays hidden for the same beat', async () => {
    const { player, sim, rec, hints } = await makePlayer(FIXTURE);
    rec.holdBeats('showItem');
    const starting = player.start();
    await flushPlayer(0);
    await player.pressKey({ key: 'ก' });
    expect(hints).toEqual([true]);
    // The letter waits behind the held beat, so the call is not awaited.
    void player.pressKey({ key: 'b' });
    await flushPlayer(0);
    expect(hints, 'the accepted key hides the hint').toEqual([true, false]);

    rec.releaseBeats('showItem');
    await starting;
    await flushPlayer();
    expect(hints, 'the hidden hint does not come back').toEqual([true, false]);
    expect(hints.at(-1)).toBe(false);
  });
});

// ---------------------------------------------------------------- the shared key handlers

describe('M123 M124: the shared key handlers', () => {
  it('M124 (hostile key): a key that is not a string and a key of 1 MB change no state', async () => {
    const { player, sim, hints } = await makePlayer(FIXTURE);
    await player.start();
    const seen = spyDispatch(sim);
    const before = structuredClone(sim.state);
    const keys: unknown[] = [5, null, undefined, {}, ['a'], 'a'.repeat(1024 * 1024)];
    for (const key of keys) {
      await expect(
        player.pressKey({ key } as unknown as { key: string }),
        `the key ${String(key).slice(0, 12)} throws no error`,
      ).resolves.toBeUndefined();
    }
    expect(seen, 'the hostile keys dispatch no command').toEqual([]);
    expect(sim.state, 'the hostile keys change no state').toEqual(before);
    expect(hints, 'the hostile keys show no hint').toEqual([]);
  });

  it('M123 (detach): a target without removeEventListener detaches without an error', async () => {
    const driver = await loadDriver();
    const added: unknown[] = [];
    const target = {
      addEventListener: (_type: string, fn: unknown) => added.push(fn),
    };
    const stub = { pressKey: async () => undefined };
    const detach = driver.attachKeyboard(target, stub);
    expect(added).toHaveLength(1);
    expect(() => detach(), 'the detach throws no error').not.toThrow();
    expect(() => detach(), 'a second detach throws no error').not.toThrow();
  });

  it('M123 (stale listener): a listener of a target without removeEventListener does nothing after the destroy', async () => {
    const driver = await loadDriver();
    const { player, sim, hints } = await makePlayer(FIXTURE);
    await player.start();
    const seen = spyDispatch(sim);
    const target = {
      addEventListener: (_type: string, fn: unknown) => void fn,
    };
    driver.attachKeyboard(target, player);
    await player.pressKey({ key: 'ก' });
    expect(hints, 'the hint shows before the destroy').toEqual([true]);
    const before = structuredClone(sim.state);
    player.destroy();
    await player.pressKey({ key: 'b' });
    expect(seen, 'the stale listener dispatches no command').toEqual([]);
    expect(sim.state, 'the stale listener changes no state').toEqual(before);
    expect(hints, 'the destroyed player changes no hint').toEqual([true]);
  });

  it('M124 (target getter): an event whose target getter throws reaches the player and cancels the Backspace default', async () => {
    const driver = await loadDriver();
    const listeners = new Set<(ev: unknown) => void>();
    const target = {
      addEventListener: (_type: string, fn: (ev: unknown) => void) => listeners.add(fn),
      removeEventListener: (_type: string, fn: (ev: unknown) => void) => listeners.delete(fn),
    };
    const seen: Record<string, unknown>[] = [];
    driver.attachKeyboard(target, {
      pressKey: async (event: Record<string, unknown>) => {
        seen.push(event);
      },
    });
    let cancelled = 0;
    const event = {
      key: 'Backspace',
      get target(): unknown {
        throw new Error('the target getter throws');
      },
      preventDefault: () => {
        cancelled++;
      },
    };
    expect(() => {
      for (const fn of listeners) fn(event);
    }, 'the listener throws no error').not.toThrow();
    expect(seen, 'the key still reaches the player').toHaveLength(1);
    expect(seen[0]!.targetEditable, 'the target reads as not editable').toBe(false);
    expect(cancelled, 'the Backspace default is cancelled').toBe(1);
  });

  it('M124 (Backspace default): the default is cancelled once in play and not for a repeat, a modifier, a composition, or a pause', async () => {
    const driver = await loadDriver();
    const listeners = new Set<(ev: unknown) => void>();
    const target = {
      addEventListener: (_type: string, fn: (ev: unknown) => void) => listeners.add(fn),
      removeEventListener: (_type: string, fn: (ev: unknown) => void) => listeners.delete(fn),
    };
    const seen: Record<string, unknown>[] = [];
    driver.attachKeyboard(target, {
      pressKey: async (event: Record<string, unknown>) => {
        seen.push(event);
      },
    });
    const emit = (extra: Record<string, unknown>): number => {
      let cancelled = 0;
      for (const fn of listeners) {
        fn({
          key: 'Backspace',
          target: { tagName: 'BODY' },
          preventDefault: () => {
            cancelled++;
          },
          ...extra,
        });
      }
      return cancelled;
    };
    expect(emit({}), 'a plain Backspace cancels the default once').toBe(1);
    for (const extra of [
      { repeat: true },
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { isComposing: true },
      { target: { tagName: 'INPUT' } },
    ]) {
      expect(emit(extra), `the default holds for ${JSON.stringify(extra)}`).toBe(0);
    }
    expect(seen, 'every key reaches the player').toHaveLength(7);
  });

  it('M124 (pause): a paused player cancels no Backspace default and the key still reaches the view', async () => {
    const driver = await loadDriver();
    const listeners = new Set<(ev: unknown) => void>();
    const target = {
      addEventListener: (_type: string, fn: (ev: unknown) => void) => listeners.add(fn),
      removeEventListener: (_type: string, fn: (ev: unknown) => void) => listeners.delete(fn),
    };
    const seen: Record<string, unknown>[] = [];
    const paused = {
      pressKey: async (event: Record<string, unknown>) => {
        seen.push(event);
      },
      acceptsInput: false,
    };
    driver.attachKeyboard(target, paused);
    let cancelled = 0;
    for (const fn of listeners) {
      fn({
        key: 'Backspace',
        target: { tagName: 'BODY' },
        preventDefault: () => {
          cancelled++;
        },
      });
    }
    expect(cancelled, 'a paused game cancels no default').toBe(0);
    expect(seen, 'the key still reaches the view').toHaveLength(1);

    // The views give the key to the player only while the run plays.
    expect(requireGameFile('view/game.ts'), 'the 3D view gates the key on the running run').toContain(
      "run.kind === 'running'",
    );
    expect(requireGameFile('view2d/game.ts'), 'the 2D view gates the key on the blocked run').toContain(
      'blocked()',
    );
    for (const rel of ['view/game.ts', 'view2d/game.ts']) {
      expect(requireGameFile(rel), `${rel} reads acceptsInput`).toContain('acceptsInput');
    }
  });
});

// ---------------------------------------------------------------- the practice input guard

describe('M125: the practice input guard', () => {
  it('M125 (practice guard): hostile nested fields throw, a prototype key does not escape, and a valid input passes', async () => {
    const driver = await loadDriver();
    const guard = driver.requirePracticeInput;
    const base = { schemaVersion: 1, id: 'saved', level: 'A0', vocabulary: [], sentences: [] };
    const malformed: unknown[] = [
      { ...base, vocabulary: { 0: { id: 'w-a', term: 'a', translation: 'b' } } },
      { ...base, vocabulary: [{ id: 'w-a', term: 'a', translation: 'b', definition: 42 }] },
      { ...base, vocabulary: [{ id: 'w-a', term: 'a', translation: 'b', definition: null }] },
      { ...base, vocabulary: [{ id: 'w-a', term: 'a', translation: ['b'] }] },
      { ...base, vocabulary: [{ id: 'w-a', term: '   ', translation: 'b' }] },
      { ...base, vocabulary: [{ id: '', term: 'a', translation: 'b' }] },
      { ...base, vocabulary: [{ id: 'w-a', term: 'a', translation: '' }] },
      { ...base, vocabulary: [{ id: 'w-a', term: 'a', translation: 'b' }, { id: 'w-a', term: 'c', translation: 'd' }] },
      { ...base, sentences: [{ id: 's-a', text: 'Pip is brave.', words: [] }] },
      { ...base, sentences: [{ id: 's-a', text: 'Pip is brave.', words: 'Pip is brave.' }] },
      { ...base, sentences: [{ id: 's-a', text: 'Pip is brave.', words: ['Pip', 42] }] },
      { ...base, level: 'Z9' },
      { ...base, schemaVersion: '1' },
      { ...base, id: 7 },
      { ...base, extra: true },
      { ...base, vocabulary: null },
      { ...base, sentences: undefined },
      [{ id: 'w-brave', term: 'brave', translation: 'courageous' }],
    ];
    for (const value of malformed) {
      expect(() => guard(value), `the guard throws for ${JSON.stringify(value)}`).toThrow();
    }

    // A prototype key is an unknown key, so the strict schema throws and the prototype holds.
    const polluted = JSON.parse(
      '{"schemaVersion":1,"id":"saved","level":"A0","vocabulary":[],"sentences":[],"__proto__":{"tdPolluted":"yes"}}',
    );
    expect(() => guard(polluted), 'the guard throws for a prototype key').toThrow();
    expect(({} as Record<string, unknown>)['tdPolluted'], 'the prototype holds no key').toBeUndefined();
    const pollutedWord = JSON.parse(
      '{"schemaVersion":1,"id":"saved","level":"A0","vocabulary":[{"id":"w-a","term":"a","translation":"b","__proto__":{"tdPolluted":"yes"}}],"sentences":[]}',
    );
    expect(() => guard(pollutedWord), 'the guard throws for a prototype key in a word').toThrow();
    expect(({} as Record<string, unknown>)['tdPolluted'], 'the prototype holds no key').toBeUndefined();

    // A long term and empty arrays are valid, and the guard gives the input back unchanged.
    const long = {
      ...base,
      vocabulary: [{ id: 'w-a', term: 'a'.repeat(100000), translation: 'b' }],
    };
    expect(guard(long), 'a long term passes').toBe(long);
    const empty = { ...base };
    expect(guard(empty), 'empty arrays pass').toBe(empty);
  });
});

// ---------------------------------------------------------------- the tile tray layout

describe('M130 M131 M132: the tile tray layout at extreme sizes', () => {
  const SIZES: readonly (readonly [number, number, number])[] = [
    [0, 0, 0],
    [1, 1, 1],
    [-100, -100, -5],
    [Number.NaN, Number.NaN, Number.NaN],
    [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
    [390, 844, 0],
    [390, 844, -1],
    [390, 844, 1000000],
    [320, 568, 1000000],
    [360, 640, 8],
    [844, 390, 15],
    [5000, 1000, 100],
    [1000000, 1000000, 1000],
  ];

  it('M131 (viewport): the tray, the panel, and the scene stay inside the viewport at every size', async () => {
    const layout = await loadLayout();
    for (const [w, h, n] of SIZES) {
      const result = layout.tileTrayLayout(w, h, n);
      const width = Number.isFinite(w) ? Math.max(0, w) : 0;
      const height = Number.isFinite(h) ? Math.max(0, h) : 0;
      const tray = normRect(result.tray);
      const panel = normRect(result.panel);
      const scene = normRect(result.scene);
      const name = `${w}x${h} with ${n} tiles`;
      expect(allFinite(tray), `the tray holds no NaN at ${name}`).toBe(true);
      expect(allFinite(panel), `the panel holds no NaN at ${name}`).toBe(true);
      expect(allFinite(scene), `the scene holds no NaN at ${name}`).toBe(true);
      expect(insideViewport(tray, width, height), `the tray stays in the viewport at ${name}`).toBe(true);
      expect(insideViewport(panel, width, height), `the panel stays in the viewport at ${name}`).toBe(true);
      expect(insideViewport(scene, width, height), `the scene stays in the viewport at ${name}`).toBe(true);
    }
  });

  it('M132 (overlap): the panel, the scene, and the tray never overlap at any size', async () => {
    const layout = await loadLayout();
    for (const [w, h, n] of SIZES) {
      const result = layout.tileTrayLayout(w, h, n);
      const tray = normRect(result.tray);
      const panel = normRect(result.panel);
      const scene = normRect(result.scene);
      const name = `${w}x${h} with ${n} tiles`;
      expect(rectsOverlap(panel, scene), `the panel and the scene never overlap at ${name}`).toBe(false);
      expect(rectsOverlap(panel, tray), `the panel and the tray never overlap at ${name}`).toBe(false);
      expect(rectsOverlap(scene, tray), `the scene and the tray never overlap at ${name}`).toBe(false);
    }
  });

  it('M130 (tile size): the tile keeps 40 px at 390 px and the row count follows the row size', async () => {
    const layout = await loadLayout();
    const narrow = layout.tileTrayLayout(390, 844, 4);
    expect(narrow.tilePx, 'the tile is 40 px at 390 px').toBe(40);
    expect(narrow.gapPx, 'the gap is 6 px at 390 px').toBe(6);
    expect(narrow.paddingPx, 'the padding is 14 px at 390 px').toBe(14);
    expect(narrow.perRow, 'a row holds 8 tiles at 390 px').toBe(8);
    const wide = layout.tileTrayLayout(500, 844, 4);
    expect(wide.tilePx, 'the tile is 44 px at 500 px').toBe(44);
    expect(wide.gapPx, 'the gap is 8 px at 500 px').toBe(8);

    for (const [w, h, n] of SIZES) {
      const result = layout.tileTrayLayout(w, h, n);
      const name = `${w}x${h} with ${n} tiles`;
      expect(result.tilePx, `the tile keeps 40 px at ${name}`).toBeGreaterThanOrEqual(40);
      expect(result.gapPx, `the gap keeps 6 px at ${name}`).toBeGreaterThanOrEqual(6);
      expect(result.paddingPx, `the padding holds at ${name}`).toBeGreaterThanOrEqual(0);
      expect(result.perRow, `a row holds at least one tile at ${name}`).toBeGreaterThanOrEqual(1);
      expect(result.perRow, `a row holds at most 8 tiles at ${name}`).toBeLessThanOrEqual(8);
      const count = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
      expect(result.rows, `the row count follows the count at ${name}`).toBe(
        count === 0 ? 0 : Math.ceil(count / result.perRow),
      );
    }
  });
});

// ---------------------------------------------------------------- the scene places

describe('M126 M127: the scene places under hostile numbers', () => {
  it('M126 (enemy place): enemyPlace holds a finite place for NaN, 7, and -1', async () => {
    const scene = await loadScene();
    const step = scene.SCENE_LAYOUT.enemyStepM;
    const avatar = scene.avatarPlace(0);
    const start = scene.enemyPlace(6, 0);
    const avatarX = avatar[0] ?? 0;
    const startX = start[0] ?? 0;
    const enemyX = (distance: number): number => scene.enemyPlace(distance, 0)[0] ?? 0;
    expect(scene.enemyPlace(Number.NaN, 0), 'NaN gives the start place').toEqual(start);
    expect(scene.enemyPlace(7, 0), 'a distance above the start gives the start place').toEqual(start);
    expect(scene.enemyPlace(-1, 0), 'a negative distance gives the avatar place').toEqual(
      scene.enemyPlace(0, 0),
    );
    expect(scene.enemyPlace(0, 0), 'the avatar place holds the avatar').toEqual(scene.avatarPlace(0));
    expect(startX, 'the enemy starts to the left of the avatar').toBeLessThan(avatarX);
    expect(enemyX(3), 'the enemy stands three steps from the avatar').toBeCloseTo(avatarX - 3 * step, 6);
    expect(enemyX(6), 'the enemy stands six steps from the avatar').toBeCloseTo(avatarX - 6 * step, 6);
    expect(enemyX(5), 'the enemy walks to the right as the distance grows').toBeGreaterThan(enemyX(6));
    for (const distance of [Number.NaN, -1, 0, 3, 6, 7, Number.POSITIVE_INFINITY]) {
      const place = scene.enemyPlace(distance, 0.25);
      expect(place.every((n) => Number.isFinite(n)), `the place holds no NaN for ${distance}`).toBe(true);
      expect(place[1], 'the ground height holds').toBe(0.25);
    }
  });

  it('M127 (ground height): groundSurfaceY of a box with non-finite bounds is 0', async () => {
    const scene = await loadScene();
    const empty = new THREE.Object3D();
    expect(scene.groundSurfaceY(empty), 'an empty root gives 0').toBe(0);

    const infinite = new THREE.Object3D();
    const high = new THREE.Object3D();
    high.position.set(0, Number.POSITIVE_INFINITY, 0);
    infinite.add(high);
    expect(scene.groundSurfaceY(infinite), 'an infinite bound gives 0').toBe(0);

    const notANumber = new THREE.Object3D();
    const broken = new THREE.Object3D();
    broken.position.set(0, Number.NaN, 0);
    notANumber.add(broken);
    expect(scene.groundSurfaceY(notANumber), 'a NaN bound gives 0').toBe(0);

    const geometry = new THREE.BoxGeometry(1, 1, 1);
    geometry.translate(0, 0.5, 0);
    const mesh = new THREE.Mesh(geometry);
    const root = new THREE.Group();
    root.add(mesh);
    expect(scene.groundSurfaceY(root), 'a finite box gives its top').toBe(1);
  });
});

// ---------------------------------------------------------------- the shared host mode switch

describe('M108 M109: the shared host mode switch', () => {
  async function hostParts(): Promise<{
    host: typeof import('@reading-advantage/advantage-play-kit-3d/host');
    briefing: unknown;
    story: unknown;
    manifest: unknown;
    translate: (key: string) => string;
  }> {
    const host = await import('@reading-advantage/advantage-play-kit-3d/host');
    const catalog = await loadStrings();
    const i18n = createI18n([catalog as unknown as Catalog]).scope('typingDuel');
    const { briefing } = await loadBriefing();
    const { manifest } = await loadManifest();
    return {
      host,
      briefing: briefing(i18n, FIXTURE),
      story: FIXTURE,
      manifest,
      translate: (key: string): string => key,
    };
  }

  it('M108 (mode labels): the game mode switch holds the two modes with the catalog labels', async () => {
    const catalog = await loadStrings();
    const i18n = createI18n([catalog as unknown as Catalog]).scope('typingDuel');
    const index = await import('../../src/typing-duel/index.js');
    const switches = index.cartridge.modeSwitch?.(i18n);
    expect(switches, 'the cartridge exposes the mode switches').toBeDefined();
    expect(switches!.modes.map((choice) => choice.mode)).toEqual(['keyboard', 'touch']);
    expect(switches!.modes[0]!.label, 'the keyboard label comes from the catalog').toBe(
      i18n.t('hud.modeKeyboard'),
    );
    expect(switches!.modes[1]!.label, 'the touch label comes from the catalog').toBe(
      i18n.t('hud.modeTouch'),
    );
    expect(switches!.modes[0]!.label, 'the keyboard label is not the empty string').not.toBe('');
    expect(switches!.modes[0]!.label, 'the keyboard label is not the dotted key').not.toBe(
      'hud.modeKeyboard',
    );
    expect(switches!.modes[1]!.label, 'the touch label is not the dotted key').not.toBe('hud.modeTouch');
  });

  it('M109 (host switch): a cartridge without a mode switch shows no switch and the host reads no mode', async () => {
    const { host, briefing, story, manifest, translate } = await hostParts();
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    const el = { innerHTML: '' } as unknown as HTMLElement;
    host.renderBriefing(el, briefing as never, story as never, manifest as never, '⌨️', translate, undefined);
    expect(el.innerHTML, 'a cartridge without a switch shows no switch').not.toContain('data-choose-mode');
    expect(el.innerHTML, 'a cartridge without a switch shows no switch group').not.toContain('mode-switch');
    expect(el.innerHTML.length, 'the briefing still renders').toBeGreaterThan(0);
    expect(host.chosenMode({ querySelector: () => null } as unknown as HTMLElement)).toBeUndefined();
  });

  it('M109 (host switch): the host draws the two switches and reads the chosen one', async () => {
    const { host, briefing, story, manifest, translate } = await hostParts();
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    const el = { innerHTML: '' } as unknown as HTMLElement;
    host.renderBriefing(el, briefing as never, story as never, manifest as never, '⌨️', translate, {
      modes: [
        { mode: 'keyboard', label: 'Keyboard' },
        { mode: 'touch', label: 'Touch' },
      ],
    });
    expect(el.innerHTML, 'the host draws the keyboard switch').toContain('data-choose-mode="keyboard"');
    expect(el.innerHTML, 'the host draws the touch switch').toContain('data-choose-mode="touch"');
    expect(el.innerHTML, 'the host marks one switch as on').toContain('aria-pressed="true"');

    const attributes = new Map<string, string>();
    interface FakeButton {
      dataset: { chooseMode: string };
      setAttribute(name: string, value: string): void;
      getAttribute(name: string): string | null;
    }
    const makeButton = (mode: string): FakeButton => ({
      dataset: { chooseMode: mode },
      setAttribute: (name: string, value: string) => {
        attributes.set(`${mode}:${name}`, value);
      },
      getAttribute: (name: string) => attributes.get(`${mode}:${name}`) ?? null,
    });
    const keyboard = makeButton('keyboard');
    const touch = makeButton('touch');
    const holder = {
      querySelectorAll: () => [keyboard, touch],
    } as unknown as HTMLElement;
    host.pickMode(holder, { closest: () => touch } as unknown as HTMLElement);
    expect(touch.getAttribute('aria-pressed'), 'the pressed switch is on').toBe('true');
    expect(keyboard.getAttribute('aria-pressed'), 'the other switch is off').toBe('false');
    expect(
      host.chosenMode({
        querySelector: () => ({ dataset: { chooseMode: 'touch' } }),
      } as unknown as HTMLElement),
      'the host reads the chosen mode',
    ).toBe('touch');
    expect(
      host.chosenMode({
        querySelector: () => ({ dataset: { chooseMode: 'gamepad' } }),
      } as unknown as HTMLElement),
      'the host reads no mode from an unknown value',
    ).toBeUndefined();
  });

  it('M109 (host switch): a mode label with HTML characters shows as text', async () => {
    const { host, briefing, story, manifest, translate } = await hostParts();
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    const el = { innerHTML: '' } as unknown as HTMLElement;
    host.renderBriefing(el, briefing as never, story as never, manifest as never, '⌨️', translate, {
      modes: [
        { mode: 'keyboard', label: '<script>alert(1)</script>' },
        { mode: 'touch', label: '"><img src=x onerror=alert(1)>' },
      ],
    });
    expect(el.innerHTML, 'the label holds no raw script tag').not.toContain('<script');
    expect(el.innerHTML, 'the label shows as text').toContain('&lt;script&gt;');
    expect(el.innerHTML, 'the label holds no raw image tag').not.toContain('<img');
    expect(el.innerHTML, 'the label shows as text').toContain('&lt;img');
    expect(el.innerHTML, 'the switch keeps its mode').toContain('data-choose-mode="keyboard"');
  });
});

// ---------------------------------------------------------------- the completion path

describe('M117: the completion path', () => {
  it('M117 (double report): the run reports once when the sim sends the victory event twice', async () => {
    const driver = await loadDriver();
    const core = await loadCore();
    const bot = await loadBot();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    const original = sim.dispatch.bind(sim);
    sim.dispatch = (command) => {
      const events = original(command);
      const victory = events.find((event) => event.type === 'victory');
      return victory ? [...events, victory] : events;
    };
    const rec = makeRecorder();
    let calls = 0;
    const player = new driver.TypingDuelPlayer({
      sim,
      story: { id: 'saved', level: 'A0' },
      seed: 7,
      presentation: rec.presentation,
      complete: () => {
        calls++;
      },
      now: () => 0,
    });
    await player.start();
    for (let step = 0; step < 400 && !player.finished; step++) {
      const command = bot.nextCommand(sim.state);
      if (!command) break;
      await player.dispatch(command);
    }
    expect(player.finished, 'the run ends').toBe(true);
    expect(sim.state.phase, 'the run wins').toBe('victory');
    expect(calls, 'the host is called once').toBe(1);
  });

  it('M117 (complete throws): a complete option that throws finishes the player once and never loops', async () => {
    const driver = await loadDriver();
    const core = await loadCore();
    const bot = await loadBot();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    let calls = 0;
    const player = new driver.TypingDuelPlayer({
      sim,
      story: { id: 'saved', level: 'A0' },
      seed: 7,
      presentation: {
        showItem: () => undefined,
        showTray: () => undefined,
        markLetter: () => undefined,
        markRemoved: () => undefined,
        wordDone: () => undefined,
        attemptFailed: () => undefined,
        setback: () => undefined,
        restShow: () => undefined,
        itemSolved: () => undefined,
        combo: () => undefined,
        enemyDown: () => undefined,
        setMode: () => undefined,
        victoryShow: () => undefined,
        popup: () => undefined,
        sfx: () => undefined,
        settle: () => undefined,
      },
      complete: () => {
        calls++;
        throw new Error('the host throws');
      },
      now: () => 0,
    });
    await player.start();
    let threw = false;
    for (let step = 0; step < 200 && !player.finished; step++) {
      const command = bot.nextCommand(sim.state);
      if (!command) break;
      try {
        await player.dispatch(command);
      } catch {
        threw = true;
        break;
      }
    }
    expect(threw, 'the throwing complete reaches the caller').toBe(true);
    expect(player.finished, 'the player finishes before the report').toBe(true);
    expect(calls, 'the host is called once').toBe(1);

    // The finished player takes no more command and never reports again.
    const before = structuredClone(sim.state);
    await player.dispatch({ type: 'letter', letter: 'b' });
    expect(sim.state, 'the finished player changes no state').toEqual(before);
    expect(calls, 'the host is called once').toBe(1);
  });
});
