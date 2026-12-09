/**
 * Typing Duel rules rows TD-R01 to TD-R12 (test strategy Part B, section 20).
 * FIXTURE, seed 7, and keyboard mode apply unless a row says otherwise.
 */
import { describe, expect, it } from 'vitest';
import { parsePracticeInput } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { practiceOf, storyGameEvidenceSchema } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { classBossDamage, starsOf } from '@reading-advantage/advantage-play-kit-3d/contracts';
import {
  FIXTURE,
  SPEC_TUNING,
  expectInvariants,
  loadCore,
  ofType,
  practiceWith,
  sentenceList,
  typeRight,
  typeWrong,
  types,
  wordList,
  type CoreModule,
  type TypingCommand,
  type TypingEvent,
  type TypingSim,
} from './helpers.js';

const PIP_SENTENCE = { id: 's-pip', text: 'Pip is brave.', words: ['Pip', 'is', 'brave.'] };

function solveCurrent(sim: TypingSim): TypingEvent[] {
  const startIndex = sim.state.itemIndex;
  let last: TypingEvent[] = [];
  while (sim.state.current && sim.state.itemIndex === startIndex && !sim.state.items[startIndex]!.solved) {
    last = typeRight(sim);
  }
  return last;
}

describe('typing-duel rules', () => {
  it('TD-R01 Normal start', async () => {
    const core = await loadCore();
    expect(parsePracticeInput(FIXTURE)).toEqual(FIXTURE);
    expect(core.TUNING).toMatchObject(SPEC_TUNING);

    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    const before = sim.state;
    expect(before.started).toBe(false);
    expect(before.phase).toBe('playing');
    expect(before.items.map((i) => i.id)).toEqual(['w-brave', 'w-puppy', 'w-school', 'w-garden', 's-pip']);
    expect(before.itemIndex).toBe(0);
    expect(before.current).toMatchObject({
      itemId: 'w-brave',
      kind: 'word',
      expectedLetters: ['b', 'r', 'a', 'v', 'e'],
    });
    expect(before.enemyKind).toBe('skeleton');
    expect(before.enemyDistance).toBe(6);
    expect(before.courage).toBe(5);
    expect(before.maxCourage).toBe(5);
    expect(before.streak).toBe(0);
    expect(before.score).toBe(0);
    expect(before.mode).toBe('keyboard');

    const touch = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    expect(touch.state.mode).toBe('touch');

    const events = sim.dispatch({ type: 'start' });
    expect(types(events)).toEqual(['itemShown', 'tileTrayShown']);
    expect(events[0]).toMatchObject({ itemIndex: 0, itemId: 'w-brave', kind: 'word', label: 'brave', tokenCount: 1 });
    expect(events[1]).toMatchObject({ tokenIndex: 0 });
    expect(ofType(events, 'tileTrayShown')[0]!.tray).toHaveLength(8);
    expect(sim.state.started).toBe(true);
    expect(core.recordsOf(sim.state)).toEqual([{ itemId: 'w-brave', cueKind: 'fallback', mode: 'keyboard' }]);
  });

  it('TD-R02 Normal right word', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    sim.dispatch({ type: 'start' });

    const letters = ['b', 'r', 'a', 'v'];
    const prefixes = ['b', 'br', 'bra', 'brav'];
    for (let i = 0; i < letters.length; i++) {
      const expectedTile = sim.state.current!.tray.find((t) => !t.used && t.letter === letters[i])!;
      const events = sim.dispatch({ type: 'letter', letter: letters[i]! });
      expect(types(events)).toEqual(['letterEntered']);
      const entered = ofType(events, 'letterEntered')[0]!;
      expect(entered.prefix).toBe(prefixes[i]);
      expect(entered.tileId).not.toBeNull();
      expect(entered.tileId).toBe(expectedTile.id);
      expect(sim.state.items[0]!.attempts).toBe(0);
    }

    const last = sim.dispatch({ type: 'letter', letter: 'e' });
    expect(types(last)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'enemyDefeated', 'itemShown', 'tileTrayShown']);
    expect(sim.state.items[0]).toMatchObject({ attempts: 1, wrongAttempts: 0, correctFirstTry: true, solved: true });
    expect(ofType(last, 'itemSolved')[0]).toMatchObject({ itemId: 'w-brave', attempts: 1, correctFirstTry: true, score: 15, streak: 1 });
    expect(ofType(last, 'enemyDefeated')[0]).toMatchObject({ enemyId: 'e-0-skeleton', kind: 'skeleton', itemId: 'w-brave' });
    expect(sim.state.itemIndex).toBe(1);
    expect(sim.state.current!.itemId).toBe('w-puppy');
    expect(sim.state.enemyKind).toBe('goblin-warrior');
    expect(sim.state.enemyDistance).toBe(6);
    expect(sim.state.score).toBe(15);

    const puppyLast = solveCurrent(sim);
    expect(sim.state.enemyKind).toBe('slime');
    const schoolLast = solveCurrent(sim);
    expect(ofType(schoolLast, 'enemyDefeated')[0]).toMatchObject({ enemyId: 'e-2-slime', kind: 'slime', itemId: 'w-school' });
    expect(sim.state.enemyKind).toBe('skeleton');
    expect(puppyLast.length).toBeGreaterThan(0);

    expect([0, 1, 2, 3, 4, 5, 6].map((i) => core.enemyKindOf(i))).toEqual([
      'skeleton',
      'goblin-warrior',
      'slime',
      'skeleton',
      'goblin-warrior',
      'slime',
      'skeleton',
    ]);
  });

  it('TD-R03 Error retype', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    const startEvents = sim.dispatch({ type: 'start' });
    const startTray = ofType(startEvents, 'tileTrayShown')[0]!.tray.map((t) => ({ id: t.id, letter: t.letter }));

    sim.dispatch({ type: 'letter', letter: 'b' });
    sim.dispatch({ type: 'letter', letter: 'r' });
    const failed = await typeWrong(sim);
    expect(types(failed)).toEqual(['attemptFailed', 'tileTrayShown']);
    expect(ofType(failed, 'attemptFailed')[0]).toMatchObject({
      entered: 'z',
      expected: 'a',
      attempts: 1,
      enemyDistance: 5,
      courage: 5,
    });
    expect(sim.state.current!.prefix).toBe('');
    expect(sim.state.enemyDistance).toBe(5);
    expect(sim.state.items[0]).toMatchObject({ attempts: 1, wrongAttempts: 1, solved: false });
    const newTray = sim.state.current!.tray;
    expect(newTray.map((t) => ({ id: t.id, letter: t.letter }))).toEqual(startTray);
    expect(newTray.every((t) => !t.used)).toBe(true);

    const last = solveCurrent(sim);
    expect(sim.state.items[0]).toMatchObject({ attempts: 2, correctFirstTry: false, solved: true });
    expect(ofType(last, 'itemSolved')[0]).toMatchObject({ score: 10, streak: 0 });

    const fresh = core.createTypingDuel(FIXTURE, { seed: 7 });
    fresh.dispatch({ type: 'start' });
    const firstWrong = await typeWrong(fresh);
    expect(types(firstWrong)).toEqual(['attemptFailed', 'tileTrayShown']);
    expect(fresh.state.items[0]!.attempts).toBe(1);
  });

  it('TD-R04 Sentence steps', async () => {
    const core = await loadCore();
    const input = practiceWith([], [PIP_SENTENCE]);
    const sim = core.createTypingDuel(input, { seed: 7 });
    const startEvents = sim.dispatch({ type: 'start' });
    expect(sim.state.current).toMatchObject({ kind: 'sentence' });
    expect(sim.state.enemyKind).toBe('skeleton');
    expect(ofType(startEvents, 'itemShown')[0]).toMatchObject({ tokenCount: 3 });

    const wrong = await typeWrong(sim);
    expect(ofType(wrong, 'attemptFailed')[0]).toMatchObject({ enemyDistance: 5, attempts: 1 });

    sim.dispatch({ type: 'letter', letter: 'i' });
    const pipDone = sim.dispatch({ type: 'letter', letter: 'p' });
    expect(types(pipDone)).toEqual(['letterEntered', 'wordCompleted', 'tileTrayShown']);
    expect(ofType(pipDone, 'wordCompleted')[0]).toMatchObject({ tokenIndex: 0, attempts: 2, enemyDistance: 6 });
    expect(ofType(pipDone, 'tileTrayShown')[0]).toMatchObject({ tokenIndex: 1 });
    expect(ofType(pipDone, 'tileTrayShown')[0]!.tray).toHaveLength(5);

    sim.dispatch({ type: 'letter', letter: 'i' });
    const isDone = sim.dispatch({ type: 'letter', letter: 's' });
    expect(ofType(isDone, 'wordCompleted')[0]).toMatchObject({ tokenIndex: 1, attempts: 3, enemyDistance: 6 });

    const wrong1 = await typeWrong(sim);
    expect(ofType(wrong1, 'attemptFailed')[0]).toMatchObject({ enemyDistance: 5, attempts: 4 });
    const wrong2 = await typeWrong(sim);
    expect(ofType(wrong2, 'attemptFailed')[0]).toMatchObject({ enemyDistance: 4, attempts: 5 });

    const last = solveCurrent(sim);
    expect(types(last)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'enemyDefeated', 'victory']);
    expect(ofType(last, 'wordCompleted')[0]).toMatchObject({ tokenIndex: 2, attempts: 6, enemyDistance: 4 });
    expect(sim.state.items[0]).toMatchObject({ attempts: 6, correctFirstTry: false, solved: true });

    // A right word at distance 4 steps back to 5. A reset to 6 fails this case (M05).
    const stepSim = core.createTypingDuel(input, { seed: 7 });
    stepSim.dispatch({ type: 'start' });
    await typeWrong(stepSim);
    await typeWrong(stepSim);
    expect(stepSim.state.enemyDistance).toBe(4);
    stepSim.dispatch({ type: 'letter', letter: 'i' });
    const stepped = stepSim.dispatch({ type: 'letter', letter: 'p' });
    expect(types(stepped)).toEqual(['letterEntered', 'wordCompleted', 'tileTrayShown']);
    expect(ofType(stepped, 'wordCompleted')[0]).toMatchObject({ tokenIndex: 0, attempts: 3, enemyDistance: 5 });
    expect(stepSim.state.enemyDistance).toBe(5);
  });

  it('TD-R05 Sentence first try', async () => {
    const core = await loadCore();
    const input = practiceWith([], [PIP_SENTENCE]);
    const sim = core.createTypingDuel(input, { seed: 7 });
    sim.dispatch({ type: 'start' });

    const results: TypingEvent[][] = [];
    while (sim.state.phase === 'playing') {
      const events = typeRight(sim);
      results.push(events);
      expect(sim.state.enemyDistance).toBe(6);
    }
    expect(results.length).toBeGreaterThan(0);
    expect(types(results[0]!)).toEqual(['letterEntered']);
    expect(types(results[1]!)).toEqual(['letterEntered', 'wordCompleted', 'tileTrayShown']);
    expect(types(results[results.length - 1]!)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'enemyDefeated', 'victory']);
    expect(sim.state.items[0]).toMatchObject({ attempts: 3, wrongAttempts: 0, correctFirstTry: true, solved: true });
    expect(sim.state.score).toBe(15);
    const evidenceItems = core.evidenceItemsOf(sim.state);
    expect(evidenceItems).toHaveLength(1);
    expect(evidenceItems[0]).toMatchObject({ itemId: 's-pip' });
  });

  it('TD-R06 Setback keeps the item', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    sim.dispatch({ type: 'start' });

    const distances: number[] = [];
    for (let i = 0; i < 5; i++) {
      const events = await typeWrong(sim);
      expect(types(events)).toEqual(['attemptFailed', 'tileTrayShown']);
      distances.push(ofType(events, 'attemptFailed')[0]!.enemyDistance);
    }
    expect(distances).toEqual([5, 4, 3, 2, 1]);

    const sixth = await typeWrong(sim);
    expect(types(sixth)).toEqual(['attemptFailed', 'setback', 'enemyReset', 'tileTrayShown']);
    expect(ofType(sixth, 'attemptFailed')[0]).toMatchObject({ enemyDistance: 0, courage: 5 });
    expect(ofType(sixth, 'setback')[0]).toMatchObject({ courage: 4 });
    expect(ofType(sixth, 'enemyReset')[0]).toMatchObject({ distance: 6 });
    expect(sim.state.courage).toBe(4);
    expect(sim.state.enemyDistance).toBe(6);
    expect(sim.state.itemIndex).toBe(0);
    expect(sim.state.current!.itemId).toBe('w-brave');
    expect(sim.state.items[0]).toMatchObject({ attempts: 6, wrongAttempts: 6, solved: false });
    expect(sim.state.current!.prefix).toBe('');
    expect(sim.state.phase).toBe('playing');
    expect(sim.state.score).toBe(0);
    expect(sim.state.streak).toBe(0);

    solveCurrent(sim);
    expect(sim.state.items[0]).toMatchObject({ attempts: 7, correctFirstTry: false, solved: true });
  });

  it('TD-R07 Rest at courage 0', async () => {
    const core = await loadCore();
    const input = practiceWith([{ id: 'w-brave', term: 'brave', translation: 'courageous' }], []);
    const sim = core.createTypingDuel(input, { seed: 7 });
    sim.dispatch({ type: 'start' });

    const setbackCourage: number[] = [];
    let fifthEvents: TypingEvent[] = [];
    for (let setback = 1; setback <= 5; setback++) {
      let events: TypingEvent[] = [];
      for (let i = 0; i < 6; i++) events = await typeWrong(sim);
      expect(types(events)).toContain('setback');
      setbackCourage.push(ofType(events, 'setback')[0]!.courage);
      if (setback === 5) fifthEvents = events;
    }
    expect(setbackCourage.slice(0, 4)).toEqual([4, 3, 2, 1]);
    expect(types(fifthEvents)).toEqual(['attemptFailed', 'setback', 'enemyReset', 'rest', 'tileTrayShown']);
    expect(ofType(fifthEvents, 'setback')[0]).toMatchObject({ courage: 0 });
    expect(ofType(fifthEvents, 'rest')[0]).toMatchObject({ courage: 3 });
    expect(sim.state.courage).toBe(3);
    expect(sim.state.phase).toBe('playing');
    expect(sim.state.current).not.toBeNull();
    expect(ofType(fifthEvents, 'victory')).toHaveLength(0);

    let sixthEvents: TypingEvent[] = [];
    for (let i = 0; i < 6; i++) sixthEvents = await typeWrong(sim);
    expect(ofType(sixthEvents, 'setback')[0]).toMatchObject({ courage: 2 });
    expect(ofType(sixthEvents, 'rest')).toHaveLength(0);

    const loopSim = core.createTypingDuel(input, { seed: 7 });
    loopSim.dispatch({ type: 'start' });
    let rests = 0;
    for (let i = 0; i < 100; i++) {
      const events = await typeWrong(loopSim);
      rests += ofType(events, 'rest').length;
      await expectInvariants(loopSim);
    }
    expect(rests).toBeGreaterThanOrEqual(3);

    const endSim = core.createTypingDuel(input, { seed: 7 });
    endSim.dispatch({ type: 'start' });
    for (let i = 0; i < 30; i++) await typeWrong(endSim);
    const last = solveCurrent(endSim);
    expect(types(last)).toContain('victory');
    const { evidence, results } = core.resultsOf(endSim.state, { id: 'saved', level: 'A0' }, 7, 1000);
    expect(results.totalAttempts).toBe(31);
    expect(results.correctAnswers).toBe(1);
    expect(evidence.items[0]).toMatchObject({ attempts: 31, correctFirstTry: false, solved: true });
  });

  it('TD-R08 Cosmetic combo', async () => {
    const core = await loadCore();
    const input = practiceWith(wordList(6), []);

    const simA = core.createTypingDuel(input, { seed: 7 });
    simA.dispatch({ type: 'start' });
    const lastA: TypingEvent[][] = [];
    while (simA.state.phase === 'playing') {
      const startIndex = simA.state.itemIndex;
      let last: TypingEvent[] = [];
      while (simA.state.current && simA.state.itemIndex === startIndex && !simA.state.items[startIndex]!.solved) {
        last = typeRight(simA);
        await expectInvariants(simA);
      }
      lastA.push(last);
    }
    expect(lastA).toHaveLength(6);
    expect(types(lastA[0]!)).not.toContain('comboFired');
    expect(types(lastA[1]!)).not.toContain('comboFired');
    expect(types(lastA[2]!)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'comboFired', 'enemyDefeated', 'itemShown', 'tileTrayShown']);
    expect(ofType(lastA[2]!, 'comboFired')[0]).toMatchObject({ streak: 3 });
    expect(types(lastA[3]!)).not.toContain('comboFired');
    expect(types(lastA[4]!)).not.toContain('comboFired');
    expect(types(lastA[5]!)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'comboFired', 'enemyDefeated', 'victory']);
    expect(ofType(lastA[5]!, 'comboFired')[0]).toMatchObject({ streak: 6 });
    expect(simA.state.comboFiredCount).toBe(2);
    expect(simA.state.bestStreak).toBe(6);
    expect(simA.state.score).toBe(90);

    const simB = core.createTypingDuel(input, { seed: 7 });
    simB.dispatch({ type: 'start' });
    const streaks: number[] = [];
    const comboItems: number[] = [];
    for (let item = 0; item < 6; item++) {
      if (item === 1) await typeWrong(simB);
      const startIndex = simB.state.itemIndex;
      let last: TypingEvent[] = [];
      while (simB.state.current && simB.state.itemIndex === startIndex && !simB.state.items[startIndex]!.solved) {
        last = typeRight(simB);
        await expectInvariants(simB);
      }
      streaks.push(ofType(last, 'itemSolved')[0]!.streak);
      if (ofType(last, 'comboFired').length > 0) comboItems.push(item);
    }
    expect(streaks).toEqual([1, 0, 1, 2, 3, 4]);
    expect(comboItems).toEqual([4]);
    expect(simB.state.comboFiredCount).toBe(1);
    expect(simB.state.bestStreak).toBe(4);
    expect(simB.state.score).toBe(85);
  });

  it('TD-R09 Round caps', async () => {
    const core = await loadCore();
    const input = practiceWith(wordList(12), sentenceList(10));
    const items = core.itemsOf(input);
    expect(items).toHaveLength(18);
    expect(items).toHaveLength(core.TUNING.wordLimit + core.TUNING.sentenceLimit);
    expect(items.slice(0, 10).map((i) => i.id)).toEqual(['w-0', 'w-1', 'w-2', 'w-3', 'w-4', 'w-5', 'w-6', 'w-7', 'w-8', 'w-9']);
    expect(items.slice(10).map((i) => i.id)).toEqual(['s-0', 's-1', 's-2', 's-3', 's-4', 's-5', 's-6', 's-7']);
    expect(items.every((i) => i.attempts === 0 && i.wrongAttempts === 0 && !i.correctFirstTry && !i.solved)).toBe(true);

    const sim = core.createTypingDuel(input, { seed: 7 });
    expect(sim.state.items.map((i) => i.id)).toEqual(items.map((i) => i.id));

    const filtered = practiceWith(
      [
        { id: 'w-bad-1', term: '123', translation: 'bad' },
        { id: 'w-bad-2', term: 'ABC', translation: 'bad' },
        ...wordList(12).map((w, i) => ({ ...w, id: `w-t-${i}` })),
      ],
      [],
    );
    expect(core.itemsOf(filtered).map((i) => i.id)).toEqual(['w-t-0', 'w-t-1', 'w-t-2', 'w-t-3', 'w-t-4', 'w-t-5', 'w-t-6', 'w-t-7', 'w-t-8', 'w-t-9']);
  });

  it('TD-R10 Auto tokens and untypable items', async () => {
    const core = await loadCore();
    expect(core.isTypableText('ABC')).toBe(false);
    expect(core.isTypableText('123')).toBe(false);
    expect(core.isTypableText('')).toBe(false);
    expect(core.isTypableText('OK. OK!')).toBe(false);
    expect(core.isTypableText('Pip')).toBe(true);
    expect(core.isTypableText('Say OK.')).toBe(true);

    const brave = { id: 'w-brave', term: 'brave', translation: 'courageous' };
    expect(
      core.itemsOf(
        practiceWith(
          [
            { id: 'w-abc', term: 'ABC', translation: 'bad' },
            { id: 'w-123', term: '123', translation: 'bad' },
            brave,
          ],
          [],
        ),
      ).map((i) => i.id),
    ).toEqual(['w-brave']);
    expect(core.itemsOf(practiceWith([], [{ id: 's-ok', text: 'OK. OK!', words: ['OK.', 'OK!'] }]))).toEqual([]);

    const saySim = core.createTypingDuel(
      practiceWith([], [{ id: 's-say', text: 'Say OK. now', words: ['Say', 'OK.', 'now'] }]),
      { seed: 7 },
    );
    saySim.dispatch({ type: 'start' });
    saySim.dispatch({ type: 'letter', letter: 'a' });
    const sayDone = saySim.dispatch({ type: 'letter', letter: 'y' });
    expect(types(sayDone)).toEqual(['letterEntered', 'wordCompleted', 'tileTrayShown']);
    expect(ofType(sayDone, 'wordCompleted')[0]).toMatchObject({ tokenIndex: 0 });
    expect(ofType(sayDone, 'tileTrayShown')[0]).toMatchObject({ tokenIndex: 2 });
    solveCurrent(saySim);
    expect(saySim.state.items[0]).toMatchObject({ attempts: 2, correctFirstTry: true });

    const beSim = core.createTypingDuel(
      practiceWith([], [{ id: 's-be', text: 'Be OK.', words: ['Be', 'OK.'] }]),
      { seed: 7 },
    );
    beSim.dispatch({ type: 'start' });
    const beLast = beSim.dispatch({ type: 'letter', letter: 'e' });
    expect(types(beLast)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'enemyDefeated', 'victory']);
    expect(beSim.state.items[0]).toMatchObject({ attempts: 1 });

    const leadSim = core.createTypingDuel(
      practiceWith([], [{ id: 's-lead', text: 'OK. Be', words: ['OK.', 'Be'] }]),
      { seed: 7 },
    );
    const leadStart = leadSim.dispatch({ type: 'start' });
    expect(ofType(leadStart, 'tileTrayShown')[0]).toMatchObject({ tokenIndex: 1 });
    leadSim.dispatch({ type: 'letter', letter: 'e' });
    expect(leadSim.state.items[0]).toMatchObject({ attempts: 1, solved: true });

    const dontSim = core.createTypingDuel(
      practiceWith([{ id: 'w-dont', term: "don't", translation: 'do not' }], []),
      { seed: 7 },
    );
    dontSim.dispatch({ type: 'start' });
    solveCurrent(dontSim);
    expect(dontSim.state.items[0]).toMatchObject({ attempts: 1, solved: true });

    const nearSim = core.createTypingDuel(
      practiceWith([{ id: 'w-near', term: 'comes near', translation: 'approaches' }], []),
      { seed: 7 },
    );
    nearSim.dispatch({ type: 'start' });
    expect(nearSim.state.current!.expectedLetters).toHaveLength(9);
    solveCurrent(nearSim);
    expect(nearSim.state.items[0]).toMatchObject({ attempts: 1, solved: true });

    const untypable = practiceWith(
      [
        { id: 'w-a', term: 'ABC', translation: 'bad' },
        { id: 'w-d', term: 'DEF', translation: 'bad' },
        { id: 'w-g', term: 'GHI', translation: 'bad' },
        { id: 'w-j', term: 'JKL', translation: 'bad' },
      ],
      [],
    );
    const emptySim = core.createTypingDuel(untypable, { seed: 7 });
    expect(emptySim.state.phase).toBe('victory');
    expect(emptySim.state.current).toBeNull();
    expect(emptySim.state.items).toHaveLength(0);

    const noneSim = core.createTypingDuel(practiceWith([], []), { seed: 7 });
    expect(noneSim.state.phase).toBe('victory');
    expect(noneSim.state.current).toBeNull();

    const { evidence, results, outcome } = core.resultsOf(emptySim.state, { id: 'saved', level: 'A0' }, 7, 1000);
    expect(evidence.items).toEqual([]);
    expect(results).toMatchObject({ correctAnswers: 0, totalAttempts: 0, accuracy: 0, xp: 0, score: 0 });
    expect(outcome).toBe('victory');
    expect(storyGameEvidenceSchema.parse(evidence)).toEqual(evidence);
  });

  it('TD-R11 Victory, score, and the worked example', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    sim.dispatch({ type: 'start' });
    let last: TypingEvent[] = [];
    while (sim.state.phase === 'playing') last = solveCurrent(sim);
    expect(types(last)).toContain('victory');
    expect(sim.state.phase).toBe('victory');
    expect(sim.state.current).toBeNull();
    expect(sim.state.items.every((i) => i.solved)).toBe(true);
    expect(sim.state.score).toBe(75);
    const records = core.recordsOf(sim.state);
    expect(records).toHaveLength(5);
    expect(records.every((r) => r.cueKind === 'fallback')).toBe(true);

    const input = practiceWith(
      [
        { id: 'w-brave', term: 'brave', translation: 'courageous' },
        { id: 'w-puppy', term: 'puppy', translation: 'young dog' },
      ],
      [PIP_SENTENCE],
    );
    const run = core.createTypingDuel(input, { seed: 7 });
    run.dispatch({ type: 'start' });
    solveCurrent(run);
    await typeWrong(run);
    expect(run.state.enemyDistance).toBe(5);
    solveCurrent(run);
    solveCurrent(run);
    expect(run.state.phase).toBe('victory');

    const story = { id: 'saved', level: 'A0' as const };
    const { evidence, results, outcome } = core.resultsOf(run.state, story, 7, 1234.6);
    expect(evidence.items).toEqual([
      { itemId: 'w-brave', itemKind: 'word', label: 'brave', attempts: 1, correctFirstTry: true, solved: true },
      { itemId: 'w-puppy', itemKind: 'word', label: 'puppy', attempts: 2, correctFirstTry: false, solved: true },
      { itemId: 's-pip', itemKind: 'sentence', label: 'Pip is brave.', attempts: 3, correctFirstTry: true, solved: true },
    ]);
    for (const item of evidence.items) {
      expect(Object.keys(item).sort()).toEqual(['attempts', 'correctFirstTry', 'itemId', 'itemKind', 'label', 'solved']);
    }
    expect(practiceOf(evidence.items)).toEqual(['puppy']);
    expect(evidence.practice).toEqual(['puppy']);
    expect(evidence.durationMs).toBe(1235);
    expect(evidence.gameId).toBe('typing-duel');
    expect(evidence.inputId).toBe('saved');
    expect(evidence.level).toBe('A0');
    expect(evidence.seed).toBe(7);
    expect(results).toEqual({ accuracy: 0.5, xp: 1, score: 40, correctAnswers: 3, totalAttempts: 6 });
    expect(outcome).toBe('victory');
    expect(classBossDamage(results)).toBe(6);
    expect(starsOf(evidence)).toBe(1);
    expect(run.state.courage).toBe(5);
    expect(run.state.streak).toBe(1);
    expect(storyGameEvidenceSchema.parse(evidence)).toEqual(evidence);
    expect(core.resultsOf(run.state, story, 7, -5).evidence.durationMs).toBe(0);
  });

  it('TD-R12 Rejected commands and exports', async () => {
    const core = await loadCore();

    const before = core.createTypingDuel(FIXTURE, { seed: 7 });
    const beforeCommands: TypingCommand[] = [
      { type: 'letter', letter: 'b' },
      { type: 'tile', tileId: 't-0' },
      { type: 'backspace' },
      { type: 'setMode', mode: 'touch' },
      { type: 'setMode', mode: 'keyboard' },
    ];
    for (const command of beforeCommands) {
      const snap = before.snapshot();
      const events = before.dispatch(command);
      expect(types(events)).toEqual(['rejected']);
      expect(ofType(events, 'rejected')[0]).toMatchObject({ command: command.type });
      expect(before.snapshot()).toEqual(snap);
      expect(before.state.started).toBe(false);
    }

    const started = core.createTypingDuel(FIXTURE, { seed: 7 });
    expect(types(started.dispatch({ type: 'start' }))).toEqual(['itemShown', 'tileTrayShown']);
    const startedSnap = started.snapshot();
    const again = started.dispatch({ type: 'start' });
    expect(types(again)).toEqual(['rejected']);
    expect(ofType(again, 'rejected')[0]).toMatchObject({ command: 'start' });
    expect(started.snapshot()).toEqual(startedSnap);

    const one = core.createTypingDuel(practiceWith([{ id: 'w-brave', term: 'brave', translation: 'courageous' }], []), { seed: 7 });
    one.dispatch({ type: 'start' });
    solveCurrent(one);
    expect(one.state.phase).toBe('victory');
    const afterCommands: TypingCommand[] = [
      { type: 'start' },
      { type: 'letter', letter: 'b' },
      { type: 'tile', tileId: 't-0' },
      { type: 'backspace' },
      { type: 'setMode', mode: 'touch' },
    ];
    for (const command of afterCommands) {
      const snap = one.snapshot();
      const events = one.dispatch(command);
      expect(types(events)).toEqual(['rejected']);
      expect(ofType(events, 'rejected')[0]).toMatchObject({ command: command.type });
      expect(one.snapshot()).toEqual(snap);
    }

    const empty = core.createTypingDuel(practiceWith([], []), { seed: 7 });
    const emptyStart = empty.dispatch({ type: 'start' });
    expect(types(emptyStart)).toEqual(['rejected']);

    expect(core.TYPING_DUEL_EVENT_TYPES).toEqual([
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
    ]);
    expect(core.TYPING_DUEL_EVENT_TYPES).toHaveLength(15);
    expect(core.ENEMY_KINDS).toEqual(['skeleton', 'goblin-warrior', 'slime']);
    const exported = core as unknown as Record<string, unknown>;
    const names = [
      'itemsOf',
      'isTypableText',
      'enemyKindOf',
      'DISTRACTOR_COUNT',
      'TILE_ROW_MAX',
      'classifyKey',
      'expectedLettersOf',
      'makeLetterTray',
      'trayRows',
      'modeAfterKey',
      'wrongLetterFor',
      'TUNING',
      'createTypingDuel',
      'TYPING_DUEL_GAME_ID',
      'evidenceItemsOf',
      'evidenceOf',
      'scoreOf',
      'resultsOf',
      'recordsOf',
      'ENEMY_KINDS',
      'TYPING_DUEL_EVENT_TYPES',
    ];
    expect(names).toHaveLength(21);
    for (const name of names) {
      expect(typeof exported[name], name).not.toBe('undefined');
    }
    expect(core.TYPING_DUEL_GAME_ID).toBe('typing-duel');
  });
});
