/** The start screen of Typing Duel, in the APK briefing shape, from catalog keys. */
import type { GameBriefing, GameInput, ScopedI18n, PracticeInput } from '@reading-advantage/advantage-play-kit-3d/contracts';

export function briefing(i18n: ScopedI18n, _input: GameInput | PracticeInput): GameBriefing {
  const t = i18n.scope('briefing').t;
  return {
    title: i18n.t('title'),
    subtitle: i18n.t('subtitle'),
    objective: t('objective'),
    instructions: (['read', 'type', 'tiles'] as const).map((k) => ({ title: t(`instructions.${k}.title`), description: t(`instructions.${k}.description`) })),
    learningPreview: { heading: t('learningPreview') },
    controls: [
      { mode: 'touch', label: t('controls.touch.label'), action: t('controls.touch.action') },
      { mode: 'pointer', label: t('controls.pointer.label'), action: t('controls.pointer.action') },
    ],
    tip: t('tip'),
    labels: { startAction: t('start') },
    startPhase: 'playing',
  };
}

/**
 * The two mode switches of the briefing (FR-9): one for keyboard mode and one for touch mode. The
 * return shape is the `BriefingModeSwitch` of `Cartridge.modeSwitch` (a game file keeps clear of the
 * factory, so it names the shape here). The host passes the chosen mode as `options.mode`, and both
 * views read it with `resolveInitialMode`.
 */
export function modeSwitch(i18n: ScopedI18n): { modes: readonly { mode: 'keyboard' | 'touch'; label: string }[] } {
  return {
    modes: [
      { mode: 'keyboard', label: i18n.t('hud.modeKeyboard') },
      { mode: 'touch', label: i18n.t('hud.modeTouch') },
    ],
  };
}
