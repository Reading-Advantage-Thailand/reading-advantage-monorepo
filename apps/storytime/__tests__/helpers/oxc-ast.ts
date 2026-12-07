/**
 * A small syntax-tree helper for the Storytime guard tests. It wraps `oxc-parser` and exposes the node
 * questions that the guards ask: module references, string text, identifiers, calls, JSX elements, and
 * template parts. Each guard parses with `parseSource` and walks with `forEachChild`, so a guard keeps the
 * shape of a compiler-API walk. The parser returns an ESTree with `start` and `end` offsets.
 */
import { parseSync } from "oxc-parser";

/** One ESTree node. `parent` is set by `forEachChild` before it visits the child. */
export interface AstNode {
  type: string;
  start: number;
  end: number;
  parent?: AstNode | null;
  [key: string]: unknown;
}

/** The part of a call that the guards read. `callee` is null for a dynamic `import()`. */
export interface CallParts {
  callee: AstNode | null;
  args: AstNode[];
}

const SKIPPED_KEYS = new Set(["parent", "type", "start", "end"]);
const IDENTIFIER_TYPES = new Set(["Identifier", "JSXIdentifier"]);

function isNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null && typeof (value as AstNode).type === "string";
}

/**
 * Parses one source text. A syntax error throws, because the parser returns an empty program for one.
 * @param file The file name. Its extension picks the language.
 * @param source The source text.
 * @param lang The language, when the extension is not enough.
 * @returns The program node.
 * @throws When the source has a syntax error.
 */
export function parseSource(file: string, source: string, lang?: "ts" | "tsx" | "js" | "jsx"): AstNode {
  const result = parseSync(file, source, { sourceType: "module", ...(lang ? { lang } : {}) });
  if (result.errors.length > 0) {
    throw new Error(`syntax error in ${file}: ${result.errors[0]?.message ?? "unknown"}`);
  }
  const program = result.program as unknown as AstNode;
  program.parent = null;
  return program;
}

/**
 * Visits the direct children of a node in source order and sets their `parent`.
 * A repeated identifier range (a shorthand property, a one-name import specifier) counts once.
 * @param node The parent node.
 * @param visit The callback for each child.
 */
export function forEachChild(node: AstNode, visit: (child: AstNode) => void): void {
  const children: AstNode[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (SKIPPED_KEYS.has(key)) continue;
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
 * @param source The source text that the node came from.
 * @returns The text between the node start and end.
 */
export function textOf(node: AstNode, source: string): string {
  return source.slice(node.start, node.end);
}

/**
 * Tells whether a node is a plain string literal.
 * @param node The node.
 * @returns True for a quoted string.
 */
export function isStringLiteral(node: AstNode): boolean {
  return node.type === "Literal" && typeof node.value === "string";
}

/**
 * Tells whether a node is a quoted string or a template without substitutions.
 * @param node The node.
 * @returns True for a string-like literal.
 */
export function isStringLiteralLike(node: AstNode): boolean {
  if (isStringLiteral(node)) return true;
  return node.type === "TemplateLiteral" && (node.expressions as unknown[]).length === 0;
}

/**
 * Reads the text of a string-like literal.
 * @param node A node for which `isStringLiteralLike` holds.
 * @returns The cooked string value.
 */
export function stringValue(node: AstNode): string {
  if (node.type === "TemplateLiteral") {
    const quasi = (node.quasis as Array<{ value: { cooked: string | null } }>)[0];
    return quasi?.value.cooked ?? "";
  }
  return node.value as string;
}

/**
 * Tells whether a node is an identifier, including a JSX name part.
 * @param node The node.
 * @returns True for an identifier.
 */
export function isIdentifier(node: AstNode): boolean {
  return IDENTIFIER_TYPES.has(node.type);
}

/**
 * Reads the name of an identifier.
 * @param node A node for which `isIdentifier` holds.
 * @returns The identifier name.
 */
export function identifierName(node: AstNode): string {
  return node.name as string;
}

/**
 * Tells whether a node is an import declaration.
 * @param node The node, or null.
 * @returns True for `import ... from "x"`.
 */
export function isImportDeclaration(node: AstNode | null | undefined): boolean {
  return node?.type === "ImportDeclaration";
}

/**
 * Reads the module specifier of an import declaration or of an export with a source.
 * @param node The node.
 * @returns The specifier node, or null when the node holds none.
 */
export function moduleSpecifier(node: AstNode): AstNode | null {
  const isModuleNode =
    node.type === "ImportDeclaration" || node.type === "ExportAllDeclaration" || node.type === "ExportNamedDeclaration";
  return isModuleNode && isNode(node.source) ? node.source : null;
}

/**
 * Reads the module expression of an import-equals declaration (`import x = require("m")`).
 * @param node The node.
 * @returns The expression node, or null.
 */
export function externalModuleExpression(node: AstNode): AstNode | null {
  if (node.type !== "TSImportEqualsDeclaration") return null;
  const reference = node.moduleReference as AstNode | null;
  return reference?.type === "TSExternalModuleReference" && isNode(reference.expression) ? reference.expression : null;
}

/**
 * Reads the callee and the arguments of a call or a dynamic import.
 * @param node The node.
 * @returns The call parts, or null when the node is no call.
 */
export function callParts(node: AstNode): CallParts | null {
  if (node.type === "CallExpression") {
    return { callee: node.callee as AstNode, args: (node.arguments as unknown[]).filter(isNode) };
  }
  if (node.type === "ImportExpression") return { callee: null, args: [node.source as AstNode] };
  return null;
}

/**
 * Reads a dotted member access that is not computed (`object.name`).
 * @param node The node.
 * @returns The object node and the member name, or null.
 */
export function memberAccess(node: AstNode): { object: AstNode; name: string } | null {
  if (node.type !== "MemberExpression" || node.computed === true) return null;
  const property = node.property as AstNode;
  return property.type === "Identifier" ? { object: node.object as AstNode, name: property.name as string } : null;
}

/**
 * Tells whether a node is an opening JSX tag, self-closing or not.
 * @param node The node.
 * @returns True for a JSX opening element.
 */
export function isJsxTag(node: AstNode): boolean {
  return node.type === "JSXOpeningElement";
}

/**
 * Lists the attributes of a JSX tag, without spread attributes.
 * @param node A node for which `isJsxTag` holds.
 * @returns The attribute nodes.
 */
export function jsxAttributes(node: AstNode): AstNode[] {
  return (node.attributes as AstNode[]).filter((attribute) => attribute.type === "JSXAttribute");
}

/**
 * Reads the value of a JSX attribute.
 * @param attribute A JSX attribute node.
 * @returns The string literal, the expression inside braces, or null.
 */
export function jsxAttributeValue(attribute: AstNode): { literal: AstNode | null; expression: AstNode | null } {
  const value = attribute.value as AstNode | null;
  if (value === null || !isNode(value)) return { literal: null, expression: null };
  if (value.type === "JSXExpressionContainer") {
    const expression = value.expression as AstNode;
    return { literal: null, expression: expression.type === "JSXEmptyExpression" ? null : expression };
  }
  return { literal: value, expression: null };
}

/**
 * Reads the text of a JSX text node, a template head, or a template middle.
 * @param node The node.
 * @returns The text, or null when the node is none of the three.
 */
export function stringPartText(node: AstNode): string | null {
  if (node.type === "JSXText") return (node.raw as string | undefined) ?? (node.value as string);
  if (node.type !== "TemplateElement") return null;
  const owner = node.parent;
  if (!owner || owner.type !== "TemplateLiteral") return null;
  const quasis = owner.quasis as AstNode[];
  const hasSubstitution = (owner.expressions as unknown[]).length > 0;
  if (!hasSubstitution || quasis[quasis.length - 1] === node) return null;
  return (node.value as { cooked: string | null }).cooked ?? "";
}

/**
 * Tells whether a node is a variable declaration with one binding.
 * @param node The node.
 * @returns The binding node and its initializer, or null.
 */
export function variableDeclaration(node: AstNode): { id: AstNode; init: AstNode | null } | null {
  if (node.type !== "VariableDeclarator") return null;
  return { id: node.id as AstNode, init: isNode(node.init) ? node.init : null };
}

/**
 * Reads the elements of an array literal.
 * @param node The node.
 * @returns The element nodes, or null when the node is no array literal.
 */
export function arrayElements(node: AstNode): AstNode[] | null {
  return node.type === "ArrayExpression" ? (node.elements as unknown[]).filter(isNode) : null;
}
