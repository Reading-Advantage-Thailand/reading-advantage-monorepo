/** TD-V01 to TD-V04: the tray layout, the turn cover line, and the 2D empty-round parity. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gameSourceFiles, loadLayout, loadTurnCover, normRect, rectsOverlap, requireGameFile } from './view-helpers.js';

describe('TD-V01 portrait tray', () => {
  it('TD-V01: at 390 px wide the tile is 40 px with 6 px gaps and 14 px padding', async () => {
    const layout = await loadLayout();
    const one = layout.tileTrayLayout(390, 844, 8);
    expect(one.tilePx).toBe(40);
    expect(one.gapPx).toBe(6);
    expect(one.paddingPx).toBe(14);
    expect(one.perRow).toBe(8);
    expect(one.rows).toBe(1);
    const tray = normRect(one.tray);
    expect(tray.width).toBe(390);
    expect(tray.left).toBeGreaterThanOrEqual(0);
    expect(tray.right).toBeLessThanOrEqual(390);
    expect(tray.bottom).toBeLessThanOrEqual(844);
    expect(tray.top).toBeGreaterThanOrEqual(0.55 * 844);

    const fifteen = layout.tileTrayLayout(390, 844, 15);
    expect(fifteen.rows).toBe(2);
    expect(fifteen.perRow).toBe(8);
    expect(fifteen.tilePx).toBe(40);
    const tray15 = normRect(fifteen.tray);
    expect(tray15.bottom).toBeLessThanOrEqual(844);

    for (const [w, h] of [
      [320, 568],
      [360, 640],
    ] as const) {
      const small = layout.tileTrayLayout(w, h, 8);
      expect(small.tilePx, `tile at ${w} px wide stays at least 40`).toBeGreaterThanOrEqual(40);
      expect(small.perRow).toBeLessThanOrEqual(8);
      const smallTray = normRect(small.tray);
      expect(smallTray.left).toBeGreaterThanOrEqual(0);
      expect(smallTray.right).toBeLessThanOrEqual(w);
      expect(smallTray.bottom).toBeLessThanOrEqual(h);
      expect(smallTray.width).toBeGreaterThan(0);
    }

    const at414 = layout.tileTrayLayout(414, 896, 8);
    expect(at414.tilePx).toBe(40);
    expect(at414.gapPx).toBe(6);
    expect(at414.perRow).toBe(8);
    const tray414 = normRect(at414.tray);
    expect(tray414.width).toBe(390);
    expect(tray414.left).toBeCloseTo((414 - 390) / 2, 10);

    const wide = layout.tileTrayLayout(600, 900, 8);
    expect(wide.tilePx).toBe(44);
    expect(wide.gapPx).toBe(8);
  });
});

describe('TD-V02 landscape tray', () => {
  it('TD-V02: at 844x390 the panel, scene, and tray do not overlap and the scene keeps 40 percent', async () => {
    const layout = await loadLayout();
    for (const n of [8, 15]) {
      const result = layout.tileTrayLayout(844, 390, n);
      expect(result.tilePx).toBe(44);
      expect(result.gapPx).toBe(8);
      const panel = normRect(result.panel);
      const scene = normRect(result.scene);
      const tray = normRect(result.tray);
      for (const [name, rect] of [
        ['panel', panel],
        ['scene', scene],
        ['tray', tray],
      ] as const) {
        expect(rect.left, `${name} inside the viewport`).toBeGreaterThanOrEqual(0);
        expect(rect.top, `${name} inside the viewport`).toBeGreaterThanOrEqual(0);
        expect(rect.right, `${name} inside the viewport`).toBeLessThanOrEqual(844);
        expect(rect.bottom, `${name} inside the viewport`).toBeLessThanOrEqual(390);
        expect(rect.width, `${name} has a positive width`).toBeGreaterThan(0);
        expect(rect.height, `${name} has a positive height`).toBeGreaterThan(0);
      }
      expect(rectsOverlap(panel, scene)).toBe(false);
      expect(rectsOverlap(panel, tray)).toBe(false);
      expect(rectsOverlap(scene, tray)).toBe(false);
      expect(tray.top).toBeGreaterThanOrEqual(scene.bottom);
      expect(scene.height).toBeGreaterThanOrEqual(0.4 * 390);
    }
  });
});

describe('TD-V03 turn cover line', () => {
  it('TD-V03: the cover shows below 380 px in landscape and hides at 380 px', async () => {
    const layout = await loadLayout();
    expect(layout.TURN_COVER_BELOW_CSS_PX).toBe(380);
    const cover = await loadTurnCover();
    const shown = (width: number, height: number) =>
      cover.nextTurnCover({ kind: 'hidden' }, { kind: 'viewport', width, height }).kind === 'shown';
    expect(shown(844, 379)).toBe(true);
    expect(shown(568, 320)).toBe(true);
    expect(shown(844, 380)).toBe(false);
    expect(shown(390, 844)).toBe(false);
    expect(shown(320, 379)).toBe(false);
    expect(shown(380, 380)).toBe(false);

    // The literal 380 lives only in layout.ts and index.ts; the 2D cover imports the constant.
    const turnCoverText = requireGameFile('view2d/turn-cover.ts');
    expect(turnCoverText).not.toMatch(/\b380\b/);
    expect(turnCoverText).toContain('TURN_COVER_BELOW_CSS_PX');
    const layoutText = requireGameFile('view/layout.ts');
    expect(layoutText).toContain('380');
    const indexText = requireGameFile('index.ts');
    expect(indexText).toContain('380');
    const stray: string[] = [];
    for (const path of [...gameSourceFiles('view'), ...gameSourceFiles('view2d')]) {
      const rel = path.slice(path.indexOf('src/typing-duel'));
      if (rel === 'src/typing-duel/view/layout.ts' || rel === 'src/typing-duel/view2d/turn-cover.ts') continue;
      if (/\b380\b/.test(readFileSync(path, 'utf8'))) stray.push(rel);
    }
    expect(stray, 'no other view file holds the 380 literal').toEqual([]);
    expect(join(process.cwd(), 'src/typing-duel/index.ts')).toBeTypeOf('string');
  });
});

describe('TD-R303 tray rows at narrow widths (A-F4, C-F5)', () => {
  it('TD-R303 (A-F4, C-F5): rows and tray height follow the computed perRow at 320x568 and 360x640', async () => {
    const layout = await loadLayout();
    const cases: readonly { w: number; h: number; n: number; perRow: number; rows: number; trayHeight: number }[] = [
      { w: 320, h: 568, n: 8, perRow: 6, rows: 2, trayHeight: 114 },
      { w: 320, h: 568, n: 15, perRow: 6, rows: 3, trayHeight: 160 },
      { w: 360, h: 640, n: 8, perRow: 7, rows: 2, trayHeight: 114 },
      { w: 360, h: 640, n: 15, perRow: 7, rows: 3, trayHeight: 160 },
    ];
    for (const c of cases) {
      const result = layout.tileTrayLayout(c.w, c.h, c.n);
      expect(result.perRow, `perRow at ${c.w}x${c.h}`).toBe(c.perRow);
      expect(result.rows, `rows at ${c.w}x${c.h} with ${c.n} tiles`).toBe(c.rows);
      expect(
        result.rows,
        `rows equal ceil(n/perRow) at ${c.w}x${c.h} with ${c.n} tiles`,
      ).toBe(Math.ceil(c.n / result.perRow));
      const tray = normRect(result.tray);
      expect(tray.height, `tray height at ${c.w}x${c.h} with ${c.n} tiles`).toBe(c.trayHeight);
      expect(tray.bottom, `the tray fits at ${c.w}x${c.h}`).toBeLessThanOrEqual(c.h);
    }
  });
});

describe('TD-V04 2D parity for the empty round', () => {
  it('TD-V04: both views create the shared player and hold no own completion path', () => {
    for (const rel of ['view/game.ts', 'view2d/game.ts']) {
      const text = requireGameFile(rel);
      expect(text.length, `${rel} is not empty`).toBeGreaterThan(0);
      expect(text, `${rel} creates the shared player`).toContain('TypingDuelPlayer');
      expect(text, `${rel} passes a complete option`).toContain('complete');
      expect(text, `${rel} holds no resultsOf call`).not.toContain('resultsOf');
      expect(text, `${rel} reads no victory phase`).not.toMatch(/phase\s*===\s*['"]victory['"]/);
    }
  });
});
