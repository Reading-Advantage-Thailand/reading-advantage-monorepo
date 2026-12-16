// @vitest-environment node
/**
 * Adversarial pass on the pack build script (Task 3.13, D-13, FR-8, AC-19).
 *
 * The cases here sit beside the cases of `build-subject-packs.test.ts`. Each one runs the real script
 * through tsx on a temp art folder built from the committed fixture art, so the script writes nothing
 * into the repository.
 *
 * Two cases are characterisations of a defect the adversarial audit found. They name the finding id
 * of the audit result (`measure/runs/subject_skin_packs_20261215/adversarial-43a5424.json`), and they
 * pass today because they record the behaviour of the script, not the behaviour the spec asks for.
 * A later fix of the script changes these two cases and their titles.
 *
 * - ADV-1: a manifest row that appears twice is accepted. The script writes the same `path` twice
 *   into the pack manifest, so one art file holds two manifest entries.
 * - ADV-2: a manifest row with an empty `pixels` column is accepted. The script writes an empty
 *   `spec` into the pack manifest entry of that file.
 *
 * The other cases are controls. They hold the behaviour the spec names: a row in a folder the pack
 * tree does not copy is compared and not copied, a CRLF manifest compares, a row that names a
 * directory exits 1, `--check-sha256` writes nothing, and the committed pack manifest of each
 * subject holds one entry per art file with no repeated path.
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
const PACK_TREE_ROOT = path.join(APP_ROOT, "public/rpg/subjects");

/** The art files of the committed fixture, with their expected pixels string. */
const FIXTURE_ART = [
  { subject: "math", file: "backdrops/market-square-landscape-day.webp", pixels: "1920x1080" },
  { subject: "math", file: "items/abacus-shield.png", pixels: "256x256" },
  { subject: "zhongwen", file: "backdrops/shophouse-lane-portrait-day.webp", pixels: "1080x1920" },
  { subject: "zhongwen", file: "items/teapot.png", pixels: "256x256" },
] as const;

/** The TSV header of the external Forge manifest. */
const MANIFEST_HEADER = ["file", "bytes", "pixels", "sha256", "result", "prompt_id"].join("\t");

/** One temporary manifest row. */
type TempRow = { subject: string; file: string; bytes: number; pixels: string; sha256: string };

/** The temporary art folder and its generated manifest rows. */
type TempArt = { root: string; rows: TempRow[] };

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/**
 * Computes the sha256 hex digest of bytes at run time. The value goes only in the temp manifest.
 * @param buffer The file bytes.
 * @returns The lower-case hex digest.
 */
function sha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

/**
 * Creates a fresh temp folder and tracks it for cleanup.
 * @param prefix The folder prefix.
 * @returns The temp folder path.
 */
function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

/**
 * Writes a subject manifest.tsv with the Forge column order.
 * @param subjectDir The subject folder in the temp art root.
 * @param rows The data rows.
 */
function writeManifest(subjectDir: string, rows: TempRow[]): void {
  fs.mkdirSync(subjectDir, { recursive: true });
  const lines = [
    MANIFEST_HEADER,
    ...rows.map((row) =>
      [
        row.file,
        String(row.bytes),
        row.pixels,
        row.sha256,
        "1",
        path.basename(row.file, path.extname(row.file)),
      ].join("\t"),
    ),
  ];
  fs.writeFileSync(path.join(subjectDir, "manifest.tsv"), lines.join("\n") + "\n");
}

/**
 * Copies the committed fixture art into a temp folder and writes both manifest.tsv files there.
 * @returns The temp art root and its rows.
 */
function createTempArt(): TempArt {
  const root = makeTempDir("adv-art-");
  const rows: TempRow[] = [];
  for (const item of FIXTURE_ART) {
    const source = path.join(FIXTURE_ROOT, item.subject, item.file);
    const destination = path.join(root, item.subject, item.file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
    const buffer = fs.readFileSync(destination);
    rows.push({
      subject: item.subject,
      file: item.file,
      bytes: buffer.length,
      pixels: item.pixels,
      sha256: sha256(buffer),
    });
  }
  for (const subject of ["math", "zhongwen"]) {
    writeManifest(
      path.join(root, subject),
      rows.filter((row) => row.subject === subject),
    );
  }
  return { root, rows };
}

/**
 * Reads the raw text of one subject manifest of a temp art root.
 * @param root The temp art root.
 * @param subject The subject id.
 * @returns The manifest text.
 */
function readManifest(root: string, subject: string): string {
  return fs.readFileSync(path.join(root, subject, "manifest.tsv"), "utf8");
}

/**
 * Writes the raw text of one subject manifest of a temp art root.
 * @param root The temp art root.
 * @param subject The subject id.
 * @param text The manifest text.
 */
function writeManifestText(root: string, subject: string, text: string): void {
  fs.writeFileSync(path.join(root, subject, "manifest.tsv"), text);
}

/**
 * Runs the build script through tsx.
 * @param args The script arguments.
 * @returns The exit status and combined output.
 */
function runScript(args: string[]): { status: number; output: string } {
  const result = spawnSync(TSX_BIN, [SCRIPT_PATH, ...args], { cwd: APP_ROOT, encoding: "utf8" });
  return { status: result.status ?? -1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/**
 * Lists every file under a folder, relative to the folder, sorted.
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
 * Reads one pack manifest of a target folder.
 * @param out The target folder.
 * @param subject The subject id.
 * @returns The parsed pack manifest.
 */
function readPackManifest(out: string, subject: string): { subject: string; files: { path: string; spec: string }[] } {
  return JSON.parse(fs.readFileSync(path.join(out, subject, "pack-manifest.json"), "utf8")) as {
    subject: string;
    files: { path: string; spec: string }[];
  };
}

describe("the build script on a malformed manifest (adversarial, ADV-1 and ADV-2)", () => {
  it("ADV-1: a row that appears twice is accepted and writes the same pack path twice", () => {
    const art = createTempArt();
    const out = makeTempDir("adv-out-");
    const text = readManifest(art.root, "math");
    const firstRow = (text.split("\n")[1] ?? "").trim();
    expect(firstRow, "the math manifest holds a data row").not.toBe("");
    writeManifestText(art.root, "math", `${text}${firstRow}\n`);

    const result = runScript(["--from", art.root, "--to", out]);
    expect(result.status, `a duplicated row exits 0 today (ADV-1): ${result.output}`).toBe(0);

    const manifest = readPackManifest(out, "math");
    const paths = manifest.files.map((entry) => entry.path);
    expect(paths.length, "the pack manifest holds one entry per copied row").toBe(3);
    expect(
      new Set(paths).size,
      "ADV-1: the duplicated manifest row writes the same pack path twice",
    ).toBe(paths.length - 1);
    const counts = new Map<string, number>();
    for (const value of paths) counts.set(value, (counts.get(value) ?? 0) + 1);
    const repeated = [...counts.entries()].filter(([, count]) => count > 1);
    expect(repeated, "ADV-1: one pack path appears twice").toHaveLength(1);
    expect(repeated[0]?.[1], "ADV-1: the repeated path appears twice").toBe(2);
  });

  it("ADV-2: a row with an empty pixels column is accepted and writes an empty spec", () => {
    const art = createTempArt();
    const out = makeTempDir("adv-out-");
    const text = readManifest(art.root, "math");
    const lines = text.split("\n");
    const fields = (lines[1] ?? "").split("\t");
    fields[2] = "";
    lines[1] = fields.join("\t");
    writeManifestText(art.root, "math", lines.join("\n"));

    const result = runScript(["--from", art.root, "--to", out]);
    expect(result.status, `an empty pixels column exits 0 today (ADV-2): ${result.output}`).toBe(0);

    const manifest = readPackManifest(out, "math");
    const backdrop = manifest.files.find((entry) => entry.path.includes("market-square"));
    expect(backdrop, "the pack manifest holds the backdrop entry").toBeDefined();
    expect(backdrop!.spec, "ADV-2: the pack manifest entry records an empty spec").toBe("");
  });
});

describe("the build script controls (adversarial)", () => {
  it("compares a row in a folder the pack tree does not copy and does not copy it", () => {
    const art = createTempArt();
    const source = path.join(art.root, "math/backdrops/market-square-landscape-day.webp");
    const buffer = fs.readFileSync(source);
    const extra = path.join(art.root, "math/covers/math-p3-cover.png");
    fs.mkdirSync(path.dirname(extra), { recursive: true });
    fs.writeFileSync(extra, buffer);
    const text = readManifest(art.root, "math");
    const row = [ "covers/math-p3-cover.png", String(buffer.length), "256x256", sha256(buffer), "1", "math-p3-cover" ].join("\t");
    writeManifestText(art.root, "math", `${text}${row}\n`);

    const out = makeTempDir("adv-out-");
    const result = runScript(["--from", art.root, "--to", out]);
    expect(result.status, `a cover row compares and copies nothing: ${result.output}`).toBe(0);
    expect(result.output, "the labeled row count holds the extra row").toContain("rows compared: 5");
    const tree = listTree(out);
    expect(tree.some((name) => name.includes("covers/")), "no cover file is copied").toBe(false);
    const manifest = readPackManifest(out, "math");
    expect(manifest.files.map((entry) => entry.path).some((value) => value.includes("covers/")), "the pack manifest holds no cover entry").toBe(false);
  });

  it("compares a CRLF manifest with a trailing carriage return on the last row", () => {
    const art = createTempArt();
    const text = readManifest(art.root, "zhongwen").replace(/\n/g, "\r\n");
    writeManifestText(art.root, "zhongwen", text);
    const out = makeTempDir("adv-out-");
    const result = runScript(["--check-sha256", "--from", art.root, "--to", out]);
    expect(result.status, `a CRLF manifest exits 0: ${result.output}`).toBe(0);
    expect(result.output, "the labeled row count holds").toContain("rows compared: 4");
  });

  it("exits 1 and names the row when a manifest row names a directory", () => {
    const art = createTempArt();
    fs.mkdirSync(path.join(art.root, "math/items/folder.png"), { recursive: true });
    const text = readManifest(art.root, "math");
    const lines = text.split("\n");
    const fields = (lines[1] ?? "").split("\t");
    const original = fields[0] ?? "";
    fields[0] = "items/folder.png";
    fields[3] = sha256(Buffer.from("folder"));
    lines[1] = fields.join("\t");
    writeManifestText(art.root, "math", lines.join("\n"));
    expect(original, "the replaced row named a file").not.toBe("items/folder.png");

    const out = makeTempDir("adv-out-");
    const result = runScript(["--from", art.root, "--to", out]);
    expect(result.status, `a directory row exits 1: ${result.output}`).toBe(1);
    expect(result.output, "the failure names the directory row").toContain("items/folder.png");
    expect(listTree(out), "a failed compare copies nothing").toEqual([]);
  });

  it("writes nothing to the target folder on a --check-sha256 run", () => {
    const art = createTempArt();
    const out = makeTempDir("adv-out-");
    const result = runScript(["--check-sha256", "--from", art.root, "--to", out]);
    expect(result.status, `the compare exits 0: ${result.output}`).toBe(0);
    expect(listTree(out), "the compare writes no file").toEqual([]);
  });
});

describe("the committed pack manifest of each subject (adversarial)", () => {
  it.each(["math", "zhongwen"] as const)("holds one entry per art file and no repeated path in %s", (subject) => {
    const manifestPath = path.join(PACK_TREE_ROOT, subject, "pack-manifest.json");
    expect(fs.existsSync(manifestPath), `the ${subject} pack manifest exists`).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      subject: string;
      files: { path: string; kind: string; source: string; spec: string; bytes: number }[];
    };
    const paths = manifest.files.map((entry) => entry.path);
    expect(new Set(paths).size, "the pack manifest holds no repeated path").toBe(paths.length);
    for (const entry of manifest.files) {
      expect(entry.spec, `the entry ${entry.path} holds a spec`).not.toBe("");
      const file = path.join(PACK_TREE_ROOT, subject, entry.path.replace(`/rpg/subjects/${subject}/`, ""));
      expect(fs.existsSync(file), `the entry ${entry.path} names a file of the pack tree`).toBe(true);
    }
  });
});
