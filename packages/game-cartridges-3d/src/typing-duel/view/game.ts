/**
 * Typing Duel as a 3D cartridge game on its own scene (./scene.ts, the picked look "Option B
 * forest"): the core decides everything; the driver (./driver.ts) plays each event in order. The
 * student's avatar stands at the right end of a duel lane and faces one enemy that walks toward it
 * on wrong attempts. The HUD (./hud.ts) holds the cue, the typed prefix, the tile tray, and the two
 * mode buttons. The run is reported once to the host through the driver.
 */
import * as THREE from 'three';
import { Actor, burst, isAvatarBody, playerBody, projectile } from '@reading-advantage/advantage-play-kit-3d/stage';
import type { Game3DContext, Game3DInstance } from '@reading-advantage/advantage-play-kit-3d/factory';
import {
  createTypingDuel,
  TUNING,
  type TypingDuelCommand,
  type TypingDuelState,
  type TypingMode,
} from '../core/index.js';
import { nextCommand } from '../qc/bot.js';
import { attachKeyboard, requirePracticeInput, resolveInitialMode, TypingDuelPlayer, type ItemView, type Presentation, type Sfx } from './driver.js';
import { TypingHud } from './hud.js';
import { avatarPlace, buildScene, enemyPlace, SCALES, SCENE_LAYOUT, SCENE_MODELS, SceneRig } from './scene.js';

const SFX: Record<Sfx, string> = {
  pick: 'tap',
  correct: 'correct',
  wrong: 'wrong',
  hit: 'hit',
  defeat: 'defeat',
  victory: 'victory',
  combo: 'spawn',
};
const STRIKE = 0xfff1a8;
const COMBO = 0x9ac8ff;

/** The test hook of the QC driver: the state, one command, and the next letter the word needs. */
export interface TypingDuel3DTest {
  state(): TypingDuelState;
  dispatch(command: TypingDuelCommand): void;
  expectedLetter(): string | null;
}

/** The next letter of the current word, or null when no word is open. */
export function expectedLetterOf(state: TypingDuelState): string | null {
  const cur = state.current;
  return cur ? (cur.expectedLetters[cur.prefix.length] ?? null) : null;
}

/**
 * The first mode: the choice of the briefing (`options.mode`), else touch on a coarse pointer (a
 * touch screen), else keyboard.
 */
function firstMode(choice: TypingMode | undefined): TypingMode {
  return resolveInitialMode(choice, typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
}

/** Running or paused: a paused game (the turn cover) takes no key, tap, or command. */
type Run = { kind: 'running' } | { kind: 'paused' };

export async function createGame(ctx: Game3DContext): Promise<Game3DInstance> {
  const story = requirePracticeInput(ctx.input);
  const stage = ctx.stage;
  const audio = ctx.audio;
  const touchPx = 'minimumTouchTargetPx' in ctx.composition ? ctx.composition.minimumTouchTargetPx : 44;
  const mode = firstMode(ctx.options.mode);
  const hud = new TypingHud(ctx.hud, ctx.i18n, ctx.host, mode, touchPx);
  // The student's avatar is the fighter; the base model stands in when the session has none.
  const avatarId = 'avatar-base';
  const [, avatarBody] = await Promise.all([
    stage.loader.preload(
      SCENE_MODELS.filter((m) => ctx.options.avatar === undefined || m !== avatarId).map((m) =>
        stage.loader.modelPath(m),
      ),
    ),
    playerBody(stage.loader, ctx.options.avatar, avatarId, ctx.diagnostic),
  ]);

  const sim = createTypingDuel(story, { seed: ctx.seed, mode });
  const { groundY } = buildScene(stage);
  let run: Run = { kind: 'running' };
  let free: readonly [number, number, number, number] = [0, 0, 1, 1];

  // ---------------------------------------------------------------- camera: the lane, side-on
  const rig = new SceneRig(() => {
    const size = stage.size;
    return (size.width * (free[2] - free[0])) / Math.max(1, size.height * (free[3] - free[1]));
  });
  stage.setRig(rig);
  const cam = SCENE_LAYOUT.camera;
  stage.pose.pos.set(cam.position[0], cam.position[1], cam.position[2] + 8);
  stage.pose.look.set(...cam.target);
  stage.pose.fov = cam.fov;
  hud.onLayout = (next) => {
    free = next;
    stage.setFreeArea(next);
  };
  hud.arrange();

  // ---------------------------------------------------------------- the avatar and the enemy
  const vec = (v: readonly [number, number, number]): THREE.Vector3 => new THREE.Vector3(v[0], v[1], v[2]);
  const [ax, ay, az] = avatarPlace(groundY);
  const avatar = stage.addActor(new Actor(avatarId, avatarBody, stage.timeline, { scale: SCALES.avatar }));
  avatar.placeAt(ax, ay, az, -90);
  const look = isAvatarBody(avatarBody) ? undefined : ctx.options.looks[avatarId];
  if (look && look !== 'default')
    void stage.loader
      .texture(stage.loader.presetPath(avatarId, look))
      .then((tex) => avatar.setMap(tex))
      .catch(() => undefined);

  let enemy: { actor: Actor; distance: number } | null = null;
  const chestOf = (actor: Actor): THREE.Vector3 => actor.root.position.clone().add(new THREE.Vector3(0, 0.55, 0));
  const handOfAvatar = (): THREE.Vector3 => new THREE.Vector3(ax, ay + 0.62, az + 0.1);
  const grow = (actor: Actor, seconds: number): Promise<void> =>
    stage.timeline.tween(seconds, (u) => actor.root.scale.setScalar(Math.max(0.001, u)));

  /** The enemy walks to the place of `distance` (a clip `walk` while it moves), then stands. */
  async function walkTo(distance: number): Promise<void> {
    const e = enemy;
    if (!e || e.distance === distance) return;
    const from = e.actor.root.position.clone();
    const to = vec(enemyPlace(distance, groundY));
    e.actor.yaw = to.x < from.x ? -90 : 90;
    e.actor.loop('walk');
    await stage.timeline.tween(0.45, (u) => e.actor.root.position.lerpVectors(from, to, u));
    e.distance = distance;
    e.actor.home.copy(to);
    e.actor.yaw = 90;
    e.actor.loop('idle');
  }

  let pending: Promise<void> = Promise.resolve();
  let player: TypingDuelPlayer | null = null;
  const maxCourage = (): number => sim.state.maxCourage || TUNING.courageMax;

  const presentation: Presentation = {
    async showItem(item: ItemView) {
      hud.showItem(item);
      const gltf = stage.loader.get(stage.loader.modelPath(item.enemyKind));
      if (!gltf) return;
      const actor = stage.addActor(new Actor(item.enemyKind, gltf, stage.timeline, { scale: SCALES.enemy }));
      const at = enemyPlace(TUNING.enemyStartDistance, groundY);
      actor.placeAt(at[0], at[1], at[2], 90);
      actor.root.scale.setScalar(0.001);
      enemy = { actor, distance: TUNING.enemyStartDistance };
      await grow(actor, 0.35);
    },
    showTray: (ev) => hud.showTray(ev.tokenIndex, ev.tray),
    markLetter: (ev) => hud.markLetter(ev.prefix, ev.tileId),
    markRemoved: (ev) => hud.markRemoved(ev.prefix),
    async wordDone(ev) {
      const e = enemy;
      if (!e || e.distance === ev.enemyDistance) return;
      void e.actor.play('hit', 0.5, 1.2);
      void e.actor.flash(0xffffff, 0.25);
      await walkTo(ev.enemyDistance);
    },
    async attemptFailed(ev) {
      hud.markWrong();
      await walkTo(ev.enemyDistance);
    },
    async setback(sb, reset) {
      const e = enemy;
      hud.setCourage(sb.courage, maxCourage());
      const strike = e?.actor.play('attack', 0.5, 1.2);
      await strike?.hit;
      const hurt = avatar.play('hit', 0.5, 1.2);
      stage.shake(0.16, 0.3);
      void avatar.flash(0xff5a3c, 0.3);
      hud.popupAt(stage.screenOfPoint(avatar.root.position.clone().add(new THREE.Vector3(0, 1.3, 0))), hud.label('setback'), 'miss');
      await Promise.all([strike?.done, hurt.done]);
      if (e && reset) {
        await stage.timeline.tween(0.3, (u) => e.actor.root.scale.setScalar(Math.max(0.001, 1 - u)));
        const at = enemyPlace(reset.distance, groundY);
        e.actor.placeAt(at[0], at[1], at[2], 90);
        e.distance = reset.distance;
        await grow(e.actor, 0.3);
      }
    },
    async restShow(ev) {
      hud.setCourage(ev.courage, maxCourage());
      await hud.banner('rest', 2.2);
    },
    async itemSolved() {
      const e = enemy;
      const swing = avatar.play('attack', 0.5, 1.2);
      await swing.hit;
      if (e) {
        await projectile(stage, handOfAvatar(), chestOf(e.actor), STRIKE, 0.3, 0.3);
        void e.actor.flash(0xffffff, 0.25);
        void e.actor.play('hit', 0.5, 1.2);
      }
      pending = swing.done;
    },
    async combo() {
      const at = chestOf(avatar);
      const cast = avatar.play('cast', 0.55, 1.2);
      await cast.hit;
      void burst(stage, at.clone().add(new THREE.Vector3(0, 0.4, 0)), COMBO, 28, 1.6);
      hud.popupAt(stage.screenOfPoint(at.add(new THREE.Vector3(0, 0.9, 0))), hud.label('combo'), 'good');
      pending = cast.done;
    },
    async enemyDown() {
      const e = enemy;
      enemy = null;
      if (!e) return;
      await e.actor.play('death', 1, 1).done;
      await stage.timeline.tween(0.35, (u) => e.actor.root.scale.setScalar(Math.max(0.001, 1 - u)));
      stage.removeActor(e.actor);
    },
    setMode: (ev) => hud.setMode(ev.mode),
    async victoryShow() {
      audio.music('calm');
      void avatar.play('cheer', 0.8, 1).done;
      await hud.banner('victory', 2.2);
    },
    popup: (text) =>
      hud.popupAt(stage.screenOfPoint(avatar.root.position.clone().add(new THREE.Vector3(0, 1.3, 0))), text),
    sfx: (name) => audio.play(SFX[name]),
    settle: () => pending,
  };

  player = new TypingDuelPlayer({
    sim,
    story,
    seed: ctx.seed,
    presentation,
    complete: (r, o, e) => ctx.complete(r, o, e),
    hint: (visible) => (visible ? hud.showHint() : hud.hideHint()),
  });
  const typing = player;
  hud.total = sim.state.items.length;
  hud.setCourage(sim.state.courage, maxCourage());
  hud.onTile = (tileId) => {
    if (run.kind === 'running') void typing.dispatch({ type: 'tile', tileId });
  };
  hud.onMode = (mode) => {
    if (run.kind === 'running') void typing.dispatch({ type: 'setMode', mode });
  };
  const detach = attachKeyboard(window, {
    pressKey: (event) => (run.kind === 'running' ? typing.pressKey(event) : Promise.resolve()),
    get acceptsInput() {
      return run.kind === 'running' && typing.acceptsInput;
    },
  });

  const test: Game3DInstance['test'] & TypingDuel3DTest = {
    state: () => sim.state,
    dispatch: (command) => {
      if (run.kind !== 'running' || !command || typeof command !== 'object') return;
      void typing.dispatch(command as TypingDuelCommand);
    },
    expectedLetter: () => expectedLetterOf(sim.state),
    tick: () => undefined,
    auto: () => {
      if (run.kind !== 'running' || typing.isBusy || typing.finished) return false;
      const command = nextCommand(sim.state);
      if (!command) return false;
      void typing.dispatch(command);
      return true;
    },
  };

  return {
    start: () => {
      audio.music('battle');
      void typing.start();
    },
    pause: () => {
      run = { kind: 'paused' };
    },
    resume: () => {
      run = { kind: 'running' };
    },
    resize: () => hud.arrange(),
    recompose: () => hud.arrange(),
    captureResponsiveState: () => null,
    restoreResponsiveState: () => undefined,
    setMuted: () => undefined,
    destroy: async () => {
      detach();
      typing.destroy();
      hud.dispose();
    },
    test,
  };
}
