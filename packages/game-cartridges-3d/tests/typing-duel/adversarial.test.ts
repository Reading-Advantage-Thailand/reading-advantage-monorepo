import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { createRecorder, createRng } from '@reading-advantage/advantage-play-kit-3d/sim';
import {
  FIXTURE, expectInvariants, loadBot, loadCore, ofType, practiceWith, typeRight, types,
  type CoreModule, type KeyEventLike, type TypingCommand, type TypingEvent, type TypingMode, type TypingSim,
} from './helpers.js';

// Check whole event sequences, not only the presence of one event.
function checkOrder(core: CoreModule, events: TypingEvent[]) {
  const names = types(events);
  expect(names.length).toBeGreaterThan(0);
  expect(names.every((name) => core.TYPING_DUEL_EVENT_TYPES.includes(name))).toBe(true);
  const legal = [
    ['rejected'], ['itemShown', 'tileTrayShown'], ['letterEntered'], ['letterRemoved'], ['modeChanged'],
    ['letterEntered', 'wordCompleted', 'tileTrayShown'],
    ['attemptFailed', 'tileTrayShown'],
    ['attemptFailed', 'setback', 'enemyReset', 'tileTrayShown'],
    ['attemptFailed', 'setback', 'enemyReset', 'rest', 'tileTrayShown'],
  ];
  for (const combo of [false, true]) {
    const solved = ['letterEntered', 'wordCompleted', 'itemSolved', ...(combo ? ['comboFired'] : []), 'enemyDefeated'];
    legal.push([...solved, 'itemShown', 'tileTrayShown'], [...solved, 'victory']);
  }
  expect(legal).toContainEqual(names);
}

async function checkedDispatch(core: CoreModule, sim: TypingSim, command: unknown) {
  const before = sim.snapshot();
  const events = sim.dispatch(command as TypingCommand);
  checkOrder(core, events);
  if (events[0]?.type === 'rejected') expect(sim.snapshot()).toEqual(before);
  await expectInvariants(sim);
  expect(['keyboard', 'touch']).toContain(sim.state.mode);
  expect(sim.state.records.length).toBeLessThanOrEqual(sim.state.items.length);
  for (const item of sim.state.items) {
    expect(item.attempts).toBeGreaterThanOrEqual(item.wrongAttempts);
    expect(item.wrongAttempts).toBeGreaterThanOrEqual(0);
  }
  return events;
}

async function finish(core: CoreModule, sim: TypingSim) {
  const bot = await loadBot();
  for (let step = 0; sim.state.phase === 'playing' && step < 100; step++) {
    const command = bot.nextCommand(sim.state);
    expect(command).not.toBeNull();
    const events = await checkedDispatch(core, sim, command);
    expect(types(events)).not.toContain('rejected');
    expect(types(events)).not.toContain('attemptFailed');
  }
  expect(sim.state.phase).toBe('victory');
  expect(sim.state.items.every((item) => item.solved)).toBe(true);
}

describe('typing-duel adversarial core', () => {
  it('M24 M27: hostile key strings cannot enter a letter or switch to keyboard', async () => {
    const core = await loadCore();
    const keys = ['', '\0', '\u{1F600}', 'a\u0301', 'ab', 'a\n', '\u200B', '\u200D', '\uFEFF',
      '\u0E01', '\u212A', '\uD800', 'a'.repeat(1024 * 1024), 5, null, undefined];
    const sim = core.createTypingDuel(FIXTURE, { seed: 19, mode: 'touch' });
    await checkedDispatch(core, sim, { type: 'start' });
    const before = sim.snapshot();
    for (const key of keys) {
      const classification = core.classifyKey({ key, code: 'KeyA' } as KeyEventLike);
      // The empty and astral key classes are open. Neither class can type a letter.
      expect(['ignore', 'nonLatin']).toContain(classification.kind);
      expect(core.modeAfterKey('touch', classification)).toBe('touch');
      await expectInvariants(sim);
      expect(sim.snapshot()).toEqual(before);
    }
    await finish(core, sim);
  });

  it('M01 M02 M33 M34 M37 M38: malformed commands preserve the input invariants', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 8, mode: 'touch' });
    await checkedDispatch(core, sim, { type: 'start' });
    const commands: unknown[] = [
      ...['', 'ab', 'A', '\u0E01', '\u{1F600}', '\0', '\u200B', 'a\n', undefined].map(
        (letter) => ({ type: 'letter', letter })),
      ...[0, null, undefined, {}, ['t-0'], '__proto__', 'constructor', 't-100000'].map(
        (tileId) => ({ type: 'tile', tileId })),
      { type: 'setMode', mode: 'gamepad' }, { type: 'unknown' }, undefined, null,
    ];
    for (const command of commands) {
      if (!sim.state.current!.prefix) await checkedDispatch(core, sim, { type: 'letter', letter: 'b' });
      const events = await checkedDispatch(core, sim, command);
      if (typeof command === 'object' && command !== null && 'type' in command && command.type === 'letter') {
        expect(['rejected', 'attemptFailed']).toContain(events[0]?.type);
      }
    }
    if (!sim.state.current!.prefix) await checkedDispatch(core, sim, { type: 'letter', letter: 'b' });
    const used = sim.state.current!.tray.find((tile) => tile.used)!;
    expect(used).toBeDefined();
    for (const id of [used.id, 't-99999', '__proto__']) {
      expect(types(await checkedDispatch(core, sim, { type: 'tile', tileId: id }))).toEqual(['rejected']);
    }
    await finish(core, sim);
  });

  it('M21 M22 M23 M44: repeated start and commands after victory preserve the full state', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 21 });
    const commands: TypingCommand[] = [
      { type: 'letter', letter: 'a' }, { type: 'tile', tileId: 't-0' },
      { type: 'setMode', mode: 'touch' }, { type: 'backspace' },
    ];
    for (const command of commands) {
      expect(types(await checkedDispatch(core, sim, command))).toEqual(['rejected']);
    }
    await checkedDispatch(core, sim, { type: 'start' });
    await checkedDispatch(core, sim, { type: 'letter', letter: 'z' });
    await checkedDispatch(core, sim, { type: 'letter', letter: 'b' });
    await checkedDispatch(core, sim, { type: 'setMode', mode: 'touch' });
    for (let i = 0; i < 20; i++) {
      expect(types(await checkedDispatch(core, sim, { type: 'start' }))).toEqual(['rejected']);
    }
    await finish(core, sim);
    for (let i = 0; i < 5; i++) {
      for (const command of [{ type: 'start' }, ...commands]) {
        expect(types(await checkedDispatch(core, sim, command))).toEqual(['rejected']);
      }
    }
    expect((await loadBot()).nextCommand(sim.state)).toBeNull();
  });

  it('M40 M41: unusual seeds and modes allow deterministic completion', async () => {
    const core = await loadCore();
    for (const seed of [NaN, -1, 1.5, 2 ** 32 + 5, Infinity]) {
      const opts = { seed, mode: 'gamepad' as TypingMode };
      const a = core.createTypingDuel(FIXTURE, opts);
      const b = core.createTypingDuel(FIXTURE, opts);
      expect(a.snapshot()).toEqual(b.snapshot());
      await checkedDispatch(core, a, { type: 'start' });
      await checkedDispatch(core, b, { type: 'start' });
      await finish(core, a);
      await finish(core, b);
      expect(a.snapshot()).toEqual(b.snapshot());
    }
  });

  it('M45 M46 M47: evidence includes attempted items only, in round order, during play', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 23 });
    await checkedDispatch(core, sim, { type: 'start' });
    expect(core.evidenceItemsOf(sim.state)).toEqual([]);
    for (const letter of 'brave') await checkedDispatch(core, sim, { type: 'letter', letter });
    await checkedDispatch(core, sim, { type: 'letter', letter: 'p' });
    await checkedDispatch(core, sim, { type: 'letter', letter: 'z' });
    await checkedDispatch(core, sim, { type: 'letter', letter: 'p' });
    expect(core.evidenceItemsOf(sim.state)).toEqual([
      { itemId: 'w-brave', itemKind: 'word', label: 'brave', attempts: 1, correctFirstTry: true, solved: true },
      { itemId: 'w-puppy', itemKind: 'word', label: 'puppy', attempts: 1, correctFirstTry: false, solved: false },
    ]);
    await finish(core, sim);
  });

  it('M54: nested snapshots and prior tray events do not alias live state', async () => {
    const core = await loadCore();
    const sim = core.createTypingDuel(FIXTURE, { seed: 12 });
    const shown = ofType(await checkedDispatch(core, sim, { type: 'start' }), 'tileTrayShown')[0]!;
    const originalTray = structuredClone(shown.tray);
    const snap = sim.snapshot();
    const originalState = sim.snapshot();
    snap.current!.tray[0]!.used = true;
    snap.current!.expectedLetters[0] = 'z';
    snap.items[0]!.tokens[0] = 'changed';
    snap.records[0]!.mode = 'touch';
    expect(sim.snapshot()).toEqual(originalState);
    await checkedDispatch(core, sim, { type: 'letter', letter: 'b' });
    expect(shown.tray).toEqual(originalTray);
    const afterLetter = sim.snapshot();
    shown.tray[0]!.letter = 'z';
    expect(sim.snapshot()).toEqual(afterLetter);
    await finish(core, sim);
  });

  it('M12 M13 M21 M22 M33 M37 M41: fixed-seed command stream replays exactly', async () => {
    const core = await loadCore();
    const run = async () => {
      const rec = createRecorder(717, core.createTypingDuel(FIXTURE, { seed: 717, mode: 'touch' }));
      const rng = createRng(9091);
      const all: TypingEvent[][] = [];
      const dispatch = async (command: TypingCommand) => all.push(await checkedDispatch(core, rec, command));
      await dispatch({ type: 'start' });
      // Mix right and wrong commands with rejections, mode changes, and ticks.
      for (let step = 0; step < 350; step++) {
        const before = rec.snapshot();
        expect(rec.tick()).toEqual([]);
        expect(rec.snapshot()).toEqual(before);
        const cur = rec.state.current;
        const expected = cur?.expectedLetters[cur.prefix.length] ?? 'a';
        const right = cur?.tray.find((tile) => !tile.used && tile.letter === expected);
        const used = cur?.tray.find((tile) => tile.used);
        const choices: TypingCommand[] = [
          { type: 'letter', letter: expected }, { type: 'letter', letter: expected },
          { type: 'tile', tileId: right?.id ?? 'missing' }, { type: 'tile', tileId: right?.id ?? 'missing' },
          { type: 'letter', letter: expected === 'z' ? 'q' : 'z' },
          { type: 'tile', tileId: used?.id ?? 'missing' },
          { type: 'backspace' }, { type: 'start' },
          { type: 'setMode', mode: rng.next() < 0.5 ? 'touch' : 'keyboard' },
        ];
        await dispatch(choices[rng.int(choices.length)]!);
      }
      const bot = await loadBot();
      for (let step = 0; rec.state.phase === 'playing' && step < 100; step++) {
        const command = bot.nextCommand(rec.state);
        expect(command).not.toBeNull();
        await dispatch(command!);
      }
      expect(rec.state.phase).toBe('victory');
      const names = all.flatMap(types);
      for (const name of ['rejected', 'attemptFailed', 'letterRemoved', 'modeChanged', 'wordCompleted', 'victory']) {
        expect(names).toContain(name);
      }
      expect(names.filter((name) => name === 'victory')).toHaveLength(1);
      expect(rec.replay((seed) => core.createTypingDuel(FIXTURE, { seed, mode: 'touch' }))).toEqual(rec.snapshot());
      return { commands: rec.commands, all, state: rec.snapshot() };
    };
    expect(await run()).toEqual(await run());
  });
});

// A separate process enforces the wall clock bound even if a synchronous loop hangs.
// Keep no command or event history in this probe. Only the current state must remain live.
const largeProbe = String.raw`
import assert from 'node:assert/strict';
import { createTypingDuel, resultsOf } from './src/typing-duel/core/index.ts';
const scenario = process.argv[1];
const word = (id, term) => ({ id, term, translation: 'example' });
const sentence = (id, words) => ({ id, text: words.join(' '), words });
const input = { schemaVersion: 1, id: 'large', level: 'A0', vocabulary: [], sentences: [] };
let letters, attempts, items;
if (scenario === 'sentence') {
  const tokens = Array.from({ length: 1000 }, (_, i) => i % 2 === 0 ? 'OK' : 'ab');
  input.sentences = [sentence('long', tokens)];
  letters = 1000; attempts = 500; items = 1;
} else if (scenario === 'many') {
  input.vocabulary = [...Array.from({length: 20}, (_, i) => word('skip-w-' + i, '123')),
    ...Array.from({length: 40}, (_, i) => word('w-' + i, i < 10 ? 'a'.repeat(10000) : 'b'))];
  input.sentences = [...Array.from({length: 20}, (_, i) => sentence('skip-s-' + i, ['OK', '123'])),
    ...Array.from({length: 40}, (_, i) => sentence('s-' + i, ['a', 'b']))];
  letters = 100016; attempts = 26; items = 18;
} else {
  input.vocabulary = [word('long', 'a'.repeat(100000))];
  letters = 100000; attempts = 1; items = 1;
}
const sim = createTypingDuel(input, { seed: 17 });
assert.equal(sim.state.items.length, items);
if (scenario === 'many') {
  assert.deepEqual(sim.state.items.map(i => i.id), [
    ...Array.from({length: 10}, (_, i) => 'w-' + i),
    ...Array.from({length: 8}, (_, i) => 's-' + i),
  ]);
}
assert.deepEqual(sim.dispatch({type:'start'}).map(e => e.type), ['itemShown','tileTrayShown']);
let steps = 0, completed = 0, victories = 0, maxTiles = 0;
while (sim.state.phase === 'playing') {
  assert.ok(steps < letters, 'right letters must finish within the exact letter count');
  const cur = sim.state.current;
  const n = cur.expectedLetters.length;
  assert.equal(cur.tray.length, n + 3);
  assert.ok(sim.state.records.length <= items);
  assert.ok(sim.state.enemyDistance >= 1 && sim.state.enemyDistance <= 6);
  assert.ok(sim.state.courage >= 1 && sim.state.courage <= 5);
  maxTiles = Math.max(maxTiles, cur.tray.length);
  const index = cur.prefix.length;
  if (scenario === 'token' && index % 10000 === 0) console.error('letters entered: ' + index);
  // Check the expensive tile invariant at regular checkpoints, not on every letter.
  if (index === 0 || index % 1000 === 0) {
    assert.equal(new Set(cur.tray.map(t => t.id)).size, cur.tray.length);
    const used = cur.tray.filter(t => t.used);
    assert.equal(used.length, index);
    assert.deepEqual(used.map(t => t.letter).sort(), [...cur.prefix].sort());
    assert.equal(cur.prefix, cur.expectedLetters.slice(0,index).join(''));
    if (index === 0) {
      const expected = new Set(cur.expectedLetters);
      const distractors = cur.tray.filter(t => !expected.has(t.letter)).map(t => t.letter);
      assert.equal(distractors.length, 3);
      assert.equal(new Set(distractors).size, 3);
      for (const letter of expected) {
        assert.equal(cur.tray.filter(t => t.letter === letter).length,
          cur.expectedLetters.filter(l => l === letter).length);
      }
    }
  }
  const events = sim.dispatch({type:'letter', letter:cur.expectedLetters[index]});
  assert.equal(events[0].type, 'letterEntered');
  assert.equal(events[0].prefix.length, index + 1);
  const names = events.map(e => e.type);
  if (index + 1 < n) {
    assert.deepEqual(names, ['letterEntered']);
    assert.equal(sim.state.current.prefix.length, index + 1);
  } else {
    assert.equal(names[1], 'wordCompleted');
    completed++;
    if (names.includes('itemSolved')) {
      const order = ['letterEntered', 'wordCompleted', 'itemSolved'];
      if (names.includes('comboFired')) order.push('comboFired');
      order.push('enemyDefeated');
      if (sim.state.phase === 'victory') order.push('victory');
      else order.push('itemShown', 'tileTrayShown');
      assert.deepEqual(names, order);
    } else assert.deepEqual(names, ['letterEntered','wordCompleted','tileTrayShown']);
    if (names.includes('victory')) victories++;
  }
  steps++;
}
assert.equal(steps, letters);
assert.equal(completed, attempts);
assert.equal(victories, 1);
assert.equal(sim.state.current, null);
assert.equal(sim.state.records.length, items);
assert.equal(sim.state.items.length, items);
assert.ok(sim.state.items.every(i => i.solved && i.correctFirstTry && i.wrongAttempts === 0));
assert.equal(sim.state.items.reduce((n,i) => n + i.attempts,0), attempts);
assert.equal(sim.state.score, items * 15);
const result = resultsOf(sim.state, {id:'large',level:'A0'}, 17, 1000);
assert.equal(result.results.totalAttempts, attempts);
assert.equal(result.results.correctAnswers, items);
assert.equal(result.evidence.items.length, items);
console.log(JSON.stringify({steps,completed,maxTiles,items}));
`;

describe('typing-duel large inputs', () => {
  it.each([
    ['M18 M46: 1000 sentence tokens', 'sentence', 1000, 500, 5, 1],
    ['M16 M17 M32 M46: many items and ten 10000-letter words', 'many', 100016, 26, 10003, 18],
    ['M29 M30 M32 M46: one 100000-letter token', 'token', 100000, 1, 100003, 1],
  ] as const)('%s', (_name, scenario, steps, completed, maxTiles, items) => {
    const run = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', largeProbe, scenario], {
      encoding: 'utf8', timeout: 45_000, killSignal: 'SIGKILL',
    });
    expect(run.error?.message, `large ${scenario} must finish in 45 seconds\n${run.stderr}`).toBeUndefined();
    expect(run.status, run.stderr).toBe(0);
    expect(JSON.parse(run.stdout.trim())).toEqual({ steps, completed, maxTiles, items });
  }, 50_000);
});

// The live sim must retain only the current tray, not one entry per command.
// The module argument also lets a temporary copy run this same probe for mutation proof.
const heapGrowthProbe = String.raw`
import assert from 'node:assert/strict';
const { createTypingDuel } = await import(process.argv[1]);
const input = {
  schemaVersion: 1, id: 'heap-probe', level: 'A0',
  vocabulary: [{ id: 'long', term: 'a'.repeat(1000), translation: 'example' }],
  sentences: [],
};
const sim = createTypingDuel(input, { seed: 3 });
assert.deepEqual(sim.dispatch({type:'start'}).map(e => e.type), ['itemShown','tileTrayShown']);
const letter = {type:'letter', letter:'a'};
const backspace = {type:'backspace'};
for (let i = 0; i < 1000; i++) {
  sim.dispatch(letter);
  sim.dispatch(backspace);
}
global.gc();
global.gc();
const before = process.memoryUsage().heapUsed;
const cycles = 2000000;
const started = performance.now();
for (let i = 0; i < cycles; i++) {
  const entered = sim.dispatch(letter);
  const removed = sim.dispatch(backspace);
  if (i % 100000 === 0 || i === cycles - 1) {
    assert.equal(entered[0].type, 'letterEntered');
    assert.equal(entered[0].prefix, 'a');
    assert.equal(removed[0].type, 'letterRemoved');
    assert.equal(removed[0].prefix, '');
    assert.equal(sim.state.current.tray.length, 1003);
    assert.equal(sim.state.current.tray.filter(t => t.used).length, 0);
  }
}
global.gc();
global.gc();
const growthBytes = process.memoryUsage().heapUsed - before;
assert.equal(sim.state.phase, 'playing');
assert.equal(sim.state.current.prefix, '');
assert.equal(sim.state.items[0].attempts, 0);
assert.equal(sim.state.records.length, 1);
console.log(JSON.stringify({cycles, growthBytes, elapsedMs: Math.round(performance.now() - started)}));
assert.ok(growthBytes < 5000000, 'retained heap growth ' + growthBytes + ' bytes exceeds 5 MB');
`;

describe('typing-duel tray index regressions', () => {
  it('M32 M35 M54: two million letter and Backspace pairs keep retained heap bounded', () => {
    const run = spawnSync(process.execPath, [
      '--expose-gc', '--import', 'tsx', '--input-type=module', '-e', heapGrowthProbe,
      './src/typing-duel/core/index.ts',
    ], { encoding: 'utf8', timeout: 60_000, killSignal: 'SIGKILL' });
    expect(run.error?.message, run.stderr).toBeUndefined();
    expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0);
    const result = JSON.parse(run.stdout.trim()) as { cycles: number; growthBytes: number; elapsedMs: number };
    expect(result.cycles).toBe(2_000_000);
    expect(result.growthBytes).toBeLessThan(5_000_000);
    console.log('Tray index memory probe:', result);
  }, 65_000);

  it('M33 M35 M38 M39 M52: touch taps and Backspace survive repeated wrong attempts', async () => {
    const core = await loadCore();
    const input = practiceWith([{ id: 'repeat', term: 'aabbcaba'.repeat(6), translation: 'example' }], []);
    const sim = core.createTypingDuel(input, { seed: 33, mode: 'touch' });
    await checkedDispatch(core, sim, { type: 'start' });
    const initialTray = structuredClone(sim.state.current!.tray);
    const rng = createRng(910);
    let setbacks = 0;
    let rests = 0;
    for (let round = 0; round < 240; round++) {
      for (let step = 0; step < 12; step++) {
        const cur = sim.state.current!;
        const letter = cur.expectedLetters[cur.prefix.length]!;
        const available = cur.tray.filter((tile) => !tile.used && tile.letter === letter);
        expect(available.length).toBeGreaterThan(0);
        // Select non-first positions as well as the first position. A keyboard lookup follows a tap.
        const command: TypingCommand = step % 3 === 1
          ? { type: 'letter', letter }
          : { type: 'tile', tileId: available[rng.int(available.length)]!.id };
        expect(types(await checkedDispatch(core, sim, command))).toEqual(['letterEntered']);
        if (step % 3 === 2) {
          expect(types(await checkedDispatch(core, sim, { type: 'backspace' }))).toEqual(['letterRemoved']);
        }
      }
      const cur = sim.state.current!;
      const used = cur.tray.find((tile) => tile.used)!;
      expect(types(await checkedDispatch(core, sim, { type: 'tile', tileId: used.id }))).toEqual(['rejected']);
      const wrong = cur.tray.find((tile) => !tile.used && tile.letter !== cur.expectedLetters[cur.prefix.length])!;
      const events = await checkedDispatch(core, sim, { type: 'tile', tileId: wrong.id });
      expect(events[0]?.type).toBe('attemptFailed');
      setbacks += ofType(events, 'setback').length;
      rests += ofType(events, 'rest').length;
      expect(sim.state.current!.prefix).toBe('');
      expect(sim.state.current!.tray).toEqual(initialTray);
      expect(sim.state.items[0]!.wrongAttempts).toBe(round + 1);
    }
    expect(setbacks).toBeGreaterThan(0);
    expect(rests).toBeGreaterThan(0);
    expect(sim.state.mode).toBe('touch');
    await finish(core, sim);
  }, 20_000);

  it('M12 M13 M33 M35 M37 M38 M40 M41: long mixed command stream replays with the same index behavior', async () => {
    const core = await loadCore();
    const input = practiceWith(
      [{ id: 'repeat', term: 'abbcaabc'.repeat(8), translation: 'example' }],
      [{ id: 'sentence', text: 'aab OK baca', words: ['aab', 'OK', 'baca'] }],
    );
    const seed = 891;
    const make = (s: number) => core.createTypingDuel(input, { seed: s, mode: 'touch' });
    const rec = createRecorder(seed, make(seed));
    const rng = createRng(55);
    const eventLists: TypingEvent[][] = [];
    const dispatch = async (command: TypingCommand) => {
      eventLists.push(await checkedDispatch(core, rec, command));
    };
    await dispatch({ type: 'start' });
    for (let step = 0; step < 2000; step++) {
      const cur = rec.state.current!;
      expect(cur).not.toBeNull();
      const letter = cur.expectedLetters[cur.prefix.length]!;
      const right = cur.tray.filter((tile) => !tile.used && tile.letter === letter);
      const wrong = cur.tray.filter((tile) => !tile.used && tile.letter !== letter);
      const used = cur.tray.filter((tile) => tile.used);
      const choices: TypingCommand[] = [
        { type: 'tile', tileId: right[rng.int(right.length)]!.id },
        { type: 'letter', letter },
        { type: 'tile', tileId: wrong[rng.int(wrong.length)]!.id },
        { type: 'tile', tileId: used.length ? used[rng.int(used.length)]!.id : 'missing' },
        { type: 'backspace' },
        { type: 'setMode', mode: rec.state.mode === 'touch' ? 'keyboard' : 'touch' },
        { type: 'letter', letter: letter === 'z' ? 'q' : 'z' },
      ];
      if (step % 4 === 0) expect(rec.tick()).toEqual([]);
      await dispatch(choices[rng.int(choices.length)]!);
    }
    // Complete both items and cross the token boundaries, which replace the index.
    const bot = await loadBot();
    for (let step = 0; rec.state.phase === 'playing' && step < 100; step++) {
      const command = bot.nextCommand(rec.state);
      expect(command).not.toBeNull();
      await dispatch(command!);
    }
    expect(rec.state.phase).toBe('victory');
    expect(rec.commands.length).toBeGreaterThan(2001);
    const names = eventLists.flatMap(types);
    for (const name of ['letterEntered', 'letterRemoved', 'attemptFailed', 'rejected', 'modeChanged', 'enemyReset', 'rest']) {
      expect(names).toContain(name);
    }
    expect(names.filter((name) => name === 'victory')).toHaveLength(1);
    const final = rec.snapshot();
    expect(rec.replay(make)).toEqual(final);
    const fresh = make(seed);
    let at = 0;
    for (const [i, { step, command }] of rec.commands.entries()) {
      for (; at < step; at++) expect(fresh.tick()).toEqual([]);
      expect(await checkedDispatch(core, fresh, command)).toEqual(eventLists[i]);
    }
    expect(fresh.snapshot()).toEqual(final);
  }, 20_000);
});
