import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const game = 'typing-duel';
const forge = '/home/daniebo/Desktop/advantage-forge';
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const registry = readFileSync(join(root, 'src/registry.ts'), 'utf8');
if (!existsSync(forge)) console.info(`SKIP Forge drift check: Forge folder is missing at ${forge}`);

describe('Typing Duel port', () => {
  it('includes typing-duel in the parsed QC ALL list', () => {
    const qc = readFileSync(join(root, 'qc/run.mjs'), 'utf8');
    const all = qc.match(/const ALL = (\[[^\n]*\]);/);
    expect(all, 'qc/run.mjs must define the ALL array').not.toBeNull();
    expect(JSON.parse(all![1])).toContain(game);
  });

  it.each(['src', 'tests'])('has a non-empty %s/typing-duel directory', (part) => {
    const dir = join(root, part, game);
    expect(existsSync(dir), `${part}/${game} directory exists`).toBe(true);
    expect(existsSync(dir) && readdirSync(dir).length > 0, `${part}/${game} is not empty`).toBe(true);
  });

  it('exports the game, manifest, and strings package subpaths', () => {
    for (const subpath of [game, `${game}/manifest`, `${game}/strings`]) {
      expect(packageJson.exports[`./${subpath}`], `package export ./${subpath}`).toBeDefined();
    }
  });

  it('registers the game manifest and lazy cartridge loader', () => {
    expect(registry.includes(`from './${game}/manifest.js'`)).toBe(true);
    expect(registry.includes(`from './${game}/strings.en.js'`)).toBe(true);
    expect(registry.includes(`id: '${game}'`)).toBe(true);
    expect(registry.includes(`import('./${game}/index.js')`)).toBe(true);
  });

  it('includes the game strings in the host catalog list', () => {
    const catalogVar = 'typingDuelStrings';
    expect(new RegExp(`GAME_STRINGS = \\[[^\\]]*\\b${catalogVar}\\b`).test(registry)).toBe(true);
  });

  it.skipIf(!existsSync(forge))('matches the Forge source and tests without drift', () => {
    const result = spawnSync('node', [
      join(root, 'scripts/port-game.mjs'),
      forge,
      game,
      '--check',
    ], { cwd: root, encoding: 'utf8' });
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
  });
});
