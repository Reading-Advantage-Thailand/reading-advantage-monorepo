/**
 * A syntax-tree adapter for the TypeScript-aware scripts and guard tests of this app. It is backed by `oxc-parser` and keeps the
 * names of the compiler API that those files used (`createSourceFile`, `forEachChild`, `isIdentifier`, ...), so a call site keeps its
 * shape. The nodes are ESTree nodes with `start` and `end` offsets. The adapter covers only the members that the two files call.
 */
import { parseSync } from "oxc-parser";

/** One ESTree node. `parent` is set by `forEachChild` before it visits the child. */
export interface Node {
  type: string;
  start: number;
  end: number;
  parent?: Node | null;
  [key: string]: unknown;
}

/** A parsed file: the program node, its statements, and the source text. */
export interface SourceFile extends Node {
  text: string;
  statements: Node[];
}

/** A property key of an object literal. */
export type PropertyName = Node;
/** An object literal node. */
export interface ObjectLiteralExpression extends Node {
  properties: Node[];
}
/** A `key: value` property node. */
export interface PropertyAssignment extends Node {
  key: PropertyName;
  value: Node;
}

/** The language targets of the compiler API. The parser needs only the script kind. */
export const ScriptTarget = { Latest: 99 } as const;
/** The script kinds of the compiler API. */
export const ScriptKind = { TS: 3, TSX: 4 } as const;

const SKIPPED_KEYS = new Set(["parent", "type", "start", "end"]);
const IDENTIFIER_TYPES = new Set(["Identifier", "JSXIdentifier"]);

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && typeof (value as Node).type === "string";
}

/**
 * Parses one source text. A syntax error throws, because the parser returns an empty program for one.
 * @param fileName The file name, used in the error message.
 * @param text The source text.
 * @param _target Ignored. The parser has one language target.
 * @param _setParentNodes Ignored. `forEachChild` sets the parents.
 * @param kind The script kind (`ScriptKind.TS` or `ScriptKind.TSX`).
 * @returns The source file node.
 * @throws When the source has a syntax error.
 */
export function createSourceFile(
  fileName: string,
  text: string,
  _target: number,
  _setParentNodes: boolean,
  kind: number = ScriptKind.TS,
): SourceFile {
  const result = parseSync(fileName, text, { sourceType: "module", lang: kind === ScriptKind.TSX ? "tsx" : "ts" });
  if (result.errors.length > 0) {
    throw new Error(`syntax error in ${fileName}: ${result.errors[0]?.message ?? "unknown"}`);
  }
  const program = result.program as unknown as Node;
  program.parent = null;
  return Object.assign(program, { text, statements: program.body as Node[] }) as SourceFile;
}

/**
 * Visits the direct children of a node in source order and sets their `parent`.
 * A repeated identifier range (a shorthand property) counts once.
 * @param node The parent node.
 * @param visit The callback for each child.
 */
export function forEachChild(node: Node, visit: (child: Node) => void): void {
  const children: Node[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (SKIPPED_KEYS.has(key) || key === "text" || key === "statements") continue;
    if (Array.isArray(value)) children.push(...value.filter(isNode));
    else if (isNode(value)) children.push(value);
  }
  children.sort((left, right) => left.start - right.start);
  const seen = new Set<string>();
  for (const child of children) {
    if (IDENTIFIER_TYPES.has(child.type)) {
      const key = `${child.type}:${child.start}:${child.end}`;
      if (seen.has(key)) continue;
      seen.add(key);
    }
    child.parent = node;
    visit(child);
  }
}

/**
 * Reads the source text of a node.
 * @param node The node.
 * @param sourceFile The file that the node came from.
 * @returns The text between the node start and end.
 */
export function getText(node: Node, sourceFile: SourceFile): string {
  return sourceFile.text.slice(node.start, node.end);
}

/** Tells whether a node is an `x as T` expression. */
export function isAsExpression(node: Node): boolean {
  return node.type === "TSAsExpression";
}

/** Tells whether a node is an angle-bracket assertion `<T>x`. */
export function isTypeAssertionExpression(node: Node): boolean {
  return node.type === "TSTypeAssertion";
}

/** Tells whether a node is a non-null assertion `x!`. */
export function isNonNullExpression(node: Node): boolean {
  return node.type === "TSNonNullExpression";
}

/** Tells whether a node is an `x satisfies T` expression. */
export function isSatisfiesExpression(node: Node): boolean {
  return node.type === "TSSatisfiesExpression";
}

/** Tells whether a node is an identifier. */
export function isIdentifier(node: Node): boolean {
  return node.type === "Identifier";
}

/** Tells whether a node is a quoted string literal. */
export function isStringLiteral(node: Node): boolean {
  return node.type === "Literal" && typeof node.value === "string";
}

/** Tells whether a node is a number literal. */
export function isNumericLiteral(node: Node): boolean {
  return node.type === "Literal" && typeof node.value === "number";
}

/** Tells whether a node is a quoted string or a template without substitutions. */
export function isStringLiteralLike(node: Node): boolean {
  return isStringLiteral(node) || (node.type === "TemplateLiteral" && (node.expressions as unknown[]).length === 0);
}

/** Tells whether a node is an object literal. */
export function isObjectLiteralExpression(node: Node): node is ObjectLiteralExpression {
  return node.type === "ObjectExpression";
}

/**
 * Tells whether a node is a plain `key: value` property. A shorthand, a method, a getter, and a spread are not.
 * @param node The node.
 * @returns True for a property assignment.
 */
export function isPropertyAssignment(node: Node): node is PropertyAssignment {
  return node.type === "Property" && node.kind === "init" && node.method === false && node.shorthand === false;
}

/**
 * Tells whether a node is a variable statement: `const x = ...`, with or without `export`.
 * @param node A top-level statement.
 * @returns True for a variable statement.
 */
export function isVariableStatement(node: Node): boolean {
  if (node.type === "VariableDeclaration") return true;
  return node.type === "ExportNamedDeclaration" && isNode(node.declaration) && node.declaration.type === "VariableDeclaration";
}

/**
 * Tells whether a statement carries the `export` keyword.
 * @param node A top-level statement.
 * @returns True for `export ...`.
 */
export function isExported(node: Node): boolean {
  return node.type === "ExportNamedDeclaration" || node.type === "ExportDefaultDeclaration";
}

/**
 * Lists the declarators of a variable statement.
 * @param node A node for which `isVariableStatement` holds.
 * @returns The declarator nodes (`id` and `init`).
 */
export function getDeclarations(node: Node): Node[] {
  const declaration = node.type === "VariableDeclaration" ? node : (node.declaration as Node);
  return declaration.declarations as Node[];
}

/**
 * Reads the text of a string literal, a template literal, a name, or a number key.
 * @param node A node for which `isStringLiteralLike`, `isIdentifier`, or `isNumericLiteral` holds.
 * @returns The cooked string value, the identifier name, or the number as text.
 */
export function getTextValue(node: Node): string {
  if (node.type === "Identifier") return node.name as string;
  if (node.type === "TemplateLiteral") return (node.quasis as Array<{ value: { cooked: string | null } }>)[0]?.value.cooked ?? "";
  return String(node.value);
}
