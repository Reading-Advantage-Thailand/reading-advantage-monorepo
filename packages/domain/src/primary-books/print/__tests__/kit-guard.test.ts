import { describe, expect, it } from "vitest";
import { assertPrintKitSafe } from "../kit-guard.js";
import { PRINT_KIT } from "../kit.generated.js";
import { printKitSchema, type PrintKit } from "../contracts.js";

const base = { ...PRINT_KIT };

/** The kit fields that the chibi look port adds (track primary_print_kit_look_sync_20261127). Read through a cast. */
const added = PRINT_KIT as unknown as { partials?: Record<string, string>; chibiCss?: string };
/** The 15 partial names of the kit: 13 primary section partials and 2 shared ones. */
const PARTIAL_NAMES = [
  "primary/before-you-read", "primary/collect-sentences", "primary/collect-vocabulary", "primary/comprehension-check",
  "primary/deep-reading-notes", "primary/key-vocabulary", "primary/language-questions", "primary/lesson-reflection",
  "primary/read-the-article", "primary/sentence-practice", "primary/short-answer", "primary/vocabulary-practice",
  "primary/writing-practice", "shared/crossword", "shared/word-search",
];

/** The kit with one partial replaced. */
const withPartial = (name: string, text: string): PrintKit =>
  ({ ...base, partials: { ...added.partials, [name]: text } }) as unknown as PrintKit;
/** The kit with one partial removed. */
const withoutPartial = (name: string): PrintKit => {
  const { [name]: _removed, ...rest } = added.partials ?? {};
  return { ...base, partials: rest } as unknown as PrintKit;
};
const withChibiCss = (chibiCss: string): PrintKit => ({ ...base, chibiCss }) as unknown as PrintKit;

describe("print kit guard", () => {
  it("accepts the generated kit", () => {
    expect(() => printKitSchema.parse(PRINT_KIT)).not.toThrow();
    expect(() => assertPrintKitSafe(PRINT_KIT)).not.toThrow();
    // 20 classic woff2 files plus 9 chibi files (Fredoka, Mitr, Quicksand, 3 weights each), and 9 OFL texts.
    expect(PRINT_KIT.fonts.filter((f) => f.endsWith(".woff2"))).toHaveLength(29);
    expect(PRINT_KIT.fonts.filter((f) => /^(?:fredoka|mitr|quicksand)-.*\.woff2$/.test(f))).toHaveLength(9);
    expect(PRINT_KIT.fonts.filter((f) => f.endsWith(".txt"))).toHaveLength(9);
    expect(PRINT_KIT.iconsSource).toContain("ISC License");
  });
  it("refuses a script tag", () => {
    expect(() => assertPrintKitSafe({ ...base, template: "<p></p><script>x()</script>" })).toThrow(/script/);
  });
  it("refuses an external URL", () => {
    expect(() => assertPrintKitSafe({ ...base, template: '<img src="https://evil.test/a.png">' })).toThrow(/external/);
    expect(() => assertPrintKitSafe({ ...base, css: "@import url(x.css);" })).toThrow(/external/);
  });
  it("refuses a font file outside the allowlist", () => {
    expect(() => assertPrintKitSafe({ ...base, fonts: ["Comic Sans MS.ttf"] })).toThrow(/not allowed/);
  });
  it("refuses a script tag, an event handler, or an external URL in a partial", () => {
    expect(Object.keys(added.partials ?? {}).sort(), "PRINT_KIT.partials").toEqual([...PARTIAL_NAMES].sort());
    for (const name of PARTIAL_NAMES) {
      const own = added.partials![name]!;
      // Control: a harmless addition to the same partial is accepted, so only the attack text can throw.
      expect(() => assertPrintKitSafe(withPartial(name, `${own}\n<!-- harmless -->`)), name).not.toThrow();
      expect(() => assertPrintKitSafe(withPartial(name, `${own}<script>x()</script>`)), `${name} script`).toThrow(/script/);
      expect(() => assertPrintKitSafe(withPartial(name, `${own}<img src="a.png" onerror="alert(1)">`)), `${name} handler`).toThrow(/event handler/);
      expect(() => assertPrintKitSafe(withPartial(name, `${own}<img src="https://evil.test/a.png">`)), `${name} url`).toThrow(/external URL/);
    }
  });
  it("refuses an external resource in the chibi CSS", () => {
    expect(typeof added.chibiCss, "PRINT_KIT.chibiCss").toBe("string");
    const own = added.chibiCss!;
    // Control: a harmless addition is accepted.
    expect(() => assertPrintKitSafe(withChibiCss(`${own}\n.x { color: red; }`))).not.toThrow();
    expect(() => assertPrintKitSafe(withChibiCss(`@import url(x.css);\n${own}`))).toThrow(/external/);
    expect(() => assertPrintKitSafe(withChibiCss(`${own}\n.x { background: url(https://evil.test/a.png); }`))).toThrow(/external/);
    expect(() => assertPrintKitSafe(withChibiCss(`${own}\n.x { background: url(//evil.test/a.png); }`))).toThrow(/external/);
  });
  it("refuses a kit with a missing partial", () => {
    expect(Object.keys(added.partials ?? {}), "PRINT_KIT.partials").toHaveLength(15);
    // Control: the full set is accepted.
    expect(() => assertPrintKitSafe(PRINT_KIT)).not.toThrow();
    for (const name of PARTIAL_NAMES) {
      expect(() => assertPrintKitSafe(withoutPartial(name)), name).toThrow(new RegExp(`^(?=.*missing)(?=.*${name.replace("/", "\\/")})`, "i"));
    }
    expect(() => assertPrintKitSafe({ ...base, partials: {} } as unknown as PrintKit)).toThrow(/missing/i);
  });
});
