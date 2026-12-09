/**
 * Typing Duel replay rows TD-P01 to TD-P03 (test strategy Part B, section 20).
 */
import { describe, expect, it } from 'vitest';
import { createRecorder, createRng } from '@reading-advantage/advantage-play-kit-3d/sim';
import {
  FIXTURE,
  expectInvariants,
  loadCore,
  ofType,
  practiceWith,
  tapDistractor,
  tapRight,
  typeRight,
  typeWrong,
  types,
  type TypingEvent,
  type TypingSim,
} from './helpers.js';

const ALL_EVENT_TYPES = [
  'itemShown',
  'tileTrayShown',
  'letterEntered',
  'letterRemoved',
  'wordCompleted',
  'attemptFailed',
  'setback',
  'enemyReset',
  'rest',
  'itemSolved',
  'comboFired',
  'enemyDefeated',
  'modeChanged',
  'rejected',
  'victory',
];

describe('typing-duel replay', () => {
  it('TD-P01 Replay equality', async () => {
    const core = await loadCore();
    const run = async () => {
      const sim = core.createTypingDuel(FIXTURE, { seed: 1234 });
      const rec = createRecorder(1234, sim);
      const events: TypingEvent[] = [];
      const dispatch = async (command: Parameters<TypingSim['dispatch']>[0]) => {
        const out = rec.dispatch(command);
        events.push(...out);
        await expectInvariants(rec);
        return out;
      };
      const asSim = rec as unknown as TypingSim;

      // Fixed part: every event type except victory.
      await dispatch({ type: 'start' });
      await dispatch({ type: 'start' });
      await dispatch({ type: 'letter', letter: 'b' });
      const usedTile = rec.state.current!.tray.find((t) => t.used)!;
      const usedEvents = await dispatch({ type: 'tile', tileId: usedTile.id });
      expect(types(usedEvents)).toEqual(['rejected']);
      expect(ofType(usedEvents, 'rejected')[0]).toMatchObject({ command: 'tile' });
      await dispatch({ type: 'backspace' });
      await dispatch({ type: 'setMode', mode: 'touch' });
      await dispatch({ type: 'setMode', mode: 'touch' });
      events.push(...tapDistractor(asSim));
      await expectInvariants(rec);
      await dispatch({ type: 'setMode', mode: 'keyboard' });
      for (let i = 0; i < 29; i++) {
        events.push(...(await typeWrong(asSim)));
        await expectInvariants(rec);
      }
      while (rec.state.phase === 'playing' && rec.state.itemIndex < 4) {
        const startIndex = rec.state.itemIndex;
        while (rec.state.current && rec.state.itemIndex === startIndex && !rec.state.items[startIndex]!.solved) {
          events.push(...typeRight(asSim));
          await expectInvariants(rec);
        }
      }
      // Seeded chaos part: ticks between commands, mode flips, right actions to the end.
      const chaos = createRng(99);
      for (let step = 0; rec.state.phase === 'playing'; step++) {
        if (step >= 2000) throw new Error('the chaos run did not end in 2000 steps');
        rec.tick();
        if (chaos.next() < 0.3) {
          const other = rec.state.mode === 'touch' ? 'keyboard' : 'touch';
          await dispatch({ type: 'setMode', mode: other });
        }
        if (rec.state.mode === 'touch') {
          events.push(...tapRight(asSim));
        } else {
          events.push(...typeRight(asSim));
        }
        await expectInvariants(rec);
      }
      expect(rec.state.phase).toBe('victory');
      return { events, snapshot: rec.snapshot(), replay: () => rec.replay((s) => core.createTypingDuel(FIXTURE, { seed: s })) };
    };

    const a = await run();
    const b = await run();
    expect(a.events).toEqual(b.events);
    expect(a.snapshot).toEqual(b.snapshot);
    expect(a.replay()).toEqual(a.snapshot);

    const seen = [...new Set(types(a.events))].sort();
    expect(seen).toEqual([...ALL_EVENT_TYPES].sort());
    expect(types(a.events).filter((t) => t === 'victory')).toHaveLength(1);
    expect(ofType(a.events, 'comboFired').length).toBeGreaterThan(0);
    expect(ofType(a.events, 'rest').length).toBeGreaterThan(0);
    expect(ofType(a.events, 'letterRemoved').length).toBeGreaterThan(0);
    expect(ofType(a.events, 'modeChanged').length).toBeGreaterThanOrEqual(3);
    expect(ofType(a.events, 'rejected').length).toBeGreaterThanOrEqual(2);

    const sim = core.createTypingDuel(FIXTURE, { seed: 5 });
    sim.dispatch({ type: 'start' });
    const snap = sim.snapshot();
    expect(snap).toEqual(sim.state);
    expect(snap).not.toBe(sim.state);
    snap.score = 9999;
    snap.items[0]!.attempts = 9999;
    expect(sim.state.score).not.toBe(9999);
    expect(sim.state.items[0]!.attempts).not.toBe(9999);
  });

  it('TD-P02 Seed effect on trays', async () => {
    const core = await loadCore();
    const traySequence = (seed: number) => {
      const sim = core.createTypingDuel(FIXTURE, { seed });
      const itemsBefore = structuredClone(sim.state.items);
      sim.dispatch({ type: 'start' });
      const trays: string[] = [];
      for (let item = 0; item < 3; item++) {
        trays.push(sim.state.current!.tray.map((t) => t.letter).join(''));
        const startIndex = sim.state.itemIndex;
        while (sim.state.current && sim.state.itemIndex === startIndex && !sim.state.items[startIndex]!.solved) {
          typeRight(sim);
        }
      }
      return { itemsBefore, joined: trays.join('|') };
    };

    const seven = traySequence(7);
    const eight = traySequence(8);
    const sevenAgain = traySequence(7);
    expect(eight.itemsBefore).toEqual(seven.itemsBefore);
    expect(eight.joined).not.toBe(seven.joined);
    expect(sevenAgain.joined).toBe(seven.joined);
    expect(sevenAgain.itemsBefore).toEqual(seven.itemsBefore);
  });

  it('TD-P03 No time pressure', async () => {
    const core = await loadCore();

    const before = core.createTypingDuel(FIXTURE, { seed: 7 });
    const beforeSnap = before.snapshot();
    for (let i = 0; i < 100; i++) expect(before.tick()).toEqual([]);
    expect(before.snapshot()).toEqual(beforeSnap);

    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    sim.dispatch({ type: 'start' });
    for (let i = 0; i < 7; i++) await typeWrong(sim);
    sim.dispatch({ type: 'letter', letter: 'b' });
    sim.dispatch({ type: 'letter', letter: 'r' });
    expect(sim.state.courage).toBe(4);
    expect(sim.state.enemyDistance).toBe(5);
    expect(sim.state.current!.prefix).toBe('br');
    expect(sim.state.items[0]!.attempts).toBe(7);
    const midSnap = sim.snapshot();
    for (let i = 0; i < 100; i++) expect(sim.tick()).toEqual([]);
    expect(sim.snapshot()).toEqual(midSnap);

    const done = core.createTypingDuel(
      practiceWith([{ id: 'w-brave', term: 'brave', translation: 'courageous' }], []),
      { seed: 7 },
    );
    done.dispatch({ type: 'start' });
    while (done.state.phase === 'playing') typeRight(done);
    expect(done.state.phase).toBe('victory');
    const doneSnap = done.snapshot();
    for (let i = 0; i < 100; i++) expect(done.tick()).toEqual([]);
    expect(done.snapshot()).toEqual(doneSnap);
  });

  it('TD-P04 Replay with the touch initial mode', async () => {
    const core = await loadCore();
    const runTouch = async () => {
      const sim = core.createTypingDuel(FIXTURE, { seed: 42, mode: 'touch' });
      const rec = createRecorder(42, sim);
      const events: TypingEvent[] = [];
      events.push(...rec.dispatch({ type: 'start' }));
      while (rec.state.phase === 'playing') {
        events.push(...tapRight(rec as unknown as TypingSim));
      }
      expect(rec.state.phase).toBe('victory');
      expect(core.recordsOf(rec.state)[0]).toEqual({ itemId: 'w-brave', cueKind: 'fallback', mode: 'touch' });
      return { rec, events };
    };

    const a = await runTouch();
    const b = await runTouch();
    expect(a.events).toEqual(b.events);
    expect(a.rec.snapshot()).toEqual(b.rec.snapshot());

    const replayed = a.rec.replay((s) => core.createTypingDuel(FIXTURE, { seed: s, mode: 'touch' }));
    expect(replayed).toEqual(a.rec.snapshot());

    const story = { id: 'saved', level: 'A0' as const };
    const evidenceA = core.resultsOf(a.rec.state, story, 42, 1000).evidence;
    const evidenceReplay = core.resultsOf(replayed, story, 42, 1000).evidence;
    expect(evidenceReplay).toEqual(evidenceA);

    const replayedDefault = a.rec.replay((s) => core.createTypingDuel(FIXTURE, { seed: s }));
    expect(core.recordsOf(replayedDefault)[0]).toMatchObject({ itemId: 'w-brave', mode: 'keyboard' });
    expect(replayedDefault).not.toEqual(a.rec.snapshot());
  });
});
