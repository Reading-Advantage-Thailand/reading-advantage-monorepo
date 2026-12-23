/**
 * Tasks 3.13 and 3.14: the build script on a committed fixture art folder (D-13, FR-8, AC-19).
 * Contract for Green, read by this test:
 * - Script: `apps/primary-advantage/scripts/build-subject-packs.ts`. It imports only Node built-ins and
 *   holds an owned-path comment that names `public/rpg/subjects/` as the tree it writes and the folder
 *   the Forge sync leaves alone.
 * - CLI: `--from <dir>` is required. `--to <dir>` is optional and defaults to
 *   `apps/primary-advantage/public/rpg/subjects`. `--check-sha256` compares only and copies nothing.
 *   The flags may appear in any order. Missing `--from` exits 1.
 * - Input: `<from>/<subject>/manifest.tsv` for `math` and `zhongwen`, with tabs and the header columns
 *   `file`, `bytes`, `pixels`, `sha256`, `result`, `prompt_id`. A missing, empty or header-only manifest
 *   exits 1. A manifest row count of 0 exits 1. A CRLF line ending and trailing spaces around fields are
 *   tolerated. The parser trims spaces around each field and strips a trailing CR.
 * - Path safety: a `file` value with a `..` segment or an absolute path exits 1 and copies nothing.
 * - sha256: every data row of both manifests is compared, including rows the pack tree does not copy
 *   (for example `characters/` and `covers/`). The `sha256` column must be 64 lower-case hex characters.
 *   A changed byte, a missing file, an uppercase hex digest, or any non-lowercase-64-hex value exits 1
 *   and prints a line that names the manifest `file` value. Exit code 0 means every row matched.
 * - Output: stdout prints one labeled line `rows compared: <n>`, where `<n>` is the total data row count
 *   of the two manifests. The script prints the line on `--check-sha256` and on a copy run.
 * - Copy: after every row compares, the script copies only `backdrops/<name>.webp` rows to
 *   `<to>/<subject>/<name>.webp` and `items/<name>.png` rows to `<to>/<subject>/items/<name>.png`.
 *   Other rows are compared and not copied. A copy run that fails the compare copies nothing and leaves
 *   `--to` unchanged. A `--check-sha256` run leaves `--to` unchanged.
 * - Pack manifest: `<to>/<subject>/pack-manifest.json` holds exactly two keys: `subject` (the pack id)
 *   and `files` (an array). Each file entry has exactly `path`, `kind`, `source`, `spec` and `bytes`.
 *   `path` is `/rpg/subjects/<subject>/<name>.webp` (backdrop) or
 *   `/rpg/subjects/<subject>/items/<name>.png` (item). `kind` is `backdrop` or `item`. `source` is the
 *   manifest `file` value. `spec` is the manifest `pixels` value. `bytes` is the copied byte size.
 *   The manifest sorts files by `path`, holds no hash field of its own, and holds no 64-hex string.
 * - Idempotence: a second copy run changes no file and no byte. The script writes a file only when the
 *   target is missing or its bytes differ.
 * - The committed fixture folder holds art files only and no manifest.tsv. This test copies the fixture
 *   into a temp folder and writes `manifest.tsv` there at run time from the files' bytes. No hash is
 *   committed.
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
 * @param options The fixture options.
 * @param options.includeCharacterRow Adds a non-copied character row to the math manifest.
 * @returns The temp art root and its rows.
 */
function createTempArt(options: { includeCharacterRow?: boolean } = {}): TempArt {
  const root = makeTempDir("subject-pack-art-");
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
  if (options.includeCharacterRow) {
    const source = path.join(root, "math/items/abacus-shield.png");
    const destination = path.join(root, "math/characters/tik-flat-poses.png");
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
    const buffer = fs.readFileSync(destination);
    rows.push({
      subject: "math",
      file: "characters/tik-flat-poses.png",
      bytes: buffer.length,
      pixels: "256x256",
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
 * Reads one subject manifest path inside the temp art root.
 * @param root The temp art root.
 * @param subject The subject id.
 * @returns The manifest path.
 */
function manifestPath(root: string, subject: string): string {
  return path.join(root, subject, "manifest.tsv");
}

/**
 * Replaces one field of one manifest row.
 * @param root The temp art root.
 * @param subject The subject id.
 * @param file The manifest file value of the row.
 * @param column The zero-based column index.
 * @param value The replacement value.
 */
function editManifestRow(
  root: string,
  subject: string,
  file: string,
  column: number,
  value: string,
): void {
  const manifest = manifestPath(root, subject);
  const text = fs.readFileSync(manifest, "utf8");
  let changed = false;
  const next = text.split("\n").map((line) => {
    if (!line.startsWith(file + "\t")) return line;
    const fields = line.split("\t");
    fields[column] = value;
    changed = true;
    return fields.join("\t");
  });
  expect(changed, `the row ${file} exists in the ${subject} manifest`).toBe(true);
  fs.writeFileSync(manifest, next.join("\n"));
}

/**
 * Flips one byte of one art file, so its sha256 differs from the manifest.
 * @param root The temp art root.
 * @param subject The subject id.
 * @param file The manifest file value.
 */
function mutateFileByte(root: string, subject: string, file: string): void {
  const full = path.join(root, subject, file);
  const buffer = fs.readFileSync(full);
  const index = Math.min(10, buffer.length - 1);
  buffer[index] = buffer[index] ^ 0xff;
  fs.writeFileSync(full, buffer);
}

/**
 * Runs the build script through tsx.
 * @param args The script arguments.
 * @returns The exit status and combined output.
 */
function runScript(args: string[]): { status: number; output: string } {
  const result = spawnSync(TSX_BIN, [SCRIPT_PATH, ...args], { cwd: APP_ROOT, encoding: "utf8" });
  return {
    status: result.status ?? -1,
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`,
  };
}

/**
 * Runs a `--check-sha256` compare into a fresh temp target folder, so the defaults never touch the repo.
 * @param artRoot The temp art folder.
 * @returns The exit status, output and the temp target folder.
 */
function runCheck(artRoot: string): { status: number; output: string; out: string } {
  const out = makeTempDir("subject-pack-out-");
  const result = runScript(["--check-sha256", "--from", artRoot, "--to", out]);
  return { ...result, out };
}

/**
 * Fails on a named assertion when the build script file is absent (Red ordering).
 */
function assertScriptExists(): void {
  expect(
    fs.existsSync(SCRIPT_PATH),
    "Red: apps/primary-advantage/scripts/build-subject-packs.ts must exist (Task 3.13)",
  ).toBe(true);
}

/**
 * Parses the labeled integer line `rows compared: <n>` from output.
 * @param output The script output.
 * @returns The parsed row count, or null when the labeled line is absent.
 */
function parseRowsCompared(output: string): number | null {
  const match = output.match(/^rows compared: ([0-9]+)$/m);
  return match ? Number.parseInt(match[1] ?? "", 10) : null;
}

/** One file snapshot: bytes as base64 and the modification time. */
type FileSnapshot = { bytes: string; mtimeMs: number };

/**
 * Lists every file under a folder with its bytes and modification time.
 * @param root The folder path.
 * @returns A map from the relative POSIX path to the snapshot.
 */
function snapshotTree(root: string): Map<string, FileSnapshot> {
  const out = new Map<string, FileSnapshot>();
  if (!fs.existsSync(root)) return out;
  const walk = (folder: string): void => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const stat = fs.statSync(full);
        out.set(path.relative(root, full).split(path.sep).join("/"), {
          bytes: fs.readFileSync(full).toString("base64"),
          mtimeMs: stat.mtimeMs,
        });
      }
    }
  };
  walk(root);
  return out;
}

/**
 * Collects every object key of a JSON value, recursively.
 * @param value The parsed JSON value.
 * @returns The list of keys.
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
 * Says whether a pack manifest holds a hash key name or a 64-hex string.
 * @param text The manifest text.
 * @returns The offending keys and whether a 64-hex string exists.
 */
function hashCheck(text: string): { keys: string[]; has64Hex: boolean } {
  const parsed = JSON.parse(text) as unknown;
  const keys = collectKeys(parsed).filter((key) => /sha|hash|checksum|digest/i.test(key));
  return { keys, has64Hex: /[0-9a-fA-F]{64}/.test(text) };
}

describe("the committed fixture art folder", () => {
  it("holds art files only and no committed manifest.tsv", () => {
    expect(fs.existsSync(FIXTURE_ROOT), "Red: the committed fixture art folder must exist").toBe(true);
    const files = snapshotTree(FIXTURE_ROOT);
    const relative = [...files.keys()].sort();
    expect(relative, "the fixture holds exactly the four tiny art files").toEqual(
      [
        "math/backdrops/market-square-landscape-day.webp",
        "math/items/abacus-shield.png",
        "zhongwen/backdrops/shophouse-lane-portrait-day.webp",
        "zhongwen/items/teapot.png",
      ].sort(),
    );
    expect(relative.some((name) => name.endsWith(".tsv")), "no manifest.tsv is committed").toBe(false);
  });
});

describe("build-subject-packs CLI (Task 3.13, D-13, AC-19)", () => {
  it("holds an owned-path comment that names public/rpg/subjects/", () => {
    assertScriptExists();
    const source = fs.readFileSync(SCRIPT_PATH, "utf8");
    expect(source, "the script names public/rpg/subjects/ in its owned-path comment").toContain("public/rpg/subjects/");
    expect(source, "the comment names the Forge sync folder").toMatch(/forge/i);
  });

  it("case (a): --check-sha256 exits 0 and prints the labeled row count", () => {
    assertScriptExists();
    const art = createTempArt();
    const out = makeTempDir("subject-pack-out-");
    const before = snapshotTree(out);
    const result = runScript(["--check-sha256", "--from", art.root, "--to", out]);
    expect(result.status, `--check-sha256 exit 0: ${result.output}`).toBe(0);
    expect(parseRowsCompared(result.output), `labeled row count in: ${result.output}`).toBe(4);
    expect([...snapshotTree(out).keys()], "--check-sha256 writes nothing to --to").toEqual([...before.keys()]);
  }, 60_000);

  it("case (b): one changed byte gives exit 1 and names the file", () => {
    assertScriptExists();
    const art = createTempArt();
    mutateFileByte(art.root, "math", "backdrops/market-square-landscape-day.webp");
    const result = runCheck(art.root);
    expect([...snapshotTree(result.out).keys()], "--check-sha256 leaves the target unchanged").toEqual([]);
    expect(result.status, `changed byte exit 1: ${result.output}`).toBe(1);
    expect(result.output, "the failure names the changed file").toContain(
      "backdrops/market-square-landscape-day.webp",
    );
  }, 60_000);

  it("case (d): a copy run on a mismatch copies nothing", () => {
    assertScriptExists();
    const art = createTempArt();
    mutateFileByte(art.root, "zhongwen", "items/teapot.png");
    const out = makeTempDir("subject-pack-out-");
    const before = snapshotTree(out);
    const result = runScript(["--from", art.root, "--to", out]);
    expect(result.status, `mismatch copy exit 1: ${result.output}`).toBe(1);
    expect(result.output, "the failure names the changed item").toContain("items/teapot.png");
    expect([...snapshotTree(out).keys()], "a failed copy leaves --to unchanged").toEqual([...before.keys()]);
  }, 60_000);

  it("case (c): a missing file exits 1 and names it", () => {
    assertScriptExists();
    const art = createTempArt();
    fs.rmSync(path.join(art.root, "math/backdrops/market-square-landscape-day.webp"));
    const result = runCheck(art.root);
    expect(result.status, `missing file exit 1: ${result.output}`).toBe(1);
    expect(result.output, "the failure names the missing file").toContain(
      "backdrops/market-square-landscape-day.webp",
    );
  }, 60_000);

  it("case (c): an empty manifest, a header-only manifest and an absent manifest exit 1 (A4)", () => {
    assertScriptExists();
    const art = createTempArt();
    const manifest = manifestPath(art.root, "math");
    fs.writeFileSync(manifest, "");
    const empty = runCheck(art.root);
    expect(empty.status, `empty manifest exit 1: ${empty.output}`).toBe(1);
    fs.writeFileSync(manifest, MANIFEST_HEADER + "\n");
    const headerOnly = runCheck(art.root);
    expect(headerOnly.status, `header-only manifest exit 1: ${headerOnly.output}`).toBe(1);
    fs.rmSync(manifest);
    const absent = runCheck(art.root);
    expect(absent.status, `absent manifest exit 1: ${absent.output}`).toBe(1);
  }, 60_000);

  it("adversarial: a parent path segment in file exits 1 and copies nothing", () => {
    assertScriptExists();
    const art = createTempArt();
    editManifestRow(art.root, "math", "backdrops/market-square-landscape-day.webp", 0, "../outside.webp");
    const out = makeTempDir("subject-pack-out-");
    const check = runScript(["--check-sha256", "--from", art.root, "--to", out]);
    expect(check.status, `parent path exit 1: ${check.output}`).toBe(1);
    expect(check.output, "the failure names the unsafe path").toContain("../outside.webp");
    const copy = runScript(["--from", art.root, "--to", out]);
    expect(copy.status, `parent path copy exit 1: ${copy.output}`).toBe(1);
    expect([...snapshotTree(out).keys()], "an unsafe path copies nothing").toEqual([]);
  }, 60_000);

  it("adversarial: an absolute path in file exits 1", () => {
    assertScriptExists();
    const art = createTempArt();
    editManifestRow(art.root, "zhongwen", "items/teapot.png", 0, "/absolute/outside.png");
    const result = runCheck(art.root);
    expect(result.status, `absolute path exit 1: ${result.output}`).toBe(1);
    expect(result.output, "the failure names the absolute path").toContain("/absolute/outside.png");
  }, 60_000);

  it("adversarial: uppercase hex in sha256 exits 1 and names the file", () => {
    assertScriptExists();
    const art = createTempArt();
    const row = art.rows.find((item) => item.subject === "math" && item.file.endsWith("abacus-shield.png"));
    expect(row, "the math item row exists").toBeDefined();
    editManifestRow(art.root, "math", row!.file, 3, row!.sha256.toUpperCase());
    const result = runCheck(art.root);
    expect(result.status, `uppercase hex exit 1: ${result.output}`).toBe(1);
    expect(result.output, "the failure names the file").toContain(row!.file);
  }, 60_000);

  it("adversarial: a CRLF manifest passes the compare", () => {
    assertScriptExists();
    const art = createTempArt();
    const manifest = manifestPath(art.root, "math");
    const crlf = fs.readFileSync(manifest, "utf8").replace(/\n/g, "\r\n");
    fs.writeFileSync(manifest, crlf);
    const result = runCheck(art.root);
    expect(result.status, `CRLF manifest exit 0: ${result.output}`).toBe(0);
    expect(parseRowsCompared(result.output), `labeled row count in: ${result.output}`).toBe(4);
  }, 60_000);

  it("adversarial: trailing spaces in a manifest pass the compare", () => {
    assertScriptExists();
    const art = createTempArt();
    const manifest = manifestPath(art.root, "math");
    const text = fs.readFileSync(manifest, "utf8");
    const lines = text.split("\n");
    lines[0] = `${lines[0]}   `;
    const fields = (lines[1] ?? "").split("\t");
    fields[3] = `${fields[3]}  `;
    lines[1] = `${fields.join("\t")}   `;
    fs.writeFileSync(manifest, lines.join("\n"));
    const result = runCheck(art.root);
    expect(result.status, `trailing spaces exit 0: ${result.output}`).toBe(0);
    expect(parseRowsCompared(result.output), `labeled row count in: ${result.output}`).toBe(4);
  }, 60_000);

  it("adversarial: a missing --from value exits 1", () => {
    assertScriptExists();
    const result = runScript(["--check-sha256"]);
    expect(result.status, `missing --from exit 1: ${result.output}`).toBe(1);
  }, 60_000);

  it("case (e): a copy run writes the pack tree and a second run changes no file", () => {
    assertScriptExists();
    const art = createTempArt();
    const out = makeTempDir("subject-pack-out-");
    const first = runScript(["--from", art.root, "--to", out]);
    expect(first.status, `first copy exit 0: ${first.output}`).toBe(0);
    expect(parseRowsCompared(first.output), `labeled row count in: ${first.output}`).toBe(4);
    const snapshotFirst = snapshotTree(out);
    const expectedPaths = [
      "math/items/abacus-shield.png",
      "math/market-square-landscape-day.webp",
      "math/pack-manifest.json",
      "zhongwen/items/teapot.png",
      "zhongwen/pack-manifest.json",
      "zhongwen/shophouse-lane-portrait-day.webp",
    ];
    expect([...snapshotFirst.keys()].sort(), "the copy writes the wave files and both pack manifests").toEqual(
      expectedPaths,
    );
    for (const item of FIXTURE_ART) {
      const source = fs.readFileSync(path.join(art.root, item.subject, item.file)).toString("base64");
      const copiedPath =
        item.file.startsWith("backdrops/")
          ? `${item.subject}/${path.basename(item.file)}`
          : `${item.subject}/${item.file}`;
      expect(snapshotFirst.get(copiedPath)?.bytes, `copied bytes of ${item.file} equal the source`).toBe(source);
    }
    const second = runScript(["--from", art.root, "--to", out]);
    expect(second.status, `second copy exit 0: ${second.output}`).toBe(0);
    const snapshotSecond = snapshotTree(out);
    expect([...snapshotSecond.keys()].sort(), "the second run keeps the file list").toEqual(
      [...snapshotFirst.keys()].sort(),
    );
    for (const [file, snapshot] of snapshotFirst) {
      expect(snapshotSecond.get(file)?.bytes, `the second run keeps the bytes of ${file}`).toBe(snapshot.bytes);
      expect(snapshotSecond.get(file)?.mtimeMs, `the second run does not rewrite ${file}`).toBe(snapshot.mtimeMs);
    }
    for (const subject of ["math", "zhongwen"]) {
      const manifestText = fs.readFileSync(path.join(out, subject, "pack-manifest.json"), "utf8");
      const manifest = JSON.parse(manifestText) as {
        subject: string;
        files: { path: string; kind: string; source: string; spec: string; bytes: number }[];
      };
      expect(Object.keys(manifest).sort(), "pack manifest holds subject and files only").toEqual([
        "files",
        "subject",
      ]);
      expect(manifest.subject, "pack manifest subject id").toBe(subject);
      expect(manifest.files, "pack manifest is non-empty").toHaveLength(2);
      expect(
        manifest.files.map((entry) => entry.path),
        "pack manifest entries sort by path",
      ).toEqual([...manifest.files.map((entry) => entry.path)].sort());
      for (const entry of manifest.files) {
        expect(Object.keys(entry).sort(), "pack manifest entry keys").toEqual([
          "bytes",
          "kind",
          "path",
          "source",
          "spec",
        ]);
      }
      const expectedEntries = art.rows
        .filter((row) => row.subject === subject)
        .map((row) => ({
          path: row.file.startsWith("backdrops/")
            ? `/rpg/subjects/${subject}/${path.basename(row.file)}`
            : `/rpg/subjects/${subject}/${row.file}`,
          kind: row.file.startsWith("backdrops/") ? "backdrop" : "item",
          source: row.file,
          spec: row.pixels,
          bytes: row.bytes,
        }))
        .sort((a, b) => a.path.localeCompare(b.path));
      expect(
        [...manifest.files].sort((a, b) => a.path.localeCompare(b.path)),
        "pack manifest entries match the copied rows",
      ).toEqual(expectedEntries);
      const backdrop = manifest.files.find((entry) => entry.kind === "backdrop");
      const item = manifest.files.find((entry) => entry.kind === "item");
      expect(backdrop, `the ${subject} pack manifest names its backdrop`).toBeDefined();
      expect(item, `the ${subject} pack manifest names its item`).toBeDefined();
      const backdropSource = backdrop!.source;
      expect(backdrop!.path, "backdrop path").toBe(`/rpg/subjects/${subject}/${path.basename(backdropSource)}`);
      expect(backdrop!.source.startsWith("backdrops/"), "backdrop source is the handoff backdrops path").toBe(true);
      expect(item!.path, "item path").toBe(`/rpg/subjects/${subject}/items/${path.basename(item!.source)}`);
      expect(item!.source.startsWith("items/"), "item source is the handoff items path").toBe(true);
      const manifestHash = hashCheck(manifestText);
      expect(manifestHash.keys, "the pack manifest holds no hash key").toEqual([]);
      expect(manifestHash.has64Hex, "the pack manifest holds no 64-hex string").toBe(false);
    }
  }, 60_000);

  it("compares a non-copied character row and leaves it out of the pack tree", () => {
    assertScriptExists();
    const art = createTempArt({ includeCharacterRow: true });
    const out = makeTempDir("subject-pack-out-");
    const check = runScript(["--check-sha256", "--from", art.root, "--to", out]);
    expect(check.status, `check with character row exit 0: ${check.output}`).toBe(0);
    expect(parseRowsCompared(check.output), "the 5 rows include the character row").toBe(5);
    const copy = runScript(["--from", art.root, "--to", out]);
    expect(copy.status, `copy with character row exit 0: ${copy.output}`).toBe(0);
    const relative = [...snapshotTree(out).keys()].sort();
    expect(relative.some((name) => name.includes("characters/")), "no character file is copied").toBe(false);
    const mathManifest = JSON.parse(
      fs.readFileSync(path.join(out, "math/pack-manifest.json"), "utf8"),
    ) as { files: { source: string }[] };
    expect(mathManifest.files, "the pack manifest holds the two copied math art files only").toHaveLength(2);
    expect(
      mathManifest.files.some((entry) => entry.source.startsWith("characters/")),
      "the pack manifest holds no character entry",
    ).toBe(false);
  }, 60_000);
});
