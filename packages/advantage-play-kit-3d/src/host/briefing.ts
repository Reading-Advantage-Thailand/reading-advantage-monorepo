/**
 * The start screen of a game, drawn from the game's `GameBriefing` (the APK briefing contract,
 * like the advantage-games start screen): the goal, the steps, the controls, a tip, and a preview
 * of the items the game will use.
 */
import type { Cartridge3DManifest, GameBriefing, GameInput, PracticeInput, Translate } from '../contracts/index.js';
import type { BriefingModeSwitch } from '../factory/index.js';
import { esc } from '../hud/index.js';

const CONTROL_ICON: Record<string, string> = { touch: '👆', pointer: '🖱️', keyboard: '⌨️' };

/**
 * Up to 8 items for the preview: the kind the game uses most (sentences or words). An APK input
 * (a class challenge's content) lists its terms.
 */
export function previewItems(input: PracticeInput | GameInput, manifest: Cartridge3DManifest): string[] {
  if (Array.isArray(input)) return input.map((item) => item.term).slice(0, 8);
  const sentenceGame = manifest.inputMode === 'sentence' || manifest.needs.sentences > manifest.needs.vocabulary;
  const words = input.vocabulary.map((w) => w.term);
  const sentences = input.sentences.map((s) => s.text);
  return (sentenceGame ? [...sentences, ...words] : [...words, ...sentences]).slice(0, sentenceGame ? 5 : 8);
}

/**
 * `modeSwitch` draws the mode switches of a cartridge (FR-9) apart from the control hints. The one
 * that matches the pointer of the device is on. The host reads the chosen one with `chosenMode`.
 */
export function renderBriefing(el: HTMLElement, b: GameBriefing, input: PracticeInput | GameInput, manifest: Cartridge3DManifest, icon: string, t: Translate, modeSwitch?: BriefingModeSwitch): void {
  const label = (key: keyof NonNullable<GameBriefing['labels']>, fallback: string): string => b.labels?.[key] ?? t(fallback);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const controls = b.controls.filter((c) => (touch ? c.mode !== 'pointer' : c.mode !== 'touch'));
  const first = touch ? 'touch' : 'keyboard';
  const switches = modeSwitch
    ? `<div class="mode-switch" role="group">${modeSwitch.modes
        .map(
          (m) =>
            `<button type="button" class="control choice" data-choose-mode="${m.mode}" aria-pressed="${m.mode === first}">${esc(m.label)}</button>`,
        )
        .join('')}</div>`
    : '';
  el.innerHTML = `
    <div class="panel briefing">
      <div class="eyebrow">${esc(label('eyebrow', 'host.briefing.eyebrow'))}</div>
      <h2><span class="icon">${icon}</span> ${esc(b.title)}</h2>
      ${b.subtitle ? `<div class="subtitle">${esc(b.subtitle)}</div>` : ''}
      <div class="goal"><b>${esc(label('objectiveHeading', 'host.briefing.objective'))}</b> ${esc(b.objective)}</div>
      <ol class="steps">${b.instructions.map((s) => `<li><b>${esc(s.title)}</b><span>${esc(s.description)}</span></li>`).join('')}</ol>
      <div class="controls">${(controls.length ? controls : b.controls)
        .map((c) => `<span class="control">${CONTROL_ICON[c.mode] ?? ''} <b>${esc(c.label)}</b> ${esc(c.action)}</span>`)
        .join('')}${switches}</div>
      <h3>${esc(b.learningPreview.heading)}</h3>
      <div class="chips">${previewItems(input, manifest).map((p) => `<span class="chip">${esc(p)}</span>`).join('')}</div>
      ${b.tip ? `<div class="tip">💡 ${esc(b.tip)}</div>` : ''}
      <div class="actions">
        <button class="btn soft" data-back>${esc(t('host.back'))}</button>
        <button class="btn gold" data-start>${esc(label('startAction', 'host.briefing.start'))}</button>
      </div>
    </div>`;
}

/** Marks the pressed mode control as the chosen one (the click handler of the briefing). */
export function pickMode(el: HTMLElement, target: HTMLElement): void {
  const button = target.closest<HTMLElement>('[data-choose-mode]');
  if (!button) return;
  for (const other of el.querySelectorAll<HTMLElement>('[data-choose-mode]')) {
    other.setAttribute('aria-pressed', String(other === button));
  }
}

/** The mode the student chose on the briefing, or undefined when the briefing has no choice. */
export function chosenMode(el: HTMLElement): 'keyboard' | 'touch' | undefined {
  const on = el.querySelector<HTMLElement>('[data-choose-mode][aria-pressed="true"]')?.dataset.chooseMode;
  return on === 'keyboard' || on === 'touch' ? on : undefined;
}
