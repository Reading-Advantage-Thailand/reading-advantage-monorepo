/**
 * Typing Duel in 2D (Phaser): the fallback for old phones and the renderer a player may choose.
 * The same core decides everything (../core) and the same driver plays the events and handles the
 * keys (../view/driver.ts); this view gives the driver a Phaser presentation on the same scene as
 * the 3D view (../view/scene.ts, the picked look "Option B forest"): the baked forest floor, the
 * student's avatar, and one enemy sprite, all from the `primary-chibi-2d` pack. The DOM HUD
 * (../view/hud.ts) holds the cue, the typed prefix, the tile tray, and the two mode buttons.
 * Nothing is timed.
 */
import type * as Phaser from 'phaser';
import { preloadAssetBindings } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { AudioBus, installAudioUnlock, wireChibiSounds } from '@reading-advantage/advantage-play-kit-3d/audio';
import { SESSION_OPTIONS_DEFAULT, type Game2DContext } from '@reading-advantage/advantage-play-kit-3d/factory';
import { createI18n } from '@reading-advantage/advantage-play-kit-3d/i18n';
import { playerFigure } from '@reading-advantage/advantage-play-kit-3d/avatar/portrait-of';
import {
  banner,
  fitGameSize,
  popup,
  readCanvasGeometry,
  registerSheetAnimations,
  textureKeyOf,
  type CanvasGeometry,
  type FigureSource,
} from '@reading-advantage/advantage-play-kit-3d/view2d';
import { createTypingDuel, TUNING, type TypingDuelCommand, type TypingDuelState, type TypingMode } from '../core/index.js';
import { AVATAR_CLIPS_2D, FILES_2D } from '../manifest.js';
import { nextCommand } from '../qc/bot.js';
import strings from '../strings.en.js';
import { attachKeyboard, requirePracticeInput, resolveInitialMode, TypingDuelPlayer, type Presentation, type Sfx } from '../view/driver.js';
import { TypingHud } from '../view/hud.js';
import { SCENE_LAYOUT } from '../view/scene.js';
import { BACKGROUND_FILE, PROJECTION } from './projection.gen.js';
import { DuelStage2D } from './scene2d.js';
import { nextTurnCover, TurnCover2D, type TurnCoverState } from './turn-cover.js';
import '../view/typing-duel.css';
import typing_duel_2dCss from './typing-duel-2d.css.js';
import { installCss } from '@reading-advantage/advantage-play-kit-3d/hud';
installCss('typing-duel-2d', typing_duel_2dCss);

const SFX: Record<Sfx, string> = {
  pick: 'tap',
  correct: 'correct',
  wrong: 'wrong',
  hit: 'hit',
  defeat: 'defeat',
  victory: 'victory',
  combo: 'spawn',
};

export interface TypingDuel2DTest {
  state(): TypingDuelState;
  dispatch(command: TypingDuelCommand): void;
  /** The next letter the current word needs, or null when no word is open. */
  expectedLetter(): string | null;
  busy(): boolean;
  size(): { width: number; height: number };
  tick(): void;
  /** QC only: plays one correct move when the game waits for input; true when it moved. */
  auto(): boolean;
}

/**
 * The first mode: the choice of the briefing (`options.mode`), else touch on a coarse pointer (a
 * touch screen), else keyboard.
 */
function firstMode(choice: TypingMode | undefined): TypingMode {
  return resolveInitialMode(choice, typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
}

export function createGameConfig(ctx: Game2DContext): Readonly<Record<string, unknown>> {
  const story = requirePracticeInput(ctx.input);
  const i18n = ctx.i18n ?? createI18n([strings]).scope('typingDuel');
  const options = ctx.options ?? SESSION_OPTIONS_DEFAULT;
  // CSS px, not FIT-scaled game px: 44 game px renders at about 36 CSS px on a portrait phone.
  const touchPx = ctx.composition?.minimumTouchTargetPx ?? 44;
  const launchFigure = playerFigure(ctx);
  const edition = ctx.edition;
  const seed = ctx.seed ?? Date.now() >>> 1;
  const needed = FILES_2D.filter((id) => edition.bindings[id]);
  const [width, height] = fitGameSize();
  const audio = ctx.audio ?? new AudioBus();
  wireChibiSounds(audio, ctx.soundBase, [
    'tap',
    'correct',
    'wrong',
    'hit',
    'defeat',
    'victory',
    'spawn',
  ]);
  const unlock = ctx.audio ? null : installAudioUnlock(audio);
  let frame: ((time: number) => void) | null = null;

  function preload(this: Phaser.Scene): void {
    preloadAssetBindings(this.load, edition, needed, ctx.resolveUrl);
  }

  function create(this: Phaser.Scene): void {
    const scene = this;
    const canvasParent = scene.game.canvas.parentElement ?? document.body;
    if (getComputedStyle(canvasParent).position === 'static') canvasParent.style.position = 'relative';
    /** The Phaser scene fills its live layer: resize the rendering buffer to that CSS rect. */
    const resizeCanvas = (): CanvasGeometry => {
      const parentRect =
        typeof canvasParent.getBoundingClientRect === 'function' ? canvasParent.getBoundingClientRect() : null;
      const w = Math.max(1, Math.round(parentRect?.width || scene.scale.width));
      const h = Math.max(1, Math.round(parentRect?.height || scene.scale.height));
      if (typeof scene.scale.resize === 'function' && (scene.scale.width !== w || scene.scale.height !== h))
        scene.scale.resize(w, h);
      const style = (scene.game.canvas as { style?: CSSStyleDeclaration }).style;
      if (style) {
        style.position = 'absolute';
        style.left = '0';
        style.top = '0';
        style.width = `${w}px`;
        style.height = `${h}px`;
        style.margin = '0';
        style.marginLeft = '0';
        style.marginTop = '0';
        style.display = 'block';
      }
      return readCanvasGeometry(scene);
    };
    resizeCanvas();
    const { width: W, height: H } = scene.scale;
    for (const id of needed) registerSheetAnimations(scene.anims, edition, id);
    scene.cameras.main.setBackgroundColor(SCENE_LAYOUT.light.floorBackdrop);

    // A missing avatar sheet selects a neutral silhouette; healthy sheets keep the real texture.
    const avatarReady = AVATAR_CLIPS_2D.every((clip) => {
      const file = edition.pack.files[`avatar-base.${clip}`];
      return Boolean(file) && scene.textures.exists(textureKeyOf(edition, file!.id)) === true;
    });
    const figure: FigureSource | null =
      launchFigure ??
      (avatarReady
        ? null
        : { image: null, ready: Promise.resolve(false), size: 64, ppm: 64, origin: { x: 0.5, y: 0.85 }, facing: 1 });
    const mode = firstMode(options.mode);
    const sim = createTypingDuel(story, { seed, mode });
    const stage = new DuelStage2D(scene, edition, PROJECTION, BACKGROUND_FILE, { x: 0, y: 0, width: W, height: H }, figure);

    // ---------------------------------------------------------------- pause, the turn cover, the input gate
    let scenePaused = false;
    let gamePaused = false;
    const turnCover = new TurnCover2D(canvasParent);
    let coverState: TurnCoverState = { kind: 'hidden' };
    /** A paused scene, a paused game, the open reader, or the turn cover takes every key and tap off. */
    const blocked = (): boolean =>
      scenePaused || gamePaused || coverState.kind === 'shown' || Boolean(document.querySelector('.reader.over-game'));
    const onPause = (): void => {
      scenePaused = true;
    };
    const onResume = (): void => {
      scenePaused = false;
    };
    scene.events.on('pause', onPause);
    scene.events.on('resume', onResume);
    const onGamePause = (): void => {
      gamePaused = true;
    };
    const onGameResume = (): void => {
      gamePaused = false;
      scenePaused = false;
    };
    scene.game.events.on('pause', onGamePause);
    scene.game.events.on('resume', onGameResume);

    // ---------------------------------------------------------------- HUD
    let player: TypingDuelPlayer | null = null;
    const hud = new TypingHud(
      { el: canvasParent, banner: { show: (title, text, seconds) => banner(scene, title, text, seconds) } },
      i18n,
      ctx.host ?? {},
      mode,
      touchPx,
    );
    hud.onLayout = (free) => {
      const { width: gw, height: gh } = scene.scale;
      stage.setArea({ x: free[0] * gw, y: free[1] * gh, width: (free[2] - free[0]) * gw, height: (free[3] - free[1]) * gh });
    };
    hud.total = sim.state.items.length;
    hud.setCourage(sim.state.courage, sim.state.maxCourage || TUNING.courageMax);
    hud.arrange();
    let pending: Promise<void> = Promise.resolve();
    const maxCourage = (): number => sim.state.maxCourage || TUNING.courageMax;

    const presentation: Presentation = {
      async showItem(item) {
        hud.showItem(item);
        await stage.showEnemy(item.enemyKind, TUNING.enemyStartDistance);
      },
      showTray: (ev) => hud.showTray(ev.tokenIndex, ev.tray),
      markLetter: (ev) => hud.markLetter(ev.prefix, ev.tileId),
      markRemoved: (ev) => hud.markRemoved(ev.prefix),
      async wordDone(ev) {
        stage.hitEnemy();
        await stage.walkTo(ev.enemyDistance);
      },
      async attemptFailed(ev) {
        hud.markWrong();
        await stage.walkTo(ev.enemyDistance);
      },
      async setback(sb, reset) {
        hud.setCourage(sb.courage, maxCourage());
        const at = stage.avatarPoint();
        popup(scene, at.x, at.y, hud.label('setback'), 'miss', 17_800);
        await stage.setback(reset?.distance ?? TUNING.enemyStartDistance);
      },
      async restShow(ev) {
        hud.setCourage(ev.courage, maxCourage());
        await hud.banner('rest', 2.2);
      },
      // The strike lands before the enemy falls: the beat ends at the hit, the clip ends later.
      async itemSolved() {
        const strike = stage.strike();
        await strike.hit;
        pending = strike.done;
      },
      // The combo waits for the attack clip, so it never replaces it.
      async combo() {
        await pending;
        const at = stage.avatarPoint(1.9);
        popup(scene, at.x, at.y, hud.label('combo'), 'good', 19_500);
        const cast = stage.combo();
        await cast.hit;
        pending = cast.done;
      },
      enemyDown: () => stage.defeat(),
      setMode: (ev) => hud.setMode(ev.mode),
      async victoryShow() {
        audio.music('calm');
        await Promise.all([stage.victory(), hud.banner('victory', 2.2)]);
      },
      popup: (text) => {
        const at = stage.avatarPoint();
        popup(scene, at.x, at.y, text, '', 19_500);
      },
      sfx: (name) => audio.play(SFX[name]),
      settle: () => pending,
    };
    player = new TypingDuelPlayer({
      sim,
      story,
      seed,
      presentation,
      complete: (r, o, e) => ctx.complete(r, o, e),
      hint: (visible) => (visible ? hud.showHint() : hud.hideHint()),
    });
    const typing = player;
    hud.onTile = (tileId) => {
      if (!blocked()) void typing.dispatch({ type: 'tile', tileId });
    };
    hud.onMode = (next) => {
      if (!blocked()) void typing.dispatch({ type: 'setMode', mode: next });
    };
    const detach = attachKeyboard(window, {
      pressKey: (event) => (blocked() ? Promise.resolve() : typing.pressKey(event)),
      get acceptsInput() {
        return !blocked() && typing.acceptsInput;
      },
    });

    // ---------------------------------------------------------------- frames and the QC hook
    let last = 0;
    let sized = '';
    frame = (time: number) => {
      const dt = Math.min(0.1, last ? (time - last) / 1000 : 0);
      last = time;
      stage.update(dt);
      // The turn cover follows the live viewport: a short landscape is out of play.
      const nextCover = nextTurnCover(coverState, { kind: 'viewport', width: window.innerWidth, height: window.innerHeight });
      if (nextCover.kind !== coverState.kind) coverState = nextCover;
      turnCover.apply(coverState);
      // Resize the buffer to the live layer; the HUD re-places itself when the size changes.
      resizeCanvas();
      const key = `${scene.scale.width}x${scene.scale.height}`;
      if (key !== sized) {
        sized = key;
        hud.arrange();
      }
    };
    const hook: TypingDuel2DTest = {
      state: () => sim.state,
      dispatch: (command) => {
        if (!command || typeof command !== 'object' || blocked()) return;
        void typing.dispatch(command as TypingDuelCommand);
      },
      expectedLetter: () => {
        const cur = sim.state.current;
        return cur ? (cur.expectedLetters[cur.prefix.length] ?? null) : null;
      },
      busy: () => typing.isBusy,
      size: () => ({ width: scene.scale.width, height: scene.scale.height }),
      tick: () => undefined,
      auto: () => {
        if (blocked() || typing.isBusy || typing.finished) return false;
        const command = nextCommand(sim.state);
        if (!command) return false;
        void typing.dispatch(command);
        return true;
      },
    };
    const qc = window as unknown as { __apk3dView2d?: TypingDuel2DTest };
    qc.__apk3dView2d = hook;
    const cleanup = (): void => {
      detach();
      typing.destroy();
      frame = null;
      hud.dispose();
      turnCover.dispose();
      scene.events.off('pause', onPause);
      scene.events.off('resume', onResume);
      scene.game.events.off('pause', onGamePause);
      scene.game.events.off('resume', onGameResume);
      if (qc.__apk3dView2d === hook) delete qc.__apk3dView2d;
      unlock?.();
    };
    scene.events.once('shutdown', cleanup);
    scene.events.once('destroy', cleanup);

    audio.music('battle');
    void typing.start();
  }

  function update(this: Phaser.Scene, time: number): void {
    frame?.(time);
  }

  return {
    width,
    height,
    backgroundColor: '#0c1118',
    render: { antialias: true, roundPixels: false },
    scene: { key: 'typing-duel', preload, create, update },
  };
}
