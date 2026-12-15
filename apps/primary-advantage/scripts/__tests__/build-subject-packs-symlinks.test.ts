/**
 * Review round r3, finding B-F2: the build script follows no symbolic link and copies the bytes it hashed.
 * Every link is made at run time inside a temp folder. The repository commits no symlink.
 * - A source file that is a link fails the run, even when the link target has the manifest sha256.
 * - A source folder (`backdrops/`) that is a link to a folder outside `--from` fails the run.
 * - A destination subject folder or art file that is a link fails the run and writes nothing, not even
 *   the files of the subject that sits before the link.
 * - A run on plain files still exits 0 and prints `rows compared: <n>`.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const APP_ROOT = path.resolve(__dirname, "../..");
const REPO_ROOT = path.resolve(APP_ROOT, "../..");
const SCRIPT_PATH = path.join(APP_ROOT, "scripts/build-subject-packs.ts");
const TSX_BIN = path.join(REPO_ROOT, "node_modules/.bin/tsx");
const FIXTURE_ROOT = path.join(__dirname, "fixtures/subject-pack-art");
const MANIFEST_HEADER = ["file", "bytes", "pixels", "sha256", "result", "prompt_id"].join("\t");

/** The fixture art, one backdrop and one item for each subject. */
const FIXTURE_ART = [
  { subject: "math", file: "backdrops/market-square-landscape-day.webp", pixels: "1920x1080" },
  { subject: "math", file: "items/abacus-shield.png", pixels: "256x256" },
  { subject: "zhongwen", file: "backdrops/shophouse-lane-portrait-day.webp", pixels: "1080x1920" },
  { subject: "zhongwen", file: "items/teapot.png", pixels: "256x256" },
] as const;

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/**
 * Creates a temp folder and tracks it for cleanup.
 * @param prefix The folder prefix.
 * @returns The folder path.
 */
function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

/**
 * Builds a temp art folder from the fixture, with both manifests written from the file bytes.
 * @returns The art root.
 */
function createArt(): string {
  const root = makeTempDir("subject-pack-symlink-art-");
  const rows = new Map<string, string[]>();
  for (const item of FIXTURE_ART) {
    const destination = path.join(root, item.subject, item.file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(FIXTURE_ROOT, item.subject, item.file), destination);
    const bytes = fs.readFileSync(destination);
    const digest = createHash("sha256").update(bytes).digest("hex");
    const line = [item.file, String(bytes.length), item.pixels, digest, "1", path.basename(item.file)].join("\t");
    rows.set(item.subject, [...(rows.get(item.subject) ?? []), line]);
  }
  for (const [subject, lines] of rows) fs.writeFileSync(path.join(root, subject, "manifest.tsv"), `${[MANIFEST_HEADER, ...lines].join("\n")}\n`);
  return root;
}

/**
 * Runs the build script.
 * @param args The command-line arguments.
 * @returns The exit status and the combined output.
 */
function run(args: string[]): { status: number; output: string } {
  const result = spawnSync(TSX_BIN, [SCRIPT_PATH, ...args], { cwd: APP_ROOT, encoding: "utf8" });
  return { status: result.status ?? -1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/**
 * Lists every path under a folder, links included, sorted.
 * @param dir The folder.
 * @returns The relative paths.
 */
function listTree(dir: string): string[] {
  return fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).sort();
}

describe("build-subject-packs with symbolic links (review r3 B-F2)", () => {
  it("control: plain files copy and print the compared row count", () => {
    const art = createArt();
    const out = makeTempDir("subject-pack-symlink-out-");
    const result = run(["--from", art, "--to", out]);
    expect(result.status).toBe(0);
    expect(result.output).toMatch(/^rows compared: 4$/m);
    expect(fs.existsSync(path.join(out, "math/market-square-landscape-day.webp"))).toBe(true);
  });

  it("rejects a source file that is a link, also when the target holds the manifest bytes", () => {
    const art = createArt();
    const outside = makeTempDir("subject-pack-symlink-outside-");
    const target = path.join(outside, "stolen.png");
    const file = path.join(art, "math/items/abacus-shield.png");
    fs.copyFileSync(file, target);
    fs.rmSync(file);
    fs.symlinkSync(target, file);
    const out = makeTempDir("subject-pack-symlink-out-");
    const result = run(["--from", art, "--to", out]);
    expect(result.status).toBe(1);
    expect(result.output).toContain("math/items/abacus-shield.png");
    expect(result.output).toMatch(/symbolic link/);
    expect(listTree(out)).toEqual([]);
  });

  it("rejects a source folder that is a link to a folder outside --from", () => {
    const art = createArt();
    const outside = makeTempDir("subject-pack-symlink-outside-");
    fs.cpSync(path.join(art, "zhongwen/backdrops"), path.join(outside, "backdrops"), { recursive: true });
    fs.rmSync(path.join(art, "zhongwen/backdrops"), { recursive: true });
    fs.symlinkSync(path.join(outside, "backdrops"), path.join(art, "zhongwen/backdrops"));
    const out = makeTempDir("subject-pack-symlink-out-");
    const check = run(["--check-sha256", "--from", art, "--to", out]);
    expect(check.status).toBe(1);
    expect(check.output).toContain("zhongwen/backdrops/shophouse-lane-portrait-day.webp");
    expect(check.output).not.toMatch(/^rows compared:/m);
    const copy = run(["--from", art, "--to", out]);
    expect(copy.status).toBe(1);
    expect(listTree(out)).toEqual([]);
  });

  it("rejects a manifest.tsv that is a link", () => {
    const art = createArt();
    const outside = makeTempDir("subject-pack-symlink-outside-");
    fs.copyFileSync(path.join(art, "math/manifest.tsv"), path.join(outside, "manifest.tsv"));
    fs.rmSync(path.join(art, "math/manifest.tsv"));
    fs.symlinkSync(path.join(outside, "manifest.tsv"), path.join(art, "math/manifest.tsv"));
    const result = run(["--check-sha256", "--from", art, "--to", makeTempDir("subject-pack-symlink-out-")]);
    expect(result.status).toBe(1);
    expect(result.output).toMatch(/symbolic link/);
  });

  it("rejects a destination subject folder that is a link, and writes nothing, also for the subject before it", () => {
    const art = createArt();
    const out = makeTempDir("subject-pack-symlink-out-");
    const outside = makeTempDir("subject-pack-symlink-outside-");
    fs.symlinkSync(outside, path.join(out, "zhongwen"));
    const result = run(["--from", art, "--to", out]);
    expect(result.status).toBe(1);
    expect(result.output).toMatch(/symbolic link/);
    expect(listTree(outside)).toEqual([]);
    expect(fs.existsSync(path.join(out, "math"))).toBe(false);
  });

  it("rejects a destination art file that is a link and leaves its target unchanged", () => {
    const art = createArt();
    const out = makeTempDir("subject-pack-symlink-out-");
    const outside = makeTempDir("subject-pack-symlink-outside-");
    const target = path.join(outside, "victim.webp");
    fs.writeFileSync(target, "victim");
    fs.mkdirSync(path.join(out, "math"), { recursive: true });
    fs.symlinkSync(target, path.join(out, "math/market-square-landscape-day.webp"));
    const result = run(["--from", art, "--to", out]);
    expect(result.status).toBe(1);
    expect(result.output).toMatch(/symbolic link/);
    expect(fs.readFileSync(target, "utf8")).toBe("victim");
    expect(fs.existsSync(path.join(out, "zhongwen"))).toBe(false);
  });
});
