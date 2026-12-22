/**
 * The real content overlap check: compares the English strings of the private
 * lesson file with the tracked files of the repository and reports only counts.
 *
 * It is a local test tool, not part of the package entry: it reads files with
 * `node:fs`, so the index never exports it. The report prints no lesson text.
 * A hit counts only for a string of at least 5 words and at least 32
 * characters, so common short words never fail the check.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** The minimum word count of a countable string. */
export const MIN_WORDS = 5;

/** The minimum character count of a countable string. */
export const MIN_CHARS = 32;

/**
 * The path tokens of files that the scan skips: build output, dependencies,
 * lockfiles, and other generated files.
 *
 * Every token is a path context, never a bare English word, so the filter
 * cannot hide a real hit (A7).
 */
export const EXCLUDED_PATH_TOKENS: readonly string[] = [
  "node_modules/",
  "dist/",
  "build/",
  "coverage/",
  ".next/",
  ".turbo/",
  ".git/",
  "pnpm-lock.yaml",
  "*.lock",
  "*.min.js",
  "*.map",
  "*.snap",
  // Binary media: a compressed file carries no readable lesson text.
  "*.png",
  "*.jpg",
  "*.jpeg",
  "*.webp",
  "*.gif",
  "*.ico",
  "*.glb",
  "*.woff",
  "*.woff2",
  "*.ttf",
  "*.otf",
  "*.mp4",
  "*.webm",
  "*.mp3",
  "*.wav",
  "*.pdf",
];

/**
 * True for a text that is long enough to be a real overlap signal.
 *
 * @param text The text to test.
 * @returns True when the trimmed text has at least 5 words and 32 characters.
 */
export function isCountable(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < MIN_CHARS) return false;
  return trimmed.split(/\s+/).filter(Boolean).length >= MIN_WORDS;
}

/**
 * The result of one overlap run: not run, or the labelled counts.
 */
export type OverlapReport =
  | { status: "not_run"; line: "real-content-overlap: not run (private lesson file absent)" }
  | {
      status: "ran";
      stringsChecked: number;
      trackedFilesScanned: number;
      hits: number;
      line: string;
    };

/** Collapses every whitespace run to one space. */
function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Collects every string value of a JSON tree, skipping the Thai and script keys. */
function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    out.push(value);
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return out;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (key === "th" || key === "zh" || key === "pinyin") continue;
      collectStrings(item, out);
    }
  }
  return out;
}

/** True when a tracked path is a generated file or a dependency file. */
function isExcluded(path: string): boolean {
  return EXCLUDED_PATH_TOKENS.some((token) => {
    if (token.startsWith("*.")) return path.endsWith(token.slice(1));
    if (token.endsWith("/")) {
      const dir = token.slice(0, -1);
      return path === dir || path.startsWith(token) || path.includes(`/${token}`);
    }
    return path === token || path.endsWith(`/${token}`);
  });
}

/** The root of the git worktree that holds `from`, or `from` itself. */
function gitRoot(from: string): string {
  try {
    return execFileSync("git", ["-C", from, "rev-parse", "--show-toplevel"], {
      encoding: "utf8",
    }).trim();
  } catch {
    return from;
  }
}

/** The first four words of a text, for the native prefilter. */
function firstWords(text: string): string {
  return text.split(/\s+/).slice(0, 4).join(" ");
}

/**
 * Runs the overlap check.
 *
 * Without a lesson path, or when the path names no file, it reports `not run`:
 * that is the CI state, and a CI pass is not a leak proof. With the file, it
 * reads the English strings, scans every tracked text file, and returns the
 * labelled counts.
 *
 * @param options The private lesson path and the repository root.
 * @returns The report with its count line.
 */
export function runOverlapCheck(options: {
  lessonPath?: string | null;
  repoRoot?: string;
} = {}): OverlapReport {
  const lessonPath = options.lessonPath ?? null;
  if (!lessonPath || !existsSync(lessonPath) || !statSync(lessonPath).isFile()) {
    return { status: "not_run", line: "real-content-overlap: not run (private lesson file absent)" };
  }
  const root = gitRoot(options.repoRoot ?? process.cwd());
  const lesson = JSON.parse(readFileSync(lessonPath, "utf8")) as unknown;
  const needles = [...new Set(collectStrings(lesson).map(normalize).filter(isCountable))];
  // Native byte search: a Buffer scan allocates no text, so a large repository
  // stays fast. A short prefix finds a line-wrapped string, and the full
  // normalized check then confirms it. A string wrapped inside its first four
  // words is not found.
  const prefixes = [
    ...new Set(needles.map((needle) => Buffer.from(firstWords(needle), "utf8"))),
  ];
  const shortest = needles.reduce(
    (min, needle) => Math.min(min, Buffer.byteLength(needle)),
    Number.MAX_SAFE_INTEGER,
  );
  const listed = execFileSync("git", ["-C", root, "ls-files", "-z"], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  const files = listed.split("\0").filter(Boolean);
  let trackedFilesScanned = 0;
  let hits = 0;
  for (const path of files) {
    if (isExcluded(path)) continue;
    let bytes: Buffer;
    try {
      bytes = readFileSync(join(root, path));
    } catch {
      continue;
    }
    // A binary file holds a NUL byte; it can carry no readable lesson text.
    if (bytes.includes(0) || bytes.length < shortest) continue;
    trackedFilesScanned += 1;
    if (!prefixes.some((prefix) => bytes.includes(prefix))) continue;
    const text = normalize(bytes.toString("utf8"));
    if (needles.some((needle) => text.includes(needle))) hits += 1;
  }
  return {
    status: "ran",
    stringsChecked: needles.length,
    trackedFilesScanned,
    hits,
    line: `strings checked: ${needles.length}, tracked files scanned: ${trackedFilesScanned}, hits: ${hits}`,
  };
}
