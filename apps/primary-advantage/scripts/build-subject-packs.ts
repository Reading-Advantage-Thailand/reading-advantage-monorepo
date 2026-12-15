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
  if (symlinkBelow(from, manifestFile) !== null) {
    errors.push(`${manifestFile}: the manifest path holds a symbolic link`);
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
 * Finds the first symbolic link on the path from a root down to a target. Only existing path
 * parts are checked; a missing part ends the walk.
 * @param root The root folder, which may itself be reached through a link.
 * @param target A path under the root.
 * @returns The first link found, or null.
 */
function symlinkBelow(root: string, target: string): string | null {
  let current = root;
  for (const segment of path.relative(root, target).split(path.sep)) {
    current = path.join(current, segment);
    let stat: fs.Stats;
    try {
      stat = fs.lstatSync(current);
    } catch {
      return null;
    }
    if (stat.isSymbolicLink()) return current;
  }
  return null;
}

/**
 * Says whether the real path of a target sits under the real path of a root.
 * @param root The root folder.
 * @param target An existing path.
 * @returns True when the target stays inside the root.
 */
function isInsideRoot(root: string, target: string): boolean {
  const realRoot = fs.realpathSync(root);
  const realTarget = fs.realpathSync(target);
  return realTarget.startsWith(realRoot + path.sep);
}

/**
 * Compares the sha256 of every row with the file on disk. A link on the source path fails the row,
 * and so does a real path outside the art folder. The bytes that match are kept, so the copy writes
 * the bytes that the compare hashed and never reads the file a second time.
 * @param from The art folder.
 * @param rows The manifest rows.
 * @param errors The failure lines, appended in place.
 * @returns The verified bytes, keyed by `<subject>/<file>`.
 */
function compareRows(from: string, rows: ManifestRow[], errors: string[]): Map<string, Buffer> {
  const verified = new Map<string, Buffer>();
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
    if (symlinkBelow(from, full) !== null) {
      errors.push(`${label}: the source path holds a symbolic link`);
      continue;
    }
    if (!fs.existsSync(full) || !fs.lstatSync(full).isFile()) {
      errors.push(`${label}: file is missing`);
      continue;
    }
    if (!isInsideRoot(from, full)) {
      errors.push(`${label}: the source file resolves outside the art folder`);
      continue;
    }
    const bytes = fs.readFileSync(full);
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (digest !== row.sha256) errors.push(`${label}: sha256 differs from the manifest`);
    else verified.set(label, bytes);
  }
  return verified;
}

/** One planned write: the target path and the bytes. */
type PlannedWrite = { target: string; bytes: Buffer };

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
 * Plans the writes of one subject: the backdrop and item rows and the pack manifest. The bytes come
 * from the compare, not from a second read of the source.
 * @param options The parsed options.
 * @param subject The subject id.
 * @param rows The manifest rows of the subject.
 * @param verified The bytes that matched their sha256, keyed by `<subject>/<file>`.
 * @returns The writes, in order.
 */
function planSubject(options: Options, subject: string, rows: ManifestRow[], verified: Map<string, Buffer>): PlannedWrite[] {
  const writes: PlannedWrite[] = [];
  const entries: PackEntry[] = [];
  for (const row of rows) {
    const backdrop = /^backdrops\/([^/]+\.webp)$/.exec(row.file);
    const item = /^items\/([^/]+\.png)$/.exec(row.file);
    if (!backdrop && !item) continue;
    const name = (backdrop ?? item)?.[1] ?? "";
    const relative = backdrop ? name : `items/${name}`;
    const bytes = verified.get(`${subject}/${row.file}`);
    if (!bytes) throw new Error(`${subject}/${row.file}: verified bytes are missing`);
    writes.push({ target: path.join(options.to, subject, relative), bytes });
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
  writes.push({ target: path.join(options.to, subject, "pack-manifest.json"), bytes: Buffer.from(manifest, "utf8") });
  return writes;
}

/**
 * Finds the writes whose target path runs through a symbolic link under the destination folder.
 * @param to The destination folder.
 * @param writes The planned writes.
 * @returns One failure line for each target that runs through a link.
 */
function destinationLinkErrors(to: string, writes: PlannedWrite[]): string[] {
  const errors: string[] = [];
  for (const write of writes) {
    const link = symlinkBelow(to, write.target);
    if (link !== null) errors.push(`${path.relative(to, write.target)}: the destination path holds a symbolic link (${path.relative(to, link)})`);
  }
  return errors;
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
  const verified = compareRows(options.from, allRows, errors);
  if (errors.length > 0) {
    for (const line of errors) console.error(`error: ${line}`);
    return 1;
  }
  console.log(`rows compared: ${allRows.length}`);
  if (options.checkOnly) return 0;
  const writes = SUBJECTS.flatMap((subject) => planSubject(options, subject, bySubject.get(subject) ?? [], verified));
  const linkErrors = destinationLinkErrors(options.to, writes);
  if (linkErrors.length > 0) {
    for (const line of linkErrors) console.error(`error: ${line}`);
    return 1;
  }
  for (const write of writes) writeIfChanged(write.target, write.bytes);
  return 0;
}

process.exitCode = main();
