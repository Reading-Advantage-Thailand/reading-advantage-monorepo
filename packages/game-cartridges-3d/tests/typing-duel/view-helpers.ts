/**
 * Shared helpers of the Typing Duel Phase 3 tests (test strategy Part C, section 33).
 * Production modules load through guarded dynamic imports, so a missing module fails each
 * row with TD-MODULE-MISSING and never crashes a file at collection.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';
import type { PracticeInput } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { FIXTURE, loadCore, type TypingCommand, type TypingSim } from './helpers.js';

export { FIXTURE };

const GAME_ROOT = 'src/typing-duel';

export function gameFileExists(rel: string): boolean {
  return existsSync(join(process.cwd(), GAME_ROOT, rel));
}

export function requireGameFile(rel: string): string {
  const path = join(GAME_ROOT, rel);
  if (!existsSync(join(process.cwd(), path))) {
    expect.fail(`TD-MODULE-MISSING: ${path}`);
  }
  return readFileSync(join(process.cwd(), path), 'utf8');
}

export function gameSourceFiles(subdir: string): string[] {
  const root = join(process.cwd(), GAME_ROOT, subdir);
  if (!existsSync(root)) return [];
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && path.endsWith('.ts')) files.push(path);
    }
  };
  walk(root);
  return files.sort();
}

async function loadProduction(relPath: string, importPath: string): Promise<unknown> {
  if (!existsSync(join(process.cwd(), relPath))) {
    expect.fail(`TD-MODULE-MISSING: ${relPath}`);
  }
  const mod: unknown = await import(/* @vite-ignore */ importPath);
  return mod;
}

// ---------------------------------------------------------------- module shapes

export interface ManifestModule {
  manifest: {
    id: string;
    title: string;
    description: string;
    runtimeApiVersion: string;
    renderers: readonly string[];
    inputMode: string;
    simulation: string;
    orientation: string;
    levels: readonly string[];
    needs: { vocabulary: number; sentences?: number };
    requiredModelBindings: readonly string[];
    requiredAssetBindings: readonly string[];
    packs: readonly string[];
    capabilities: readonly string[];
    device: Record<string, unknown>;
    budget: { firstLoadBytes: number; totalBytes: number };
    briefingKey: string;
    challenge?: unknown;
  };
  MODELS_3D: readonly string[];
  FILES_2D: readonly string[];
  PROPS_2D: readonly string[];
  AVATAR_CLIPS_2D: readonly string[];
  ENEMY_CLIPS_2D: readonly string[];
}

export interface SceneModule {
  SCENE_MODELS: readonly string[];
  FLOOR_COVER: readonly string[];
  SCALES: { enemy: number; avatar: number; ground: number; [k: string]: number };
  SCENE_LAYOUT: {
    enemyStepM: number;
    camera: { position: readonly number[]; target: readonly number[]; fov: number };
    [k: string]: unknown;
  };
  enemyPlace(distance: number, groundY: number): readonly number[];
  avatarPlace(groundY: number): readonly number[];
  groundSurfaceY(root: unknown): number;
  floorCoverPlaces(): readonly (readonly number[])[];
  buildScene(stage: unknown): { groundY: number } | void;
}

export interface LayoutModule {
  TURN_COVER_BELOW_CSS_PX: number;
  tileTrayLayout(
    widthCssPx: number,
    heightCssPx: number,
    tileCount: number,
  ): {
    tray: unknown;
    panel: unknown;
    scene: unknown;
    tilePx: number;
    gapPx: number;
    paddingPx: number;
    perRow: number;
    rows: number;
  };
}

export interface TurnCoverModule {
  TURN_COVER_BELOW_CSS_PX?: number;
  nextTurnCover(
    state: { kind: string },
    event: { kind: string; width: number; height: number },
  ): { kind: string };
}

export async function loadManifest(): Promise<ManifestModule> {
  return (await loadProduction(
    'src/typing-duel/manifest.ts',
    '../../src/typing-duel/manifest.js',
  )) as ManifestModule;
}

export async function loadBriefing(): Promise<{ briefing: (i18n: unknown, input: unknown) => unknown }> {
  return (await loadProduction(
    'src/typing-duel/briefing.ts',
    '../../src/typing-duel/briefing.js',
  )) as { briefing: (i18n: unknown, input: unknown) => unknown };
}

export async function loadStrings(): Promise<Record<string, unknown>> {
  const mod = (await loadProduction(
    'src/typing-duel/strings.en.ts',
    '../../src/typing-duel/strings.en.js',
  )) as { default: Record<string, unknown> };
  return mod.default;
}

export async function loadScene(): Promise<SceneModule> {
  return (await loadProduction(
    'src/typing-duel/view/scene.ts',
    '../../src/typing-duel/view/scene.js',
  )) as SceneModule;
}

export async function loadLayout(): Promise<LayoutModule> {
  return (await loadProduction(
    'src/typing-duel/view/layout.ts',
    '../../src/typing-duel/view/layout.js',
  )) as LayoutModule;
}

export async function loadTurnCover(): Promise<TurnCoverModule> {
  return (await loadProduction(
    'src/typing-duel/view2d/turn-cover.ts',
    '../../src/typing-duel/view2d/turn-cover.js',
  )) as TurnCoverModule;
}

// ---------------------------------------------------------------- driver shapes

export interface PresentationRecorder {
  presentation: Record<string, (...args: unknown[]) => Promise<void> | void>;
  calls: { name: string; args: unknown[] }[];
  names: () => string[];
  holdBeats: (name?: string) => void;
  releaseBeats: (name?: string) => void;
  beatsHeld: () => number;
}

export interface DriverModule {
  TypingDuelPlayer: new (options: Record<string, unknown>) => {
    start(): Promise<void>;
    dispatch(command: TypingCommand): Promise<void>;
    pressKey(event: Record<string, unknown>): Promise<void>;
    destroy(): void;
    readonly isBusy: boolean;
    readonly finished: boolean;
  };
  attachKeyboard(
    target: unknown,
    player: { pressKey(event: Record<string, unknown>): Promise<unknown> },
  ): () => void;
  resolveInitialMode?: (choice: 'keyboard' | 'touch' | undefined, coarsePointer: boolean) => 'keyboard' | 'touch';
  requirePracticeInput(input: unknown): PracticeInput;
}

export async function loadDriver(): Promise<DriverModule> {
  return (await loadProduction(
    'src/typing-duel/view/driver.ts',
    '../../src/typing-duel/view/driver.js',
  )) as DriverModule;
}

/** A recorder Presentation. Any beat can be held by a named gate; see TD-D01(d) and TD-R301. */
export function makeRecorder(): PresentationRecorder {
  const calls: { name: string; args: unknown[] }[] = [];
  const gates = new Map<string, { promise: Promise<void>; release: () => void }>();
  let beatsHeld = 0;
  const record =
    (name: string) =>
    (...args: unknown[]): Promise<void> | void => {
      calls.push({ name, args });
      const gate = gates.get(name);
      if (gate) {
        beatsHeld++;
        return gate.promise;
      }
      return undefined;
    };
  const presentation: Record<string, (...args: unknown[]) => Promise<void> | void> = {
    showItem: record('showItem'),
    showTray: record('showTray'),
    markLetter: record('markLetter'),
    markRemoved: record('markRemoved'),
    wordDone: record('wordDone'),
    attemptFailed: record('attemptFailed'),
    setback: record('setback'),
    restShow: record('restShow'),
    itemSolved: record('itemSolved'),
    combo: record('combo'),
    enemyDown: record('enemyDown'),
    setMode: record('setMode'),
    victoryShow: record('victoryShow'),
    popup: record('popup'),
    sfx: record('sfx'),
    settle: record('settle'),
  };
  return {
    presentation,
    calls,
    names: () => calls.map((c) => c.name),
    holdBeats(name = 'enemyDown') {
      let release: () => void = () => undefined;
      const promise = new Promise<void>((resolve) => {
        release = resolve;
      });
      gates.set(name, { promise, release });
    },
    releaseBeats(name?: string) {
      if (name) {
        gates.get(name)?.release();
        gates.delete(name);
        return;
      }
      for (const gate of gates.values()) gate.release();
      gates.clear();
    },
    beatsHeld: () => beatsHeld,
  };
}

/** The calls of one recorder, without the bookkeeping calls `sfx` and `settle`. */
export function presentationNames(rec: PresentationRecorder): string[] {
  return rec.names().filter((n) => n !== 'sfx' && n !== 'settle');
}

export function sfxNames(rec: PresentationRecorder): string[] {
  return rec.calls.filter((c) => c.name === 'sfx').map((c) => String(c.args[0]));
}

export interface CompleteCall {
  results: {
    correctAnswers: number;
    totalAttempts: number;
    score: number;
    xp: number;
    accuracy: number;
  };
  outcome: string;
  evidence: { items: unknown[]; [k: string]: unknown };
}

export async function makePlayer(
  input: PracticeInput,
  options: { mode?: 'keyboard' | 'touch'; now?: () => number } = {},
): Promise<{
  player: InstanceType<DriverModule['TypingDuelPlayer']>;
  sim: TypingSim;
  rec: PresentationRecorder;
  done: CompleteCall[];
  hints: boolean[];
}> {
  const driver = await loadDriver();
  const core = await loadCore();
  const sim = core.createTypingDuel(input, {
    seed: 7,
    ...(options.mode ? { mode: options.mode } : {}),
  });
  const rec = makeRecorder();
  const done: CompleteCall[] = [];
  const hints: boolean[] = [];
  const player = new driver.TypingDuelPlayer({
    sim,
    story: { id: 'saved', level: 'A0' },
    seed: 7,
    presentation: rec.presentation,
    complete: (results: CompleteCall['results'], outcome: string, evidence: CompleteCall['evidence']) => {
      done.push({ results, outcome, evidence });
    },
    now: options.now ?? (() => 0),
    hint: (visible: boolean) => {
      hints.push(visible);
    },
  });
  return { player, sim, rec, done, hints };
}

/** Waits until pending microtasks and timers settle, at most `ms` of test wall clock. */
export async function flushPlayer(ms = 2000): Promise<void> {
  const deadline = Date.now() + ms;
  for (;;) {
    await new Promise((r) => setTimeout(r, 0));
    if (Date.now() >= deadline) return;
    await new Promise((r) => setTimeout(r, 0));
    return;
  }
}

// ---------------------------------------------------------------- rectangles

export interface NormRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/** Reads a layout rectangle in either `{left,top,right,bottom}` or `{x,y,width,height}` shape. */
export function normRect(rect: unknown): NormRect {
  const r = rect as Record<string, number>;
  if (typeof r.left === 'number') {
    return {
      left: r.left,
      top: r.top ?? 0,
      right: r.right ?? (r.left + (r.width ?? 0)),
      bottom: r.bottom ?? ((r.top ?? 0) + (r.height ?? 0)),
      width: (r.right ?? 0) - r.left,
      height: (r.bottom ?? 0) - (r.top ?? 0),
    };
  }
  const x = r.x ?? 0;
  const y = r.y ?? 0;
  const width = r.width ?? 0;
  const height = r.height ?? 0;
  return { left: x, top: y, right: x + width, bottom: y + height, width, height };
}

export function rectsOverlap(a: NormRect, b: NormRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}
