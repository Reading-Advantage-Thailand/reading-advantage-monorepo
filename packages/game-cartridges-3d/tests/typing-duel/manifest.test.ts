/** TD-M01 to TD-M05: the manifest, model load, sprite files, catalog, and registry entry (Option B). */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  APK3D_CAPABILITIES,
  CARTRIDGE_3D_RUNTIME_API_VERSION,
  DEVICE_REQUIREMENTS_DEFAULT,
  editionModelIndex,
  GAME_LOADS,
  gameBudgetErrors,
  MODEL_PACKS,
  modelEditionOf,
  packVersion,
  modelPackSchema,
  unboundModelKeys,
  type ModelPack,
} from '@reading-advantage/advantage-play-kit-3d/contracts';
import { createI18n } from '@reading-advantage/advantage-play-kit-3d/i18n';
import { GAME_STRINGS, GAMES, playable } from '../../src/registry.js';
import { storyGameEvidenceSchema } from '@reading-advantage/advantage-play-kit-3d/contracts';
import type { Catalog } from '@reading-advantage/advantage-play-kit-3d/contracts';
import {
  FIXTURE,
  loadBriefing,
  loadDriver,
  loadManifest,
  loadScene,
  loadStrings,
  requireGameFile,
} from './view-helpers.js';

const OPTION_B_MODELS = [
  'avatar-base',
  'bush',
  'fern',
  'forest-ground',
  'goblin-warrior',
  'mushroom-cluster',
  'oak-tree',
  'pine-tree',
  'skeleton',
  'slime',
  'tall-grass',
] as const;
const OPTION_B_PROPS = ['bush', 'fern', 'forest-ground', 'mushroom-cluster', 'oak-tree', 'pine-tree', 'tall-grass'] as const;
const OPTION_B_PACKS = ['dungeon-monsters', 'flight-land', 'folk', 'missile-defense', 'outdoor-props'] as const;

const readPack = (id: string): ModelPack =>
  modelPackSchema.parse(
    JSON.parse(
      readFileSync(join(process.cwd(), 'assets', 'packs', id, packVersion(id), 'pack.json'), 'utf8'),
    ),
  );

describe('TD-M01 manifest fields', () => {
  it('TD-M01: the manifest matches the spec table with the Option B lists', async () => {
    const { manifest, MODELS_3D, FILES_2D, PROPS_2D, AVATAR_CLIPS_2D, ENEMY_CLIPS_2D } = await loadManifest();
    expect(manifest.id).toBe('typing-duel');
    expect(manifest.title).toBe('Typing Duel');
    expect(manifest.description).toBe('Type the saved word to strike the enemy with your avatar.');
    expect(manifest.briefingKey).toBe('typingDuel.briefing');
    expect(manifest.runtimeApiVersion).toBe(CARTRIDGE_3D_RUNTIME_API_VERSION);
    expect([...manifest.renderers]).toEqual(['three', 'phaser']);
    expect(manifest.inputMode).toBe('practice');
    expect(manifest.simulation).toBe('turn');
    expect(manifest.orientation).toBe('any');
    expect([...manifest.capabilities]).toEqual([...APK3D_CAPABILITIES]);
    expect(manifest.device).toEqual(DEVICE_REQUIREMENTS_DEFAULT);
    expect([...manifest.levels]).toEqual(['Pre-A1', 'A0', 'A0+', 'A1']);
    expect(manifest.needs.vocabulary).toBe(4);
    expect(manifest.needs.sentences ?? 0).toBe(0);
    expect(manifest.budget).toEqual({ firstLoadBytes: 4_000_000, totalBytes: 6_000_000 });
    expect(manifest.challenge).toBeUndefined();
    expect([...MODELS_3D].sort()).toEqual([...OPTION_B_MODELS].sort());
    expect([...PROPS_2D].sort()).toEqual([...OPTION_B_PROPS].sort());
    expect([...AVATAR_CLIPS_2D]).toEqual(['attack', 'cast', 'cheer', 'hit', 'idle', 'walk']);
    expect([...ENEMY_CLIPS_2D]).toEqual(['attack', 'death', 'hit', 'idle', 'walk']);
    expect([...manifest.requiredModelBindings]).toEqual([...MODELS_3D]);
    expect([...manifest.requiredAssetBindings]).toEqual([...FILES_2D]);
    expect([...manifest.packs].sort()).toEqual([...OPTION_B_PACKS].sort());
  });
});

describe('TD-M02 model bindings and budget', () => {
  it('TD-M02: every model binds from the five packs and the load fits the budget', async () => {
    const { manifest, MODELS_3D } = await loadManifest();
    const packs = Object.fromEntries(manifest.packs.map((id) => [id, readPack(id)]));
    const edition = modelEditionOf(packs, manifest.requiredModelBindings);
    expect(unboundModelKeys(edition, manifest.requiredModelBindings)).toEqual([]);
    const index = editionModelIndex(edition);
    expect(manifest.requiredModelBindings.filter((k) => !index.path(k))).toEqual([]);
    const load = GAME_LOADS['typing-duel'];
    expect(load, 'GAME_LOADS holds a typing-duel entry').toBeDefined();
    expect(load!.hero ?? false).toBe(false);
    expect([...(load!.models ?? [])].sort()).toEqual([...MODELS_3D].sort());
    expect(load!.models ?? []).toContain('avatar-base');
    expect(gameBudgetErrors('typing-duel', load!, packs)).toEqual([]);
    const scene = await loadScene();
    for (const model of scene.FLOOR_COVER) {
      expect(MODEL_PACKS['outdoor-props'] ?? []).toContain(model);
    }
    expect(MODEL_PACKS['flight-land'] ?? []).toContain('forest-ground');
    expect(Object.keys(MODEL_PACKS)).toContain('outdoor-props');
  });
});

describe('TD-M03 sprite files', () => {
  it('TD-M03: FILES_2D holds the 29 Option B files and the pack holds them', async () => {
    const { FILES_2D, PROPS_2D, AVATAR_CLIPS_2D, ENEMY_CLIPS_2D } = await loadManifest();
    expect(FILES_2D).toHaveLength(29);
    expect(FILES_2D).toContain('background.typing-duel');
    expect(FILES_2D).not.toContain('background.magic-defense');
    for (const p of PROPS_2D) expect(FILES_2D).toContain(`prop.${p}`);
    for (const c of AVATAR_CLIPS_2D) expect(FILES_2D).toContain(`avatar-base.${c}`);
    for (const enemy of ['skeleton', 'goblin-warrior', 'slime']) {
      for (const c of ENEMY_CLIPS_2D) expect(FILES_2D).toContain(`${enemy}.${c}`);
    }
    const packPath = join(
      process.cwd(),
      'assets',
      'apk',
      'primary-chibi-2d',
      'v1',
      'pack.json',
    );
    const pack = JSON.parse(readFileSync(packPath, 'utf8')) as {
      files: Record<string, { path?: unknown; sha256?: unknown; byteSize?: unknown }>;
    };
    const packDir = join(process.cwd(), 'assets', 'apk', 'primary-chibi-2d', 'v1');
    for (const id of FILES_2D) {
      const entry = pack.files[id];
      expect(entry, `the 2D pack holds ${id} after the bake`).toBeTypeOf('object');
      expect(typeof entry!.path, `the pack entry for ${id} names a file path`).toBe('string');
      const filePath = join(packDir, entry!.path as string);
      expect(existsSync(filePath), `the PNG for ${id} exists at ${entry!.path as string}`).toBe(true);
      const bytes = readFileSync(filePath);
      expect(bytes.length, `the PNG for ${id} is not empty`).toBeGreaterThan(0);
      if (typeof entry!.sha256 === 'string') {
        expect(createHash('sha256').update(bytes).digest('hex'), `the PNG for ${id} matches its pack digest`).toBe(entry!.sha256);
      }
      if (typeof entry!.byteSize === 'number') {
        expect(statSync(filePath).size, `the PNG for ${id} matches its pack byte size`).toBe(entry!.byteSize);
      }
    }
  });
});

describe('TD-M04 catalog and briefing', () => {
  it('TD-M04: the English catalog holds the spec keys and the briefing uses them', async () => {
    const catalog = await loadStrings();
    const scope = catalog['typingDuel'] as Record<string, unknown>;
    expect(scope, 'the catalog default-exports a typingDuel scope').toBeTypeOf('object');
    expect(Object.keys(scope).sort()).toEqual(['briefing', 'hud', 'pitch', 'subtitle', 'title']);
    const briefingKeys = scope['briefing'] as Record<string, unknown>;
    expect(Object.keys(briefingKeys).sort()).toEqual([
      'controls',
      'instructions',
      'learningPreview',
      'objective',
      'start',
      'tip',
    ]);
    const hud = scope['hud'] as Record<string, unknown>;
    expect(Object.keys(hud).sort()).toEqual(
      [
        'combo',
        'courage',
        'backspace',
        'modeKeyboard',
        'modeTouch',
        'mute',
        'muted',
        'place',
        'progress',
        'rest',
        'setback',
        'story',
        'switchHint',
        'unmuted',
        'victory',
        'wrong',
      ].sort(),
    );
    expect(hud).toHaveProperty('rest');
    expect(hud).toHaveProperty('victory');
    expect(Object.keys(hud['rest'] as Record<string, unknown>).sort()).toEqual(['text', 'title']);
    expect(Object.keys(hud['victory'] as Record<string, unknown>).sort()).toEqual(['text', 'title']);
    // Placeholders occur only in progress and courage.
    const placeholders = (value: unknown, key: string): void => {
      if (typeof value === 'string') {
        const found = [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
        if (key === 'progress') expect(found.sort()).toEqual(['current', 'total']);
        else if (key === 'courage') expect(found.sort()).toEqual(['courage', 'max']);
        else expect(found, `no placeholder in hud.${key}`).toEqual([]);
      } else if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) placeholders(v, k);
      }
    };
    for (const [k, v] of Object.entries(hud)) placeholders(v, k);

    const { briefing } = await loadBriefing();
    const i18n = createI18n([catalog as unknown as Catalog]).scope('typingDuel');
    const b = briefing(i18n, FIXTURE) as {
      title: string;
      startPhase: string;
      instructions: readonly { title: string; description: string }[];
      controls: readonly { mode: string; label: string; action: string }[];
    };
    expect(b.title).toBe('Typing Duel');
    expect(b.startPhase).toBe('playing');
    expect(b.instructions).toHaveLength(3);
    for (const instruction of b.instructions) {
      expect(instruction.title.length).toBeGreaterThan(0);
      expect(instruction.description.length).toBeGreaterThan(0);
      expect(instruction.title).not.toBe(instruction.description);
    }
    // Instruction order read, type, tiles.
    expect(b.instructions.map((i) => i.title)).toEqual([
      i18n.t('briefing.instructions.read.title'),
      i18n.t('briefing.instructions.type.title'),
      i18n.t('briefing.instructions.tiles.title'),
    ]);
    expect(b.controls).toHaveLength(2);
    expect(b.controls[0]).toMatchObject({ mode: 'touch', label: 'Tap', action: 'Tap the letter tiles' });
    expect(b.controls[1]).toMatchObject({ mode: 'pointer', label: 'Keyboard', action: 'Type the letters' });
    // Every hud key resolves through the catalog.
    for (const key of Object.keys(hud)) {
      expect(i18n.t(`hud.${key}`), `the catalog resolves hud.${key}`).not.toBe(`hud.${key}`);
    }
    expect(existsSync(join(process.cwd(), 'src/typing-duel/strings.th.ts'))).toBe(false);
    expect(storyGameEvidenceSchema).toBeDefined();
  });
});

describe('TD-M05 registry entry and shared counts', () => {
  it('TD-M05: the registry holds the typing-duel entry and 30 catalogs', async () => {
    const entry = GAMES.find((g) => g.id === 'typing-duel');
    expect(entry, 'the registry holds a typing-duel entry').toBeDefined();
    expect(entry!.icon).toBe('⌨️');
    expect([...entry!.tint]).toEqual(['#38bdf8', '#1e3a5f']);
    expect(entry!.titleKey).toBe('typingDuel.title');
    expect(entry!.pitchKey).toBe('typingDuel.pitch');
    expect(entry!.manifest?.id).toBe('typing-duel');
    expect(typeof entry!.load).toBe('function');
    expect(playable(entry!)).toBe(true);
    expect(GAMES).toHaveLength(29);
    expect(GAME_STRINGS).toHaveLength(29);
    expect(GAME_STRINGS.some((c) => 'typingDuel' in (c as Record<string, unknown>))).toBe(true);
    // Artifact scans.
    const indexPath = join(process.cwd(), 'src/typing-duel/index.ts');
    expect(existsSync(indexPath), 'index.ts exists').toBe(true);
    expect(readFileSync(indexPath, 'utf8')).toContain('turnCoverBelow: 380');
    const registryText = readFileSync(join(process.cwd(), 'src/registry.ts'), 'utf8');
    expect(registryText).toContain('./typing-duel/manifest.js');
    expect(registryText).toContain('./typing-duel/index.js');
  });
});

describe('TD-R302 mode choice (A-F2, C-F2)', () => {
  it('TD-R302 (A-F2, C-F2): the briefing offers keyboard and touch mode switches, keeps control hints, and resolves the initial mode before start', async () => {
    const catalog = await loadStrings();
    const i18n = createI18n([catalog as unknown as Catalog]).scope('typingDuel');
    const index = await import('../../src/typing-duel/index.js');
    const switches = index.cartridge.modeSwitch?.(i18n);
    expect(switches, 'the cartridge exposes mode switches in the briefing').toBeDefined();
    expect(switches!.modes.map((choice) => choice.mode)).toEqual(['keyboard', 'touch']);
    expect(switches!.modes.every((choice) => choice.label.trim().length > 0)).toBe(true);

    const { briefing } = await loadBriefing();
    const b = briefing(i18n, FIXTURE) as { controls: readonly { mode: string }[] };
    expect(b.controls.map((control) => control.mode)).toEqual(['touch', 'pointer']);

    const driver = await loadDriver();
    expect(typeof driver.resolveInitialMode, 'the driver resolves the briefing choice to the initial mode').toBe('function');
    const resolve = driver.resolveInitialMode!;
    expect(resolve('touch', false)).toBe('touch');
    expect(resolve('keyboard', true)).toBe('keyboard');
    expect(resolve(undefined, true)).toBe('touch');
    expect(resolve(undefined, false)).toBe('keyboard');

    for (const rel of ['view/game.ts', 'view2d/game.ts']) {
      const text = requireGameFile(rel);
      expect(text, `${rel} passes the resolved briefing choice to the sim`).toContain('resolveInitialMode(');
      expect(text, `${rel} creates the sim from the core`).toContain('createTypingDuel');
    }
  });
});

describe('TD-R310 free characters text (C-F4)', () => {
  it('TD-R310 (C-F4): the English briefing text states that capitals, spaces, digits, and punctuation need no input', async () => {
    const catalog = await loadStrings();
    const scope = catalog['typingDuel'] as Record<string, unknown>;
    const briefingKeys = scope['briefing'] as Record<string, unknown>;
    const texts: string[] = [];
    const collect = (value: unknown): void => {
      if (typeof value === 'string') texts.push(value);
      else if (value && typeof value === 'object') for (const v of Object.values(value)) collect(v);
    };
    collect(briefingKeys['objective']);
    collect(briefingKeys['instructions']);
    collect(briefingKeys['tip']);
    const joined = texts.join(' ');
    expect(joined).toMatch(/capital/i);
    expect(joined).toMatch(/space/i);
    expect(joined).toMatch(/digit/i);
    expect(joined).toMatch(/punctuation/i);
    expect(joined).toMatch(/no input|need no|never typed|do not type|don't type|not typed/i);
  });
});
