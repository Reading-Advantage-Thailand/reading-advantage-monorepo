// @vitest-environment node
/**
 * Adversarial pass on the ElvGames asset rule (AGENTS.md, `docs/primary-rpg-skin.md:17`, D-19).
 *
 * The shipped guard in `__tests__/subject-skins/skin-manifest.test.ts` matches the name shape
 * `elv games` and `elvgames`. The ElvGames archives land in this repository under the import
 * convention of `packages/advantage-play-kit/scripts/import_elvgames_assets.py`: every imported
 * file is named `<slug>-source-<hash>.png`, and the licence file is `LICENSE-ELVGAMES.txt`.
 * A name of that shape holds no `elvgames` word, so the shipped guard does not see it.
 *
 * This file holds the wider guard. It reads the pack tree of both subjects and the two pack
 * manifests, and it holds that no name and no manifest source holds:
 * - the word `elv`, in any case and with any separator,
 * - the `-source-` suffix of the ElvGames import convention.
 *
 * The guard reads names and sources only. It cannot see the pixels of an image, so a renamed
 * ElvGames asset stays outside the reach of this guard. The last test names that limit.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP_ROOT = path.resolve(__dirname, "../..");
const PACK_TREE_ROOT = path.join(APP_ROOT, "public/rpg/subjects");
const SUBJECTS = ["math", "zhongwen"] as const;

/** The shipped matcher of the skin manifest test. */
const SHIPPED_MATCHER = /elv\s*games/i;

/** The wider matcher: the word `elv` with any separator. */
const ELV_WORD_MATCHER = /elv[^a-z0-9]*games|elvgames/i;

/** The ElvGames import convention of `import_elvgames_assets.py`. */
const IMPORT_SUFFIX_MATCHER = /-source-[0-9a-f]{6,}\./i;

/**
 * Lists every file under a folder, relative to the folder.
 * @param root The folder path.
 * @returns The relative POSIX paths.
 */
function listTree(root: string): string[] {
  if (!fs.existsSync(root)) return [];
  const out: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

/**
 * Reads the source column of every entry of one pack manifest.
 * @param subject The subject id.
 * @returns The source values.
 */
function manifestSources(subject: string): string[] {
  const file = path.join(PACK_TREE_ROOT, subject, "pack-manifest.json");
  if (!fs.existsSync(file)) return [];
  const manifest = JSON.parse(fs.readFileSync(file, "utf8")) as { files: { source: string }[] };
  return manifest.files.map((entry) => entry.source);
}

describe("the ElvGames asset rule over the pack tree (D-19, adversarial)", () => {
  it.each(SUBJECTS)("holds no ElvGames name in the %s pack tree", (subject) => {
    const root = path.join(PACK_TREE_ROOT, subject);
    expect(fs.existsSync(root), `the ${subject} pack tree exists`).toBe(true);
    const files = listTree(root);
    expect(files.length, `the ${subject} pack tree holds files`).toBeGreaterThan(0);
    const bad = files.filter((name) => ELV_WORD_MATCHER.test(name) || IMPORT_SUFFIX_MATCHER.test(name));
    expect(bad, `ElvGames names in the ${subject} pack tree: ${bad.join(", ")}`).toEqual([]);
  });

  it.each(SUBJECTS)("holds no ElvGames source in the %s pack manifest", (subject) => {
    const sources = manifestSources(subject);
    expect(sources.length, `the ${subject} pack manifest holds sources`).toBeGreaterThan(0);
    const bad = sources.filter((value) => ELV_WORD_MATCHER.test(value) || IMPORT_SUFFIX_MATCHER.test(value));
    expect(bad, `ElvGames sources in the ${subject} pack manifest: ${bad.join(", ")}`).toEqual([]);
  });

  it("control: the wider matcher catches the names the shipped matcher misses", () => {
    const probes = [
      "Elv-Games-castle.webp",
      "Elv_Games_castle.webp",
      "elv games castle.webp",
      "goblin-king-source-00ba30eea93f.png",
      "menu-buttons-14-source-7db04f6dc432.png",
    ];
    for (const probe of probes) {
      expect(ELV_WORD_MATCHER.test(probe) || IMPORT_SUFFIX_MATCHER.test(probe), `the wider matcher catches ${probe}`).toBe(true);
    }
    expect(SHIPPED_MATCHER.test("Elv-Games-castle.webp"), "the shipped matcher misses a hyphenated name").toBe(false);
    expect(SHIPPED_MATCHER.test("goblin-king-source-00ba30eea93f.png"), "the shipped matcher misses an import name").toBe(false);
    expect(SHIPPED_MATCHER.test("ElvGames-castle.webp"), "the shipped matcher catches the joined name").toBe(true);
    expect(ELV_WORD_MATCHER.test("market-square-landscape-day.webp"), "the wider matcher passes a clean name").toBe(false);
    expect(IMPORT_SUFFIX_MATCHER.test("market-square-landscape-day.webp"), "the import matcher passes a clean name").toBe(false);
  });
});
