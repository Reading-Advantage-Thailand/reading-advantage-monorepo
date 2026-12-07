// @vitest-environment node
// The programSchema of packages/types keeps the storytime value (spec FR-3, plan task 2.2).
// The test reads the source of the schema, so it needs no build of the package.
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as oxc from "./helpers/oxc-ast";
import { describe, expect, it } from "vitest";

const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(app, "../..");

/**
 * Reads the program names of the programSchema of packages/types.
 * @returns The program names of the enum.
 */
function programNames(): string[] {
  const path = resolve(root, "packages/types/src/index.ts");
  expect(existsSync(path), `Missing program schema source: ${relative(root, path)}`).toBe(true);
  const text = readFileSync(path, "utf8");
  const source = oxc.parseSource(path, text);
  const names: string[] = [];
  const visit = (node: oxc.AstNode): void => {
    const declaration = oxc.variableDeclaration(node);
    const call = declaration?.init ? oxc.callParts(declaration.init) : null;
    const elements = call?.args.length === 1 ? oxc.arrayElements(call.args[0]) : null;
    if (declaration && oxc.textOf(declaration.id, text) === "programSchema" && elements) {
      for (const element of elements) {
        if (oxc.isStringLiteral(element)) names.push(oxc.stringValue(element));
      }
    }
    oxc.forEachChild(node, visit);
  };
  visit(source);
  return names;
}

describe("the shared program schema keeps storytime", () => {
  it("lists the program names of the enum", () => {
    const names = programNames();
    expect(names.length, "The programSchema of packages/types holds no program name").toBeGreaterThan(
      0,
    );
    expect(names).toContain("storytime");
  });
});
