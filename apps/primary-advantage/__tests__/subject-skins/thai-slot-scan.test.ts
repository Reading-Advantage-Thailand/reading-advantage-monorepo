/**
 * Task 3.12: the Thai-slot scan test (FR-7, AC-7).
 * Contract for Green, read by this test:
 * - The scan roots of FR-7 exist and are non-empty: `lib/rpg/subject-packs/`, `lib/rpg/subject-pack-flag.ts`,
 *   `components/subjects/`, `styles/subjects.css`, `packages/domain/src/primary-quest/pack-templates.ts`,
 *   the explicit list of four new test files (`thai-slot-scan.test.ts`, `skin-manifest.test.ts`,
 *   `font-subset.test.ts`, `scripts/__tests__/build-subject-packs.test.ts`), the text files under
 *   `public/rpg/subjects/`, and the `*.md` files of this track folder (read through `resolveTrackDir`).
 * - The scan skips only `.woff2`, `.webp` and `.png` files.
 * - No scanned file holds a character from U+0E00 to U+0E7F.
 * - Every slot opens with an open bracket, `TH`, a colon and a space, or is reported malformed. A loose
 *   pattern finds every slot opener. The strict FR-7 pattern `[TH: ...]` validates each one. The loose
 *   count equals the strict count.
 * - The `th` copy of the Ink Blot pack template in `@reading-advantage/domain` holds no Thai character.
 * - The control cases prove the scanner reports a Thai character, a slot with no space after the colon,
 *   and an unclosed slot.
 * - The `public/rpg/subjects/` root and its text files arrive in Task 3.13. This test fails on that
 *   assertion until Task 3.13 builds the pack tree.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveTrackDir, SUBJECT_SKIN_TRACK_ID } from "./render-pages";

const APP_ROOT = path.resolve(__dirname, "../..");
const REPO_ROOT = path.resolve(APP_ROOT, "../..");

/** The Thai code point range of FR-7, written as an escape (no literal Thai character). */
const THAI_CHAR = /[\u0E00-\u0E7F]/;

/** The only file extensions the scan skips. */
const SKIPPED_EXTENSIONS = [".woff2", ".webp", ".png"] as const;

/** A slot opener built in pieces, so this test file holds no slot text itself. */
const SLOT_OPEN_TEXT = "[" + "TH:";

/** The loose pattern source that finds every slot opener. */
const SLOT_OPEN_SOURCE = "\\[" + "TH:";

/** The strict FR-7 pattern source that validates a full slot. */
const SLOT_STRICT_SOURCE = "\\[" + "TH: [^\\]]+\\]";

/** The explicit list of the new test files of Pass 3B (FR-7 roots). */
const NEW_TEST_FILES = [
  "apps/primary-advantage/__tests__/subject-skins/thai-slot-scan.test.ts",
  "apps/primary-advantage/__tests__/subject-skins/skin-manifest.test.ts",
  "apps/primary-advantage/__tests__/subject-skins/font-subset.test.ts",
  "apps/primary-advantage/scripts/__tests__/build-subject-packs.test.ts",
] as const;

/** One scan finding on a text. */
type Finding = { rule: "thai" | "slot"; file: string; detail: string };

/**
 * Lists every file under a path, recursively. A missing path yields an empty list.
 * @param target The file or folder path.
 * @returns The sorted absolute file paths.
 */
function listFiles(target: string): string[] {
  if (!fs.existsSync(target)) return [];
  if (fs.statSync(target).isFile()) return [target];
  const files: string[] = [];
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const full = path.join(target, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(full));
    else if (entry.isFile()) files.push(full);
  }
  return files.sort();
}

/**
 * Says whether the scan reads the file. It skips only the three binary extensions.
 * @param filePath The file path.
 * @returns True when the file is a scanned text file.
 */
function shouldScanFile(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return !SKIPPED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Finds every Thai character of the range U+0E00 to U+0E7F in a text.
 * @param file The file label for findings.
 * @param text The text to scan.
 * @returns The findings.
 */
function scanThai(file: string, text: string): Finding[] {
  const findings: Finding[] = [];
  const pattern = new RegExp(THAI_CHAR.source, "g");
  for (const match of text.matchAll(pattern)) {
    const code = (match[0].codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0");
    findings.push({ rule: "thai", file, detail: `U+${code} at index ${match.index ?? 0}` });
  }
  return findings;
}

/**
 * Finds every slot opener that is not the start of a strict slot.
 * @param file The file label for findings.
 * @param text The text to scan.
 * @returns The malformed slot findings.
 */
function scanSlots(file: string, text: string): Finding[] {
  const findings: Finding[] = [];
  const loose = new RegExp(SLOT_OPEN_SOURCE, "g");
  const strictAtStart = new RegExp("^" + SLOT_STRICT_SOURCE);
  for (const match of text.matchAll(loose)) {
    const index = match.index ?? 0;
    if (!strictAtStart.test(text.slice(index))) {
      findings.push({ rule: "slot", file, detail: `malformed slot at index ${index}` });
    }
  }
  return findings;
}

/**
 * Counts matches of a pattern source in a text.
 * @param source The regular expression source.
 * @param text The text to scan.
 * @returns The match count.
 */
function countMatches(source: string, text: string): number {
  return [...text.matchAll(new RegExp(source, "g"))].length;
}

/**
 * Collects the scanned files of FR-7.
 * @returns The sorted absolute file paths.
 */
function collectScanFiles(): string[] {
  const roots = [
    path.join(APP_ROOT, "lib/rpg/subject-packs"),
    path.join(APP_ROOT, "lib/rpg/subject-pack-flag.ts"),
    path.join(APP_ROOT, "components/subjects"),
    path.join(APP_ROOT, "styles/subjects.css"),
    path.join(REPO_ROOT, "packages/domain/src/primary-quest/pack-templates.ts"),
    path.join(APP_ROOT, "public/rpg/subjects"),
  ];
  const files = roots.flatMap(listFiles);
  for (const relative of NEW_TEST_FILES) files.push(path.join(REPO_ROOT, relative));
  const trackDir = resolveTrackDir(SUBJECT_SKIN_TRACK_ID);
  for (const name of fs.readdirSync(trackDir).sort()) {
    if (name.endsWith(".md")) files.push(path.join(trackDir, name));
  }
  return [...new Set(files)].filter(shouldScanFile).sort();
}

/**
 * Reads one scanned file as text.
 * @param file The absolute file path.
 * @returns The file text.
 */
function readText(file: string): string {
  return fs.readFileSync(file, "utf8");
}

/** One pack quest template shape read by this test. */
type PackTemplate = {
  id: string;
  title: { en: string; th: string };
  boss: { name: { en: string; th: string } };
};

/**
 * Loads the pack quest templates from the domain package.
 * @returns The Zhongwen pack templates.
 */
async function loadZhongwenPackTemplates(): Promise<readonly PackTemplate[]> {
  const module = (await import("@reading-advantage/domain/primary-quest")) as {
    PACK_QUEST_TEMPLATES?: { zhongwen?: readonly PackTemplate[] };
  };
  expect(
    module.PACK_QUEST_TEMPLATES,
    "Green: @reading-advantage/domain/primary-quest exports PACK_QUEST_TEMPLATES",
  ).toBeDefined();
  return module.PACK_QUEST_TEMPLATES?.zhongwen ?? [];
}

describe("Thai-slot scan roots (FR-7, AC-7)", () => {
  it("the new test files of Pass 3B exist", () => {
    const missing = NEW_TEST_FILES.filter((relative) => !fs.existsSync(path.join(REPO_ROOT, relative)));
    expect(missing, `missing new test files: ${missing.join(", ")}`).toEqual([]);
  });

  it("the scan root under public/rpg/subjects exists and holds scanned text files", () => {
    const root = path.join(APP_ROOT, "public/rpg/subjects");
    expect(fs.existsSync(root), "Red: apps/primary-advantage/public/rpg/subjects must exist (Task 3.13)").toBe(true);
    expect(fs.statSync(root).isDirectory(), "public/rpg/subjects is a directory").toBe(true);
    const scanned = listFiles(root).filter(shouldScanFile);
    expect(scanned.length, "the public/rpg/subjects root holds at least one scanned text file").toBeGreaterThan(0);
  });

  it("reads every FR-7 root and holds a non-empty scanned file set", () => {
    const required = [
      path.join(APP_ROOT, "lib/rpg/subject-packs"),
      path.join(APP_ROOT, "lib/rpg/subject-pack-flag.ts"),
      path.join(APP_ROOT, "components/subjects"),
      path.join(APP_ROOT, "styles/subjects.css"),
      path.join(REPO_ROOT, "packages/domain/src/primary-quest/pack-templates.ts"),
      path.join(APP_ROOT, "public/rpg/subjects"),
      resolveTrackDir(SUBJECT_SKIN_TRACK_ID),
    ];
    const missing = required.filter((target) => !fs.existsSync(target));
    expect(missing, `missing scan roots: ${missing.join(", ")}`).toEqual([]);
    const scanned = collectScanFiles();
    expect(scanned.length, "the scan holds at least one file").toBeGreaterThan(0);
  });

  it("skips only .woff2, .webp and .png files", () => {
    expect(shouldScanFile("font.woff2"), "a .woff2 file is skipped").toBe(false);
    expect(shouldScanFile("backdrop.webp"), "a .webp file is skipped").toBe(false);
    expect(shouldScanFile("item.png"), "a .png file is skipped").toBe(false);
    expect(shouldScanFile("text.ts"), "a .ts file is scanned").toBe(true);
    expect(shouldScanFile("notes.md"), "a .md file is scanned").toBe(true);
    expect(shouldScanFile("manifest.json"), "a .json file is scanned").toBe(true);
    expect(shouldScanFile("OFL-noto-sans.txt"), "a .txt file is scanned").toBe(true);
    expect(shouldScanFile("styles.css"), "a .css file is scanned").toBe(true);
    expect(shouldScanFile("font.woff2.keep"), "only a matching suffix is skipped").toBe(true);
  });
});

describe("Thai-slot scan rules (FR-7, AC-7)", () => {
  it("the scanned files hold no Thai character", () => {
    const scanned = collectScanFiles();
    expect(scanned.length, "the scan holds at least one file").toBeGreaterThan(0);
    const findings = scanned.flatMap((file) => scanThai(file, readText(file)));
    const report = findings.map((item) => `${item.file}: ${item.detail}`).join("; ");
    expect(findings, `Thai characters found: ${report}`).toEqual([]);
  });

  it("every slot opener is a full slot and the loose and strict counts are equal", () => {
    const scanned = collectScanFiles();
    expect(scanned.length, "the scan holds at least one file").toBeGreaterThan(0);
    let looseTotal = 0;
    let strictTotal = 0;
    const findings: Finding[] = [];
    for (const file of scanned) {
      const text = readText(file);
      looseTotal += countMatches(SLOT_OPEN_SOURCE, text);
      strictTotal += countMatches(SLOT_STRICT_SOURCE, text);
      findings.push(...scanSlots(file, text));
    }
    const report = findings.map((item) => `${item.file}: ${item.detail}`).join("; ");
    expect(findings, `malformed slots found: ${report}`).toEqual([]);
    expect(looseTotal, `loose slot count is positive (loose=${looseTotal}, strict=${strictTotal})`).toBeGreaterThan(0);
    expect(looseTotal, `loose=${looseTotal} strict=${strictTotal}`).toBe(strictTotal);
  });

  it("control: the scan reports a Thai character", () => {
    const bad = `ok ${String.fromCharCode(0x0E01)} end`;
    const findings = scanThai("control.ts", bad);
    expect(findings.length, "one Thai character is reported").toBe(1);
    expect(findings[0]?.rule, "the finding names the Thai rule").toBe("thai");
    expect(scanThai("clean.ts", "plain text"), "a clean text gives no finding").toEqual([]);
  });

  it("control: the scan reports a slot with no space after the colon", () => {
    const bad = SLOT_OPEN_TEXT + "x]";
    expect(countMatches(SLOT_OPEN_SOURCE, bad), "the loose pattern finds the opener").toBe(1);
    expect(countMatches(SLOT_STRICT_SOURCE, bad), "the strict pattern rejects the opener").toBe(0);
    const findings = scanSlots("control.ts", bad);
    expect(findings.length, "the malformed slot is reported").toBe(1);
    expect(findings[0]?.rule, "the finding names the slot rule").toBe("slot");
  });

  it("control: the scan reports an unclosed slot", () => {
    const bad = SLOT_OPEN_TEXT + " open";
    expect(countMatches(SLOT_STRICT_SOURCE, bad), "the strict pattern rejects the unclosed slot").toBe(0);
    const findings = scanSlots("control.ts", bad);
    expect(findings.length, "the unclosed slot is reported").toBe(1);
    expect(findings[0]?.rule, "the finding names the slot rule").toBe("slot");
  });

  it("control: the scanner accepts a full slot", () => {
    const good = SLOT_OPEN_TEXT + " valid]";
    expect(countMatches(SLOT_OPEN_SOURCE, good), "one opener").toBe(1);
    expect(countMatches(SLOT_STRICT_SOURCE, good), "one strict slot").toBe(1);
    expect(scanSlots("control.ts", good), "a full slot gives no finding").toEqual([]);
  });

  it("the th copy of the Ink Blot template holds no Thai character", async () => {
    const templates = await loadZhongwenPackTemplates();
    const template = templates.find((item) => item.id === "ink-blot-raid");
    expect(template, "the Ink Blot pack template exists").toBeDefined();
    const thCopies = [template!.title.th, template!.boss.name.th];
    expect(thCopies.length, "the template holds the title and boss name th copies").toBe(2);
    const bad = thCopies.filter((text) => THAI_CHAR.test(text));
    expect(bad, `Thai character in the th copy: ${JSON.stringify(bad)}`).toEqual([]);
  });
});
