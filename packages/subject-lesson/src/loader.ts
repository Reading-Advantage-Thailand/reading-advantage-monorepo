/**
 * The private lesson loader.
 *
 * The loader reads one lesson JSON file from the content folder that the
 * caller gives it. It reads no environment variable: each app reads its own
 * environment names and passes `contentDir` and `mode` in.
 */
import { readFile, realpath } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { z } from "zod";

import { scienceEnvelope } from "./contract";
import { LessonError } from "./errors";

/** The id rule of the book and lesson folder names. */
const SAFE_ID = /^[a-z0-9-]+$/;

/** The Thai marker form: a `th` string that starts with `[TH:` and ends with `]`. */
const THAI_MARKER = /^\[TH:.*\]$/s;

/** The input of {@link loadLesson}. */
export type LoadLessonInput<S extends z.ZodTypeAny = typeof scienceEnvelope> = {
  /** The content folder: `<contentDir>/<book>/<lesson>.json`. */
  contentDir: string;
  /** `"demo"` lets markers through; any other value behaves as `"release"`. */
  mode: string;
  /** The book folder name, for example `p3-b1`. */
  book: string;
  /** The lesson file name without the extension, for example `s01`. */
  lesson: string;
  /** The shape schema; the Science envelope by default. */
  schema?: S;
};

/** Throws `invalid_path` when one id is unsafe. The message does not echo the value. */
function checkId(name: string, value: string): void {
  if (!SAFE_ID.test(value)) {
    throw new LessonError("invalid_path", `The ${name} id is not safe.`);
  }
}

/** True when `child` is `parent` itself or sits under it. */
function isInside(parent: string, child: string): boolean {
  return child === parent || child.startsWith(parent + sep);
}

/** True when one string value of the lesson is a Thai marker. */
function hasMarker(value: unknown): boolean {
  if (typeof value === "string") {
    return THAI_MARKER.test(value);
  }
  if (Array.isArray(value)) {
    return value.some(hasMarker);
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).some(hasMarker);
  }
  return false;
}

/** Formats one issue path as `steps[0].visual`; an empty path is `root`. */
function formatPath(path: ReadonlyArray<string | number>): string {
  const text = path.reduce<string>((acc, part) => {
    if (typeof part === "number") {
      return `${acc}[${part}]`;
    }
    return acc === "" ? part : `${acc}.${part}`;
  }, "");
  return text === "" ? "root" : text;
}

/**
 * Loads and validates one private lesson.
 *
 * The ids are checked before any file access. The real path of the file must
 * stay inside the real path of the content folder. A lesson that holds Thai
 * markers gives `not_ready` in every mode except the exact value `"demo"`.
 *
 * @param input The content folder, the mode, the ids and an optional schema.
 * @returns The parsed lesson of the schema.
 * @throws {LessonError} With one code of {@link LessonErrorCode}.
 */
export async function loadLesson<S extends z.ZodTypeAny = typeof scienceEnvelope>(
  input: LoadLessonInput<S>,
): Promise<z.infer<S>> {
  const { contentDir, mode, book, lesson, schema = scienceEnvelope } = input;
  const where = `${book}/${lesson}`;

  checkId("book", book);
  checkId("lesson", lesson);

  const root = resolve(contentDir);
  const target = resolve(join(root, book, `${lesson}.json`));
  if (!isInside(root, target)) {
    throw new LessonError("invalid_path", `The lesson path leaves the content folder: ${where}.`);
  }

  let realRoot: string;
  try {
    realRoot = await realpath(root);
  } catch {
    throw new LessonError("missing_source", `The content folder is not readable: ${where}.`);
  }

  let realTarget: string;
  try {
    realTarget = await realpath(target);
  } catch {
    throw new LessonError("missing_source", `The lesson source is absent: ${where}.`);
  }
  if (!isInside(realRoot, realTarget)) {
    throw new LessonError("invalid_path", `The lesson path leaves the content folder: ${where}.`);
  }

  let body: string;
  try {
    body = await readFile(realTarget, "utf8");
  } catch {
    throw new LessonError("missing_source", `The lesson source is not readable: ${where}.`);
  }

  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw new LessonError("invalid_json", `The lesson file holds no JSON: ${where}.`);
  }

  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${formatPath(issue.path)} (${issue.code})`)
      .join(", ");
    throw new LessonError("contract_error", `The lesson breaks the contract: ${where}: ${issues}.`);
  }

  if (mode !== "demo" && hasMarker(result.data)) {
    throw new LessonError(
      "not_ready",
      `The lesson is not ready: the Thai text is not present: ${where}.`,
    );
  }

  return result.data;
}
