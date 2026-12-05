// @vitest-environment node

import { readdir, readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseSync } from "oxc-parser";
import { describe, expect, it } from "vitest";

const sourceRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(path);
    return [path];
  }));
  return nested.flat().filter((path) => [".ts", ".tsx"].includes(extname(path)));
}

/** The ESTree node shape that `oxc-parser` returns. Only the fields that the checks read are named. */
type AstNode = { type: string; start: number; end: number; [key: string]: unknown };

/** Parses one source file. A syntax error fails loudly: the parser returns an empty program for it. */
function parseSource(path: string, text: string): { body: AstNode[] } {
  const result = parseSync(path, text, { lang: extname(path) === ".tsx" ? "tsx" : "ts", sourceType: "module" });
  if (result.errors.length > 0) throw new Error(`syntax error in ${path}: ${result.errors[0]?.message ?? "unknown"}`);
  return { body: (result.program as unknown as { body: AstNode[] }).body };
}

const DOCUMENTABLE = new Set(["FunctionDeclaration", "TSDeclareFunction", "ClassDeclaration", "TSInterfaceDeclaration", "TSTypeAliasDeclaration"]);

/** Reads the exported declaration that a top-level statement holds, or undefined. */
function exportedDeclaration(statement: AstNode): AstNode | undefined {
  if (statement.type !== "ExportNamedDeclaration" && statement.type !== "ExportDefaultDeclaration") return undefined;
  const declaration = statement.declaration as AstNode | null;
  return declaration && DOCUMENTABLE.has(declaration.type) ? declaration : undefined;
}

/**
 * Tells whether a JSDoc block attaches to a statement, as the TypeScript 5.9 parser decides it. The trivia between
 * the previous statement and the statement holds the comments. A comment counts only after a line break that stands
 * in plain whitespace: a line break inside a block comment does not count, so a block comment that starts on the line
 * of the previous statement hides every comment that follows it up to the next plain line break. The first statement
 * has no previous line, so every comment before it counts. A JSDoc block starts with two asterisks and is not `/**\/`.
 */
function hasLeadingJsDoc(text: string, previousEnd: number, statementStart: number): boolean {
  let collecting = previousEnd === 0;
  let position = previousEnd;
  while (position < statementStart) {
    const char = text[position];
    if (char === "\n" || char === "\r" || char === "\u2028" || char === "\u2029") {
      if (char === "\r" && text[position + 1] === "\n") position += 1;
      collecting = true;
      position += 1;
    } else if (char === "/" && text[position + 1] === "/") {
      while (position < statementStart && !"\n\r\u2028\u2029".includes(text[position]!)) position += 1;
    } else if (char === "/" && text[position + 1] === "*") {
      const end = text.indexOf("*/", position + 2);
      const stop = end === -1 ? statementStart : end + 2;
      if (collecting && text[position + 2] === "*" && text[position + 3] !== "/") return true;
      position = stop;
    } else {
      position += 1;
    }
  }
  return false;
}

describe("activity React package boundaries", () => {
  it("keeps recursive production imports framework, server, database, and provider neutral", async () => {
    const forbidden = /(?:^next(?:\/|$)|vinext|drizzle|prisma|firebase|youtube|@ai-sdk|@vercel\/ai|packages\/(?:db|auth|domain|api))/i;
    for (const path of await sourceFiles(sourceRoot)) {
      const { body } = parseSource(path, await readFile(path, "utf8"));
      const imports = body
        .filter((statement) => statement.type === "ImportDeclaration")
        .map((declaration) => (declaration.source as { value: unknown }).value)
        .filter((value): value is string => typeof value === "string");
      expect(imports.filter((specifier) => forbidden.test(specifier)), path).toEqual([]);
    }
  });

  it("documents every exported declaration at the package boundary", async () => {
    const undocumented: string[] = [];
    for (const path of await sourceFiles(sourceRoot)) {
      const text = await readFile(path, "utf8");
      const { body } = parseSource(path, text);
      let previousEnd = 0;
      for (const statement of body) {
        if (exportedDeclaration(statement) && !hasLeadingJsDoc(text, previousEnd, statement.start)) {
          undocumented.push(`${path}:${text.slice(0, statement.start).split("\n").length}`);
        }
        previousEnd = statement.end;
      }
    }
    expect(undocumented).toEqual([]);
  });

  it("cold-imports every built public entry point", async () => {
    const distRoot = join(sourceRoot, "..", "dist");
    for (const file of ["index.js", "controllers.js", "testing.js"]) {
      await expect(import(`${pathToFileURL(join(distRoot, file)).href}?cold=${file}`)).resolves.toBeDefined();
    }
  });
});
