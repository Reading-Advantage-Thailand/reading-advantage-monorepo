import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

import { parseSync } from "oxc-parser";

/** HTTP methods supported by Next and vinext route modules. */
export type RouteHandlerMethod =
  | "GET"
  | "HEAD"
  | "POST"
  | "PUT"
  | "DELETE"
  | "PATCH"
  | "OPTIONS";

/** Canonical method-and-path key used by the route inventory gate. */
export type RouteHandlerKey = `${RouteHandlerMethod} ${string}`;

const ROUTE_HANDLER_METHODS = new Set<RouteHandlerMethod>([
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "DELETE",
  "PATCH",
  "OPTIONS",
]);

/** One ESTree node from `oxc-parser`, with `start` and `end` offsets. */
interface AstNode {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

function isAstNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null && typeof (value as AstNode).type === "string";
}

/**
 * The syntax-tree members that this helper calls. The names follow the compiler API that the helper used before, so a call site
 * keeps its shape; `oxc-parser` backs every member. Each member reads an ESTree node.
 */
const ts = {
  /** The language targets of the compiler API. The parser needs only the script kind. */
  ScriptTarget: { Latest: 99 },
  /** The script kinds of the compiler API. */
  ScriptKind: { TS: 3, TSX: 4 },

  /** Parses one source text and returns its top-level statements. A syntax error throws, because the parser returns an empty program for one. */
  createSourceFile(
    fileName: string,
    text: string,
    _target: number,
    _setParentNodes: boolean,
    kind: number,
  ): { statements: AstNode[] } {
    const result = parseSync(fileName, text, { sourceType: "module", lang: kind === 4 ? "tsx" : "ts" });
    if (result.errors.length > 0) {
      throw new Error(`syntax error in ${fileName}: ${result.errors[0]?.message ?? "unknown"}`);
    }
    return { statements: (result.program as unknown as { body: AstNode[] }).body };
  },

  /** Tells whether a statement is `export { ... }`, `export { ... } from`, or `export * from`: an export without a declaration of its own. */
  isExportDeclaration(node: AstNode): boolean {
    return node.type === "ExportAllDeclaration" || (node.type === "ExportNamedDeclaration" && !isAstNode(node.declaration));
  },

  /** Tells whether an export declaration or an export specifier is type-only (`export type { X }`, `export { type X }`). */
  isTypeOnly(node: AstNode): boolean {
    return node.exportKind === "type";
  },

  /** Tells whether an export declaration is a plain wildcard re-export. `export * as ns from "x"` has an export clause and is not one. */
  isWildcardExport(node: AstNode): boolean {
    return node.type === "ExportAllDeclaration" && !isAstNode(node.exported);
  },

  /** Lists the specifiers of an export declaration. Each has an `exported` name. */
  getNamedExports(node: AstNode): AstNode[] {
    return node.type === "ExportNamedDeclaration" ? (node.specifiers as AstNode[]) : [];
  },

  /** Reads the declaration that `export ...` or `export default ...` carries, or null for any other statement. */
  getExportedDeclaration(node: AstNode): AstNode | null {
    if (node.type !== "ExportNamedDeclaration" && node.type !== "ExportDefaultDeclaration") return null;
    return isAstNode(node.declaration) ? node.declaration : null;
  },

  /** Tells whether a node is a function declaration, with or without a body (an overload signature has none). */
  isFunctionDeclaration(node: AstNode): boolean {
    return node.type === "FunctionDeclaration" || node.type === "TSDeclareFunction";
  },

  /** Tells whether a node is a variable statement (`const x = ...`). */
  isVariableStatement(node: AstNode): boolean {
    return node.type === "VariableDeclaration";
  },

  /** Lists the declarators of a variable statement (`id` and `init`). */
  getDeclarations(node: AstNode): AstNode[] {
    return node.declarations as AstNode[];
  },

  /** Tells whether a node is an identifier. */
  isIdentifier(node: AstNode): boolean {
    return node.type === "Identifier";
  },

  /** Reads the text of an identifier or of a string-literal export name. */
  getTextValue(node: AstNode): string {
    return node.type === "Identifier" ? (node.name as string) : String(node.value);
  },
};

/**
 * Narrows a declaration name to a supported route-handler method.
 * @param name The exported declaration name.
 * @returns Whether the name is a supported HTTP method.
 */
function isRouteHandlerMethod(name: string): name is RouteHandlerMethod {
  return ROUTE_HANDLER_METHODS.has(name as RouteHandlerMethod);
}

/**
 * Extracts directly exported route-handler methods from TypeScript source.
 * @param source TypeScript source for one Next or vinext route module.
 * @returns The supported HTTP methods exported by the route module.
 * @throws When a non-type-only wildcard re-export prevents exact inventory.
 */
export function extractExportedRouteMethods(
  source: string,
): ReadonlySet<RouteHandlerMethod> {
  const sourceFile = ts.createSourceFile(
    "route.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const methods = new Set<RouteHandlerMethod>();

  for (const statement of sourceFile.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (ts.isTypeOnly(statement)) continue;
      if (ts.isWildcardExport(statement)) {
        throw new Error(
          "Wildcard route re-exports are not inventory-safe; use named HTTP method exports.",
        );
      }
      for (const element of ts.getNamedExports(statement)) {
        const name = ts.getTextValue(element.exported as AstNode);
        if (!ts.isTypeOnly(element) && isRouteHandlerMethod(name)) {
          methods.add(name);
        }
      }
      continue;
    }

    const exported = ts.getExportedDeclaration(statement);
    if (exported === null) continue;

    if (ts.isFunctionDeclaration(exported) && exported.id && isRouteHandlerMethod(ts.getTextValue(exported.id as AstNode))) {
      methods.add(ts.getTextValue(exported.id as AstNode) as RouteHandlerMethod);
      continue;
    }

    if (!ts.isVariableStatement(exported)) continue;
    for (const declaration of ts.getDeclarations(exported)) {
      const name = declaration.id as AstNode;
      if (
        declaration.init &&
        ts.isIdentifier(name) &&
        isRouteHandlerMethod(ts.getTextValue(name))
      ) {
        methods.add(ts.getTextValue(name) as RouteHandlerMethod);
      }
    }
  }

  return methods;
}

/**
 * Recursively discovers every exported API route handler under an app root.
 * @param appRoot Absolute path to the application's `app` directory.
 * @returns Canonical handler keys for every nested API `route.ts` file.
 */
export function discoverRouteHandlers(
  appRoot: string,
): ReadonlySet<RouteHandlerKey> {
  const apiRoot = resolve(appRoot, "api");
  const routeFiles: string[] = [];

  const collectRouteFiles = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = resolve(directory, entry.name);
      if (entry.isDirectory()) collectRouteFiles(absolute);
      if (entry.isFile() && entry.name === "route.ts") routeFiles.push(absolute);
    }
  };
  collectRouteFiles(apiRoot);

  const handlers = new Set<RouteHandlerKey>();
  for (const routeFile of routeFiles) {
    const relativeFile = relative(appRoot, routeFile).split(sep).join("/");
    const routePath = "/" + relativeFile.slice(0, relativeFile.lastIndexOf("/route.ts"));
    const source = readFileSync(routeFile, "utf8");
    for (const method of extractExportedRouteMethods(source)) {
      handlers.add(`${method} ${routePath}`);
    }
  }

  return handlers;
}

/**
 * Enforces an exact match between discovered and reviewed route handlers.
 * @param discovered Handlers found recursively in the application tree.
 * @param inventoried Public and protected handlers reviewed for release.
 * @throws When a discovered handler is absent or an inventory entry is stale.
 */
export function assertExactRouteHandlerInventory(
  discovered: ReadonlySet<RouteHandlerKey>,
  inventoried: ReadonlySet<RouteHandlerKey>,
): void {
  const missing = [...discovered].filter((handler) => !inventoried.has(handler));
  const stale = [...inventoried].filter((handler) => !discovered.has(handler));
  const failures = [
    missing.length > 0 ? `Uninventoried route handlers: ${missing.sort().join(", ")}` : "",
    stale.length > 0 ? `Stale route inventory entries: ${stale.sort().join(", ")}` : "",
  ].filter(Boolean);

  if (failures.length > 0) throw new Error(failures.join("; "));
}
