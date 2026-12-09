/** TD-S01 and TD-S02: the scene models, architecture, places, and ground height. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import ts from 'typescript5';
import { MODEL_PACKS } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { gameSourceFiles, loadManifest, loadScene, requireGameFile } from './view-helpers.js';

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

function sourceFile(path: string): ts.SourceFile {
  return ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

function moduleSpecifiers(file: ts.SourceFile): string[] {
  const specs: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      specs.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const first = node.arguments[0];
      if (first && ts.isStringLiteralLike(first)) specs.push(first.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return specs;
}

function namedImportsOf(path: string): Map<string, string[]> {
  const imports = new Map<string, string[]>();
  for (const statement of sourceFile(path).statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteralLike(statement.moduleSpecifier)) continue;
    if (!statement.importClause?.namedBindings || !ts.isNamedImports(statement.importClause.namedBindings)) continue;
    imports.set(
      statement.moduleSpecifier.text,
      statement.importClause.namedBindings.elements.map((e) => (e.propertyName ?? e.name).text),
    );
  }
  return imports;
}

/** A real three.js ground root: a box whose top sits at `top`, scaled and moved in world space. */
function fakeGround(top: number, scaleY = 2.2, offsetY = 0): THREE.Object3D {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.translate(0, top - 0.5, 0);
  const mesh = new THREE.Mesh(geometry);
  mesh.scale.setScalar(scaleY);
  mesh.position.y = offsetY;
  mesh.updateWorldMatrix(true, false);
  const root = new THREE.Group();
  root.add(mesh);
  root.updateWorldMatrix(true, true);
  return root;
}

function placeCoords(entry: unknown): readonly number[] {
  if (Array.isArray(entry)) return entry as readonly number[];
  const e = entry as Record<string, unknown>;
  const inner = (e.place ?? e.position ?? e.at ?? e) as Record<string, unknown>;
  if (Array.isArray(inner)) return inner as readonly number[];
  if (Array.isArray(inner.xyz)) return inner.xyz as readonly number[];
  return [Number(inner.x ?? 0), Number(inner.y ?? 0), Number(inner.z ?? 0)];
}

function placeModel(entry: unknown): string | null {
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    const e = entry as Record<string, unknown>;
    if (typeof e.model === 'string') return e.model;
    if (typeof e.name === 'string') return e.name;
  }
  return null;
}

describe('TD-S01 scene models and architecture', () => {
  it('TD-S01: SCENE_MODELS equals the Option B list and no view uses the shared stage or a hero stand-in', async () => {
    const scene = await loadScene();
    const { MODELS_3D } = await loadManifest();
    expect([...scene.SCENE_MODELS].sort()).toEqual([...OPTION_B_MODELS].sort());
    expect([...scene.SCENE_MODELS].sort()).toEqual([...MODELS_3D].sort());
    const packed = new Set<string>();
    for (const packId of ['dungeon-monsters', 'flight-land', 'folk', 'missile-defense', 'outdoor-props']) {
      for (const m of MODEL_PACKS[packId] ?? []) packed.add(m);
    }
    for (const m of scene.SCENE_MODELS) expect(packed.has(m), `${m} sits in a listed pack`).toBe(true);
    for (const m of scene.FLOOR_COVER) expect(scene.SCENE_MODELS).toContain(m);
    expect([...scene.FLOOR_COVER].sort()).toEqual(['fern', 'mushroom-cluster', 'tall-grass']);

    const files = [...gameSourceFiles('view'), ...gameSourceFiles('view2d')];
    expect(files.length, 'the scan finds view source').toBeGreaterThan(0);
    const forbidden: string[] = [];
    for (const path of files) {
      const rel = path.slice(path.indexOf('src/typing-duel'));
      const text = readFileSync(path, 'utf8');
      for (const spec of moduleSpecifiers(sourceFile(path))) {
        if (spec.includes('shared/battle') || spec.includes('stage3d')) forbidden.push(`${rel} -> ${spec}`);
      }
      if (text.includes('shownHero')) forbidden.push(`${rel} names a hero stand-in`);
      for (const word of ['knight', 'wizard', 'cleric']) {
        if (new RegExp(`['"]${word}['"]`).test(text)) forbidden.push(`${rel} names ${word}`);
      }
    }
    expect(forbidden).toEqual([]);

    const driverImports = namedImportsOf(join(process.cwd(), 'src/typing-duel/view/driver.ts'));
    const driverSpecs = [...moduleSpecifiers(sourceFile(join(process.cwd(), 'src/typing-duel/view/driver.ts')))];
    expect(driverSpecs.some((s) => s === 'three' || s === 'phaser'), 'the driver imports no renderer').toBe(false);
    expect(driverSpecs.some((s) => s.includes('./hud')), 'the driver imports no hud').toBe(false);
    expect(driverImports.size).toBeGreaterThan(0);

    for (const rel of ['view/game.ts', 'view2d/game.ts']) {
      const text = requireGameFile(rel);
      expect(text).toContain('TypingDuelPlayer');
      expect(text).toContain('createTypingDuel');
    }
  });
});

describe('TD-S02 enemy places, layout, and ground', () => {
  it('TD-S02: enemy places, scales, camera, ground reads, and floor cover places', async () => {
    const scene = await loadScene();
    const groundY = 0.2;
    const e6 = scene.enemyPlace(6, groundY);
    const e3 = scene.enemyPlace(3, groundY);
    const e0 = scene.enemyPlace(0, groundY);
    expect(e6[0]!).toBeLessThan(e3[0]!);
    expect(e3[0]!).toBeLessThan(e0[0]!);
    expect([...scene.avatarPlace(groundY)]).toEqual([...e0]);
    expect(e0[0]).toBeCloseTo(2.4, 10);
    expect(e6[0]).toBeCloseTo(2.4 - 6 * 0.8, 10);
    expect(e3[0]).toBeCloseTo(2.4 - 3 * 0.8, 10);
    expect(e6[1]).toBe(groundY);
    expect(e6[2]).toBe(0.8);
    expect([...scene.avatarPlace(groundY)]).toEqual([2.4, groundY, 0.8]);
    // Clamped distances.
    expect(scene.enemyPlace(-1, groundY)[0]).toBe(scene.enemyPlace(0, groundY)[0]);
    expect(scene.enemyPlace(7, groundY)[0]).toBe(scene.enemyPlace(6, groundY)[0]);

    expect(scene.SCENE_LAYOUT.enemyStepM).toBe(0.8);
    expect([...scene.SCENE_LAYOUT.camera.position]).toEqual([0, 1.4, 6.8]);
    expect([...scene.SCENE_LAYOUT.camera.target]).toEqual([0, 0.9, 0.4]);
    expect(scene.SCENE_LAYOUT.camera.fov).toBe(38);
    expect(scene.SCALES.enemy).toBe(1.3);
    expect(scene.SCALES.avatar).toBe(1.1);
    expect(scene.SCALES.ground).toBe(2.2);

    // The ground height comes from the bounding box of the placed object: a top at 0.1 m
    // under the 2.2 ground scale reports 0.22 m, and a 0.3 m lift reports 0.52 m.
    expect(scene.groundSurfaceY(fakeGround(0.1))).toBeCloseTo(0.22, 10);
    expect(scene.groundSurfaceY(fakeGround(0.1, 2.2, 0.3))).toBeCloseTo(0.52, 10);
    expect(scene.groundSurfaceY(fakeGround(0.0022))).toBeCloseTo(0.00484, 10);
    expect(scene.groundSurfaceY(fakeGround(0.0658))).toBeCloseTo(0.14476, 10);
    expect(scene.groundSurfaceY(fakeGround(0.0858))).toBeCloseTo(0.18876, 10);
    const empty = scene.groundSurfaceY(new THREE.Group());
    expect(Number.isFinite(empty)).toBe(true);
    expect(empty).toBe(0);

    const first = scene.floorCoverPlaces();
    const second = scene.floorCoverPlaces();
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThanOrEqual(12);
    expect(first.length).toBeLessThanOrEqual(60);
    for (const entry of first) {
      expect(placeCoords(entry).every((v) => Number.isFinite(v))).toBe(true);
    }
    const models = first.map(placeModel);
    expect(models.every((m) => typeof m === 'string' && m.length > 0), 'every cover place names its model').toBe(true);
    for (const cover of scene.FLOOR_COVER) {
      expect(models.filter((m) => m === cover).length, `${cover} appears at least 3 times`).toBeGreaterThanOrEqual(3);
    }
    const laneLeft = e6[0]! - 0.6;
    const laneRight = scene.avatarPlace(0)[0]! + 0.6;
    for (const entry of first) {
      const place = placeCoords(entry);
      const insideLane = place[0]! >= laneLeft && place[0]! <= laneRight && place[2]! >= 0.3 && place[2]! <= 1.3;
      expect(insideLane, `floor cover place ${place.join(',')} stays out of the lane`).toBe(false);
    }
  });
});
