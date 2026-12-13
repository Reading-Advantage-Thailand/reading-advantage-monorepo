/**
 * Source-reading helpers of the lazy bundle tests. The folder is outside the Jest default
 * `testMatch`, so Jest does not collect these files. A test imports them by the `@/` alias.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Absolute path of `apps/reading-advantage`. */
export const APP_ROOT = resolve(__dirname, "../..");

/** One import or re-export found in a source file. */
export interface ImportMatch {
  specifier: string;
  kind: "value" | "dynamic";
}

/** One import of a source file with its resolved target. */
export interface Edge extends ImportMatch {
  /** Absolute path of the file that holds the import. */
  from: string;
  /** Absolute path of the target file, or null for a package or an unresolved specifier. */
  to: string | null;
}

const STRING_OR_COMMENT =
  /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const STATIC_IMPORT =
  /\b(?:import|export)\s+(type\s+)?([^'";]*?)\s*\bfrom\s*(["'])([^"']+)\3|\bimport\s*(["'])([^"']+)\5/g;
const DYNAMIC_IMPORT = /\bimport\s*\(\s*(["'])([^"']+)\1\s*\)/g;
const ONLY_TYPE_SPECIFIERS = /^\{\s*(?:type\s+\w+(?:\s+as\s+\w+)?\s*,?\s*)+\}$/;
const EXTENSIONS = ["", ".ts", ".tsx", ".js", ".jsx"];

/**
 * Reads a source file as text.
 * @param file Absolute path, or a path relative to the app folder.
 * @returns The file text.
 */
export function readSource(file: string): string {
  return readFileSync(resolve(APP_ROOT, file), "utf8");
}

/**
 * Removes line comments and block comments. String and template literals stay as they are,
 * so a `//` inside a string does not cut the line.
 * @param source Source text.
 * @returns The text without comments.
 */
export function stripComments(source: string): string {
  return source.replace(STRING_OR_COMMENT, (_all, text?: string) => text ?? "");
}

/**
 * Finds the imports of a source text. A type-only import is skipped: `import type`,
 * `export type`, and a named list of only `type` specifiers.
 * @param source Source text. Comments are stripped first.
 * @returns Static imports, re-exports, and side-effect imports as `value`; `import("...")` as `dynamic`.
 */
export function matchImports(source: string): ImportMatch[] {
  const text = stripComments(source);
  const found: ImportMatch[] = [];
  for (const m of text.matchAll(STATIC_IMPORT)) {
    if (m[6]) found.push({ specifier: m[6], kind: "value" });
    else if (!m[1] && !ONLY_TYPE_SPECIFIERS.test(m[2].trim())) found.push({ specifier: m[4], kind: "value" });
  }
  for (const m of text.matchAll(DYNAMIC_IMPORT)) found.push({ specifier: m[2], kind: "dynamic" });
  return found;
}

/**
 * Resolves a relative or `@/` specifier to a file.
 * @param fromFile Absolute path of the file that holds the import.
 * @param specifier Import specifier.
 * @returns The absolute path of the target (`.ts`, `.tsx`, `.js`, `.jsx`, or `/index` form), or null for a package or a missing file.
 */
export function resolveSpecifier(fromFile: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = join(APP_ROOT, specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(fromFile), specifier);
  else return null;
  const candidates = [
    ...EXTENSIONS.map((e) => base + e),
    ...EXTENSIONS.slice(1).map((e) => join(base, `index${e}`)),
  ];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

/**
 * Lists every import of a file with its resolved target.
 * @param file Absolute path of the source file.
 * @returns One edge for each import, in the order of the file (static first, then dynamic).
 */
export function listEdges(file: string): Edge[] {
  return matchImports(readSource(file)).map((m) => ({
    ...m,
    from: file,
    to: resolveSpecifier(file, m.specifier),
  }));
}

/**
 * Lists the value edges of a file: static imports and re-exports that reach a file of the app.
 * @param file Absolute path of the source file.
 * @returns Absolute paths of the targets. Type-only imports, dynamic imports, and packages are left out.
 */
export function listValueEdges(file: string): string[] {
  return listEdges(file).flatMap((e) => (e.kind === "value" && e.to ? [e.to] : []));
}
