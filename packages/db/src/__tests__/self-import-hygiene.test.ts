// Self-import hygiene for the db package.
// Real CI runs the db type check in a fresh checkout. The dist folder does not
// exist there yet. The package exports resolve to dist. A db source file must
// not import this package by its package name. It must use a relative path.
// This guard scans every db source file, tests included. It flags import,
// export-from, dynamic import, and require specifiers for this package and
// for its subpaths. Mentions in comments, templates, regex literals, and
// ordinary strings do not count. The scanner strips those mentions first.
// Targeted Red command:
// pnpm --filter @reading-advantage/db exec vitest run src/__tests__/self-import-hygiene.test.ts

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = resolve(HERE, "../..");
const SRC_ROOT = join(PACKAGE_ROOT, "src");
const SPECIFIER = "@reading-advantage/db";
const SINGLE_QUOTE = "'";
const DOUBLE_QUOTE = "\"";
const BACKTICK = String.fromCharCode(96);
const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts"];

/** Returns true when the character code is a letter, digit, underscore, or dollar sign. */
function isIdentCode(code: number): boolean {
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 95 ||
    code === 36
  );
}

/** Returns true when the character code is a digit. */
function isDigitCode(code: number): boolean {
  return code >= 48 && code <= 57;
}

/** Returns true when the character code is space, tab, newline, or carriage return. */
function isSpaceCode(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

/** Returns the identifier word that ends just before the given index in the output. */
function wordBefore(out: string[], index: number): string {
  let end = index - 1;
  while (end >= 0 && isSpaceCode((out[end] ?? "").charCodeAt(0))) end -= 1;
  const stop = end;
  while (end >= 0 && isIdentCode((out[end] ?? "").charCodeAt(0))) end -= 1;
  return out.slice(end + 1, stop + 1).join("");
}

/** Returns true when a string at the index is an import or require specifier. */
function isImportSpecifierContext(out: string[], index: number): boolean {
  let at = index - 1;
  while (at >= 0 && isSpaceCode((out[at] ?? "").charCodeAt(0))) at -= 1;
  if (at < 0) return false;
  const before = out[at] ?? "";
  if (isIdentCode(before.charCodeAt(0))) {
    const word = wordBefore(out, index);
    return word === "from" || word === "import";
  }
  if (before === "(") {
    const word = wordBefore(out, at);
    return word === "import" || word === "require";
  }
  return false;
}

/** Returns true when a slash can start a regex literal after the last token. */
function regexAllowed(lastKind: string, lastWord: string, lastChar: string): boolean {
  if (lastKind === "") return true;
  if (lastKind === "word") {
    const keywords = [
      "return",
      "throw",
      "case",
      "delete",
      "typeof",
      "void",
      "in",
      "of",
      "instanceof",
      "new",
      "yield",
      "await",
      "else",
      "do",
    ];
    return keywords.includes(lastWord);
  }
  if (lastKind !== "char") return false;
  const openers = [
    "(",
    ",",
    "=",
    ":",
    "[",
    "!",
    "&",
    "|",
    "?",
    ";",
    "{",
    "+",
    "-",
    "*",
    "%",
    "<",
    ">",
    "^",
    "~",
  ];
  return openers.includes(lastChar);
}

/** Frame state for the stripper stack. */
interface ScanFrame {
  template: boolean;
  interpolation: boolean;
  braces: number;
}

/** Returns source with comments, templates, regexes, and ordinary strings blanked. */
function stripNonCode(source: string): string {
  const out = source.split("");
  const blankUntil = (from: number, toExclusive: number): void => {
    const end = Math.min(toExclusive, out.length);
    for (let at = from; at < end; at += 1) {
      if (out[at] !== "\n") out[at] = " ";
    }
  };
  const stack: ScanFrame[] = [{ template: false, interpolation: false, braces: 0 }];
  let lastKind = "";
  let lastWord = "";
  let lastChar = "";
  let currentWord = "";
  const markValue = (quote: string): void => {
    lastKind = "value";
    lastWord = "";
    lastChar = quote;
    currentWord = "";
  };
  let index = 0;
  while (index < source.length) {
    const frame = stack[stack.length - 1] ?? {
      template: false,
      interpolation: false,
      braces: 0,
    };
    const ch = source[index] ?? "";
    const next = index + 1 < source.length ? (source[index + 1] ?? "") : "";
    if (frame.template) {
      if (ch === "\\") {
        blankUntil(index, index + 2);
        index += 2;
        continue;
      }
      if (ch === BACKTICK) {
        blankUntil(index, index + 1);
        stack.pop();
        markValue(BACKTICK);
        index += 1;
        continue;
      }
      if (ch === "$" && next === "{") {
        blankUntil(index, index + 2);
        stack.push({ template: false, interpolation: true, braces: 0 });
        index += 2;
        continue;
      }
      blankUntil(index, index + 1);
      index += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      let end = index;
      while (end < source.length && source[end] !== "\n") end += 1;
      blankUntil(index, end);
      index = end;
      continue;
    }
    if (ch === "/" && next === "*") {
      let end = index + 2;
      while (
        end + 1 < source.length &&
        !(source[end] === "*" && source[end + 1] === "/")
      ) {
        end += 1;
      }
      const stop = Math.min(end + 2, source.length);
      blankUntil(index, stop);
      index = stop;
      continue;
    }
    if (ch === SINGLE_QUOTE || ch === DOUBLE_QUOTE) {
      const keep = isImportSpecifierContext(out, index);
      let end = index + 1;
      while (end < source.length) {
        const inside = source[end] ?? "";
        if (inside === "\\") {
          end += 2;
          continue;
        }
        if (inside === ch) {
          end += 1;
          break;
        }
        if (inside === "\n") break;
        end += 1;
      }
      if (!keep) blankUntil(index, end);
      markValue(ch);
      index = end;
      continue;
    }
    if (ch === BACKTICK) {
      blankUntil(index, index + 1);
      stack.push({ template: true, interpolation: false, braces: 0 });
      index += 1;
      continue;
    }
    if (ch === "/" && regexAllowed(lastKind, lastWord, lastChar)) {
      let end = index + 1;
      let inClass = false;
      let closed = false;
      while (end < source.length) {
        const inside = source[end] ?? "";
        if (inside === "\\") {
          end += 2;
          continue;
        }
        if (inside === "\n") break;
        if (inside === "[") inClass = true;
        else if (inside === "]") inClass = false;
        else if (inside === "/" && !inClass) {
          closed = true;
          end += 1;
          break;
        }
        end += 1;
      }
      if (closed) {
        while (end < source.length && isIdentCode((source[end] ?? "").charCodeAt(0))) {
          end += 1;
        }
      }
      blankUntil(index, end);
      markValue("/");
      index = end;
      continue;
    }
    if (frame.interpolation && ch === "{") frame.braces += 1;
    if (frame.interpolation && ch === "}") {
      if (frame.braces === 0) {
        blankUntil(index, index + 1);
        stack.pop();
        index += 1;
        continue;
      }
      frame.braces -= 1;
    }
    const code = ch.charCodeAt(0);
    if (isSpaceCode(code)) {
      currentWord = "";
      index += 1;
      continue;
    }
    if (isIdentCode(code) && !isDigitCode(code)) {
      currentWord += ch;
      lastKind = "word";
      lastWord = currentWord;
      lastChar = ch;
    } else if (isDigitCode(code)) {
      currentWord = "";
      lastKind = "value";
      lastWord = "";
      lastChar = ch;
    } else {
      currentWord = "";
      lastKind = "char";
      lastWord = "";
      lastChar = ch;
    }
    index += 1;
  }
  return out.join("");
}

/** One self-import hit in stripped source. */
interface SelfImportHit {
  line: number;
  specifier: string;
}

/** Returns the one-based line number for an index in the text. */
function lineAt(text: string, index: number): number {
  let line = 1;
  for (let at = 0; at < index; at += 1) {
    if (text[at] === "\n") line += 1;
  }
  return line;
}

/** Returns every import-context use of the package specifier in the source. */
function findSelfImports(source: string): SelfImportHit[] {
  const stripped = stripNonCode(source);
  const hits: SelfImportHit[] = [];
  let from = 0;
  for (;;) {
    const at = stripped.indexOf(SPECIFIER, from);
    if (at < 0) break;
    const afterIndex = at + SPECIFIER.length;
    const before = at > 0 ? (stripped[at - 1] ?? "") : "";
    const after =
      afterIndex < stripped.length ? (stripped[afterIndex] ?? "") : "";
    const beforeOk = before === SINGLE_QUOTE || before === DOUBLE_QUOTE;
    const afterOk =
      after === SINGLE_QUOTE || after === DOUBLE_QUOTE || after === "/";
    if (beforeOk && afterOk) {
      const closeAt = stripped.indexOf(before, afterIndex);
      const specifier = closeAt >= 0 ? stripped.slice(at, closeAt) : SPECIFIER;
      hits.push({ line: lineAt(stripped, at), specifier });
    }
    from = afterIndex;
  }
  return hits;
}

/** Returns every source file under the root, skipping dist and node_modules. */
function listSourceFiles(root: string): string[] {
  const found: string[] = [];
  const pending: string[] = [root];
  while (pending.length > 0) {
    const dir = pending.pop() ?? "";
    if (!dir) continue;
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    );
    const subdirs: string[] = [];
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "dist" && entry.name !== "node_modules") {
          subdirs.push(full);
        }
      } else if (SOURCE_EXTENSIONS.some((ext) => entry.name.endsWith(ext))) {
        found.push(full);
      }
    }
    for (let at = subdirs.length - 1; at >= 0; at -= 1) {
      pending.push(subdirs[at] ?? "");
    }
  }
  return found.sort();
}

describe("self-import-hygiene — db sources do not import the db package by name", () => {
  it("no db source uses import, export-from, dynamic import, or require of this package (Red — sales test does)", () => {
    const files = listSourceFiles(SRC_ROOT);
    expect(
      files.length,
      "the scan must cover db source files; an empty scan is not a pass",
    ).toBeGreaterThan(0);
    expect(
      files.some((file) => file.endsWith("self-import-hygiene.test.ts")),
      "the scan must include this test file and the other db test files",
    ).toBe(true);
    const hits: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const hit of findSelfImports(source)) {
        hits.push(
          relative(PACKAGE_ROOT, file) + ":" + hit.line + ": " + hit.specifier,
        );
      }
    }
    expect(
      hits,
      "db sources must use relative paths inside this package. " +
        "The package exports resolve to dist, and dist is absent in a fresh checkout. " +
        "Offenders:\n" +
        hits.join("\n"),
    ).toEqual([]);
  });

  it("scanner flags fixture self-imports (negative control)", () => {
    const cases: Array<{ source: string; specifier: string; line: number }> = [
      {
        source: 'import { x } from "@reading-advantage/db";',
        specifier: SPECIFIER,
        line: 1,
      },
      {
        source: "import { x } from '@reading-advantage/db';",
        specifier: SPECIFIER,
        line: 1,
      },
      {
        source: 'export { x } from "@reading-advantage/db/schema";',
        specifier: SPECIFIER + "/schema",
        line: 1,
      },
      {
        source: 'const load = () => import("@reading-advantage/db/client");',
        specifier: SPECIFIER + "/client",
        line: 1,
      },
      {
        source: 'const load = () => require("@reading-advantage/db");',
        specifier: SPECIFIER,
        line: 1,
      },
      {
        source: 'import "@reading-advantage/db";',
        specifier: SPECIFIER,
        line: 1,
      },
      {
        source: 'import {\n  x,\n} from\n  "@reading-advantage/db";',
        specifier: SPECIFIER,
        line: 4,
      },
    ];
    for (const testCase of cases) {
      const hits = findSelfImports(testCase.source);
      expect(
        hits.map((hit) => hit.specifier),
        "fixture must flag the self-import: " + testCase.source,
      ).toEqual([testCase.specifier]);
      expect(
        hits[0]?.line,
        "fixture must report the import line: " + testCase.source,
      ).toBe(testCase.line);
    }
  });

  it("scanner allows comments, templates, and ordinary string mentions (negative control)", () => {
    const clean: string[] = [
      'throw new Error("must not import from \\"@reading-advantage/db\\" by name");',
      BACKTICK +
        '${consumer} must not import PORTFOLIO_PROJECTS from "@reading-advantage/db" (root barrel).' +
        BACKTICK,
      '// import { x } from "@reading-advantage/db";\nconst y = 1;',
      '/* export { x } from "@reading-advantage/db/schema"; */\nconst z = 1;',
      'const pkg = "@reading-advantage/db";',
      'const list = ["@reading-advantage/db/schema"];',
      'import { x } from "@reading-advantage/db2";',
      'import { y } from "@reading-advantage/domain";',
      'const from = "@reading-advantage/db";',
    ];
    for (const source of clean) {
      expect(
        findSelfImports(source),
        "mention fixture must not count as a self-import: " + source,
      ).toEqual([]);
    }
  });
});
