/**
 * The Typing Duel cartridge manifest (section 2.1 of docs/apk3d-cartridge.md).
 *
 * `inputMode` is 'practice': the evidence needs the input id and level. The game has its own scene,
 * the picked look "Option B forest": a forest floor with trees and a floor cover, three enemy kinds,
 * and the student's avatar. The models are the `SCENE_MODELS` of `view/scene.ts`; the 2D files are
 * the sprites and the baked background of the same scene (`view2d/`). Stage 1 has no audio, so the
 * manifest holds no `challenge`.
 */
import { APK3D_CAPABILITIES, CARTRIDGE_3D_RUNTIME_API_VERSION, validateCartridge3DManifest } from '@reading-advantage/advantage-play-kit-3d/contracts';

/** The clips the 2D view plays: the avatar strikes, casts at a combo, is hit, and cheers at the victory. */
export const AVATAR_CLIPS_2D = ['attack', 'cast', 'cheer', 'hit', 'idle', 'walk'] as const;
/** The clips of each enemy kind in the 2D view. */
export const ENEMY_CLIPS_2D = ['attack', 'death', 'hit', 'idle', 'walk'] as const;
/** The enemy kinds of the duel (the core `ENEMY_KINDS`; a manifest may not import the core). */
const ENEMY_MODELS = ['skeleton', 'goblin-warrior', 'slime'] as const;
/** The four forest props and the three floor cover models, as prop stills. */
export const PROPS_2D = ['bush', 'fern', 'forest-ground', 'mushroom-cluster', 'oak-tree', 'pine-tree', 'tall-grass'] as const;

/** Every 2D file the game uses: the baked background, the seven prop stills, and the sprite clips. */
export const FILES_2D: readonly string[] = [
  'background.typing-duel',
  ...PROPS_2D.map((p) => `prop.${p}`),
  ...AVATAR_CLIPS_2D.map((c) => `avatar-base.${c}`),
  ...ENEMY_MODELS.flatMap((kind) => ENEMY_CLIPS_2D.map((c) => `${kind}.${c}`)),
];

/** The models the 3D view loads, by Forge asset name (the `SCENE_MODELS` of the scene; the student's avatar loads on top). */
export const MODELS_3D: readonly string[] = [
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
];

export const manifest = validateCartridge3DManifest({
  id: 'typing-duel',
  title: 'Typing Duel',
  description: 'Type the saved word to strike the enemy with your avatar.',
  runtimeApiVersion: CARTRIDGE_3D_RUNTIME_API_VERSION,
  renderers: ['three', 'phaser'],
  inputMode: 'practice',
  simulation: 'turn',
  orientation: 'any',
  levels: ['Pre-A1', 'A0', 'A0+', 'A1'],
  needs: { vocabulary: 4 },
  requiredAssetBindings: [...FILES_2D],
  requiredModelBindings: [...MODELS_3D],
  packs: ['dungeon-monsters', 'flight-land', 'folk', 'missile-defense', 'outdoor-props'],
  capabilities: [...APK3D_CAPABILITIES],
  device: {},
  budget: { firstLoadBytes: 4_000_000, totalBytes: 6_000_000 },
  briefingKey: 'typingDuel.briefing',
});
