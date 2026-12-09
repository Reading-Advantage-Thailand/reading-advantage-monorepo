/**
 * Typing Duel input rows TD-I01 to TD-I12 (test strategy Part B, section 20).
 * FIXTURE, seed 7, and keyboard mode apply unless a row says otherwise.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '@reading-advantage/advantage-play-kit-3d/sim';
import {
  FIXTURE,
  loadCore,
  ofType,
  practiceWith,
  tapDistractor,
  tapOtherPosition,
  tapRight,
  typeRight,
  typeWrong,
  types,
  type KeyClass,
  type KeyEventLike,
  type TypingEvent,
  type TypingSim,
} from './helpers.js';

function solveByTaps(sim: TypingSim): TypingEvent[] {
  const startIndex = sim.state.itemIndex;
  let last: TypingEvent[] = [];
  while (sim.state.current && sim.state.itemIndex === startIndex && !sim.state.items[startIndex]!.solved) {
    last = tapRight(sim);
  }
  return last;
}

describe('typing-duel input', () => {
  it('TD-I01 Letter class', async () => {
    const core = await loadCore();
    const cases: { key: string; letter: string }[] = [];
    for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      cases.push({ key: ch, letter: ch.toLowerCase() });
    }
    expect(cases).toHaveLength(52);
    for (const c of cases) {
      expect(core.classifyKey({ key: c.key }), `key ${c.key}`).toEqual({ kind: 'letter', letter: c.letter });
    }
    expect(core.classifyKey({ key: 'a', code: 'KeyZ' })).toEqual({ kind: 'letter', letter: 'a' });
    expect(core.classifyKey({ key: '\u0E01', code: 'KeyA' })).toEqual({ kind: 'nonLatin' });
  });

  it('TD-I02 Backspace, space, and long keys', async () => {
    const core = await loadCore();
    expect(core.classifyKey({ key: 'Backspace' })).toEqual({ kind: 'backspace' });
    const ignored = [' ', 'Shift', 'Enter', 'Tab', 'Escape', 'ArrowLeft', 'Dead', 'Unidentified', 'Process'];
    expect(ignored).toHaveLength(9);
    for (const key of ignored) {
      expect(core.classifyKey({ key }), `key ${JSON.stringify(key)}`).toEqual({ kind: 'ignore' });
    }
  });

  it('TD-I03 Non-Latin class', async () => {
    const core = await loadCore();
    const keys = [
      '\u0E01',
      '\u0E51',
      '5',
      '.',
      '!',
      "'",
      '-',
      '\u00E9',
      '\u212A',
      '\u0130',
      '\u017F',
      '\uFF21',
    ];
    expect(keys).toHaveLength(12);
    for (const key of keys) {
      expect(core.classifyKey({ key }), `key ${JSON.stringify(key)}`).toEqual({ kind: 'nonLatin' });
    }
  });

  it('TD-I04 Ignored flags', async () => {
    const core = await loadCore();
    const flags = ['repeat', 'isComposing', 'ctrlKey', 'metaKey', 'altKey', 'targetEditable'] as const;
    const keys = ['a', 'Backspace', '\u0E01'];
    const normal: KeyClass[] = [{ kind: 'letter', letter: 'a' }, { kind: 'backspace' }, { kind: 'nonLatin' }];
    let cases = 0;
    for (const flag of flags) {
      for (let i = 0; i < keys.length; i++) {
        const event = { key: keys[i]!, [flag]: true } as unknown as KeyEventLike;
        expect(core.classifyKey(event), `${flag} with key ${keys[i]}`).toEqual({ kind: 'ignore' });
        cases++;
        expect(core.classifyKey({ key: keys[i]!, [flag]: false })).toEqual(normal[i]);
      }
    }
    expect(cases).toBe(18);
  });

  it('TD-I05 Expected letters and the wrong letter', async () => {
    const core = await loadCore();
    expect(core.expectedLettersOf('Pip')).toEqual(['i', 'p']);
    expect(core.expectedLettersOf("don't")).toEqual(['d', 'o', 'n', 't']);
    expect(core.expectedLettersOf('comes near')).toEqual(['c', 'o', 'm', 'e', 's', 'n', 'e', 'a', 'r']);
    expect(core.expectedLettersOf('brave.')).toEqual(['b', 'r', 'a', 'v', 'e']);
    expect(core.expectedLettersOf('Monday')).toEqual(['o', 'n', 'd', 'a', 'y']);
    expect(core.expectedLettersOf('ABC')).toEqual([]);
    expect(core.expectedLettersOf('123')).toEqual([]);
    expect(core.expectedLettersOf('')).toEqual([]);

    let cases = 0;
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      const wrong = core.wrongLetterFor(ch);
      expect(wrong).not.toBe(ch);
      expect(core.classifyKey({ key: wrong })).toEqual({ kind: 'letter', letter: wrong });
      cases++;
    }
    expect(cases).toBe(26);
    expect(core.wrongLetterFor('z')).toBe('q');
    expect(core.wrongLetterFor('a')).toBe('z');
  });

  it('TD-I06 Tray draw and the F22 edge', async () => {
    const core = await loadCore();
    const words = FIXTURE.vocabulary.map((w) => w.term);
    expect(words).toHaveLength(4);
    let cases = 0;
    for (const term of words) {
      const expected = core.expectedLettersOf(term);
      const expectedSet = new Set(expected);
      for (let seed = 1; seed <= 20; seed++) {
        const tray = core.makeLetterTray(expected, createRng(seed));
        expect(tray).toHaveLength(expected.length + core.DISTRACTOR_COUNT);
        expect(tray.map((t) => t.id)).toEqual(tray.map((_, i) => `t-${i}`));
        expect(tray.every((t) => /^[a-z]$/.test(t.letter))).toBe(true);
        expect(tray.every((t) => !t.used)).toBe(true);
        const distractors = tray.filter((t) => !expectedSet.has(t.letter)).map((t) => t.letter);
        expect(distractors).toHaveLength(core.DISTRACTOR_COUNT);
        expect(new Set(distractors).size).toBe(distractors.length);
        for (const letter of expectedSet) {
          expect(tray.filter((t) => t.letter === letter)).toHaveLength(expected.filter((e) => e === letter).length);
        }
        expect(core.makeLetterTray(expected, createRng(seed))).toEqual(tray);
        cases++;
      }
    }
    expect(cases).toBe(80);

    const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('');
    const edgeCases: [number, number][] = [
      [23, 3],
      [24, 2],
      [25, 1],
      [26, 0],
    ];
    for (const [distinct, expectedDistractors] of edgeCases) {
      const expected = alphabet.slice(0, distinct);
      const tray = core.makeLetterTray(expected, createRng(7));
      const distractors = tray.filter((t) => !expected.includes(t.letter)).map((t) => t.letter);
      expect(distractors).toHaveLength(expectedDistractors);
      expect(tray).toHaveLength(distinct + expectedDistractors);
      if (distinct === 24) {
        expect([...distractors].sort()).toEqual(['y', 'z']);
      }
    }
  });

  it('TD-I07 Repeated letters', async () => {
    const core = await loadCore();
    const expected = core.expectedLettersOf('puppy');
    const tray = core.makeLetterTray(expected, createRng(7));
    const count = (letter: string) => tray.filter((t) => t.letter === letter).length;
    expect(count('p')).toBe(3);
    expect(count('u')).toBe(1);
    expect(count('y')).toBe(1);
    const distractors = tray.filter((t) => !['p', 'u', 'y'].includes(t.letter));
    expect(distractors).toHaveLength(3);
    expect(new Set(tray.map((t) => t.id)).size).toBe(tray.length);

    const sim = core.createTypingDuel(
      practiceWith([{ id: 'w-puppy', term: 'puppy', translation: 'young dog' }], []),
      { seed: 7 },
    );
    sim.dispatch({ type: 'start' });
    expect(sim.state.current!.tray).toEqual(tray);
  });

  it('TD-I08 Wrong tile and tile completion', async () => {
    const core = await loadCore();

    // (a) distractor tap
    const simA = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    simA.dispatch({ type: 'start' });
    const trayBefore = simA.state.current!.tray.map((t) => ({ id: t.id, letter: t.letter }));
    const distractorTile = simA.state.current!.tray.find((t) => !['b', 'r', 'a', 'v', 'e'].includes(t.letter))!;
    const eventsA = tapDistractor(simA);
    expect(types(eventsA)).toEqual(['attemptFailed', 'tileTrayShown']);
    expect(ofType(eventsA, 'attemptFailed')[0]).toMatchObject({
      entered: distractorTile.letter,
      expected: 'b',
      attempts: 1,
      enemyDistance: 5,
    });
    expect(simA.state.current!.tray.map((t) => ({ id: t.id, letter: t.letter }))).toEqual(trayBefore);
    expect(simA.state.current!.tray.every((t) => !t.used)).toBe(true);

    // (b) in-word letter at another position
    const simB = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    simB.dispatch({ type: 'start' });
    const otherTile = simB.state.current!.tray.find((t) => !t.used && t.letter !== 'b' && ['b', 'r', 'a', 'v', 'e'].includes(t.letter))!;
    const eventsB = tapOtherPosition(simB);
    expect(types(eventsB)).toEqual(['attemptFailed', 'tileTrayShown']);
    expect(ofType(eventsB, 'attemptFailed')[0]).toMatchObject({
      entered: otherTile.letter,
      expected: 'b',
      attempts: 1,
      enemyDistance: 5,
    });

    // (c) right tap consumes exactly the tapped tile
    const simC = core.createTypingDuel(
      practiceWith([{ id: 'w-puppy', term: 'puppy', translation: 'young dog' }], []),
      { seed: 7, mode: 'touch' },
    );
    simC.dispatch({ type: 'start' });
    const pTiles = simC.state.current!.tray.filter((t) => t.letter === 'p');
    expect(pTiles).toHaveLength(3);
    const secondP = pTiles[1]!;
    const eventsC = simC.dispatch({ type: 'tile', tileId: secondP.id });
    expect(types(eventsC)).toEqual(['letterEntered']);
    expect(ofType(eventsC, 'letterEntered')[0]).toMatchObject({ letter: 'p', prefix: 'p', tileId: secondP.id });
    const usedAfter = simC.state.current!.tray.filter((t) => t.used).map((t) => t.id);
    expect(usedAfter).toEqual([secondP.id]);

    // (d) tap completes a sentence word
    const simD = core.createTypingDuel(
      practiceWith([], [{ id: 's-pip', text: 'Pip is brave.', words: ['Pip', 'is', 'brave.'] }]),
      { seed: 7, mode: 'touch' },
    );
    simD.dispatch({ type: 'start' });
    tapRight(simD);
    const tileBeforeD = simD.state.current!.tray.find((t) => !t.used && t.letter === 'p')!;
    const eventsD = tapRight(simD);
    expect(types(eventsD)).toEqual(['letterEntered', 'wordCompleted', 'tileTrayShown']);
    expect(ofType(eventsD, 'letterEntered')[0]!.tileId).toBe(tileBeforeD.id);

    // (e) tap completes items, the third first-try item, and the last item
    const simE = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    simE.dispatch({ type: 'start' });
    const lastPerItem: TypingEvent[][] = [];
    while (simE.state.phase === 'playing') {
      lastPerItem.push(solveByTaps(simE));
    }
    expect(lastPerItem).toHaveLength(5);
    expect(types(lastPerItem[0]!)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'enemyDefeated', 'itemShown', 'tileTrayShown']);
    expect(types(lastPerItem[2]!)).toEqual([
      'letterEntered',
      'wordCompleted',
      'itemSolved',
      'comboFired',
      'enemyDefeated',
      'itemShown',
      'tileTrayShown',
    ]);
    expect(types(lastPerItem[4]!)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'enemyDefeated', 'victory']);
    expect(ofType(lastPerItem[4]!, 'letterEntered')[0]!.tileId).not.toBeNull();

    // (f) wrong tile at distance 1, and at distance 1 with courage 1
    const simF = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    simF.dispatch({ type: 'start' });
    for (let i = 0; i < 5; i++) tapDistractor(simF);
    expect(simF.state.enemyDistance).toBe(1);
    const setbackEvents = tapDistractor(simF);
    expect(types(setbackEvents)).toEqual(['attemptFailed', 'setback', 'enemyReset', 'tileTrayShown']);

    for (let setback = 2; setback <= 4; setback++) {
      for (let i = 0; i < 6; i++) tapDistractor(simF);
    }
    expect(simF.state.courage).toBe(1);
    for (let i = 0; i < 5; i++) tapDistractor(simF);
    expect(simF.state.enemyDistance).toBe(1);
    const restEvents = tapDistractor(simF);
    expect(types(restEvents)).toEqual(['attemptFailed', 'setback', 'enemyReset', 'rest', 'tileTrayShown']);
    expect(ofType(restEvents, 'rest')[0]).toMatchObject({ courage: 3 });

    // (g) distractor tap with a partial prefix clears the prefix and restores every tile.
    const simG = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    simG.dispatch({ type: 'start' });
    const trayG = simG.state.current!.tray.map((t) => ({ id: t.id, letter: t.letter }));
    tapRight(simG);
    expect(simG.state.current!.prefix).toBe('b');
    const eventsG = tapDistractor(simG);
    expect(types(eventsG)).toEqual(['attemptFailed', 'tileTrayShown']);
    expect(ofType(eventsG, 'attemptFailed')[0]).toMatchObject({ expected: 'r', attempts: 1, enemyDistance: 5 });
    expect(simG.state.current!.prefix).toBe('');
    expect(simG.state.current!.tray.map((t) => ({ id: t.id, letter: t.letter }))).toEqual(trayG);
    expect(simG.state.current!.tray.every((t) => !t.used)).toBe(true);
    expect(simG.state.items[0]).toMatchObject({ attempts: 1, wrongAttempts: 1, solved: false });
    expect(simG.state.enemyDistance).toBe(5);
    solveByTaps(simG);
    expect(simG.state.items[0]).toMatchObject({ attempts: 2, correctFirstTry: false, solved: true });

    // (h) other-position tap with a partial prefix clears the prefix and restores every tile.
    const simH = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    simH.dispatch({ type: 'start' });
    const trayH = simH.state.current!.tray.map((t) => ({ id: t.id, letter: t.letter }));
    tapRight(simH);
    expect(simH.state.current!.prefix).toBe('b');
    const eventsH = tapOtherPosition(simH);
    expect(types(eventsH)).toEqual(['attemptFailed', 'tileTrayShown']);
    expect(ofType(eventsH, 'attemptFailed')[0]).toMatchObject({ expected: 'r', attempts: 1, enemyDistance: 5 });
    expect(simH.state.current!.prefix).toBe('');
    expect(simH.state.current!.tray.map((t) => ({ id: t.id, letter: t.letter }))).toEqual(trayH);
    expect(simH.state.current!.tray.every((t) => !t.used)).toBe(true);
    expect(simH.state.items[0]).toMatchObject({ attempts: 1, wrongAttempts: 1, solved: false });
    expect(simH.state.enemyDistance).toBe(5);
    solveByTaps(simH);
    expect(simH.state.items[0]).toMatchObject({ attempts: 2, correctFirstTry: false, solved: true });
  });

  it('TD-I09 Used and unknown tiles', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    sim.dispatch({ type: 'start' });
    const rightTile = sim.state.current!.tray.find((t) => !t.used && t.letter === 'b')!;
    sim.dispatch({ type: 'tile', tileId: rightTile.id });
    const snap = sim.snapshot();
    const again = sim.dispatch({ type: 'tile', tileId: rightTile.id });
    expect(types(again)).toEqual(['rejected']);
    expect(ofType(again, 'rejected')[0]).toMatchObject({ command: 'tile' });
    expect(sim.state.items[0]!.attempts).toBe(0);
    expect(sim.snapshot()).toEqual(snap);

    const unknown = ['t-99', '', 'T-0', 't-0 ', 'toString', '__proto__', 'constructor'];
    expect(unknown).toHaveLength(7);
    for (const tileId of unknown) {
      const before = sim.snapshot();
      const events = sim.dispatch({ type: 'tile', tileId });
      expect(types(events), `tile id ${JSON.stringify(tileId)}`).toEqual(['rejected']);
      expect(ofType(events, 'rejected')[0]).toMatchObject({ command: 'tile' });
      expect(sim.snapshot()).toEqual(before);
    }
  });

  it('TD-I10 Backspace', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    sim.dispatch({ type: 'start' });
    sim.dispatch({ type: 'letter', letter: 'b' });
    sim.dispatch({ type: 'letter', letter: 'r' });
    const removed1 = sim.dispatch({ type: 'backspace' });
    expect(types(removed1)).toEqual(['letterRemoved']);
    expect(ofType(removed1, 'letterRemoved')[0]).toMatchObject({ prefix: 'b' });
    expect(sim.state.current!.tray.filter((t) => t.used)).toHaveLength(1);
    const removed2 = sim.dispatch({ type: 'backspace' });
    expect(ofType(removed2, 'letterRemoved')[0]).toMatchObject({ prefix: '' });
    const snap = sim.snapshot();
    const third = sim.dispatch({ type: 'backspace' });
    expect(types(third)).toEqual(['rejected']);
    expect(sim.state.items[0]!.attempts).toBe(0);
    expect(sim.snapshot()).toEqual(snap);

    const touch = core.createTypingDuel(
      practiceWith([{ id: 'w-puppy', term: 'puppy', translation: 'young dog' }], []),
      { seed: 7, mode: 'touch' },
    );
    touch.dispatch({ type: 'start' });
    const pTiles = touch.state.current!.tray.filter((t) => t.letter === 'p');
    const firstP = pTiles[0]!;
    const thirdP = pTiles[2]!;
    touch.dispatch({ type: 'tile', tileId: firstP.id });
    touch.dispatch({ type: 'letter', letter: 'u' });
    touch.dispatch({ type: 'tile', tileId: thirdP.id });
    expect(touch.state.current!.prefix).toBe('pup');
    const removed = touch.dispatch({ type: 'backspace' });
    expect(ofType(removed, 'letterRemoved')[0]).toMatchObject({ prefix: 'pu' });
    const byId = new Map(touch.state.current!.tray.map((t) => [t.id, t.used]));
    expect(byId.get(firstP.id)).toBe(false);
    expect(byId.get(thirdP.id)).toBe(true);
    expect(byId.get(pTiles[1]!.id)).toBe(false);

    const failedSim = core.createTypingDuel(FIXTURE, { seed: 7 });
    failedSim.dispatch({ type: 'start' });
    failedSim.dispatch({ type: 'letter', letter: 'b' });
    await typeWrong(failedSim);
    expect(types(failedSim.dispatch({ type: 'backspace' }))).toEqual(['rejected']);

    const sentenceSim = core.createTypingDuel(
      practiceWith([], [{ id: 's-pip', text: 'Pip is brave.', words: ['Pip', 'is', 'brave.'] }]),
      { seed: 7 },
    );
    sentenceSim.dispatch({ type: 'start' });
    typeRight(sentenceSim);
    typeRight(sentenceSim);
    expect(sentenceSim.state.current!.tokenIndex).toBe(1);
    expect(types(sentenceSim.dispatch({ type: 'backspace' }))).toEqual(['rejected']);
    expect(sentenceSim.state.current!.tokenIndex).toBe(1);
  });

  it('TD-I11 Mode switch mid-word', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(
      practiceWith([{ id: 'w-puppy', term: 'puppy', translation: 'young dog' }], []),
      { seed: 7, mode: 'touch' },
    );
    sim.dispatch({ type: 'start' });
    tapRight(sim);
    expect(sim.state.current!.prefix).toBe('p');
    const trayBefore = sim.state.current!.tray.map((t) => ({ ...t }));
    const switched = sim.dispatch({ type: 'setMode', mode: 'keyboard' });
    expect(types(switched)).toEqual(['modeChanged']);
    expect(ofType(switched, 'modeChanged')[0]).toMatchObject({ mode: 'keyboard' });
    expect(sim.state.current!.prefix).toBe('p');
    expect(sim.state.items[0]!.attempts).toBe(0);
    expect(sim.state.current!.tray).toEqual(trayBefore);

    const uTile = sim.state.current!.tray.find((t) => !t.used && t.letter === 'u')!;
    const uEvents = sim.dispatch({ type: 'letter', letter: 'u' });
    expect(ofType(uEvents, 'letterEntered')[0]!.tileId).toBe(uTile.id);
    const back = sim.dispatch({ type: 'setMode', mode: 'touch' });
    expect(types(back)).toEqual(['modeChanged']);
    solveByTaps(sim);
    expect(sim.state.phase).toBe('victory');

    const freshTouch = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    freshTouch.dispatch({ type: 'start' });
    const sameSnap = freshTouch.snapshot();
    const sameMode = freshTouch.dispatch({ type: 'setMode', mode: 'touch' });
    expect(types(sameMode)).toEqual(['rejected']);
    expect(freshTouch.snapshot()).toEqual(sameSnap);

    const classes: { mode: 'keyboard' | 'touch'; cls: KeyClass }[] = [];
    for (const mode of ['keyboard', 'touch'] as const) {
      for (const cls of [
        { kind: 'letter', letter: 'a' },
        { kind: 'backspace' },
        { kind: 'nonLatin' },
        { kind: 'ignore' },
      ] as KeyClass[]) {
        classes.push({ mode, cls });
      }
    }
    expect(classes).toHaveLength(8);
    for (const c of classes) {
      const expected = c.cls.kind === 'letter' || c.cls.kind === 'backspace' ? 'keyboard' : c.mode;
      expect(core.modeAfterKey(c.mode, c.cls), `${c.mode} + ${c.cls.kind}`).toBe(expected);
    }

    const recSim = core.createTypingDuel(FIXTURE, { seed: 7 });
    recSim.dispatch({ type: 'start' });
    expect(core.recordsOf(recSim.state)).toEqual([{ itemId: 'w-brave', cueKind: 'fallback', mode: 'keyboard' }]);
    recSim.dispatch({ type: 'setMode', mode: 'touch' });
    expect(core.recordsOf(recSim.state)).toEqual([{ itemId: 'w-brave', cueKind: 'fallback', mode: 'keyboard' }]);
    let last: TypingEvent[] = [];
    while (recSim.state.current && !recSim.state.items[0]!.solved) last = typeRight(recSim);
    expect(types(last)).toContain('itemSolved');
    const records = core.recordsOf(recSim.state);
    expect(records).toHaveLength(2);
    expect(records[1]).toEqual({ itemId: 'w-puppy', cueKind: 'fallback', mode: 'touch' });
    expect(records.every((r) => r.cueKind === 'fallback')).toBe(true);
  });

  it('TD-I12 Tray rows', async () => {
    const core = await loadCore();
    expect(core.TILE_ROW_MAX).toBe(8);
    expect(core.DISTRACTOR_COUNT).toBe(3);
    const cases: [number, number][] = [
      [0, 0],
      [1, 1],
      [8, 1],
      [9, 2],
      [15, 2],
      [16, 2],
      [17, 3],
    ];
    expect(cases).toHaveLength(7);
    for (const [tiles, rows] of cases) {
      expect(core.trayRows(tiles), `${tiles} tiles`).toBe(rows);
    }
  });
});
