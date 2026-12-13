import { PRINT_FONT_FILE, type PrintKit } from "./contracts.js";

const REQUIRED_PARTIALS = [
  "primary/before-you-read", "primary/collect-sentences", "primary/collect-vocabulary", "primary/comprehension-check",
  "primary/deep-reading-notes", "primary/key-vocabulary", "primary/language-questions", "primary/lesson-reflection",
  "primary/read-the-article", "primary/sentence-practice", "primary/short-answer", "primary/vocabulary-practice",
  "primary/writing-practice", "shared/crossword", "shared/word-search",
];

/** Rejects active content or external resources in an HTML partial. */
function assertPartialSafe(name: string, source: string): void {
  if (/<script\b/i.test(source)) throw new Error(`print kit: partial ${name} has a script tag`);
  if (/\bon[a-z]+\s*=\s*["']/i.test(source)) throw new Error(`print kit: partial ${name} has an event handler`);
  if (/https?:\/\//i.test(source)) throw new Error(`print kit: partial ${name} has an external URL`);
}

/**
 * Checks that the print kit holds no script, no external URL, and only allowlisted font files.
 * @param kit The print kit to check.
 * @throws When the template or CSS has a script tag, an external URL, or an unknown font file.
 */
export function assertPrintKitSafe(kit: PrintKit): void {
  if (/<script\b/i.test(kit.template)) throw new Error("print kit: the template has a script tag");
  if (/\bon[a-z]+\s*=\s*["']/i.test(kit.template)) throw new Error("print kit: the template has an event handler");
  if (/https?:\/\//i.test(kit.template)) throw new Error("print kit: the template has an external URL");
  if (/@import\b|url\(\s*["']?(?:https?:)?\/\//i.test(kit.css)) {
    throw new Error("print kit: the CSS loads an external resource");
  }
  if (/@import\b|url\(\s*["']?(?:https?:)?\/\//i.test(kit.chibiCss)) {
    throw new Error("print kit: the Chibi CSS loads an external resource");
  }
  for (const name of REQUIRED_PARTIALS) {
    const partial = kit.partials[name];
    if (typeof partial !== "string") throw new Error(`print kit: missing partial ${name}`);
    assertPartialSafe(name, partial);
  }
  for (const font of kit.fonts) {
    if (!PRINT_FONT_FILE.test(font)) throw new Error(`print kit: font file not allowed: ${font}`);
  }
}
