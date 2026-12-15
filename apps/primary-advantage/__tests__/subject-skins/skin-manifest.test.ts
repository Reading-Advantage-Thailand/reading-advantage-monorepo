/**
 * Task 3.14: the pack manifest test (FR-8, AC-8, AC-10, AC-13).
 * Contract for Green, read by this test:
 * - Pack tree: `apps/primary-advantage/public/rpg/subjects/<subject>/` holds 38 art files for each of
 *   `math` and `zhongwen`: 28 backdrop WebP files at the subject root, named
 *   `<scene>-(portrait|landscape)-(day|night).webp` for the seven scenes of the spec, and 10 item PNG
 *   files under `items/<item-id>.png` for the ten item ids of the spec. No other art file exists.
 *   `public/rpg/subjects/zhongwen/fonts/` holds the font files and is skipped by the art walk.
 * - Pack manifest: `public/rpg/subjects/<subject>/pack-manifest.json` holds exactly two keys: `subject`
 *   and `files`. Each entry of `files` has exactly `path`, `kind`, `source`, `spec` and `bytes`.
 *   `path` is `/rpg/subjects/<subject>/<name>.webp` for a backdrop and
 *   `/rpg/subjects/<subject>/items/<name>.png` for an item. `kind` is `backdrop` or `item`. `source`
 *   is `backdrops/<name>.webp` or `items/<name>.png`. `spec` is `1920x1080`, `1080x1920` or `256x256`.
 *   `bytes` is the file size. Entries sort by `path`. Every art file has one entry, every entry has
 *   one file, and no entry is a hash field.
 * - Every place scene and every item path of `math.ts` and `zhongwen.ts` exists in the pack tree.
 * - Every backdrop is a WebP strictly under 250000 bytes, 1080x1920 when its name holds `-portrait-`
 *   and 1920x1080 when it holds `-landscape-`. Every item is a PNG at 256x256 with alpha.
 * - No file path, source or path holds an ElvGames name. The pack tree holds no boss file (D-19).
 * - The shared manifest `public/rpg/skin.json` holds no key that starts with `subjects/`, and no key
 *   that holds a wave 2 scene name. A key is any object key, at any depth.
 * - The pack manifests and the track `*.md` files hold no 64-hex string, and no hash key field named
 *   `sha`, `sha256`, `hash`, `checksum` or `digest`.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MATH_PACK } from "@/lib/rpg/subject-packs/math";
import { ZHONGWEN_PACK } from "@/lib/rpg/subject-packs/zhongwen";
import { resolveTrackDir, SUBJECT_SKIN_TRACK_ID } from "./render-pages";

const APP_ROOT = path.resolve(__dirname, "../..");
const PACK_TREE_ROOT = path.join(APP_ROOT, "public/rpg/subjects");
const SHARED_MANIFEST = path.join(APP_ROOT, "public/rpg/skin.json");

/** The seven Math scene names of the spec (wave 1 and wave 2). */
const MATH_SCENES = [
  "market-square",
  "carpenter-yard",
  "counting-house",
  "tile-works",
  "weigh-pier",
  "clock-tower",
  "tally-hall",
] as const;

/** The seven Zhongwen scene names of the spec (wave 1 and wave 2). */
const ZHONGWEN_SCENES = [
  "shophouse-lane",
  "sign-shop",
  "fresh-market",
  "river-pier",
  "tea-house",
  "breakfast-shop",
  "festival-street",
] as const;

/** The ten Math item ids of the spec. */
const MATH_ITEMS = [
  "abacus-shield",
  "balance-scale",
  "bead-belt",
  "builders-apron",
  "carpenters-square",
  "drawing-compass",
  "folding-ruler",
  "paper-kite",
  "sand-timer",
  "tally-stick",
] as const;

/** The ten Zhongwen item ids of the spec. */
const ZHONGWEN_ITEMS = [
  "abacus-shield",
  "bun-basket",
  "enamel-cup",
  "festival-drum",
  "ink-stone",
  "name-seal",
  "painters-apron",
  "paper-fan",
  "teapot",
  "writing-brush",
] as const;

/** The wave 2 scene names that no key of the shared manifest may hold (AC-13). */
const WAVE2_SCENES = [
  "tile-works",
  "weigh-pier",
  "clock-tower",
  "tally-hall",
  "tea-house",
  "breakfast-shop",
  "river-pier",
  "festival-street",
] as const;

/** One entry of the pack manifest. */
type PackManifestEntry = {
  path: string;
  kind: "backdrop" | "item";
  source: string;
  spec: string;
  bytes: number;
};

/** One pack manifest. */
type PackManifest = { subject: string; files: PackManifestEntry[] };

/** The two pack subjects. */
const SUBJECTS = ["math", "zhongwen"] as const;

/**
 * Lists every file under a folder as POSIX paths relative to the folder.
 * @param root The folder path.
 * @returns The sorted relative paths.
 */
function walkRelativeFiles(root: string): string[] {
  if (!fs.existsSync(root)) return [];
  const out: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

/**
 * Builds the expected relative art file list for one subject from the spec tables.
 * @param subject The pack subject.
 * @returns The sorted relative paths under the subject folder.
 */
function expectedArtFiles(subject: (typeof SUBJECTS)[number]): string[] {
  const scenes = subject === "math" ? MATH_SCENES : ZHONGWEN_SCENES;
  const items = subject === "math" ? MATH_ITEMS : ZHONGWEN_ITEMS;
  const files: string[] = [];
  for (const scene of scenes) {
    for (const orientation of ["portrait", "landscape"]) {
      for (const time of ["day", "night"]) {
        files.push(`${scene}-${orientation}-${time}.webp`);
      }
    }
  }
  for (const item of items) files.push(`items/${item}.png`);
  return files.sort();
}

/**
 * Collects the art files of one subject, skipping the font folder and the pack manifest.
 * @param subject The pack subject.
 * @returns The sorted relative paths under the subject folder.
 */
function subjectArtFiles(subject: (typeof SUBJECTS)[number]): string[] {
  const prefix = `${subject}/`;
  return walkRelativeFiles(PACK_TREE_ROOT)
    .filter((relative) => relative.startsWith(prefix))
    .map((relative) => relative.slice(prefix.length))
    .filter((relative) => !relative.startsWith("fonts/") && relative !== "pack-manifest.json")
    .sort();
}

/**
 * Reads and parses one pack manifest.
 * @param subject The pack subject.
 * @returns The parsed manifest and its raw text.
 */
function readPackManifest(subject: (typeof SUBJECTS)[number]): { manifest: PackManifest; text: string } {
  const manifestPath = path.join(PACK_TREE_ROOT, subject, "pack-manifest.json");
  expect(
    fs.existsSync(manifestPath),
    `Red: public/rpg/subjects/${subject}/pack-manifest.json must exist (Task 3.13)`,
  ).toBe(true);
  const text = fs.readFileSync(manifestPath, "utf8");
  return { manifest: JSON.parse(text) as PackManifest, text };
}

/**
 * Collects every object key of a JSON value, recursively.
 * @param value The parsed JSON value.
 * @param keys The collected keys, appended in place.
 * @returns The object keys.
 */
function collectKeys(value: unknown, keys: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      keys.push(key);
      collectKeys(child, keys);
    }
  }
  return keys;
}

/**
 * Reads the pixel width and height from a WebP header.
 * @param input The WebP file bytes.
 * @returns The width and height.
 * @throws When the header is not a supported WebP variant.
 */
function readWebpSize(input: Buffer): { width: number; height: number } {
  expect(input.subarray(0, 4).toString("ascii"), "the file starts with RIFF").toBe("RIFF");
  expect(input.subarray(8, 12).toString("ascii"), "the file holds WEBP").toBe("WEBP");
  const chunk = input.subarray(12, 16).toString("ascii");
  if (chunk === "VP8X") {
    return { width: input.readUIntLE(24, 3) + 1, height: input.readUIntLE(27, 3) + 1 };
  }
  if (chunk === "VP8L") {
    const bits = input.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8 ") {
    expect(input.subarray(23, 26).toString("hex"), "the VP8 start code is present").toBe("9d012a");
    return { width: input.readUInt16LE(26) & 0x3fff, height: input.readUInt16LE(28) & 0x3fff };
  }
  throw new Error(`unknown WebP chunk ${JSON.stringify(chunk)}`);
}

/** The PNG header fields read by this test. */
type PngHeader = { width: number; height: number; colorType: number; hasAlpha: boolean };

/**
 * Reads the dimensions and alpha flag from a PNG header.
 * @param input The PNG file bytes.
 * @returns The PNG header fields.
 */
function readPngHeader(input: Buffer): PngHeader {
  expect(input.subarray(0, 8).toString("hex"), "the file starts with the PNG signature").toBe(
    "89504e470d0a1a0a",
  );
  expect(input.subarray(12, 16).toString("ascii"), "the first chunk is IHDR").toBe("IHDR");
  const width = input.readUInt32BE(16);
  const height = input.readUInt32BE(20);
  const colorType = input[25] ?? -1;
  const hasAlpha = colorType === 4 || colorType === 6 || input.includes(Buffer.from("tRNS"));
  return { width, height, colorType, hasAlpha };
}

/**
 * Says whether a name holds an ElvGames name.
 * @param name The file name or path.
 * @returns True when the name is an ElvGames name.
 */
function isElvGamesName(name: string): boolean {
  return /elv\s*games/i.test(name);
}

/**
 * Says whether a path is a boss file.
 * @param relative The path under the pack tree.
 * @returns True when the path is a boss file.
 */
function isBossFile(relative: string): boolean {
  return /boss|ink-blot/i.test(relative);
}

/**
 * Finds shared manifest keys that are forbidden by AC-13.
 * @param keys The object keys of the shared manifest.
 * @returns The offending keys.
 */
function sharedManifestFindings(keys: string[]): string[] {
  const bad: string[] = [];
  for (const key of keys) {
    if (key.startsWith("subjects/")) bad.push(`${key}: subjects/ prefix`);
    for (const scene of WAVE2_SCENES) {
      if (key.includes(scene)) bad.push(`${key}: wave 2 scene ${scene}`);
    }
  }
  return bad;
}

/**
 * Says whether an object key name is a hash field name.
 * @param key The key name.
 * @returns True when the key is a hash field name.
 */
function isHashKeyName(key: string): boolean {
  return /^(sha|sha256|hash|checksum|digest)$/i.test(key);
}

/**
 * Finds lines of a markdown text that look like a hash key field.
 * @param text The markdown text.
 * @returns The offending lines.
 */
function hashKeyLines(text: string): string[] {
  const pattern = /(?:^|\n)\s*(?:[-*]\s*)?[`"']?(?:sha|sha256|hash|checksum|digest)[`"']?\s*:/gi;
  return [...text.matchAll(pattern)].map((match) => match[0].trim());
}

/**
 * Finds 64-hex strings in a text.
 * @param text The text.
 * @returns The matching 64-hex strings.
 */
function hex64Strings(text: string): string[] {
  return text.match(/[0-9a-fA-F]{64}/g) ?? [];
}

describe("the pack tree and the pack manifest (FR-8, AC-8, AC-10)", () => {
  it("the pack tree root exists and holds files (A4)", () => {
    expect(fs.existsSync(PACK_TREE_ROOT), "Red: apps/primary-advantage/public/rpg/subjects must exist (Task 3.13)").toBe(
      true,
    );
    expect(fs.statSync(PACK_TREE_ROOT).isDirectory(), "public/rpg/subjects is a directory").toBe(true);
    const files = walkRelativeFiles(PACK_TREE_ROOT);
    expect(files.length, "the pack tree holds at least one file").toBeGreaterThan(0);
  });

  it("each pack manifest holds subject and files only, with the exact entry keys and no hash field", () => {
    for (const subject of SUBJECTS) {
      const { manifest, text } = readPackManifest(subject);
      expect(Object.keys(manifest).sort(), `${subject} manifest keys`).toEqual(["files", "subject"]);
      expect(manifest.subject, `${subject} manifest subject`).toBe(subject);
      expect(manifest.files.length, `${subject} manifest is non-empty`).toBeGreaterThan(0);
      for (const entry of manifest.files) {
        expect(Object.keys(entry).sort(), `${subject} entry keys for ${entry.path}`).toEqual([
          "bytes",
          "kind",
          "path",
          "source",
          "spec",
        ]);
      }
      const hashKeys = collectKeys(manifest).filter(isHashKeyName);
      expect(hashKeys, `${subject} manifest holds no hash key`).toEqual([]);
      expect(hex64Strings(text), `${subject} manifest holds no 64-hex string`).toEqual([]);
    }
  });

  it("the pack tree and the pack manifest agree and hold every wave 1 and wave 2 file and no other file", () => {
    const walked = walkRelativeFiles(PACK_TREE_ROOT);
    expect(walked.length, "the pack tree holds at least one file").toBeGreaterThan(0);
    for (const subject of SUBJECTS) {
      const artFiles = subjectArtFiles(subject);
      const expected = expectedArtFiles(subject);
      expect(artFiles.length, `${subject} art file count is 38`).toBe(38);
      expect(artFiles, `${subject} art files match the spec file list`).toEqual(expected);
      const { manifest } = readPackManifest(subject);
      const prefix = `/rpg/subjects/${subject}/`;
      const manifestPaths: string[] = [];
      for (const entry of manifest.files) {
        expect(entry.path.startsWith(prefix), `${entry.path} starts with ${prefix}`).toBe(true);
        manifestPaths.push(entry.path);
      }
      expect(manifestPaths, `${subject} manifest entries sort by path`).toEqual([...manifestPaths].sort());
      const manifestRelative = manifestPaths.map((item) => item.slice(prefix.length)).sort();
      expect(manifestRelative, `${subject} manifest entries match the walked files`).toEqual(artFiles);
      for (const entry of manifest.files) {
        const relative = entry.path.slice(prefix.length);
        const full = path.join(PACK_TREE_ROOT, subject, relative);
        expect(fs.existsSync(full), `the manifest path ${entry.path} has a file`).toBe(true);
        const stat = fs.statSync(full);
        expect(entry.bytes, `${entry.path} byte size matches the file`).toBe(stat.size);
        const isItem = relative.startsWith("items/");
        if (isItem) {
          expect(entry.kind, `${entry.path} kind`).toBe("item");
          expect(entry.source, `${entry.path} source`).toBe(`items/${path.basename(relative)}`);
          expect(entry.spec, `${entry.path} spec`).toBe("256x256");
        } else {
          expect(entry.kind, `${entry.path} kind`).toBe("backdrop");
          expect(entry.source, `${entry.path} source`).toBe(`backdrops/${path.basename(relative)}`);
          const expectedSpec = relative.includes("-portrait-") ? "1080x1920" : "1920x1080";
          expect(entry.spec, `${entry.path} spec`).toBe(expectedSpec);
        }
      }
    }
  });

  it("every place and item path of math.ts and zhongwen.ts exists in the pack tree", () => {
    const packs = [MATH_PACK, ZHONGWEN_PACK];
    for (const pack of packs) {
      const { manifest } = readPackManifest(pack.id);
      const manifestPaths = new Set(manifest.files.map((entry) => entry.path));
      for (const scene of Object.values(pack.places)) {
        if (!scene) continue;
        for (const orientation of ["portrait", "landscape"]) {
          for (const time of ["day", "night"]) {
            const url = `/rpg/subjects/${pack.id}/${scene}-${orientation}-${time}.webp`;
            const full = path.join(APP_ROOT, "public", url);
            expect(fs.existsSync(full), `the place file ${url} exists`).toBe(true);
            expect(manifestPaths.has(url), `the place file ${url} has a manifest entry`).toBe(true);
          }
        }
      }
      for (const itemPath of Object.values(pack.items)) {
        const full = path.join(APP_ROOT, "public", itemPath);
        expect(fs.existsSync(full), `the item file ${itemPath} exists`).toBe(true);
        expect(manifestPaths.has(itemPath), `the item file ${itemPath} has a manifest entry`).toBe(true);
      }
    }
  });

  it("each backdrop is under 250000 bytes and holds its pixel size", () => {
    const files = walkRelativeFiles(PACK_TREE_ROOT);
    expect(files.length, "the pack tree holds at least one file").toBeGreaterThan(0);
    let backdropCount = 0;
    for (const relative of files) {
      if (!/\.webp$/.test(relative)) continue;
      if (relative.includes("/fonts/")) continue;
      backdropCount += 1;
      const full = path.join(PACK_TREE_ROOT, relative);
      const bytes = fs.readFileSync(full);
      expect(bytes.length, `${relative} is under 250000 bytes`).toBeLessThan(250000);
      const { width, height } = readWebpSize(bytes);
      if (relative.includes("-portrait-")) {
        expect(width, `${relative} portrait width`).toBe(1080);
        expect(height, `${relative} portrait height`).toBe(1920);
      } else if (relative.includes("-landscape-")) {
        expect(width, `${relative} landscape width`).toBe(1920);
        expect(height, `${relative} landscape height`).toBe(1080);
      } else {
        expect(relative, "the backdrop name holds portrait or landscape").toMatch(/-(portrait|landscape)-day\.webp$/);
      }
    }
    expect(backdropCount, "the pack tree holds 56 backdrop files").toBe(56);
  });

  it("each item is 256 by 256 with alpha", () => {
    const files = walkRelativeFiles(PACK_TREE_ROOT);
    expect(files.length, "the pack tree holds at least one file").toBeGreaterThan(0);
    let itemCount = 0;
    for (const relative of files) {
      if (!/\/items\/[^/]+\.png$/.test(relative)) continue;
      itemCount += 1;
      const full = path.join(PACK_TREE_ROOT, relative);
      const bytes = fs.readFileSync(full);
      const header = readPngHeader(bytes);
      expect(header.width, `${relative} width`).toBe(256);
      expect(header.height, `${relative} height`).toBe(256);
      expect(header.hasAlpha, `${relative} holds alpha`).toBe(true);
    }
    expect(itemCount, "the pack tree holds 20 item files").toBe(20);
  });

  it("no file name holds an ElvGames name", () => {
    const files = walkRelativeFiles(PACK_TREE_ROOT);
    expect(files.length, "the pack tree holds at least one file").toBeGreaterThan(0);
    const bad = files.filter(isElvGamesName);
    expect(bad, `ElvGames file names: ${bad.join(", ")}`).toEqual([]);
    for (const subject of SUBJECTS) {
      const { manifest } = readPackManifest(subject);
      for (const entry of manifest.files) {
        expect(isElvGamesName(entry.path), `${entry.path} holds no ElvGames name`).toBe(false);
        expect(isElvGamesName(entry.source), `${entry.source} holds no ElvGames name`).toBe(false);
      }
    }
    expect(isElvGamesName("ElvGames-castle.webp"), "control: an ElvGames name is caught").toBe(true);
    expect(isElvGamesName("market-square-landscape-day.webp"), "control: a clean name passes").toBe(false);
  });

  it("the pack tree holds no boss file", () => {
    const files = walkRelativeFiles(PACK_TREE_ROOT);
    expect(files.length, "the pack tree holds at least one file").toBeGreaterThan(0);
    const bad = files.filter(isBossFile);
    expect(bad, `boss files in the pack tree: ${bad.join(", ")}`).toEqual([]);
    expect(isBossFile("boss/ink-blot-front.webp"), "control: a boss path is caught").toBe(true);
    expect(isBossFile("zhongwen/fresh-market-landscape-day.webp"), "control: a scene path passes").toBe(false);
  });
});

describe("the shared manifest and the no-hash rule (AC-13, D-3, D-13)", () => {
  it("the shared manifest holds no wave 2 scene name and no key that starts with subjects/", () => {
    expect(fs.existsSync(SHARED_MANIFEST), "public/rpg/skin.json exists").toBe(true);
    const parsed = JSON.parse(fs.readFileSync(SHARED_MANIFEST, "utf8")) as unknown;
    const keys = collectKeys(parsed);
    expect(keys.length, "the shared manifest holds keys").toBeGreaterThan(0);
    const bad = sharedManifestFindings(keys);
    expect(bad, `forbidden shared manifest keys: ${bad.join("; ")}`).toEqual([]);
    expect(sharedManifestFindings(["subjects/math/pack-manifest.json"]).length, "control: a subjects/ key is caught").toBeGreaterThan(0);
    expect(sharedManifestFindings(["backdrops/tile-works-d.webp"]).length, "control: a wave 2 scene key is caught").toBeGreaterThan(0);
  });

  it("the pack manifests and the track *.md files hold no 64-hex string and no hash key field", () => {
    for (const subject of SUBJECTS) {
      const { manifest, text } = readPackManifest(subject);
      expect(hex64Strings(text), `${subject} pack manifest holds no 64-hex string`).toEqual([]);
      expect(collectKeys(manifest).filter(isHashKeyName), `${subject} pack manifest holds no hash key`).toEqual([]);
      expect(hex64Strings(JSON.stringify(manifest)), `${subject} pack manifest values hold no 64-hex string`).toEqual([]);
    }
    const trackDir = resolveTrackDir(SUBJECT_SKIN_TRACK_ID);
    const mdFiles = fs.readdirSync(trackDir).filter((name) => name.endsWith(".md")).sort();
    expect(mdFiles.length, "the track folder holds markdown files").toBeGreaterThan(0);
    const findings: string[] = [];
    for (const name of mdFiles) {
      const text = fs.readFileSync(path.join(trackDir, name), "utf8");
      if (hex64Strings(text).length > 0) findings.push(`${name}: 64-hex string`);
      if (hashKeyLines(text).length > 0) findings.push(`${name}: hash key field`);
    }
    expect(findings, `forbidden hash text: ${findings.join("; ")}`).toEqual([]);
    expect(hex64Strings("x" + "a".repeat(64) + "y").length, "control: a 64-hex string is caught").toBe(1);
    expect(hashKeyLines("hash: abc").length, "control: a hash key line is caught").toBe(1);
    expect(hashKeyLines("sha: abc").length, "control: a sha key line is caught").toBe(1);
    expect(hashKeyLines("Base sha: `abc`").length, "control: prose text is not a key").toBe(0);
  });
});
