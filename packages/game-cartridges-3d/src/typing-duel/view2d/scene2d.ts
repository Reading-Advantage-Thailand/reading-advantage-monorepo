/**
 * The 2D scene of Typing Duel (the twin of ../view/game.ts): the baked forest background (the
 * ground, the trees, and the floor cover from the 3D set of ../view/scene.ts), the student's avatar,
 * and one enemy sprite at a time. It knows no rules: the view tells it what happened and awaits the
 * promises to keep the story in order.
 */
import type * as Phaser from 'phaser';
import type { RuntimeEdition } from '@reading-advantage/advantage-play-kit-3d/contracts';
import { Actor2D, project, textureKeyOf, type FigureSource, type Projection2D, type Rect } from '@reading-advantage/advantage-play-kit-3d/view2d';
import type { EnemyKind } from '../core/index.js';
import { AVATAR_CLIPS_2D, ENEMY_CLIPS_2D } from '../manifest.js';
import { avatarPlace, enemyPlace, SCALES } from '../view/scene.js';
import { PROJECTION } from './projection.gen.js';

/**
 * The extent the view keeps in frame: the lane with its margin, and the vertical range of the
 * actors (from the foreground floor up to above the head of the tallest enemy). The image is
 * larger: its tree tops and its sides reach out of the frame, and the backdrop color fills any band.
 */
const VISIBLE_V_M = 3.3;
const EXTENT = {
  width: 7.4,
  vTop: PROJECTION.vMax - PROJECTION.height / PROJECTION.ppm + VISIBLE_V_M,
  vBottom: PROJECTION.vMax - PROJECTION.height / PROJECTION.ppm,
};
const STRIKE = 0xfff1a8;
const COMBO = 0x9ac8ff;
/** The step of the enemy, in milliseconds. */
const STEP_MS = 450;

/** A clip beat: `hit` resolves when the blow lands, `done` when the whole clip is over. */
export interface Beat2D {
  hit: Promise<void>;
  done: Promise<void>;
}

export class DuelStage2D {
  private readonly world: Phaser.GameObjects.Container;
  scale: number;
  private area: Rect;
  private readonly avatar: Actor2D;
  private enemy: { actor: Actor2D; distance: number } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly edition: RuntimeEdition,
    private readonly projection: Projection2D,
    background: string,
    area: Rect,
    player: FigureSource | null,
  ) {
    this.area = { ...area };
    this.scale = this.fit(area);
    this.world = scene.add.container(0, 0).setScale(this.scale);
    this.place(area);
    this.world.add(scene.add.image(0, 0, textureKeyOf(edition, background)).setOrigin(0, 0).setDepth(-1e9));

    const [ax, , az] = avatarPlace(0);
    this.avatar = new Actor2D(
      scene,
      edition,
      'avatar-base',
      projection,
      { dirs: 4, clips: this.clips('avatar-base', AVATAR_CLIPS_2D), figure: player, stiffness: 20 },
      this.world,
    );
    this.avatar.sprite.setScale(SCALES.avatar);
    this.avatar.placeAt(ax, az);
    this.avatar.face(-1, 0);
  }

  private fit(area: Rect): number {
    return Math.min(area.width / EXTENT.width, area.height / (EXTENT.vTop - EXTENT.vBottom)) / this.projection.ppm;
  }

  private place(area: Rect): void {
    const ppm = this.projection.ppm;
    const vMid = (EXTENT.vTop + EXTENT.vBottom) / 2;
    this.world.setPosition(
      area.x + area.width / 2 + this.projection.uMin * ppm * this.scale,
      area.y + area.height / 2 - (this.projection.vMax - vMid) * ppm * this.scale,
    );
  }

  /** Reframes the same world after the HUD layout changes the scene area. */
  setArea(area: Rect): void {
    if (
      Math.abs(this.area.x - area.x) < 0.01 &&
      Math.abs(this.area.y - area.y) < 0.01 &&
      Math.abs(this.area.width - area.width) < 0.01 &&
      Math.abs(this.area.height - area.height) < 0.01
    )
      return;
    this.area = { ...area };
    this.scale = this.fit(area);
    this.place(area);
    this.world.setScale(this.scale);
  }

  private clips(model: string, list: readonly string[]): string[] {
    return list.filter((c) => this.edition.bindings[`${model}.${c}`]);
  }

  /** Screen pixels of a world point. */
  screenOf(x: number, y: number, z: number): { x: number; y: number } {
    const p = project(this.projection, x, y, z);
    return { x: this.world.x + p.x * this.scale, y: this.world.y + p.y * this.scale };
  }

  /** Screen pixels over the avatar (a floating text hangs there). */
  avatarPoint(lift = 1.4): { x: number; y: number } {
    return this.screenOf(this.avatar.x, lift, this.avatar.z);
  }

  wait(seconds: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(seconds * 1000, () => resolve()));
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: () => resolve() }));
  }

  /** Little bursts of light at a screen point. */
  burst(x: number, y: number, color: number, n = 14): void {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + (k % 3) * 0.2;
      const d = 20 + (k % 4) * 8;
      const dot = this.scene.add.circle(x, y, 3 + (k % 3), color).setDepth(17_000);
      this.scene.tweens.add({
        targets: dot,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d * 0.7 - 12,
        alpha: 0,
        scale: 0.3,
        duration: 550,
        ease: 'Cubic.Out',
        onComplete: () => dot.destroy(),
      });
    }
  }

  /** A glowing bolt from one screen point to another; resolves on impact. */
  private bolt(from: { x: number; y: number }, to: { x: number; y: number }, color: number): Promise<void> {
    const ball = this.scene.add.circle(from.x, from.y, 9, color).setStrokeStyle(4, 0xffffff, 0.6).setDepth(17_500);
    return this.tween({ targets: ball, x: to.x, y: to.y, duration: 300, ease: 'Quad.In' }).then(() => {
      ball.destroy();
      this.burst(to.x, to.y, color, 10);
    });
  }

  // ---------------------------------------------------------------- the enemy

  /** A new enemy of one kind fades in at the start place. */
  async showEnemy(kind: EnemyKind, startDistance: number): Promise<void> {
    const actor = new Actor2D(
      this.scene,
      this.edition,
      kind,
      this.projection,
      { dirs: 4, clips: this.clips(kind, ENEMY_CLIPS_2D), stiffness: 20 },
      this.world,
    );
    actor.sprite.setScale(SCALES.enemy);
    const at = enemyPlace(startDistance);
    actor.placeAt(at[0], at[2]);
    actor.face(1, 0);
    actor.sprite.setAlpha(0);
    this.enemy = { actor, distance: startDistance };
    await this.tween({ targets: actor.sprite, alpha: 1, duration: 350 });
  }

  /**
   * The enemy walks to the place of `distance`, then stands. The actor glides to the target by its
   * own update, so it sees the motion and plays its walk clip while it moves.
   */
  async walkTo(distance: number): Promise<void> {
    const e = this.enemy;
    if (!e || e.distance === distance) return;
    const to = enemyPlace(distance);
    e.actor.moveTo(to[0], to[2]);
    await this.wait(STEP_MS / 1000);
    e.distance = distance;
    e.actor.placeAt(to[0], to[2]);
    e.actor.face(1, 0);
    e.actor.loop('idle');
  }

  /** A right word: the enemy takes a hit. */
  hitEnemy(): void {
    const e = this.enemy;
    if (!e) return;
    e.actor.flash(0xffffff, 140);
    void e.actor.play('hit', 1.2);
  }

  /** The enemy reached the avatar: it attacks, the avatar is hit, then the enemy goes back to its start place. */
  async setback(resetDistance: number): Promise<void> {
    const e = this.enemy;
    const swing = e?.actor.play('attack', 1.2);
    if (e) await this.wait(e.actor.clipSeconds('attack', 1.2) * 0.5);
    const hurt = this.avatar.play('hit', 1.2);
    this.avatar.flash(0xff5a3c, 200);
    this.scene.cameras.main.shake(250, 0.005);
    await Promise.all([swing, hurt]);
    if (e) {
      await this.tween({ targets: e.actor.sprite, alpha: 0, duration: 300 });
      const at = enemyPlace(resetDistance);
      e.actor.placeAt(at[0], at[2]);
      e.actor.face(1, 0);
      e.distance = resetDistance;
      await this.tween({ targets: e.actor.sprite, alpha: 1, duration: 300 });
    }
  }

  /**
   * The avatar strikes the solved item's enemy with a bolt of light. The enemy is the one on stage
   * when the strike starts, so a later defeat cannot take it away. `hit` resolves when the bolt
   * lands; the view awaits it before the enemy falls. `done` is the end of the swing clip.
   */
  strike(): Beat2D {
    const e = this.enemy;
    const swing = this.avatar.play('attack', 1.2);
    const hit = (async () => {
      await this.wait(this.avatar.clipSeconds('attack', 1.2) * 0.5);
      if (!e) return;
      const from = this.screenOf(this.avatar.x, 0.8, this.avatar.z);
      const to = this.screenOf(e.actor.x, 0.6, e.actor.z);
      await this.bolt(from, to, STRIKE);
      e.actor.flash(0xffffff, 140);
      void e.actor.play('hit', 1.2);
    })();
    return { hit, done: Promise.all([hit, swing]).then(() => undefined) };
  }

  /** The cosmetic combo attack. `hit` resolves at the burst; `done` at the end of the cast clip. */
  combo(): Beat2D {
    const cast = this.avatar.play('cast', 1.2);
    const hit = (async () => {
      await this.wait(this.avatar.clipSeconds('cast', 1.2) * 0.5);
      const at = this.screenOf(this.avatar.x, 1, this.avatar.z);
      this.burst(at.x, at.y, COMBO, 28);
    })();
    return { hit, done: Promise.all([hit, cast]).then(() => undefined) };
  }

  /** The enemy falls and leaves the scene. */
  async defeat(): Promise<void> {
    const e = this.enemy;
    this.enemy = null;
    if (!e) return;
    await e.actor.play('death', 1, true);
    await this.tween({ targets: e.actor.sprite, alpha: 0, duration: 350 });
    e.actor.destroy();
  }

  async victory(): Promise<void> {
    await this.avatar.play('cheer', 0.8);
  }

  /** Once per frame: the actors and the depth order. */
  update(dt: number): void {
    this.avatar.update(dt);
    this.enemy?.actor.update(dt);
    this.world.sort('depth');
  }
}
