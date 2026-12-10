/**
 * One call to mount a cartridge in either renderer: the host passes the choice from
 * `selectRenderer` and the same services for both, and gets a `MountedGame` back. In the APK
 * this is `mountCartridge(options, selectGameFactory(renderer))`; here the two factories are
 * given once (`createCartridgeMounter`) and the mounter branches on the renderer.
 */
import type {
  AssetUrlResolver,
  RendererId,
  RuntimeEdition,
  RuntimeEdition3D,
  StoryGameEvidence,
  GameResults,
  GameTerminalOutcome,
  ReadToSelectAudioEvidence,
} from '../contracts/index.js';
import { readToSelectAudioEvidenceSchema } from '../contracts/index.js';
import type { Stage3D } from '../stage/index.js';
import { createInputController } from './input.js';
import { isPhaserCartridge, isThreeCartridge } from './select.js';
import type {
  Cartridge,
  MountedGame,
  MountedThreeGame,
  PhaserGameFactory,
  ThreeFactoryContext,
} from './types.js';

/** The three factory as `createThreeGameFactory` returns it. */
export type ThreeGameFactory = (context: ThreeFactoryContext) => Promise<MountedThreeGame>;

export interface CartridgeMounterFactories {
  three: ThreeGameFactory;
  phaser: PhaserGameFactory;
  /** Makes the input controller of a Phaser mount; the default is the APK copy. */
  inputController?: (surface: HTMLElement) => ReturnType<typeof createInputController>;
}

/** What the host passes for one mount: the three-factory context plus the 2D edition. */
export interface MountOptions extends Omit<
  ThreeFactoryContext,
  'cartridge' | 'edition' | 'edition2d' | 'complete' | 'stage'
> {
  renderer: RendererId;
  /** The 3D stage; required for 'three' (a device without WebGL2 has none). */
  stage?: Stage3D;
  cartridge: Cartridge;
  /** The 3D edition (model packs); required for 'three'. */
  edition3d?: RuntimeEdition3D;
  /** The 2D edition (sprite packs); required for 'phaser'. */
  edition2d?: RuntimeEdition;
  /** Where the 2D pack files load from (the site's base path); none: the pack root. */
  resolveUrl?: AssetUrlResolver;
  /** The URL folder of the avatar pack versions for a 2D view; none: `/packs/avatar`, as the apps serve it. */
  avatarRoot?: string;
  /**
   * The game's story evidence; with `answerAudio`, also the controller's evidence (the APK sends
   * that one as the completion's `learningEvidence`).
   */
  complete(
    result: GameResults,
    outcome: GameTerminalOutcome,
    evidence: StoryGameEvidence,
    answerEvidence?: ReadToSelectAudioEvidence,
  ): void;
}

/**
 * Returns `mount(options)`: for 'three' it calls the three factory as before; for 'phaser' it
 * makes the APK input controller on the container, calls the Phaser factory, and maps the
 * `APKGameInstance` onto `MountedGame` (`start` is a no-op: a Phaser game runs from creation).
 */
export function createCartridgeMounter(
  factories: CartridgeMounterFactories,
): (options: MountOptions) => Promise<MountedGame> {
  const mountOne = async (options: MountOptions): Promise<MountedGame> => {
    const { renderer, cartridge, edition3d, edition2d, complete, stage, ...rest } = options;
    if (renderer === 'three') {
      if (!isThreeCartridge(cartridge))
        throw new Error(`Cartridge ${cartridge.manifest.id} has no three.js path`);
      if (!edition3d) throw new Error(`Mounting ${cartridge.manifest.id} in 3D needs edition3d`);
      if (!stage) throw new Error(`Mounting ${cartridge.manifest.id} in 3D needs a stage`);
      const three = await factories.three({ ...rest, stage, cartridge, edition: edition3d, complete });
      return {
        renderer,
        three,
        start: () => three.start(),
        pause: () => three.pause(),
        resume: () => three.resume(),
        resize: (w, h) => three.resize(w, h),
        captureResponsiveState: () => three.captureResponsiveState(),
        restoreResponsiveState: (s) => three.restoreResponsiveState(s),
        recompose: (c) => three.recompose(c),
        setMuted: (m) => three.setMuted(m),
        destroy: () => three.destroy(),
      };
    }
    if (!isPhaserCartridge(cartridge))
      throw new Error(`Cartridge ${cartridge.manifest.id} has no Phaser path`);
    if (!edition2d) throw new Error(`Mounting ${cartridge.manifest.id} in 2D needs edition2d`);
    const inputController = (factories.inputController ?? createInputController)(rest.container);
    let completed = false;
    let phaser;
    try {
      phaser = await factories.phaser({
        container: rest.container,
        cartridge,
        input: rest.input,
        edition: edition2d,
        inputController,
        sessionMode: rest.sessionMode,
        seed: rest.seed,
        ...('supported' in rest.composition ? { composition: rest.composition } : {}),
        i18n: rest.i18n,
        options: rest.options,
        host: rest.host,
        audio: rest.audio,
        ...(rest.soundBase ? { soundBase: rest.soundBase } : {}),
        ...(rest.answerAudio ? { answerAudio: rest.answerAudio } : {}),
        ...(rest.resolveUrl ? { resolveUrl: rest.resolveUrl } : {}),
        ...(rest.avatarRoot ? { avatarRoot: rest.avatarRoot } : {}),
        diagnostic: rest.diagnostic,
        // The kit completion latch (the APK `single-completion-emission` behavior), as in the three factory.
        complete: (result, outcome = 'complete', evidence) => {
          if (completed) {
            rest.diagnostic({
              level: 'warning',
              code: 'apk3d/second-completion',
              message: 'The game completed more than once; the later result is ignored.',
            });
            return;
          }
          if (!evidence) {
            rest.diagnostic({
              level: 'error',
              code: 'apk3d/missing-evidence',
              message: 'The game completed without story evidence; the result is ignored.',
            });
            return;
          }
          completed = true;
          complete(result as GameResults, outcome, evidence);
        },
      });
    } catch (err) {
      inputController.destroy();
      throw err;
    }
    let destroyed = false;
    const composition2d = (c: MountOptions['composition']) => ('supported' in c ? c : undefined);
    return {
      renderer,
      phaser,
      start: () => undefined,
      pause: () => {
        inputController.reset?.();
        phaser.pause?.();
      },
      resume: () => phaser.resume?.(),
      resize: (w, h) => phaser.resize?.(w, h),
      captureResponsiveState: () => phaser.captureResponsiveState?.(),
      restoreResponsiveState: (s) => phaser.restoreResponsiveState?.(s),
      recompose: (c) => {
        const full = composition2d(c);
        if (full) phaser.recompose?.(full);
      },
      setMuted: (m) => phaser.setMuted?.(m),
      destroy: async () => {
        if (destroyed) return;
        destroyed = true;
        try {
          await phaser.destroy();
        } finally {
          inputController.destroy();
        }
      },
    };
  };
  return async (options) => {
    const owned = ownAnswerAudio(options);
    const game = owned.wrap(await mountOne(owned.options));
    // A portrait cartridge gets the cover on any short landscape screen. A cartridge that names
    // its own `turnCoverBelow` gets it below that height only, whatever its manifest says.
    const { manifest, turnCoverBelow } = options.cartridge;
    if (turnCoverBelow !== undefined)
      return guardOrientation(options.container, game, turnCoverBelow - 0.02, true);
    return manifest.orientation === 'portrait' ? guardOrientation(options.container, game) : game;
  };
}

/**
 * What the APK runtime does with the answer audio controller (advantage-play-kit
 * src/runtime/runtime.ts): a demo session gets none; pause, mute, and destroy reach it; at completion
 * its evidence must parse, and its submitted and completing attempts must equal the result's
 * `totalAttempts` and `correctAnswers`, or the completion is dropped with an error diagnostic.
 */
function ownAnswerAudio(options: MountOptions): {
  options: MountOptions;
  wrap(game: MountedGame): MountedGame;
} {
  const { answerAudio: given, ...rest } = options;
  const audio = options.sessionMode === 'demo' ? undefined : given;
  if (!audio) return { options: rest, wrap: (game) => game };
  const warn = (code: string, message: string, error: unknown): void =>
    options.diagnostic({
      level: 'warning',
      code,
      message,
      details: { cause: error instanceof Error ? error.message : String(error) },
    });
  const complete: MountOptions['complete'] = (result, outcome, evidence) => {
    let answerEvidence: ReadToSelectAudioEvidence;
    try {
      const parsed = readToSelectAudioEvidenceSchema.safeParse(audio.getEvidence());
      if (!parsed.success) throw new Error(parsed.error.message);
      answerEvidence = parsed.data;
    } catch (error) {
      options.diagnostic({
        level: 'error',
        code: 'apk3d/invalid-answer-audio-evidence',
        message: 'The answer audio evidence could not be read; the result is ignored.',
        details: { cause: error instanceof Error ? error.message : String(error) },
      });
      return;
    }
    const submitted = answerEvidence.questions.flatMap((q) => q.selectionAttempts).filter((a) => a.submitted);
    const completing = submitted.filter((a) => a.completedQuestion).length;
    if (result.totalAttempts !== submitted.length || result.correctAnswers !== completing) {
      options.diagnostic({
        level: 'error',
        code: 'apk3d/invalid-answer-audio-evidence',
        message: 'The answer audio evidence does not match the result counts; the result is ignored.',
        details: {
          evidenceAttempts: submitted.length,
          evidenceCorrectAnswers: completing,
          resultAttempts: result.totalAttempts,
          resultCorrectAnswers: result.correctAnswers,
        },
      });
      return;
    }
    options.complete(result, outcome, evidence, answerEvidence);
  };
  return {
    options: { ...rest, answerAudio: audio, complete },
    wrap: (game) => ({
      ...game,
      pause: () => {
        try {
          audio.pause();
        } catch (error) {
          warn('apk3d/answer-audio-pause-failed', 'The answer audio could not stop.', error);
        }
        game.pause();
      },
      setMuted: (muted) => {
        try {
          audio.setMuted(muted);
        } catch (error) {
          warn('apk3d/answer-audio-mute-failed', 'The answer audio could not change its mute state.', error);
        }
        game.setMuted(muted);
      },
      destroy: async () => {
        try {
          await game.destroy();
        } finally {
          audio.destroy();
        }
      },
    }),
  };
}

/** A phone on its side: too short for a game whose manifest says portrait (max height in CSS px). */
const SHORT_LANDSCAPE_HEIGHT = 500;
const shortLandscape = (maxHeight: number): string =>
  `(orientation: landscape) and (max-height: ${maxHeight}px)`;

/**
 * A portrait game on a short landscape screen shows a turn cover and pauses.
 * The explicit cartridge threshold also requests an accessible, inert cover.
 */
export function guardOrientation(
  container: HTMLElement,
  game: MountedGame,
  maxHeight = SHORT_LANDSCAPE_HEIGHT,
  accessible = false,
): MountedGame {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return game;
  const query = window.matchMedia(shortLandscape(maxHeight));
  const cover = document.createElement('div');
  cover.className = 'apk3d-turn';
  cover.style.cssText =
    'position:absolute;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(18,26,44,0.94);color:#fff;font-size:64px;line-height:1;touch-action:none';
  if (accessible) {
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-label', 'Rotate your device to continue.');
    cover.setAttribute('aria-live', 'polite');
    cover.tabIndex = 0;
    cover.innerHTML =
      '<span style="display:inline-block;transform:rotate(-90deg)">📱</span><span style="font-size:44px">↻</span>' +
      '<p style="max-width:28rem;margin:8px 16px 0;font:600 18px/1.3 system-ui,sans-serif;text-align:center">Rotate your device to continue.</p>';
  } else {
    cover.setAttribute('aria-hidden', 'true');
    cover.innerHTML =
      '<span style="display:inline-block;transform:rotate(-90deg)">📱</span><span style="font-size:44px">↻</span>';
  }
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.append(cover);

  // Host pause and cover pause have separate lifetimes.
  let paused = false;
  let hostPaused = false;
  const saved = new Map<
    HTMLElement,
    { tabindex: string | null; ariaHidden: string | null; inert: string | null }
  >();
  const focusable = 'a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]';
  const remember = (el: HTMLElement): void => {
    if (!saved.has(el))
      saved.set(el, {
        tabindex: el.getAttribute('tabindex'),
        ariaHidden: el.getAttribute('aria-hidden'),
        inert: el.getAttribute('inert'),
      });
  };
  const protect = (): void => {
    if (!accessible || !query.matches) return;
    for (const child of [...container.children]) {
      if (!(child instanceof HTMLElement) || child === cover) continue;
      remember(child);
      child.setAttribute('inert', '');
      child.setAttribute('aria-hidden', 'true');
      for (const el of child.querySelectorAll<HTMLElement>(focusable)) {
        remember(el);
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
        el.setAttribute('tabindex', '-1');
      }
    }
  };
  const restore = (): void => {
    for (const [el, attrs] of saved) {
      if (attrs.tabindex === null) el.removeAttribute('tabindex');
      else el.setAttribute('tabindex', attrs.tabindex);
      if (attrs.ariaHidden === null) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', attrs.ariaHidden);
      if (attrs.inert === null) el.removeAttribute('inert');
      else el.setAttribute('inert', attrs.inert);
    }
    saved.clear();
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!query.matches) return;
    if (event.key === 'Tab') {
      event.preventDefault();
      cover.focus();
    }
  };
  const onFocusIn = (event: FocusEvent): void => {
    if (!query.matches || event.target === cover) return;
    if (event.target instanceof Node && container.contains(event.target)) {
      event.preventDefault();
      cover.focus();
    }
  };
  const onClick = (event: MouseEvent): void => {
    if (!query.matches || event.target === cover) return;
    if (event.target instanceof Node && container.contains(event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  const observer =
    accessible && typeof MutationObserver !== 'undefined' ? new MutationObserver(() => protect()) : null;
  observer?.observe(container, { childList: true, subtree: true });
  if (accessible) {
    container.addEventListener('keydown', onKeyDown, true);
    container.addEventListener('focusin', onFocusIn, true);
    container.addEventListener('click', onClick, true);
  }

  const apply = (): void => {
    cover.style.display = query.matches ? 'flex' : 'none';
    if (accessible) {
      cover.setAttribute('aria-hidden', String(!query.matches));
      if (query.matches) {
        if (document.activeElement instanceof HTMLElement && container.contains(document.activeElement))
          cover.focus();
        protect();
      } else restore();
    }
    if (query.matches && !paused) {
      paused = true;
      game.pause();
    } else if (!query.matches && paused) {
      paused = false;
      if (!hostPaused) game.resume();
    }
  };
  apply();
  query.addEventListener('change', apply);
  return {
    ...game,
    pause: () => {
      hostPaused = true;
      paused = false;
      game.pause();
    },
    resume: () => {
      hostPaused = false;
      if (!query.matches) game.resume();
      else paused = true;
    },
    destroy: async () => {
      query.removeEventListener('change', apply);
      observer?.disconnect();
      if (accessible) {
        container.removeEventListener('keydown', onKeyDown, true);
        container.removeEventListener('focusin', onFocusIn, true);
        container.removeEventListener('click', onClick, true);
      }
      restore();
      cover.remove();
      await game.destroy();
    },
  };
}
