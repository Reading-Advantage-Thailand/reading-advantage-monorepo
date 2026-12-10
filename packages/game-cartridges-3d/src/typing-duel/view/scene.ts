/**
 * The scene of Typing Duel: the picked look "Option B forest" (orchestrator, 2026-12-07; the forest
 * floor cover was added on 2026-12-08). One duel lane on a forest floor: the student's avatar stands
 * at the right end and faces the enemy, the enemy starts six steps to the left and walks right on
 * wrong attempts. One layout feeds the 3D view, the 2D bake (scripts/apk2d-pack.ts), and the 2D
 * view, so both renderers show the same scene.
 *
 * World meters: +Y up, +X right, +Z toward the camera. The camera looks from the front at a low
 * height (a side view of the lane). The ground height is read from the placed ground object at
 * load (`groundSurfaceY`), so a look change changes no constant.
 */
import * as THREE from 'three';
import type { CameraPose, CameraRig, Stage3D } from '@reading-advantage/advantage-play-kit-3d/stage';

export type V3 = readonly [number, number, number];

/** The models of the scene: the forest ground and props, the floor cover, the three enemies, and the avatar base. */
export const SCENE_MODELS: readonly string[] = [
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

/** The floor cover models: they give the flat forest tile a textured floor, and they stay out of the duel lane. */
export const FLOOR_COVER: readonly string[] = ['fern', 'mushroom-cluster', 'tall-grass'];

/** The model scales (the avatar is 0.9 m tall at scale 1). */
export const SCALES = { enemy: 1.3, avatar: 1.1, ground: 2.2, tree: 1, bush: 0.85, cover: 1.2 } as const;

export const SCENE_LAYOUT = {
  /** The avatar stands at the right end of the lane. */
  avatarX: 2.4,
  /** The lane depth, the same for the avatar and every enemy. */
  laneZ: 0.8,
  /** One enemy step, in meters (the enemy x is `avatarX - distance * enemyStepM`). */
  enemyStepM: 0.8,
  /** The enemy starts this many steps from the avatar (`TUNING.enemyStartDistance`). */
  startSteps: 6,
  /** The side camera: low, level with the lane, a little above the floor. */
  camera: { position: [0, 1.4, 6.8] as V3, target: [0, 0.9, 0.4] as V3, fov: 38 },
  /** The sunlight of the forest: a pale sky, a green bounce, and a high warm sun. */
  light: {
    sky: '#bfe0c8',
    hemiSky: '#d8f0dc',
    hemiGround: '#3f6b3a',
    hemiIntensity: 1.0,
    sunColor: '#eaf7c8',
    sunIntensity: 2.2,
    sunPosition: [4, 7, 5] as V3,
    far: '#4a3020',
    /** The color of the baked floor at the edges of the 2D image: the 2D view fills its bands with it. */
    floorBackdrop: '#3f2c06',
  },
} as const;

/** The duel lane box that the floor cover must not enter: x from the enemy start to the avatar, z around the lane. */
export const LANE_BOX = {
  xMin: SCENE_LAYOUT.avatarX - SCENE_LAYOUT.startSteps * SCENE_LAYOUT.enemyStepM - 0.6,
  xMax: SCENE_LAYOUT.avatarX + 0.6,
  zMin: 0.3,
  zMax: 1.3,
} as const;

/** The avatar place, on the ground surface `groundY`. */
export function avatarPlace(groundY = 0): V3 {
  return [SCENE_LAYOUT.avatarX, groundY, SCENE_LAYOUT.laneZ];
}

/** The enemy place for a distance of 0 to 6 steps: 6 is the start place, 0 is the avatar place. */
export function enemyPlace(distance: number, groundY = 0): V3 {
  const d = Number.isFinite(distance) ? Math.min(SCENE_LAYOUT.startSteps, Math.max(0, distance)) : SCENE_LAYOUT.startSteps;
  return [SCENE_LAYOUT.avatarX - d * SCENE_LAYOUT.enemyStepM, groundY, SCENE_LAYOUT.laneZ];
}

/**
 * The top of an object in world meters, from its bounding box (0 for an empty object or a
 * non-finite box). Mesh positions are 32-bit floats, so the value rounds to a micrometer: the
 * rounding drops the float noise and moves the surface by less than any pixel can show.
 */
export function groundSurfaceY(root: THREE.Object3D): number {
  root.updateWorldMatrix(true, true);
  const top = new THREE.Box3().setFromObject(root).max.y;
  return Number.isFinite(top) ? Math.round(top * 1e6) / 1e6 : 0;
}

/** A fixed pseudo-random number in [0, 1) (the same scene on every load). */
const noise = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export interface FloorCoverPlace {
  model: string;
  /** Meters on the floor: `[x, 0, z]`; the view adds the ground height to y. */
  place: V3;
  scale: number;
  rotY: number;
}

/** How many pieces of each floor cover model lie on the floor. */
const COVER_PER_MODEL = 12;

/**
 * The places of the floor cover: a fixed spread of every cover model behind the lane, beside it, and
 * a few far in front of it. No place stands inside the duel lane, and the foreground pieces stay
 * where the line of sight from the camera to an actor's feet passes above them.
 */
export function floorCoverPlaces(): FloorCoverPlace[] {
  const places: FloorCoverPlace[] = [];
  let seed = 1;
  FLOOR_COVER.forEach((model, mi) => {
    for (let k = 0; k < COVER_PER_MODEL; k++) {
      const a = noise(seed++);
      const b = noise(seed++);
      const c = noise(seed++);
      let x: number;
      let z: number;
      if (k < 8) {
        // Behind the lane: the visible floor between the lane and the trees, in eight strips.
        const strip = (k + ((a + mi * 0.37) % 1)) / 8;
        x = -8 + 16 * strip;
        z = -5.5 + 4.6 * b;
      } else if (k < 10) {
        // Beside the lane, clear of the avatar and the enemy start.
        const reach = 0.4 + 2.2 * a;
        x = k === 8 ? LANE_BOX.xMin - reach : LANE_BOX.xMax + reach;
        z = LANE_BOX.zMin + (LANE_BOX.zMax - LANE_BOX.zMin) * b;
      } else {
        // Far in front, below the line of sight to the feet of the actors.
        x = -5 + 10 * a;
        z = 3.8 + 0.8 * b;
      }
      places.push({
        model,
        place: [x, 0, z],
        scale: SCALES.cover * (0.8 + 0.5 * c),
        rotY: Math.PI * 2 * noise(seed++),
      });
    }
  });
  return places;
}

/** The forest props behind the lane: model, x, z, scale, and turn (the Phase 1 mockup layout). */
const FOREST_PROPS: readonly { model: string; x: number; z: number; scale: number; rotY: number }[] = [
  { model: 'oak-tree', x: -6.5, z: -4.5, scale: 1.1, rotY: 0.3 },
  { model: 'oak-tree', x: 5.5, z: -5.5, scale: 0.9, rotY: 1.2 },
  { model: 'pine-tree', x: -2.5, z: -6.5, scale: 1.0, rotY: 0.8 },
  { model: 'pine-tree', x: 1.5, z: -7.0, scale: 1.15, rotY: 2.1 },
  { model: 'pine-tree', x: 7.5, z: -3.0, scale: 0.85, rotY: 0.2 },
  { model: 'bush', x: -4.0, z: -2.2, scale: 0.9, rotY: 0.5 },
  { model: 'bush', x: 2.5, z: -2.8, scale: 0.8, rotY: 1.7 },
  { model: 'bush', x: -8.0, z: -1.5, scale: 0.7, rotY: 0.9 },
];

/** Meters of the lane, actors included, the camera must show from side to side. */
const SPAN = 6.8;

/** The camera of the layout: it backs away on a narrow screen so the whole lane stays in view. */
export class SceneRig implements CameraRig {
  constructor(private readonly aspect: () => number) {}

  update(_dt: number, pose: CameraPose): void {
    const { position, target, fov } = SCENE_LAYOUT.camera;
    const tan = Math.tan((fov * Math.PI) / 360);
    const need = SPAN / 2 / (tan * Math.max(0.3, this.aspect()));
    const back = Math.max(position[2] - target[2], need);
    pose.pos.set(position[0], position[1], target[2] + back);
    pose.look.set(target[0], target[1], target[2]);
    pose.fov = fov;
  }
}

const shadowed = (root: THREE.Object3D, cast: boolean): void =>
  root.traverse((n) => {
    if (!(n as THREE.Mesh).isMesh) return;
    n.receiveShadow = true;
    n.castShadow = cast;
  });

/**
 * Builds the static scene on a stage: the sky color, the light, the forest floor with its cover,
 * and the trees. The avatar and the enemies are actors of the view. Returns the ground surface y,
 * read from the bounding box of the placed ground tile.
 */
export function buildScene(stage: Stage3D): { groundY: number } {
  const scene = stage.scene;
  const { light } = SCENE_LAYOUT;
  scene.background = new THREE.Color(light.sky);
  scene.fog = new THREE.Fog(light.sky, 18, 46);
  scene.add(new THREE.HemisphereLight(light.hemiSky, light.hemiGround, light.hemiIntensity));
  stage.addSun(light.sunColor, light.sunIntensity, light.sunPosition, [0, 0.6, 0], 12);

  const ground = stage.loader.get(stage.loader.modelPath('forest-ground'));
  let groundY = 0;
  if (ground) {
    // The placed ground object gives the surface: the top of the tile at the ground scale.
    const probe = ground.scene.clone();
    probe.scale.setScalar(SCALES.ground);
    groundY = groundSurfaceY(probe);
    const size = new THREE.Box3().setFromObject(probe).getSize(new THREE.Vector3());
    const step = size.x > 0 ? size.x : 2 * SCALES.ground;
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const tile = ground.scene.clone();
        tile.position.set(ix * step, 0, iz * step);
        tile.scale.setScalar(SCALES.ground);
        shadowed(tile, false);
        scene.add(tile);
      }
    }
  }
  // A far plane hides the edge of the tile grid; the fog blends it into the sky.
  const far = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ color: light.far, roughness: 1 }),
  );
  far.rotation.x = -Math.PI / 2;
  far.position.set(0, groundY - 0.01, 0);
  scene.add(far);

  const place = (model: string, x: number, z: number, scale: number, rotY: number): void => {
    const gltf = stage.loader.get(stage.loader.modelPath(model));
    if (!gltf) return;
    const piece = gltf.scene.clone();
    piece.position.set(x, groundY, z);
    piece.scale.setScalar(scale);
    piece.rotation.y = rotY;
    shadowed(piece, true);
    scene.add(piece);
  };
  for (const p of FOREST_PROPS) place(p.model, p.x, p.z, p.scale, p.rotY);
  for (const c of floorCoverPlaces()) place(c.model, c.place[0], c.place[2], c.scale, c.rotY);
  return { groundY };
}
