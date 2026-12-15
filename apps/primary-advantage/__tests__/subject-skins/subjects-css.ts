// CSS text helper of the subject skin pack tests (Phase 3, Pass 3A). It is not a test file.
// jsdom reads no stylesheet, so the tests read `styles/subjects.css` as text and parse its rules here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The absolute path of the pack stylesheet. */
export const SUBJECTS_CSS_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../styles/subjects.css");

/** One style rule: its selectors and its declaration text. */
export type CssRule = { selectors: string[]; body: string };

/**
 * Removes every CSS comment.
 * @param css The CSS text.
 * @returns The CSS text without comments.
 */
export function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * Reads the pack stylesheet without its comments.
 * @returns The CSS text, or null when the file does not exist.
 */
export function readSubjectsCss(): string | null {
  return fs.existsSync(SUBJECTS_CSS_PATH) ? stripCssComments(fs.readFileSync(SUBJECTS_CSS_PATH, "utf8")) : null;
}

/**
 * Parses the style rules of a CSS text (comments already removed). It walks `@media` and
 * `@supports` blocks, skips `@font-face` and keyframes, and keeps one rule for each selector list.
 * @param css The CSS text without comments.
 * @returns The style rules in source order.
 */
export function parseCssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  let index = 0;
  while (index < css.length) {
    const open = css.indexOf("{", index);
    if (open === -1) break;
    const prelude = css.slice(index, open).trim();
    let depth = 1;
    let close = open + 1;
    while (close < css.length && depth > 0) {
      if (css[close] === "{") depth += 1;
      else if (css[close] === "}") depth -= 1;
      close += 1;
    }
    const body = css.slice(open + 1, close - 1);
    if (prelude.startsWith("@")) {
      if (/^@(media|supports)\b/.test(prelude)) rules.push(...parseCssRules(body));
    } else if (prelude.length > 0) {
      rules.push({ selectors: prelude.split(",").map((selector) => selector.trim()), body });
    }
    index = close;
  }
  return rules;
}

/** One `@font-face` block: its declaration text. */
export type FontFace = { body: string };

/**
 * Lists the `@font-face` blocks of a CSS text (comments already removed). `parseCssRules` skips them.
 * @param css The CSS text without comments.
 * @returns The font-face blocks in source order.
 */
export function parseFontFaces(css: string): FontFace[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((match) => ({ body: match[1] }));
}

/**
 * Finds the first rule whose selector list holds the given selector.
 * @param css The CSS text without comments.
 * @param selector One selector of the list.
 * @returns The rule, or undefined.
 */
export function findRuleWithSelector(css: string, selector: string): CssRule | undefined {
  return parseCssRules(css).find((rule) => rule.selectors.some((entry) => entry.replace(/\s+/g, " ") === selector));
}

/** The only class that a pack selector may name besides the pack container and `subject-` classes. */
const DARK_CLASS = "dark";
/** The pack container class. */
const PACK_CONTAINER_CLASS = "cq-backdrop--pack";

/**
 * Lists the selectors of a stylesheet that break the pack scope: a selector must name the pack
 * container class or a `subject-` class, and no other class except the dark class `dark`.
 * @param css The CSS text without comments.
 * @returns The offending selectors, in source order.
 */
export function scanScopeViolations(css: string): string[] {
  const offenders: string[] = [];
  for (const rule of parseCssRules(css)) {
    for (const selector of rule.selectors) {
      const classes = [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((match) => match[1]);
      const named = classes.some((name) => name === PACK_CONTAINER_CLASS || name.startsWith("subject-"));
      const foreign = classes.some((name) => name !== PACK_CONTAINER_CLASS && !name.startsWith("subject-") && name !== DARK_CLASS);
      if (!named || foreign) offenders.push(selector);
    }
  }
  return offenders;
}

/**
 * Lists the selectors of the rules that set `filter` and do not sit under the pack container class.
 * @param css The CSS text without comments.
 * @returns The offending selectors, in source order.
 */
export function scanFilterViolations(css: string): string[] {
  const offenders: string[] = [];
  for (const rule of parseCssRules(css)) {
    if (!/(^|[;\s])filter\s*:/.test(rule.body)) continue;
    for (const selector of rule.selectors) {
      if (!selector.includes(`.${PACK_CONTAINER_CLASS}`)) offenders.push(selector);
    }
  }
  return offenders;
}

/**
 * Finds the rule whose selector list equals the given selectors exactly.
 * @param css The CSS text without comments.
 * @param selectors The selectors, in order.
 * @returns The rule, or undefined.
 */
export function findRuleBySelectors(css: string, selectors: string[]): CssRule | undefined {
  return parseCssRules(css).find((rule) => rule.selectors.length === selectors.length && rule.selectors.every((selector, i) => selector.replace(/\s+/g, " ") === selectors[i]));
}

/**
 * Reads one declaration value of a rule body.
 * @param body The declaration text.
 * @param property The property name.
 * @returns The trimmed value, or undefined.
 */
export function declarationValue(body: string, property: string): string | undefined {
  const match = new RegExp(`(?:^|[;\\s])${property}\\s*:\\s*([^;]+)`, "i").exec(body);
  return match?.[1]?.trim();
}
