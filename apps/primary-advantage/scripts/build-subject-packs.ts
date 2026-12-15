/**
 * Builds the subject pack art tree (Task 3.13, D-13).
 *
 * Owned path: this script writes `public/rpg/subjects/` and nothing else. That is the folder the Forge
 * sync leaves alone, because the shared manifest `public/rpg/skin.json` holds no `subjects/` key.
 * Forge never writes there.
 *
 * Input: `<from>/<subject>/manifest.tsv` for `math` and `zhongwen`. Before any copy, the script compares
 * the sha256 of every row of both manifests with the file on disk, also the rows it does not copy
 * (`characters/`, `covers/`). The script keeps no hash: it stores nothing and writes none.
 *
 * Usage: tsx scripts/build-subject-packs.ts --from <dir> [--to <dir>] [--check-sha256]
 * Exit code 0 means every row matched. Exit code 1 means a failure; each failure names the manifest
 * `file` value and a failed run copies nothing.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The subjects that hold a pack. */
const SUBJECTS = ["math", "zhongwen"] as const;

/** One parsed data row of a Forge manifest. */
type ManifestRow = {
  subject: string;
  file: string;
  pixels: string;
  sha256: string;
};

/** One entry of a pack manifest. */
type PackEntry = {
  path: string;
  kind: "backdrop" | "item";
  source: string;
  spec: string;
  bytes: number;
};

/** The parsed command line. */
type Options = { from: string; to: string; checkOnly: boolean };

/** The columns the manifest header must hold. */
const REQUIRED_COLUMNS = ["file", "bytes", "pixels", "sha256"] as const;

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_TO = path.resolve(SCRIPT_DIR, "../public/rpg/subjects");

/**
 * Expands a leading tilde to the home folder.
 * @param value The path argument.
 * @returns The expanded absolute path.
 */
function expandPath(value: string): string {
  const home = process.env.HOME ?? "";
  if (value === "~") return home;
  if (value.startsWith("~/")) return path.join(home, value.slice(2));
  return path.resolve(value);
}

/**
 * Parses the command line.
 * @param argv The arguments after the script name.
 * @returns The options, or null with an error line printed when the arguments are invalid.
 */
function parseArgs(argv: string[]): Options | null {
  let from: string | null = null;
  let to = DEFAULT_TO;
  let checkOnly = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? "";
    if (arg === "--check-sha256") {
      checkOnly = true;
    } else if (arg === "--from" || arg === "--to") {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--")) {
        console.error(`error: ${arg} needs a value`);
        return null;
      }
      index += 1;
      if (arg === "--from") from = expandPath(value);
      else to = expandPath(value);
    } else {
      console.error(`error: unknown argument ${arg}`);
      return null;
    }
  }
  if (from === null) {
    console.error("error: --from <dir> is required");
    return null;
  }
  return { from, to, checkOnly };
}

/**
 * Says whether a manifest path is unsafe: absolute, or holding a parent segment.
 * @param file The manifest file value.
 * @returns True when the path is unsafe.
 */
function isUnsafePath(file: string): boolean {
  if (file.length === 0 || path.isAbsolute(file) || file.startsWith("/") || file.startsWith("\\")) return true;
  return file.split(/[\\/]/).some((segment) => segment === "..");
}

/**
 * Parses one subject manifest into data rows.
 * @param from The art folder.
 * @param subject The subject id.
 * @param errors The failure lines, appended in place.
 * @returns The parsed rows.
 */
function readManifest(from: string, subject: string, errors: string[]): ManifestRow[] {
  const manifestFile = path.join(from, subject, "manifest.tsv");
  if (!fs.existsSync(manifestFile)) {
    errors.push(`${manifestFile}: manifest.tsv is missing`);
    return [];
  }
  const lines = fs
    .readFileSync(manifestFile, "utf8")
    .split("\n")
    .map((line) => line.replace(/\r$/, ""))
    .filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    errors.push(`${manifestFile}: manifest.tsv is empty`);
    return [];
  }
  const header = (lines[0] ?? "").split("\t").map((field) => field.trim());
  const columns = REQUIRED_COLUMNS.map((name) => header.indexOf(name));
  if (columns.some((column) => column < 0)) {
    errors.push(`${manifestFile}: header lacks one of ${REQUIRED_COLUMNS.join(", ")}`);
    return [];
  }
  const [fileColumn, , pixelsColumn, shaColumn] = columns as [number, number, number, number];
  if (lines.length === 1) {
    errors.push(`${manifestFile}: manifest.tsv holds a header and no data row`);
    return [];
  }
  const rows: ManifestRow[] = [];
  for (const line of lines.slice(1)) {
    const fields = line.split("\t").map((field) => field.trim());
    rows.push({
      subject,
      file: fields[fileColumn] ?? "",
      pixels: fields[pixelsColumn] ?? "",
      sha256: fields[shaColumn] ?? "",
    });
  }
  return rows;
}

/**
 * Compares the sha256 of every row with the file on disk.
 * @param from The art folder.
 * @param rows The manifest rows.
 * @param errors The failure lines, appended in place.
 */
function compareRows(from: string, rows: ManifestRow[], errors: string[]): void {
  for (const row of rows) {
    const label = `${row.subject}/${row.file}`;
    if (isUnsafePath(row.file)) {
      errors.push(`${label}: unsafe path in the manifest file column`);
      continue;
    }
    if (!/^[0-9a-f]{64}$/.test(row.sha256)) {
      errors.push(`${label}: sha256 column is not 64 lower-case hex characters`);
      continue;
    }
    const full = path.join(from, row.subject, row.file);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      errors.push(`${label}: file is missing`);
      continue;
    }
    const digest = createHash("sha256").update(fs.readFileSync(full)).digest("hex");
    if (digest !== row.sha256) errors.push(`${label}: sha256 differs from the manifest`);
  }
}

/**
 * Writes a file only when the target is missing or its bytes differ.
 * @param target The target path.
 * @param bytes The wanted bytes.
 */
function writeIfChanged(target: string, bytes: Buffer): void {
  if (fs.existsSync(target) && fs.readFileSync(target).equals(bytes)) return;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
}

/**
 * Copies the backdrop and item rows of one subject and writes its pack manifest.
 * @param options The parsed options.
 * @param subject The subject id.
 * @param rows The manifest rows of the subject.
 */
function copySubject(options: Options, subject: string, rows: ManifestRow[]): void {
  const entries: PackEntry[] = [];
  for (const row of rows) {
    const backdrop = /^backdrops\/([^/]+\.webp)$/.exec(row.file);
    const item = /^items\/([^/]+\.png)$/.exec(row.file);
    if (!backdrop && !item) continue;
    const name = (backdrop ?? item)?.[1] ?? "";
    const relative = backdrop ? name : `items/${name}`;
    const bytes = fs.readFileSync(path.join(options.from, subject, row.file));
    writeIfChanged(path.join(options.to, subject, relative), bytes);
    entries.push({
      path: `/rpg/subjects/${subject}/${relative}`,
      kind: backdrop ? "backdrop" : "item",
      source: row.file,
      spec: row.pixels,
      bytes: bytes.length,
    });
  }
  entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const manifest = `${JSON.stringify({ subject, files: entries }, null, 2)}\n`;
  writeIfChanged(path.join(options.to, subject, "pack-manifest.json"), Buffer.from(manifest, "utf8"));
}

/**
 * Runs the compare and, unless `--check-sha256` is set, the copy.
 * @returns The process exit code.
 */
function main(): number {
  const options = parseArgs(process.argv.slice(2));
  if (!options) return 1;
  const errors: string[] = [];
  const bySubject = new Map<string, ManifestRow[]>();
  for (const subject of SUBJECTS) {
    bySubject.set(subject, readManifest(options.from, subject, errors));
  }
  const allRows = [...bySubject.values()].flat();
  compareRows(options.from, allRows, errors);
  if (errors.length > 0) {
    for (const line of errors) console.error(`error: ${line}`);
    return 1;
  }
  console.log(`rows compared: ${allRows.length}`);
  if (options.checkOnly) return 0;
  for (const subject of SUBJECTS) copySubject(options, subject, bySubject.get(subject) ?? []);
  return 0;
}

process.exitCode = main();
