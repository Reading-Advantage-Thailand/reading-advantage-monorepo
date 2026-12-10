/**
 * Typing Duel bot rows TD-B01 to TD-B03 (test strategy Part B, section 20).
 */
import { describe, expect, it } from 'vitest';
import { practiceOf, storyGameEvidenceSchema } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { classBossDamage, starsOf } from '@reading-advantage/advantage-play-kit-3d/contracts';
import {
  FIXTURE,
  expectInvariants,
  loadBot,
  loadCore,
  ofType,
  playBotToEnd,
  practiceWith,
  sentenceList,
  typeRight,
  typeWrong,
  types,
  wordList,
  type TypingCommand,
  type TypingEvent,
  type TypingSim,
} from './helpers.js';

const AUTO_INPUT = practiceWith(
  [{ id: 'w-dont', term: "don't", translation: 'do not' }],
  [
    { id: 's-say', text: 'Say OK. now', words: ['Say', 'OK.', 'now'] },
    { id: 's-be', text: 'Be OK.', words: ['Be', 'OK.'] },
  ],
);

describe('typing-duel bot', () => {
  it('TD-B01 Bot keyboard run', async () => {
    await loadBot();
    const core = await loadCore();
    const inputs = [
      { name: 'FIXTURE', input: FIXTURE },
      { name: '18-item', input: practiceWith(wordList(12), sentenceList(10)) },
      { name: 'auto-token', input: AUTO_INPUT },
    ];
    for (const { name, input } of inputs) {
      const itemCount = core.itemsOf(input).length;
      expect(itemCount).toBeGreaterThan(0);
      for (const seed of [1, 2, 3]) {
        const sim = core.createTypingDuel(input, { seed });
        const events = await playBotToEnd(sim);
        expect(sim.state.phase, name).toBe('victory');
        expect(ofType(events, 'rejected'), name).toHaveLength(0);
        expect(ofType(events, 'attemptFailed'), name).toHaveLength(0);
        expect(ofType(events, 'victory')).toHaveLength(1);
        expect(ofType(events, 'itemSolved')).toHaveLength(itemCount);
        expect(ofType(events, 'comboFired').length).toBe(Math.floor(itemCount / 3));
        for (const item of sim.state.items) {
          const typableTokens = item.tokens.filter((t) => core.expectedLettersOf(t).length > 0).length;
          expect(item.solved, name).toBe(true);
          expect(item.correctFirstTry, name).toBe(true);
          expect(item.attempts, name).toBe(typableTokens);
        }
        const story = { id: 'saved', level: 'A0' as const };
        const { evidence, results } = core.resultsOf(sim.state, story, seed, 60_000);
        expect(storyGameEvidenceSchema.parse(evidence)).toEqual(evidence);
        expect(results.correctAnswers).toBe(itemCount);
        expect(results.score).toBe(15 * itemCount);
      }
    }

    const sim = core.createTypingDuel(FIXTURE, { seed: 1 });
    await playBotToEnd(sim);
    const { evidence, results } = core.resultsOf(sim.state, { id: 'saved', level: 'A0' }, 1, 60_000);
    expect(results.correctAnswers).toBe(5);
    expect(results.totalAttempts).toBe(7);
    expect(results.score).toBe(75);
    expect(results.xp).toBe(3);
    expect(starsOf(evidence)).toBe(3);
    expect(classBossDamage(results)).toBe(10);
    expect(practiceOf(evidence.items)).toEqual([]);
    expect(evidence.practice).toEqual([]);
  });

  it('TD-B02 Bot touch run', async () => {
    const bot = await loadBot();
    const core = await loadCore();

    const runLoop = async (sim: TypingSim) => {
      const commands: (TypingCommand | null)[] = [];
      const perCommand: TypingEvent[][] = [];
      const events: TypingEvent[] = [];
      for (let step = 0; sim.state.phase !== 'victory'; step++) {
        if (step >= 2000) throw new Error('the bot run did not end in 2000 steps');
        const command = bot.nextCommand(sim.state);
        commands.push(command);
        if (!command) throw new Error(`the bot found no command at step ${step}`);
        const out = sim.dispatch(command);
        perCommand.push(out);
        events.push(...out);
      }
      return { commands, perCommand, events };
    };

    // (a) created in touch mode
    const touchSim = core.createTypingDuel(FIXTURE, { seed: 3, mode: 'touch' });
    const touch = await runLoop(touchSim);
    expect(touch.commands[0]).toEqual({ type: 'start' });
    expect(touch.commands.slice(1).every((c) => c?.type === 'tile')).toBe(true);
    expect(touchSim.state.phase).toBe('victory');

    const keyboardSim = core.createTypingDuel(FIXTURE, { seed: 3 });
    const keyboard = await runLoop(keyboardSim);
    expect(keyboardSim.state.phase).toBe('victory');
    expect(touch.events).toEqual(keyboard.events);
    const touchLast = touch.perCommand[touch.perCommand.length - 1]!;
    expect(types(touchLast)).toEqual(['letterEntered', 'wordCompleted', 'itemSolved', 'enemyDefeated', 'victory']);
    expect(ofType(touchLast, 'letterEntered')[0]!.tileId).not.toBeNull();

    // (b) created in keyboard mode, switched after start
    const lateSim = core.createTypingDuel(FIXTURE, { seed: 3 });
    const beforeStart = lateSim.dispatch({ type: 'setMode', mode: 'touch' });
    expect(types(beforeStart)).toEqual(['rejected']);
    expect(lateSim.state.mode).toBe('keyboard');
    lateSim.dispatch({ type: 'start' });
    const switched = lateSim.dispatch({ type: 'setMode', mode: 'touch' });
    expect(types(switched)).toEqual(['modeChanged']);
    const lateEvents: TypingEvent[] = [];
    const lateCommands: (TypingCommand | null)[] = [];
    for (let step = 0; lateSim.state.phase !== 'victory'; step++) {
      if (step >= 2000) throw new Error('the bot run did not end in 2000 steps');
      const command = bot.nextCommand(lateSim.state);
      lateCommands.push(command);
      if (!command) throw new Error(`the bot found no command at step ${step}`);
      lateEvents.push(...lateSim.dispatch(command));
    }
    expect(lateCommands.every((c) => c?.type === 'tile')).toBe(true);
    expect(lateSim.state.phase).toBe('victory');
    expect(ofType(lateEvents, 'rejected')).toHaveLength(0);
  });

  it('TD-B03 Bot ends', async () => {
    const bot = await loadBot();
    const core = await loadCore();

    const sim = core.createTypingDuel(FIXTURE, { seed: 7 });
    expect(bot.nextCommand(sim.state)).toEqual({ type: 'start' });
    sim.dispatch({ type: 'start' });
    expect(bot.nextCommand(sim.state)).toEqual({ type: 'letter', letter: 'b' });

    const touchSim = core.createTypingDuel(FIXTURE, { seed: 7, mode: 'touch' });
    touchSim.dispatch({ type: 'start' });
    const bTile = touchSim.state.current!.tray.find((t) => !t.used && t.letter === 'b')!;
    expect(bot.nextCommand(touchSim.state)).toEqual({ type: 'tile', tileId: bTile.id });

    sim.dispatch({ type: 'letter', letter: 'b' });
    sim.dispatch({ type: 'letter', letter: 'r' });
    expect(bot.nextCommand(sim.state)).toEqual({ type: 'letter', letter: 'a' });

    await typeWrong(sim);
    expect(sim.state.current!.prefix).toBe('');
    expect(bot.nextCommand(sim.state)).toEqual({ type: 'letter', letter: 'b' });

    const snapBefore = structuredClone(sim.state);
    const fromClone = bot.nextCommand(structuredClone(sim.state));
    expect(fromClone).toEqual(bot.nextCommand(sim.state));
    expect(sim.state).toEqual(snapBefore);

    while (sim.state.phase === 'playing') {
      typeRight(sim);
      await expectInvariants(sim);
    }
    expect(bot.nextCommand(sim.state)).toBeNull();

    const emptySim = core.createTypingDuel(practiceWith([], []), { seed: 7 });
    expect(bot.nextCommand(emptySim.state)).toBeNull();
  });
});
