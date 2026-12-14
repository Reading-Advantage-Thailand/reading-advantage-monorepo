/**
 * Independent translation-site scanner of the i18n namespace track (FR-3, Task 1.2).
 * It reads production source with the `typescript5` parser and never calls the selector.
 * The folder is outside the Jest `testMatch`, so Jest does not collect it. A test imports it by path.
 * The scan writes JSON only when a test names `I18N_CAPTURE_DIR`. No production code imports this file.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import * as ts from "typescript5";
import { APP_ROOT, listValueEdges, resolveSpecifier } from "../lazy-bundles/source-helpers";

/** Reading rules: `pages` and `components` split at the second segment. */
export const READING_SCAN_CONFIG = {
  twoSegment: ["pages", "components"],
  root: APP_ROOT,
  localeRoot: `${APP_ROOT}/app/[locale]`,
  repoRoot: join(APP_ROOT, "../.."),
} as const;

const KIND = ts.SyntaxKind;

/* eslint-disable @typescript-eslint/no-explicit-any */
function span(node: ts.Node, sf: ts.SourceFile): { start: number; end: number } {
  return { start: node.getStart(sf), end: node.end };
}

function typeSpan(node: ts.Node | undefined, sf: ts.SourceFile): any {
  return node ? { type: "TSTypeAnnotation", start: node.getStart(sf), end: node.end } : null;
}

function ident(name: ts.Node, sf: ts.SourceFile): any {
  return { type: "Identifier", name: (name as ts.Identifier).text ?? name.getText(sf), ...span(name, sf) };
}

function lit(value: unknown, node: ts.Node, sf: ts.SourceFile): any {
  return { type: "Literal", value, ...span(node, sf) };
}

function propKey(name: ts.PropertyName, sf: ts.SourceFile): { key: any; computed: boolean } {
  if (ts.isComputedPropertyName(name)) return { key: expr(name.expression, sf), computed: true };
  if (ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name)) return { key: lit(name.text, name, sf), computed: false };
  if (ts.isNumericLiteral(name)) return { key: lit(Number(name.text), name, sf), computed: false };
  return { key: ident(name, sf), computed: false };
}

function pattern(p: ts.BindingName, sf: ts.SourceFile, type?: ts.TypeNode): any {
  const ann = typeSpan(type, sf);
  if (ts.isIdentifier(p)) return { ...ident(p, sf), typeAnnotation: ann };
  if (ts.isObjectBindingPattern(p)) {
    return {
      type: "ObjectPattern", ...span(p, sf), typeAnnotation: ann,
      properties: p.elements.map((e) => {
        if (e.dotDotDotToken) return { type: "RestElement", argument: pattern(e.name, sf), ...span(e, sf) };
        const key = e.propertyName ? propKey(e.propertyName, sf) : { key: ident(e.name, sf), computed: false };
        const inner = pattern(e.name, sf);
        const value = e.initializer ? { type: "AssignmentPattern", left: inner, right: expr(e.initializer, sf), ...span(e, sf) } : inner;
        return { type: "Property", key: key.key, computed: key.computed, value, ...span(e, sf) };
      }),
    };
  }
  return {
    type: "ArrayPattern", ...span(p, sf), typeAnnotation: ann,
    elements: p.elements.map((e) => (ts.isOmittedExpression(e) ? null : pattern(e.name, sf))),
  };
}

function params(list: ts.NodeArray<ts.ParameterDeclaration>, sf: ts.SourceFile): any[] {
  return list
    .filter((p) => !(ts.isIdentifier(p.name) && p.name.text === "this"))
    .map((p) => {
      const left = pattern(p.name, sf, p.type);
      if (p.dotDotDotToken) return { type: "RestElement", argument: left, ...span(p, sf) };
      return p.initializer ? { type: "AssignmentPattern", left, right: expr(p.initializer, sf), ...span(p, sf) } : left;
    });
}

function fn(n: ts.FunctionLikeDeclaration, sf: ts.SourceFile, type: string): any {
  return {
    type, ...span(n, sf), id: n.name && ts.isIdentifier(n.name) ? ident(n.name, sf) : null,
    params: params(n.parameters, sf), async: !!n.modifiers?.some((m) => m.kind === KIND.AsyncKeyword),
    body: n.body ? (ts.isBlock(n.body) ? stmt(n.body, sf) : expr(n.body, sf)) : null,
  };
}

function jsxName(n: ts.JsxTagNameExpression, sf: ts.SourceFile): any {
  if (ts.isIdentifier(n)) return { type: "JSXIdentifier", name: n.text, ...span(n, sf) };
  if (ts.isPropertyAccessExpression(n)) return { type: "JSXMemberExpression", object: jsxName(n.expression as ts.JsxTagNameExpression, sf), property: { type: "JSXIdentifier", name: n.name.text }, ...span(n, sf) };
  return { type: "JSXIdentifier", name: n.getText(sf), ...span(n, sf) };
}

function jsxAttrs(attrs: ts.JsxAttributes, sf: ts.SourceFile): any[] {
  return attrs.properties.map((a) => {
    if (ts.isJsxSpreadAttribute(a)) return { type: "JSXSpreadAttribute", argument: expr(a.expression, sf), ...span(a, sf) };
    const init = a.initializer;
    let value: any = null;
    if (init) value = ts.isStringLiteral(init) ? lit(init.text, init, sf) : expr(init, sf);
    return { type: "JSXAttribute", name: { type: "JSXIdentifier", name: ts.isIdentifier(a.name) ? a.name.text : a.name.getText(sf) }, value, ...span(a, sf) };
  });
}

function other(n: ts.Node, sf: ts.SourceFile, type = "Other"): any {
  const children: any[] = [];
  ts.forEachChild(n, (c) => { const x = conv(c, sf); if (x) children.push(x); });
  return { type, children, ...span(n, sf) };
}

function expr(n: ts.Node, sf: ts.SourceFile): any {
  const s = span(n, sf);
  switch (n.kind) {
    case KIND.Identifier: return ident(n, sf);
    case KIND.StringLiteral: return lit((n as ts.StringLiteral).text, n, sf);
    case KIND.NumericLiteral: return lit(Number((n as ts.NumericLiteral).text), n, sf);
    case KIND.TrueKeyword: return lit(true, n, sf);
    case KIND.FalseKeyword: return lit(false, n, sf);
    case KIND.NullKeyword: return lit(null, n, sf);
    case KIND.NoSubstitutionTemplateLiteral: return { type: "TemplateLiteral", quasis: [{ type: "TemplateElement", value: { cooked: (n as ts.NoSubstitutionTemplateLiteral).text } }], expressions: [], ...s };
    case KIND.TemplateExpression: {
      const t = n as ts.TemplateExpression;
      return {
        type: "TemplateLiteral", ...s,
        quasis: [{ type: "TemplateElement", value: { cooked: t.head.text } }, ...t.templateSpans.map((sp) => ({ type: "TemplateElement", value: { cooked: sp.literal.text } }))],
        expressions: t.templateSpans.map((sp) => expr(sp.expression, sf)),
      };
    }
    case KIND.ParenthesizedExpression: return { type: "ParenthesizedExpression", expression: expr((n as ts.ParenthesizedExpression).expression, sf), ...s };
    case KIND.AsExpression: return { type: "TSAsExpression", expression: expr((n as ts.AsExpression).expression, sf), ...s };
    case KIND.SatisfiesExpression: return { type: "TSSatisfiesExpression", expression: expr((n as ts.SatisfiesExpression).expression, sf), ...s };
    case KIND.NonNullExpression: return { type: "TSNonNullExpression", expression: expr((n as ts.NonNullExpression).expression, sf), ...s };
    case KIND.TypeAssertionExpression: return { type: "TSTypeAssertion", expression: expr((n as ts.TypeAssertion).expression, sf), ...s };
    case KIND.AwaitExpression: return { type: "AwaitExpression", argument: expr((n as ts.AwaitExpression).expression, sf), ...s };
    case KIND.CallExpression: {
      const c = n as ts.CallExpression;
      if (c.expression.kind === KIND.ImportKeyword) return { type: "ImportExpression", source: c.arguments[0] ? expr(c.arguments[0], sf) : null, ...s };
      return { type: "CallExpression", callee: expr(c.expression, sf), arguments: c.arguments.map((a) => expr(a, sf)), optional: !!c.questionDotToken, ...s };
    }
    case KIND.NewExpression: {
      const c = n as ts.NewExpression;
      return { type: "NewExpression", callee: expr(c.expression, sf), arguments: (c.arguments ?? []).map((a) => expr(a, sf)), ...s };
    }
    case KIND.PropertyAccessExpression: {
      const c = n as ts.PropertyAccessExpression;
      return { type: "MemberExpression", object: expr(c.expression, sf), property: ident(c.name, sf), computed: false, ...s };
    }
    case KIND.ElementAccessExpression: {
      const c = n as ts.ElementAccessExpression;
      return { type: "MemberExpression", object: expr(c.expression, sf), property: expr(c.argumentExpression, sf), computed: true, ...s };
    }
    case KIND.ConditionalExpression: {
      const c = n as ts.ConditionalExpression;
      return { type: "ConditionalExpression", test: expr(c.condition, sf), consequent: expr(c.whenTrue, sf), alternate: expr(c.whenFalse, sf), ...s };
    }
    case KIND.BinaryExpression: {
      const c = n as ts.BinaryExpression;
      const op = c.operatorToken.getText(sf);
      const type = op === "||" || op === "&&" || op === "??" ? "LogicalExpression" : c.operatorToken.kind >= KIND.FirstAssignment && c.operatorToken.kind <= KIND.LastAssignment ? "AssignmentExpression" : "BinaryExpression";
      return { type, operator: op, left: expr(c.left, sf), right: expr(c.right, sf), ...s };
    }
    case KIND.ObjectLiteralExpression: {
      const c = n as ts.ObjectLiteralExpression;
      return {
        type: "ObjectExpression", ...s,
        properties: c.properties.map((p) => {
          if (ts.isSpreadAssignment(p)) return { type: "SpreadElement", argument: expr(p.expression, sf), ...span(p, sf) };
          const k = p.name ? propKey(p.name, sf) : { key: null, computed: false };
          if (ts.isShorthandPropertyAssignment(p)) return { type: "Property", key: k.key, computed: false, shorthand: true, value: ident(p.name, sf), ...span(p, sf) };
          if (ts.isPropertyAssignment(p)) return { type: "Property", key: k.key, computed: k.computed, value: expr(p.initializer, sf), ...span(p, sf) };
          return { type: "Property", key: k.key, computed: k.computed, value: fn(p as ts.MethodDeclaration, sf, "FunctionExpression"), ...span(p, sf) };
        }),
      };
    }
    case KIND.ArrayLiteralExpression: return { type: "ArrayExpression", elements: (n as ts.ArrayLiteralExpression).elements.map((e) => expr(e, sf)), ...s };
    case KIND.SpreadElement: return { type: "SpreadElement", argument: expr((n as ts.SpreadElement).expression, sf), ...s };
    case KIND.FunctionExpression: return fn(n as ts.FunctionExpression, sf, "FunctionExpression");
    case KIND.ArrowFunction: return fn(n as ts.ArrowFunction, sf, "ArrowFunctionExpression");
    case KIND.JsxElement: {
      const c = n as ts.JsxElement;
      return { type: "JSXElement", openingElement: { type: "JSXOpeningElement", name: jsxName(c.openingElement.tagName, sf), attributes: jsxAttrs(c.openingElement.attributes, sf), ...span(c.openingElement, sf) }, children: c.children.map((x) => expr(x, sf)).filter(Boolean), ...s };
    }
    case KIND.JsxSelfClosingElement: {
      const c = n as ts.JsxSelfClosingElement;
      return { type: "JSXElement", openingElement: { type: "JSXOpeningElement", name: jsxName(c.tagName, sf), attributes: jsxAttrs(c.attributes, sf), ...span(c, sf) }, children: [], ...s };
    }
    case KIND.JsxFragment: return { type: "JSXFragment", children: (n as ts.JsxFragment).children.map((x) => expr(x, sf)).filter(Boolean), ...s };
    case KIND.JsxExpression: {
      const c = n as ts.JsxExpression;
      return { type: "JSXExpressionContainer", expression: c.expression ? expr(c.expression, sf) : { type: "JSXEmptyExpression" }, ...s };
    }
    case KIND.JsxText: return { type: "JSXText", ...s };
    default: return other(n, sf);
  }
}

function stmt(n: ts.Node, sf: ts.SourceFile): any {
  const s = span(n, sf);
  if (ts.isBlock(n)) return { type: "BlockStatement", body: n.statements.map((x) => conv(x, sf)).filter(Boolean), ...s };
  return conv(n, sf);
}

function varDecl(list: ts.VariableDeclarationList, sf: ts.SourceFile, node: ts.Node): any {
  const kind = list.flags & ts.NodeFlags.Const ? "const" : list.flags & ts.NodeFlags.Let ? "let" : "var";
  return {
    type: "VariableDeclaration", kind, ...span(node, sf),
    declarations: list.declarations.map((d) => ({ type: "VariableDeclarator", id: pattern(d.name, sf, d.type), init: d.initializer ? expr(d.initializer, sf) : null, ...span(d, sf) })),
  };
}

function conv(n: ts.Node, sf: ts.SourceFile): any {
  const s = span(n, sf);
  const mods = ts.canHaveModifiers(n) ? ts.getModifiers(n) : undefined;
  const exported = !!mods?.some((m) => m.kind === KIND.ExportKeyword);
  const isDefault = !!mods?.some((m) => m.kind === KIND.DefaultKeyword);
  const wrap = (inner: any): any => (isDefault ? { type: "ExportDefaultDeclaration", declaration: inner, ...s } : exported ? { type: "ExportNamedDeclaration", declaration: inner, specifiers: [], source: null, exportKind: "value", ...s } : inner);
  switch (n.kind) {
    case KIND.ImportDeclaration: {
      const d = n as ts.ImportDeclaration;
      const c = d.importClause;
      const specifiers: any[] = [];
      if (c?.name) specifiers.push({ type: "ImportDefaultSpecifier", local: ident(c.name, sf), importKind: "value" });
      const nb = c?.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) specifiers.push({ type: "ImportNamespaceSpecifier", local: ident(nb.name, sf), importKind: "value" });
      else if (nb) for (const e of nb.elements) specifiers.push({ type: "ImportSpecifier", imported: ident(e.propertyName ?? e.name, sf), local: ident(e.name, sf), importKind: e.isTypeOnly ? "type" : "value" });
      return { type: "ImportDeclaration", importKind: c?.isTypeOnly ? "type" : "value", source: lit((d.moduleSpecifier as ts.StringLiteral).text, d.moduleSpecifier, sf), specifiers, ...s };
    }
    case KIND.ExportDeclaration: {
      const d = n as ts.ExportDeclaration;
      const source = d.moduleSpecifier ? lit((d.moduleSpecifier as ts.StringLiteral).text, d.moduleSpecifier, sf) : null;
      const exportKind = d.isTypeOnly ? "type" : "value";
      if (!d.exportClause || ts.isNamespaceExport(d.exportClause)) return { type: "ExportAllDeclaration", source, exportKind, ...s };
      return { type: "ExportNamedDeclaration", declaration: null, source, exportKind, ...s, specifiers: d.exportClause.elements.map((e) => ({ type: "ExportSpecifier", local: ident(e.propertyName ?? e.name, sf), exported: ident(e.name, sf), exportKind: e.isTypeOnly ? "type" : "value" })) };
    }
    case KIND.ExportAssignment: {
      const d = n as ts.ExportAssignment;
      return d.isExportEquals ? other(n, sf) : { type: "ExportDefaultDeclaration", declaration: expr(d.expression, sf), ...s };
    }
    case KIND.VariableStatement: return wrap(varDecl((n as ts.VariableStatement).declarationList, sf, n));
    case KIND.VariableDeclarationList: return varDecl(n as ts.VariableDeclarationList, sf, n);
    case KIND.FunctionDeclaration: {
      const d = n as ts.FunctionDeclaration;
      if (!d.body) return { type: "TSDeclareFunction", ...s };
      return wrap(fn(d, sf, "FunctionDeclaration"));
    }
    case KIND.ClassDeclaration: return wrap({ ...other(n, sf, "ClassDeclaration"), id: (n as ts.ClassDeclaration).name ? ident((n as ts.ClassDeclaration).name!, sf) : null });
    case KIND.MethodDeclaration: return { type: "MethodDefinition", value: fn(n as ts.MethodDeclaration, sf, "FunctionExpression"), ...s };
    case KIND.Constructor: return { type: "MethodDefinition", value: fn(n as ts.ConstructorDeclaration, sf, "FunctionExpression"), ...s };
    case KIND.PropertyDeclaration: {
      const d = n as ts.PropertyDeclaration;
      return { type: "PropertyDefinition", value: d.initializer ? expr(d.initializer, sf) : null, ...s };
    }
    case KIND.InterfaceDeclaration:
    case KIND.TypeAliasDeclaration:
    case KIND.ModuleDeclaration:
    case KIND.EmptyStatement:
      return { type: "TSTypeOnly", ...s };
    case KIND.ExpressionStatement: return { type: "ExpressionStatement", expression: expr((n as ts.ExpressionStatement).expression, sf), ...s };
    case KIND.ReturnStatement: {
      const d = n as ts.ReturnStatement;
      return { type: "ReturnStatement", argument: d.expression ? expr(d.expression, sf) : null, ...s };
    }
    case KIND.Block: return stmt(n, sf);
    case KIND.ForStatement: return other(n, sf, "ForStatement");
    case KIND.ForInStatement: return other(n, sf, "ForInStatement");
    case KIND.ForOfStatement: return other(n, sf, "ForOfStatement");
    case KIND.SwitchStatement: return other(n, sf, "SwitchStatement");
    case KIND.CatchClause: {
      const d = n as ts.CatchClause;
      return { type: "CatchClause", param: d.variableDeclaration ? pattern(d.variableDeclaration.name, sf) : null, body: stmt(d.block, sf), ...s };
    }
    default:
      if (ts.isExpression(n) || n.kind === KIND.JsxText || n.kind === KIND.JsxExpression) return expr(n, sf);
      return other(n, sf);
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Parses a source file with `typescript5` into the normalized tree of the scanner core.
 * @param file File name. The extension selects TSX or TS.
 * @param source File text.
 * @returns The Program node.
 */
export function parseNormalized(file: string, source: string): N {
  const kind = /\.[cm]?jsx?$/.test(file) ? ts.ScriptKind.JSX : file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, /\.[jt]sx$/.test(file) ? ts.ScriptKind.TSX : kind);
  return { type: "Program", body: sf.statements.map((x) => conv(x, sf)).filter(Boolean), start: 0, end: source.length };
}

const NON_CODE_EXT = /\.(json|css|scss|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|mp3|mp4|md)$/;
let workspaceDirs: Map<string, string> | null = null;

function workspaceMap(): Map<string, string> {
  if (workspaceDirs) return workspaceDirs;
  workspaceDirs = new Map();
  const pkgs = join(APP_ROOT, "../../packages");
  for (const e of readdirSync(pkgs, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    try {
      const name = JSON.parse(readFileSync(join(pkgs, e.name, "package.json"), "utf8")).name as string;
      workspaceDirs.set(name, join(pkgs, e.name));
    } catch { /* a folder without package.json is not a package */ }
  }
  return workspaceDirs;
}

const CODE = /\.[cm]?[jt]sx?$/;

function pick(target: unknown): string | null {
  if (typeof target === "string") return target;
  if (target && typeof target === "object") {
    const t = target as Record<string, unknown>;
    return pick(t.import ?? t.default ?? t.types);
  }
  return null;
}

function resolveWorkspace(spec: string): string | null {
  const m = /^(@reading-advantage\/[^/]+)(?:\/(.*))?$/.exec(spec);
  if (!m) return null;
  const dir = workspaceMap().get(m[1]);
  if (!dir) return null;
  const sub = m[2] ?? "";
  const bases: string[] = [];
  try {
    const exportsMap = (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { exports?: Record<string, unknown> }).exports;
    const target = pick(exportsMap?.[sub ? `./${sub}` : "."]);
    if (target) bases.push(join(dir, target.replace(/^\.\/dist\//, "./src/").replace(/\.(d\.ts|m?js)$/, "")));
  } catch { /* a package without exports falls back to the folder layout */ }
  bases.push(...(sub ? [join(dir, "src", sub), join(dir, sub)] : [join(dir, "src/index"), join(dir, "lib/index"), join(dir, "index")]));
  for (const b of bases) {
    for (const c of [b, `${b}.ts`, `${b}.tsx`, join(b, "index.ts"), join(b, "index.tsx"), `${b}.d.ts`]) {
      if (CODE.test(c) && existsSync(c) && statSync(c).isFile()) return c;
    }
  }
  return null;
}

function declarationFile(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(APP_ROOT, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  return [`${base}.d.ts`, join(base, "index.d.ts")].find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

/**
 * Creates the production host of Reading: real files, the `resolveSpecifier` helper and its static edges.
 * @returns The host for `createProject`.
 */
export function createAppHost(): Host {
  return {
    read: (file) => { try { return readFileSync(file, "utf8"); } catch { return null; } },
    resolve: (from, spec) => {
      if (NON_CODE_EXT.test(spec)) return null;
      if (spec.startsWith("@reading-advantage/")) return resolveWorkspace(spec);
      const hit = resolveSpecifier(from, spec) ?? (/\.m?js$/.test(spec) ? resolveSpecifier(from, spec.replace(/\.m?js$/, "")) : null) ?? declarationFile(from, spec);
      return hit && !NON_CODE_EXT.test(hit) ? hit : null;
    },
    staticTargets: (file) => { try { return listValueEdges(file).filter((t) => !NON_CODE_EXT.test(t)); } catch { return []; } },
  };
}

/**
 * Lists production files of the Reading app.
 * @returns Absolute paths of production modules.
 */
export function listAppFiles(): string[] {
  return listProductionFiles(APP_ROOT, (d) => readdirSync(d, { withFileTypes: true }).map((e) => ({ name: e.name, dir: e.isDirectory() })));
}

/**
 * Scans the whole Reading app.
 * @returns The project after all production files and their imports are loaded.
 */
export function scanReadingApp(): Project {
  const project = createProject(createAppHost(), parseNormalized, READING_SCAN_CONFIG);
  project.load(listAppFiles());
  return project;
}

/** Fixture rules. Both apps use the same list, so equivalent fixtures give equal rows. */
const FIXTURE_TWO_SEGMENT = ["pages", "components", "Lesson"];

/**
 * Scans in-memory fixture files with the `typescript5` parser.
 * @param files Virtual files by absolute path, for example `/fx/page.tsx`.
 * @returns The loaded project.
 */
export function scanFixture(files: Record<string, string>): Project {
  const project = createProject(createMemoryHost(files), parseNormalized, { twoSegment: FIXTURE_TWO_SEGMENT, root: "/fx", localeRoot: "/fx/app" });
  project.load(Object.keys(files));
  return project;
}
// ---------------------------------------------------------------------------------------------
// Scanner core. The core text is the same in both apps; only the parser adapter above differs.
// It reads a normalized ESTree-like tree, so equivalent fixtures prove the two adapters agree.
// ---------------------------------------------------------------------------------------------

/** A node of the normalized tree. */
type N = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Source of files and specifier resolution. A test host reads an in-memory map. */
export interface Host {
  /** Returns the file text, or null when the file is absent. */
  read(file: string): string | null;
  /** Resolves a specifier from a file. Returns null for a package or a missing file. */
  resolve(from: string, specifier: string): string | null;
  /** Local static value targets of a file from the app helper. The AST edges come in addition. */
  staticTargets?(file: string): string[];
}

/** App rules for the scan. */
export interface ScanConfig {
  /** First segments that split at the second segment (FR-1). Other groups use the first segment. */
  twoSegment: readonly string[];
  /** Folder prefix for relative file ids in rows. */
  root: string;
  /** Folder of the localized route tree (`app/[locale]`). Empty when the fixture has no routes. */
  localeRoot?: string;
  /** Repository root. A workspace file under it gets a `../../` relative id. */
  repoRoot?: string;
}

/** Input class of a translation site (FR-3). */
export type SiteClass = "scoped" | "unscoped" | "variable" | "prop" | "raw" | "server" | "unresolved";

/** One classified translation site. */
export interface Site {
  id: string;
  file: string;
  line: number;
  expr: string;
  cls: SiteClass;
  method: "call" | "raw" | "rich" | "markup" | "has" | "factory";
  factory: "hook" | "get";
  /** Translator origin: how the scope was found. */
  origin: "scoped" | "unscoped" | "variable" | "prop" | "none";
  /** Finite full-path alternatives. Equal to the scope when the key is not finite. */
  paths: string[];
  /** Group prefixes at the FR-1 depth. */
  prefixes: string[];
  /** True when the read covers a whole object above the group depth. */
  whole: boolean;
  /** False when several scope alternatives make the key paths a cross product (no exact path check). */
  exact: boolean;
  /** Reason for an unresolved site. */
  reason?: string;
}

/** A site with its reach through the localized route tree. */
export interface SiteRow extends Site {
  /** Layout ids that render this site in a client module. */
  clientLayouts: string[];
  /** Route entries that render this site in a client module. */
  clientRoutes: string[];
  /** True when a server module reaches this site. */
  serverReached: boolean;
  /** True when no route entry reaches the file. */
  unreachable: boolean;
}

/** One localized route entry file with its owning layout. */
export interface RouteRow {
  file: string;
  route: string;
  kind: string;
  layout: string;
}

/** Needs of one layout before inherited groups are removed. */
export interface LayoutNeeds {
  /** Parent layout ids, nearest last, root first. */
  chain: string[];
  /** Client group prefixes that the layout and its owned entries render. */
  needs: string[];
  /** Entry groups: the needs without groups that an ancestor entry already covers. */
  entry: string[];
  /** Group prefixes that only server code reads under this layout. */
  serverOnly: string[];
  /** Full paths behind each needed group, from the client sites of the layout. */
  paths: Record<string, string[]>;
}

/** Result of a whole-app inventory. */
export interface Inventory {
  sites: SiteRow[];
  routes: RouteRow[];
  layouts: Record<string, LayoutNeeds>;
  /** Every factory call location found in the syntax tree, for the independent comparison. */
  factoryCalls: { file: string; line: number }[];
  /** Local, alias, workspace or dynamic specifiers that did not resolve to a file. */
  unresolvedEdges: { file: string; spec: string }[];
  /** Files that at least one route entry reaches. */
  reachedFiles: string[];
}

const FACTORIES: Record<string, { factory: "hook" | "get"; arg: "namespace" | "none" }> = {
  useScopedI18n: { factory: "hook", arg: "namespace" },
  useI18n: { factory: "hook", arg: "none" },
  getScopedI18n: { factory: "get", arg: "namespace" },
  getI18n: { factory: "get", arg: "none" },
  useTranslations: { factory: "hook", arg: "namespace" },
  getTranslations: { factory: "get", arg: "namespace" },
};
const METHODS = new Set(["raw", "rich", "markup", "has"]);
const ENTRY_NAMES = new Set(["page", "layout", "template", "default", "loading", "error", "not-found", "global-error"]);
const SKIP_KEYS = new Set(["parent", "loc", "typeAnnotation", "typeArguments", "typeParameters", "returnType", "decorators"]);
const FN_TYPES = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const WRAPPERS = new Set(["TSAsExpression", "TSSatisfiesExpression", "TSNonNullExpression", "TSTypeAssertion", "ParenthesizedExpression", "ChainExpression", "AwaitExpression"]);
const MAX_ALTERNATIVES = 64;
const NON_CODE = /\.(json|css|scss|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|mp3|mp4|md)$/;

interface Decl {
  kind: "var" | "param" | "destructured" | "import" | "func" | "unknown";
  node?: N;
  init?: N | null;
  assigns?: N[];
  fn?: N;
  index?: number;
  prop?: string;
  defaultValue?: N;
  typeText?: string;
  spec?: string;
  name?: string;
  ctx?: Ctx;
}
interface Scope { parent: Scope | null; decls: Map<string, Decl> }
interface Ctx { file: FileInfo; scope: Scope }
interface Val { node: N; ctx: Ctx }
interface Edge { kind: "value" | "dynamic" | "reexport" | "reexport-all"; spec: string; target: string | null; names: string[] | "*"; map?: [string, string][] }
interface CallerRec { ctx: Ctx; args: N[] | null; jsx: Map<string, N> | null; open: boolean }
interface View { get(name: string): Val[] | null; values(): Val[] | null }
interface Tr { scopes: string[] | null; origin: "scoped" | "unscoped" | "variable" | "prop"; factory: "hook" | "get"; scopeText?: string }
interface KeyInfo { alts: string[] | null; syntactic: boolean; prefix: string | null }
interface RawSite { node: N; ctx: Ctx; kind: "call" | "member" | "factory" | "useMessages" }
interface FileInfo {
  file: string;
  rel: string;
  source: string;
  lineStarts: number[];
  directive: "client" | "server" | null;
  edges: Edge[];
  imports: Map<string, { spec: string; name: string }>;
  exports: Map<string, { local?: string; reexport?: { spec: string; name: string }; node?: N }>;
  program: Scope;
  calls: { node: N; ctx: Ctx }[];
  jsx: { node: N; ctx: Ctx }[];
  returns: Map<N, { expr: N; ctx: Ctx }[]>;
  fnCtx: Map<N, Ctx>;
  objectFns: Map<string, N[]>;
  boundFactory: Set<N>;
  typeAliases: Map<string, string>;
}
interface Guard { seen: Set<N>; depth: number }

/** The parser adapter of an app: source text in, normalized tree out. */
export type Parse = (file: string, source: string) => N;

function unwrap(n: N): N {
  let x = n;
  while (x && WRAPPERS.has(x.type)) x = x.expression ?? x.argument;
  return x;
}

function kids(n: N): N[] {
  const out: N[] = [];
  for (const k in n) {
    if (SKIP_KEYS.has(k)) continue;
    const v = n[k];
    if (Array.isArray(v)) {
      for (const x of v) if (x && typeof x === "object" && typeof x.type === "string") out.push(x);
    } else if (v && typeof v === "object" && typeof v.type === "string") out.push(v);
  }
  return out;
}

function propName(p: N): string | null {
  if (p.computed && p.key?.type !== "Literal") return null;
  const k = p.key;
  if (!k) return null;
  if (k.type === "Identifier") return k.name;
  if (k.type === "Literal") return String(k.value);
  return null;
}

function isFn(n: N): boolean {
  return !!n && FN_TYPES.has(n.type);
}

function fnOfValue(n: N): N | null {
  const x = unwrap(n);
  if (!x) return null;
  if (isFn(x)) return x;
  if (x.type === "CallExpression") for (const a of x.arguments) { const f = fnOfValue(a); if (f) return f; }
  return null;
}

function literalUnion(text: string | undefined): string[] | null {
  if (!text) return null;
  const parts = text.replace(/^\s*:\s*/, "").split("|").map((s) => s.trim());
  const out: string[] = [];
  for (const p of parts) {
    const m = /^(["'])((?:(?!\1).)*)\1$/.exec(p);
    if (!m) return null;
    out.push(m[2]);
  }
  return out.length ? out : null;
}

function union(lists: (string[] | null)[]): string[] | null {
  const out = new Set<string>();
  for (const l of lists) {
    if (!l) return null;
    for (const s of l) out.add(s);
    if (out.size > MAX_ALTERNATIVES) return null;
  }
  return [...out];
}

function lineOf(fi: FileInfo, offset: number): number {
  let lo = 0;
  let hi = fi.lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (fi.lineStarts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

function lookup(sc: Scope | null, name: string): { decl: Decl; scope: Scope } | null {
  for (let s = sc; s; s = s.parent) {
    const d = s.decls.get(name);
    if (d) return { decl: d, scope: s };
  }
  return null;
}

/** Strips repeated whitespace and cuts a source snippet for a row. */
function snippet(fi: FileInfo, n: N): string {
  return fi.source.slice(n.start, n.end).replace(/\s+/g, " ").slice(0, 120);
}

/**
 * Builds the file info: bindings, edges, exports, calls and JSX elements with their scopes.
 * @param file Absolute path of the file.
 * @param source File text.
 * @param program Normalized tree of the file.
 * @param cfg Scan rules.
 * @returns The file info for the project.
 */
function analyzeFile(file: string, source: string, program: N, cfg: ScanConfig): FileInfo {
  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) === 10) lineStarts.push(i + 1);
  const root: Scope = { parent: null, decls: new Map() };
  const fi: FileInfo = {
    file, rel: file.startsWith(cfg.root + "/") ? file.slice(cfg.root.length + 1) : cfg.repoRoot && file.startsWith(cfg.repoRoot + "/") ? `../../${file.slice(cfg.repoRoot.length + 1)}` : file,
    source, lineStarts, directive: null, edges: [], imports: new Map(), exports: new Map(), program: root,
    calls: [], jsx: [], returns: new Map(), fnCtx: new Map(), objectFns: new Map(), boundFactory: new Set(), typeAliases: new Map(),
  };
  for (const st of program.body ?? []) {
    if (st.type === "ExpressionStatement" && st.expression?.type === "Literal" && typeof st.expression.value === "string") {
      if (st.expression.value === "use client") fi.directive = "client";
      else if (st.expression.value === "use server") fi.directive = "server";
    } else break;
  }

  const curFn: N[] = [];
  const bindFactory = (e: N) => { const u = unwrap(e); if (u?.type === "CallExpression") fi.boundFactory.add(u); };
  const declarePattern = (p: N, sc: Scope, mk: (name: string, prop: string | undefined, def: N | undefined) => Decl) => {
    if (!p) return;
    if (p.type === "Identifier") sc.decls.set(p.name, mk(p.name, undefined, undefined));
    else if (p.type === "AssignmentPattern" && p.left?.type === "Identifier") sc.decls.set(p.left.name, mk(p.left.name, undefined, p.right));
    else if (p.type === "ObjectPattern") {
      for (const pr of p.properties) {
        const key = pr.type === "Property" ? propName(pr) : null;
        const v = pr.type === "Property" ? pr.value : null;
        if (key && v?.type === "Identifier") sc.decls.set(v.name, mk(v.name, key, undefined));
        else if (key && v?.type === "AssignmentPattern" && v.left?.type === "Identifier") sc.decls.set(v.left.name, mk(v.left.name, key, v.right));
        else markUnknown(v ?? pr.argument, sc);
      }
    } else markUnknown(p, sc);
  };
  const markUnknown = (p: N, sc: Scope) => {
    if (!p) return;
    if (p.type === "Identifier") sc.decls.set(p.name, { kind: "unknown" });
    else if (p.type === "AssignmentPattern") markUnknown(p.left, sc);
    else if (p.type === "RestElement") markUnknown(p.argument, sc);
    else if (p.type === "ArrayPattern") for (const e of p.elements) markUnknown(e, sc);
    else if (p.type === "ObjectPattern") for (const pr of p.properties) markUnknown(pr.value ?? pr.argument, sc);
  };

  const visit = (n: N, sc: Scope): void => {
    if (!n || typeof n.type !== "string") return;
    switch (n.type) {
      case "ImportDeclaration": {
        const spec = n.source.value as string;
        const typeDecl = n.importKind === "type";
        const names: string[] = [];
        for (const s of n.specifiers ?? []) {
          const local = s.local?.name as string;
          const typed = typeDecl || s.importKind === "type";
          const name = s.type === "ImportDefaultSpecifier" ? "default" : s.type === "ImportNamespaceSpecifier" ? "*" : (s.imported?.name ?? s.imported?.value);
          if (!typed) { names.push(name); fi.imports.set(local, { spec, name }); sc.decls.set(local, { kind: "import", spec, name }); }
          else sc.decls.set(local, { kind: "unknown" });
        }
        if (!typeDecl && ((n.specifiers ?? []).length === 0 || names.length > 0)) fi.edges.push({ kind: "value", spec, target: null, names: (n.specifiers ?? []).length === 0 ? "*" : names });
        return;
      }
      case "ExportAllDeclaration":
        if (n.exportKind !== "type") fi.edges.push({ kind: "reexport-all", spec: n.source.value, target: null, names: "*" });
        return;
      case "ExportNamedDeclaration": {
        if (n.exportKind === "type") return;
        if (n.source) {
          const map: [string, string][] = [];
          for (const s of n.specifiers ?? []) {
            if (s.exportKind === "type") continue;
            const local = s.local?.name ?? s.local?.value;
            const exported = s.exported?.name ?? s.exported?.value;
            map.push([local, exported]);
            fi.exports.set(exported, { reexport: { spec: n.source.value, name: local } });
          }
          fi.edges.push({ kind: "reexport", spec: n.source.value, target: null, names: "*", map });
          return;
        }
        for (const s of n.specifiers ?? []) fi.exports.set(s.exported?.name ?? s.exported?.value, { local: s.local?.name ?? s.local?.value });
        const d = n.declaration;
        if (d) {
          if (d.type === "VariableDeclaration") for (const dc of d.declarations) { if (dc.id?.type === "Identifier") fi.exports.set(dc.id.name, { local: dc.id.name }); }
          else if (d.id?.name) fi.exports.set(d.id.name, { local: d.id.name });
          visit(d, sc);
        }
        return;
      }
      case "ExportDefaultDeclaration": {
        const d = n.declaration;
        if (d?.type === "Identifier") fi.exports.set("default", { local: d.name });
        else { fi.exports.set("default", { node: d }); if (d?.type === "FunctionDeclaration" && d.id) { sc.decls.set(d.id.name, { kind: "func", fn: d }); } visit(d, sc); }
        return;
      }
      case "ImportExpression": {
        const s = unwrap(n.source);
        if (s?.type === "Literal" && typeof s.value === "string") fi.edges.push({ kind: "dynamic", spec: s.value, target: null, names: "*" });
        else if (s?.type === "TemplateLiteral" && s.expressions.length === 0) fi.edges.push({ kind: "dynamic", spec: s.quasis[0].value.cooked, target: null, names: "*" });
        else fi.edges.push({ kind: "dynamic", spec: `<${fi.source.slice(s?.start ?? 0, s?.end ?? 0).slice(0, 60)}>`, target: null, names: "*" });
        visit(n.source, sc);
        return;
      }
      case "VariableDeclaration": {
        for (const d of n.declarations) {
          const kind = n.kind as string;
          if (d.id?.type === "ObjectPattern" || d.id?.type === "AssignmentPattern") {
            declarePattern(d.id, sc, (name, prop) => ({ kind: "destructured", init: d.init, prop, ctx: { file: fi, scope: sc }, name }));
          } else if (d.id?.type === "ArrayPattern") {
            const call = unwrap(d.init);
            const arr = call?.type === "CallExpression" && call.callee?.type === "MemberExpression" && call.callee.object?.name === "Promise" && call.callee.property?.name === "all" ? unwrap(call.arguments[0]) : null;
            d.id.elements.forEach((el: N, i: number) => {
              const item = arr?.type === "ArrayExpression" ? arr.elements[i] : null;
              if (el?.type === "Identifier" && item) {
                sc.decls.set(el.name, { kind: "var", init: item, assigns: [], node: { kind }, ctx: { file: fi, scope: sc } });
                bindFactory(item);
              } else markUnknown(el, sc);
            });
          } else if (d.id?.type === "Identifier") {
            sc.decls.set(d.id.name, { kind: "var", init: d.init, assigns: [], node: { kind }, ctx: { file: fi, scope: sc } });
            if (d.init) bindFactory(d.init);
          } else markUnknown(d.id, sc);
          if (d.init) visit(d.init, sc);
        }
        return;
      }
      case "FunctionDeclaration":
      case "FunctionExpression":
      case "ArrowFunctionExpression": {
        if (n.type === "FunctionDeclaration" && n.id?.name) sc.decls.set(n.id.name, { kind: "func", fn: n });
        const fsc: Scope = { parent: sc, decls: new Map() };
        fi.fnCtx.set(n, { file: fi, scope: fsc });
        fi.returns.set(n, []);
        n.params.forEach((p: N, i: number) => {
          const tp = p.type === "AssignmentPattern" ? p.left : p;
          const tt = tp?.typeAnnotation ? fi.source.slice(tp.typeAnnotation.start, tp.typeAnnotation.end) : undefined;
          declarePattern(p, fsc, (name, prop, def) => ({ kind: "param", fn: n, index: i, prop, defaultValue: def, typeText: tt, name }));
        });
        curFn.push(n);
        if (n.body?.type === "BlockStatement") for (const st of n.body.body) visit(st, fsc);
        else if (n.body) { fi.returns.get(n)!.push({ expr: n.body, ctx: { file: fi, scope: fsc } }); bindFactory(n.body); visit(n.body, fsc); }
        curFn.pop();
        return;
      }
      case "BlockStatement":
      case "ForStatement":
      case "ForInStatement":
      case "ForOfStatement":
      case "CatchClause":
      case "SwitchStatement":
      case "StaticBlock": {
        const bsc: Scope = { parent: sc, decls: new Map() };
        if (n.type === "CatchClause") markUnknown(n.param, bsc);
        for (const k of kids(n)) visit(k, bsc);
        return;
      }
      case "ReturnStatement": {
        const f = curFn[curFn.length - 1];
        if (f && n.argument) { fi.returns.get(f)!.push({ expr: n.argument, ctx: { file: fi, scope: sc } }); bindFactory(n.argument); }
        break;
      }
      case "AssignmentExpression":
        if (n.left?.type === "Identifier") {
          const l = lookup(sc, n.left.name);
          if (l?.decl.kind === "var") l.decl.assigns!.push(n.right);
        }
        break;
      case "Property": {
        const f = fnOfValue(n.value);
        const key = f ? propName(n) : null;
        if (f && key) { const l = fi.objectFns.get(key) ?? []; l.push(f); fi.objectFns.set(key, l); }
        break;
      }
      case "CallExpression":
        fi.calls.push({ node: n, ctx: { file: fi, scope: sc } });
        if (n.callee?.type === "Identifier" && n.callee.name === "require" && n.arguments[0]?.type === "Literal" && typeof n.arguments[0].value === "string") {
          fi.edges.push({ kind: "value", spec: n.arguments[0].value, target: null, names: "*" });
        }
        break;
      case "JSXElement":
        fi.jsx.push({ node: n, ctx: { file: fi, scope: sc } });
        break;
      default:
    }
    for (const k of kids(n)) visit(k, sc);
  };
  for (const st of program.body ?? []) visit(st, root);
  return fi;
}

/** A scan of an app (or a fixture): load files, then query sites and reach. */
export interface Project {
  /** Loads files and everything that they import. Call once. */
  load(files: string[]): void;
  /** Classified translation sites of every loaded file. */
  sites(): Site[];
  /** Every factory call location of the loaded files. */
  factoryCalls(): { file: string; line: number }[];
  /** Files reached from an entry file, with the module kinds that reach them. */
  reach(entry: string): Map<string, Set<"server" | "client">>;
  /** The whole-app inventory through the localized route tree. */
  inventory(): Inventory;
}

/**
 * Creates a project over a host and a parser.
 * @param host File reader and specifier resolver.
 * @param parse Parser adapter that returns the normalized tree.
 * @param cfg Scan rules of the app.
 * @returns The project.
 */
export function createProject(host: Host, parse: Parse, cfg: ScanConfig): Project {
  const files = new Map<string, FileInfo>();
  const callers = new Map<N, CallerRec[]>();
  let finalized = false;
  const siteCache: Site[] = [];
  const declTr = new Map<Decl, Tr[] | null>();

  const getFile = (file: string): FileInfo | null => {
    const hit = files.get(file);
    if (hit) return hit;
    const source = host.read(file);
    if (source === null) return null;
    const fi = analyzeFile(file, source, parse(file, source), cfg);
    files.set(file, fi);
    return fi;
  };
  const resolveEdges = (fi: FileInfo) => {
    for (const e of fi.edges) e.target = host.resolve(fi.file, e.spec);
    for (const t of host.staticTargets?.(fi.file) ?? []) {
      if (!fi.edges.some((e) => e.target === t && e.kind === "value")) fi.edges.push({ kind: "value", spec: t, target: t, names: "*" });
    }
  };

  const load = (list: string[]) => {
    const queue = [...list];
    const seen = new Set<string>();
    while (queue.length) {
      const f = queue.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      const fi = getFile(f);
      if (!fi) continue;
      resolveEdges(fi);
      for (const e of fi.edges) if (e.target && !seen.has(e.target)) queue.push(e.target);
    }
    finalize();
  };

  // ---- function and caller resolution ----
  const exportedFn = (fi: FileInfo, name: string, guard: Set<string>): FileInfoFn[] => {
    const key = `${fi.file}#${name}`;
    if (guard.has(key)) return [];
    guard.add(key);
    const ex = fi.exports.get(name);
    if (ex?.local) { const l = lookup(fi.program, ex.local); return l ? fnsOfDecl(l.decl, fi, guard) : []; }
    if (ex?.node) { const f = fnOfValue(ex.node); return f ? [{ fn: f, file: fi }] : []; }
    if (ex?.reexport) {
      const e = fi.edges.find((x) => x.spec === ex.reexport!.spec && (x.kind === "reexport"));
      const t = e?.target ? getFile(e.target) : null;
      return t ? exportedFn(t, ex.reexport.name, guard) : [];
    }
    const out: FileInfoFn[] = [];
    for (const e of fi.edges) if (e.kind === "reexport-all" && e.target) { const t = getFile(e.target); if (t) out.push(...exportedFn(t, name, guard)); }
    return out;
  };
  interface FileInfoFn { fn: N; file: FileInfo }
  const fnsOfDecl = (d: Decl, fi: FileInfo, guard: Set<string>): FileInfoFn[] => {
    if (d.kind === "func") return [{ fn: d.fn, file: fi }];
    if (d.kind === "var" && d.init) {
      const u = unwrap(d.init);
      const f = fnOfValue(u);
      if (f) return [{ fn: f, file: fi }];
      if (u?.type === "Identifier") { const l = lookup(d.ctx!.scope, u.name); return l ? fnsOfDecl(l.decl, fi, guard) : []; }
      return [];
    }
    if (d.kind === "import") {
      const e = fi.edges.find((x) => x.spec === d.spec && x.kind === "value");
      const t = e?.target ? getFile(e.target) : null;
      return t ? exportedFn(t, d.name!, guard) : [];
    }
    return [];
  };
  const resolveFns = (callee: N, ctx: Ctx): FileInfoFn[] => {
    const c = unwrap(callee);
    if (!c) return [];
    if (c.type === "Identifier" || c.type === "JSXIdentifier") {
      const l = lookup(ctx.scope, c.name);
      return l ? fnsOfDecl(l.decl, ctx.file, new Set()) : [];
    }
    if (c.type === "MemberExpression" && !c.computed && c.property?.type === "Identifier") {
      return (ctx.file.objectFns.get(c.property.name) ?? []).map((fn) => ({ fn, file: ctx.file }));
    }
    return [];
  };

  function finalize() {
    if (finalized) return;
    finalized = true;
    for (const fi of files.values()) {
      for (const { node, ctx } of fi.calls) {
        const defs = resolveFns(node.callee, ctx);
        if (!defs.length) continue;
        const open = node.arguments.some((a: N) => a.type === "SpreadElement");
        for (const d of defs) {
          const l = callers.get(d.fn) ?? [];
          l.push({ ctx, args: node.arguments, jsx: null, open });
          callers.set(d.fn, l);
        }
      }
      for (const { node, ctx } of fi.jsx) {
        const opening = node.openingElement;
        if (opening?.name?.type !== "JSXIdentifier") continue;
        const defs = resolveFns(opening.name, ctx);
        if (!defs.length) continue;
        const attrs = new Map<string, N>();
        let open = false;
        for (const a of opening.attributes ?? []) {
          if (a.type !== "JSXAttribute") { open = true; continue; }
          const name = a.name?.name as string;
          const v = a.value;
          attrs.set(name, v?.type === "JSXExpressionContainer" ? v.expression : v ?? { type: "Literal", value: true, start: 0, end: 0 });
        }
        for (const d of defs) {
          const l = callers.get(d.fn) ?? [];
          l.push({ ctx, args: null, jsx: attrs, open });
          callers.set(d.fn, l);
        }
      }
    }
  }

  // ---- evaluation ----
  const enter = (g: Guard, n: N): Guard | null => {
    if (g.seen.has(n) || g.depth > 18) return null;
    return { seen: new Set(g.seen).add(n), depth: g.depth + 1 };
  };

  const viewOfObject = (o: N, ctx: Ctx): View => {
    const props = o.properties as N[];
    const open = props.some((p) => p.type !== "Property");
    return {
      get: (name) => {
        const out: Val[] = [];
        for (const p of props) {
          if (p.type !== "Property") continue;
          if (propName(p) === name) out.push({ node: p.value, ctx });
        }
        return out.length ? out : open ? null : [];
      },
      values: () => (open ? null : props.map((p) => ({ node: p.value, ctx }))),
    };
  };
  const viewOfJsx = (attrs: Map<string, N>, ctx: Ctx, open: boolean): View => ({
    get: (name) => (attrs.has(name) ? [{ node: attrs.get(name), ctx }] : open ? null : []),
    values: () => null,
  });

  const paramVals = (d: Decl): Val[] | null => {
    const recs = callers.get(d.fn);
    if (!recs?.length) return null;
    const out: Val[] = [];
    for (const r of recs) {
      if (d.prop === undefined) {
        if (r.jsx) { return null; }
        if (r.open || !r.args || d.index! >= r.args.length) { if (r.open) return null; continue; }
        out.push({ node: r.args[d.index!], ctx: r.ctx });
      } else {
        let view: View | null = null;
        if (r.jsx) view = viewOfJsx(r.jsx, r.ctx, r.open);
        else if (r.args && d.index! < r.args.length) {
          const vs = objs(r.args[d.index!], r.ctx, { seen: new Set(), depth: 0 });
          if (!vs || vs.length !== 1) return null;
          view = vs[0];
        } else continue;
        const got = view.get(d.prop);
        if (got === null) return null;
        out.push(...got);
      }
    }
    return out;
  };

  function objs(n0: N, ctx: Ctx, g0: Guard): View[] | null {
    const n = unwrap(n0);
    if (!n) return null;
    const g = enter(g0, n);
    if (!g) return null;
    if (n.type === "ObjectExpression") return [viewOfObject(n, ctx)];
    if (n.type === "ConditionalExpression") { const a = objs(n.consequent, ctx, g); const b = objs(n.alternate, ctx, g); return a && b ? [...a, ...b] : null; }
    if (n.type === "LogicalExpression") { const a = objs(n.left, ctx, g); const b = objs(n.right, ctx, g); return a && b ? [...a, ...b] : null; }
    if (n.type === "Identifier") {
      const l = lookup(ctx.scope, n.name);
      if (!l) return null;
      const d = l.decl;
      if (d.kind === "var" && d.init) return objs(d.init, d.ctx!, g);
      if (d.kind === "param" && d.prop === undefined) {
        const recs = callers.get(d.fn);
        if (!recs?.length) return null;
        const out: View[] = [];
        for (const r of recs) {
          if (r.jsx) { if (d.index !== 0) return null; out.push(viewOfJsx(r.jsx, r.ctx, r.open)); continue; }
          if (r.open || !r.args || d.index! >= r.args.length) { if (r.open) return null; continue; }
          const v = objs(r.args[d.index!], r.ctx, g);
          if (!v) return null;
          out.push(...v);
        }
        return out;
      }
      if (d.kind === "param" || d.kind === "destructured") {
        const vals = d.kind === "param" ? paramVals(d) : memberVals(d, g);
        if (!vals) return null;
        const out: View[] = [];
        for (const v of vals) { const o = objs(v.node, v.ctx, g); if (!o) return null; out.push(...o); }
        return out;
      }
      return null;
    }
    if (n.type === "MemberExpression") {
      const base = objs(n.object, ctx, g);
      if (!base) return null;
      const out: View[] = [];
      for (const v of base) {
        const name = !n.computed && n.property?.type === "Identifier" ? n.property.name : n.property?.type === "Literal" ? String(n.property.value) : null;
        const vals = name !== null ? v.get(name) : v.values();
        if (!vals) return null;
        for (const x of vals) { const o = objs(x.node, x.ctx, g); if (!o) return null; out.push(...o); }
      }
      return out;
    }
    return null;
  }

  function memberVals(d: Decl, g: Guard): Val[] | null {
    if (!d.init || d.prop === undefined) return null;
    const vs = objs(d.init, d.ctx!, g);
    if (!vs) return null;
    const out: Val[] = [];
    for (const v of vs) { const x = v.get(d.prop); if (!x) return null; out.push(...x); }
    return out;
  }

  function ev(n0: N, ctx: Ctx, g0: Guard): string[] | null {
    const n = unwrap(n0);
    if (!n) return null;
    const g = enter(g0, n);
    if (!g) return null;
    switch (n.type) {
      case "Literal": return typeof n.value === "string" || typeof n.value === "number" ? [String(n.value)] : null;
      case "TemplateLiteral": {
        let acc: string[] = [""];
        for (let i = 0; i < n.quasis.length; i++) {
          const q = n.quasis[i].value?.cooked ?? "";
          acc = acc.map((s) => s + q);
          if (i < n.expressions.length) {
            const part = ev(n.expressions[i], ctx, g);
            if (!part) return null;
            acc = acc.flatMap((s) => part.map((p) => s + p));
            if (acc.length > MAX_ALTERNATIVES) return null;
          }
        }
        return acc;
      }
      case "BinaryExpression": {
        if (n.operator !== "+") return null;
        const a = ev(n.left, ctx, g); const b = ev(n.right, ctx, g);
        return a && b && a.length * b.length <= MAX_ALTERNATIVES ? a.flatMap((x) => b.map((y) => x + y)) : null;
      }
      case "ConditionalExpression": return union([ev(n.consequent, ctx, g), ev(n.alternate, ctx, g)]);
      case "LogicalExpression": return n.operator === "&&" ? ev(n.right, ctx, g) : union([ev(n.left, ctx, g), ev(n.right, ctx, g)]);
      case "Identifier": {
        const l = lookup(ctx.scope, n.name);
        if (!l) return null;
        const d = l.decl;
        if (d.kind === "var" && d.init) return union([ev(d.init, d.ctx!, g), ...(d.assigns ?? []).map((a) => ev(a, d.ctx!, g))]);
        if (d.kind === "param") {
          const def = d.defaultValue ? ev(d.defaultValue, { file: ctx.file, scope: l.scope }, g) : [];
          const vals = paramVals(d);
          const fromCallers = vals ? union(vals.map((v) => ev(v.node, v.ctx, g))) : null;
          const lit = literalUnion(d.typeText);
          const main = fromCallers ?? lit;
          if (!main) return null;
          return union([main, ...(d.defaultValue ? [def] : [])]);
        }
        if (d.kind === "destructured") {
          const vals = memberVals(d, g);
          return vals ? union(vals.map((v) => ev(v.node, v.ctx, g))) : null;
        }
        return null;
      }
      case "MemberExpression": {
        const base = objs(n.object, ctx, g);
        if (!base) return null;
        const name = !n.computed && n.property?.type === "Identifier" ? n.property.name : n.property?.type === "Literal" ? String(n.property.value) : null;
        const lists: (string[] | null)[] = [];
        for (const v of base) {
          const vals = name !== null ? v.get(name) : v.values();
          if (!vals) return null;
          for (const x of vals) lists.push(ev(x.node, x.ctx, g));
        }
        return lists.length ? union(lists) : null;
      }
      default: return null;
    }
  }

  const calleeFactory = (call: N, fi: FileInfo): string | null => {
    const c = unwrap(call.callee);
    if (c?.type !== "Identifier") return null;
    const name = fi.imports.get(c.name)?.name ?? c.name;
    return FACTORIES[name] ? name : null;
  };

  const factoryTr = (call: N, name: string, ctx: Ctx, g: Guard): Tr => {
    const def = FACTORIES[name];
    if (def.arg === "none") return { scopes: [""], origin: "unscoped", factory: def.factory };
    const a0 = call.arguments[0];
    if (!a0) return { scopes: [""], origin: "unscoped", factory: def.factory };
    const u = unwrap(a0);
    if (u.type === "ObjectExpression") {
      const nsProp = u.properties.find((p: N) => p.type === "Property" && propName(p) === "namespace");
      if (!nsProp) return { scopes: [""], origin: "unscoped", factory: def.factory };
      const lit = unwrap(nsProp.value);
      return { scopes: ev(nsProp.value, ctx, g), origin: lit?.type === "Literal" ? "scoped" : "variable", factory: def.factory, scopeText: snippet(ctx.file, nsProp.value) };
    }
    return { scopes: ev(a0, ctx, g), origin: u.type === "Literal" ? "scoped" : "variable", factory: def.factory, scopeText: snippet(ctx.file, a0) };
  };

  function tr(n0: N, ctx: Ctx, g0: Guard): Tr[] | null {
    const n = unwrap(n0);
    if (!n) return null;
    const g = enter(g0, n);
    if (!g) return null;
    if (n.type === "CallExpression") {
      const fac = calleeFactory(n, ctx.file);
      if (fac) return [factoryTr(n, fac, ctx, g)];
      const defs = resolveFns(n.callee, ctx);
      const out: Tr[] = [];
      for (const d of defs) for (const r of d.file.returns.get(d.fn) ?? []) { const t = tr(r.expr, r.ctx, g); if (t) out.push(...t); }
      return out.length ? out : null;
    }
    if (isFn(n)) {
      // A forwarder such as `(key, values) => t(key, values)` carries the translator `t`.
      const fctx = ctx.file.fnCtx.get(n);
      let body = n.body?.type === "BlockStatement" ? null : n.body;
      if (!body) { const rets = ctx.file.returns.get(n) ?? []; body = rets.length === 1 ? rets[0].expr : null; }
      const call = unwrap(body);
      if (fctx && call?.type === "CallExpression") return tr(call.callee, fctx, g);
      return null;
    }
    if (n.type === "ConditionalExpression" || n.type === "LogicalExpression") {
      const parts = n.type === "ConditionalExpression" ? [n.consequent, n.alternate] : [n.left, n.right];
      const out: Tr[] = [];
      for (const p of parts) { const t = tr(p, ctx, g); if (t) out.push(...t); }
      return out.length ? out : null;
    }
    if (n.type === "MemberExpression") {
      const base = objs(n.object, ctx, g);
      const name = !n.computed && n.property?.type === "Identifier" ? n.property.name : null;
      if (!base || name === null) return null;
      const out: Tr[] = [];
      for (const v of base) for (const x of v.get(name) ?? []) { const t = tr(x.node, x.ctx, g); if (t) out.push(...t); }
      return out.length ? out : null;
    }
    if (n.type === "Identifier") {
      const l = lookup(ctx.scope, n.name);
      if (!l) return null;
      return declTranslators(l.decl, g, { file: ctx.file, scope: l.scope });
    }
    return null;
  }

  function declTranslators(d: Decl, g: Guard, ctx: Ctx): Tr[] | null {
    if (declTr.has(d)) return declTr.get(d)!;
    declTr.set(d, null);
    let res: Tr[] | null = null;
    if (d.kind === "var" && d.init) res = tr(d.init, d.ctx!, g);
    else if (d.kind === "param") {
      const vals = paramVals(d);
      if (vals) {
        const out: Tr[] = [];
        for (const v of vals) { const t = tr(v.node, v.ctx, g); if (t) out.push(...t.map((x) => ({ ...x, origin: "prop" as const }))); }
        res = out.length ? out : null;
      }
    } else if (d.kind === "destructured") {
      const vals = memberVals(d, g);
      if (vals) {
        const out: Tr[] = [];
        for (const v of vals) { const t = tr(v.node, v.ctx, g); if (t) out.push(...t.map((x) => ({ ...x, origin: "prop" as const }))); }
        res = out.length ? out : null;
      }
    }
    void ctx;
    declTr.set(d, res);
    return res;
  }

  const TRANSLATOR_NAME = /^t([A-Z][A-Za-z0-9]*)?$/;
  const TRANSLATOR_TYPE = /Translat|TFunction|ReturnType<typeof (use|get)\w*(I18n|Translations)>|\bT$/;
  const translatorLike = (d: Decl, fi: FileInfo): boolean => {
    if (d.name && TRANSLATOR_NAME.test(d.name)) return true;
    if (!d.typeText) return false;
    if (TRANSLATOR_TYPE.test(d.typeText)) return true;
    const alias = fi.typeAliases.get(d.typeText.replace(/^\s*:\s*/, "").trim());
    return !!alias && TRANSLATOR_TYPE.test(alias);
  };

  const groupDepth = (first: string): number => (cfg.twoSegment.includes(first) ? 2 : 1);
  const prefixOf = (segs: string[]): string => segs.slice(0, groupDepth(segs[0])).join(".");

  /** Leading literal path of a template or concatenation, cut at the last dot. Null when none. */
  const keyPrefix = (n0: N): string | null => {
    const n = unwrap(n0);
    if (!n) return null;
    let text: string | null = null;
    if (n.type === "TemplateLiteral" && n.expressions.length > 0) text = n.quasis[0].value?.cooked ?? "";
    else if (n.type === "BinaryExpression" && n.operator === "+") {
      const l = unwrap(n.left);
      text = l?.type === "Literal" && typeof l.value === "string" ? l.value : l?.type === "TemplateLiteral" && l.expressions.length === 0 ? (l.quasis[0].value?.cooked ?? "") : null;
    }
    if (text === null) return null;
    const cut = text.lastIndexOf(".");
    return cut > 0 ? text.slice(0, cut) : null;
  };

  const isSyntacticKey = (n0: N): boolean => {
    const n = unwrap(n0);
    if (!n) return false;
    if (n.type === "Literal") return typeof n.value === "string";
    if (n.type === "TemplateLiteral") return n.expressions.every(isSyntacticKey);
    if (n.type === "ConditionalExpression") return isSyntacticKey(n.consequent) && isSyntacticKey(n.alternate);
    if (n.type === "BinaryExpression") return n.operator === "+" && isSyntacticKey(n.left) && isSyntacticKey(n.right);
    return false;
  };

  const classify = (tl: Tr[] | null, key: KeyInfo | "none", method: Site["method"], fi: FileInfo, node: N, reasonIfNone?: string): Site => {
    const base = { id: `${fi.rel}:${lineOf(fi, node.start)}:${node.start}`, file: fi.rel, line: lineOf(fi, node.start), expr: snippet(fi, node), method };
    const fail = (reason: string, factory: "hook" | "get" = "hook"): Site => (factory === "get"
      ? { ...base, cls: "server", factory, origin: tl?.[0]?.origin ?? "none", paths: [], prefixes: [], whole: false, exact: false, reason: `server-only, prefix not needed: ${reason}` }
      : { ...base, cls: "unresolved", factory, origin: "none", paths: [], prefixes: [], whole: false, exact: false, reason });
    if (!tl) return fail(reasonIfNone ?? "translator scope not resolved");
    const paths = new Set<string>();
    const prefixes = new Set<string>();
    let whole = false;
    for (const t of tl) {
      if (!t.scopes) return fail(`scope \`${t.scopeText ?? "?"}\` is not finite`, t.factory);
      for (const s of t.scopes) {
        const segs0 = s.split(".").filter(Boolean);
        const deep = segs0.length > 0 && segs0.length >= groupDepth(segs0[0]);
        let keys: (string | null)[];
        let partial = false;
        if (key === "none" || (deep && !key.syntactic)) keys = [null];
        else if (key.alts) keys = key.alts;
        else if (key.prefix) { keys = [key.prefix]; partial = true; }
        else keys = [null];
        for (const k of keys) {
          const full = k === null ? s : s ? `${s}.${k}` : k;
          const segs = full.split(".").filter(Boolean);
          if (!segs.length) return fail(`key is not finite and the scope is empty`, t.factory);
          if (segs.length >= groupDepth(segs[0])) { paths.add(full); prefixes.add(prefixOf(segs)); continue; }
          if (k === null || partial) return fail(`unbounded prefix ${full || "(root)"}`, t.factory);
          paths.add(full); prefixes.add(segs[0]); whole = true;
        }
      }
    }
    const origin = tl.some((t) => t.origin === "prop") ? "prop" : tl.some((t) => t.origin === "variable") ? "variable" : tl[0].origin;
    const factory: "hook" | "get" = tl.every((t) => t.factory === "get") ? "get" : "hook";
    const cls: SiteClass = factory === "get" ? "server" : method === "raw" || method === "rich" || method === "markup" ? "raw" : origin;
    const exact = tl.reduce((n, t) => n + (t.scopes?.length ?? 0), 0) === 1;
    return { ...base, cls, factory, origin, paths: [...paths].sort(), prefixes: [...prefixes].sort(), whole, exact };
  };

  const computeSites = (): void => {
    if (siteCache.length) return;
    const out: Site[] = [];
    for (const fi of [...files.values()].sort((a, b) => a.file.localeCompare(b.file))) {
      // type aliases are cheap text matches over the source
      for (const m of fi.source.matchAll(/\btype\s+(\w+)\s*=\s*([^;\n]+)/g)) fi.typeAliases.set(m[1], m[2]);
      for (const { node, ctx } of fi.calls) {
        const g: Guard = { seen: new Set(), depth: 0 };
        const callee = unwrap(node.callee);
        const fac = calleeFactory(node, fi);
        if (fac && !fi.boundFactory.has(node)) {
          out.push({ ...classify(null, "none", "factory", fi, node, "translator factory result is not bound to a variable"), factory: FACTORIES[fac].factory });
          continue;
        }
        if (callee?.type === "Identifier" && callee.name === "useMessages") {
          out.push(classify(null, "none", "factory", fi, node, "whole catalogue read through useMessages"));
          continue;
        }
        let method: Site["method"] = "call";
        let target: N = callee;
        if (callee?.type === "MemberExpression" && !callee.computed && callee.property?.type === "Identifier" && METHODS.has(callee.property.name)) {
          method = callee.property.name;
          target = unwrap(callee.object);
        } else if (callee?.type !== "Identifier") continue;
        if (!target) continue;
        // fast filter: the root must be a variable, a parameter or a destructured binding
        let root = target;
        while (root?.type === "MemberExpression") root = unwrap(root.object);
        if (root?.type !== "Identifier") continue;
        const l = lookup(ctx.scope, root.name);
        if (!l || !(l.decl.kind === "var" || l.decl.kind === "param" || l.decl.kind === "destructured")) continue;
        if (target.type === "Identifier" || target.type === "MemberExpression") {
          const tl = tr(target, ctx, g);
          if (!tl) {
            if (target.type === "Identifier" && (l.decl.kind === "param" || l.decl.kind === "destructured") && fi.file.startsWith(cfg.root + "/") && translatorLike(l.decl, fi)) {
              out.push(classify(null, "none", method, fi, node, "translator parameter has no resolvable caller"));
            }
            continue;
          }
          const keyNode = node.arguments[0];
          const key: KeyInfo | "none" = keyNode ? { alts: ev(keyNode, ctx, g), syntactic: isSyntacticKey(keyNode), prefix: keyPrefix(keyNode) } : "none";
          out.push(classify(tl, key, method, fi, node));
        }
      }
    }
    siteCache.push(...out);
  };

  // ---- reach ----
  const reach = (entry: string): Map<string, Set<"server" | "client">> => {
    const result = new Map<string, Set<"server" | "client">>();
    const state = new Map<string, { full: boolean; names: Set<string> }>();
    const visit = (file: string, mode: "server" | "client", names: string[] | "*") => {
      const fi = getFile(file);
      if (!fi) return;
      const m: "server" | "client" = fi.directive === "client" ? "client" : fi.directive === "server" ? "server" : mode;
      const key = `${file}|${m}`;
      let st = state.get(key);
      if (!st) { st = { full: false, names: new Set() }; state.set(key, st); }
      const set = result.get(file) ?? new Set();
      set.add(m);
      result.set(file, set);
      if (!st.full) {
        st.full = true;
        for (const e of fi.edges) if ((e.kind === "value" || e.kind === "dynamic") && e.target) visit(e.target, m, e.names);
      }
      const fresh = names === "*" ? ["*"] : names.filter((x) => !st.names.has(x));
      if (!fresh.length) return;
      for (const x of fresh) st.names.add(x);
      for (const e of fi.edges) {
        if (!e.target) continue;
        if (e.kind === "reexport") {
          const picked = e.map!.filter(([, exported]) => fresh.includes("*") || fresh.includes(exported)).map(([local]) => local);
          if (picked.length) visit(e.target, m, picked);
        } else if (e.kind === "reexport-all") visit(e.target, m, fresh.includes("*") ? "*" : fresh);
      }
    };
    visit(entry, "server", "*");
    return result;
  };

  // ---- inventory ----
  const layoutIdOf = (dir: string, loc: string): string => (dir === loc ? "root" : dir.slice(loc.length + 1));
  const inventory = (): Inventory => {
    computeSites();
    const loc = cfg.localeRoot ?? "";
    const entries: { file: string; fi: FileInfo }[] = [];
    if (loc) for (const [file, fi] of files) {
      if (!file.startsWith(loc + "/")) continue;
      const base = file.slice(file.lastIndexOf("/") + 1).replace(/\.[jt]sx?$/, "");
      if (ENTRY_NAMES.has(base)) entries.push({ file, fi });
    }
    const layoutDirs = new Set<string>();
    for (const { file } of entries) if (/\/layout\.[jt]sx?$/.test(file)) layoutDirs.add(file.slice(0, file.lastIndexOf("/")));
    const ownerOf = (file: string): string => {
      let dir = file.slice(0, file.lastIndexOf("/"));
      while (dir.length >= loc.length) {
        if (layoutDirs.has(dir)) return layoutIdOf(dir, loc);
        dir = dir.slice(0, dir.lastIndexOf("/"));
      }
      return "root";
    };
    const routeOf = (file: string): string => {
      const rel = file.slice(loc.length + 1).replace(/\/?[^/]+$/, "");
      return rel.split("/").filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith("@")).join("/") || "/";
    };
    const byFile = new Map<string, Site[]>();
    for (const s of siteCache) { const l = byFile.get(s.file) ?? []; l.push(s); byFile.set(s.file, l); }
    const clientLayouts = new Map<string, Set<string>>();
    const clientRoutes = new Map<string, Set<string>>();
    const serverSeen = new Set<string>();
    const reached = new Set<string>();
    const routes: RouteRow[] = [];
    const layoutClient = new Map<string, Set<string>>();
    const layoutServer = new Map<string, Set<string>>();
    const layoutPaths = new Map<string, Map<string, Set<string>>>();
    for (const { file, fi } of entries) {
      const owner = ownerOf(file);
      const kind = file.slice(file.lastIndexOf("/") + 1).replace(/\.[jt]sx?$/, "");
      const route = routeOf(file);
      routes.push({ file: fi.rel, route, kind, layout: owner });
      for (const [f, modes] of reach(file)) {
        const rel = files.get(f)?.rel ?? f;
        reached.add(rel);
        for (const s of byFile.get(rel) ?? []) {
          const client = modes.has("client") && s.factory === "hook";
          if (client) {
            (clientLayouts.get(s.id) ?? clientLayouts.set(s.id, new Set()).get(s.id)!).add(owner);
            (clientRoutes.get(s.id) ?? clientRoutes.set(s.id, new Set()).get(s.id)!).add(`${route} (${kind})`);
            for (const p of s.prefixes) (layoutClient.get(owner) ?? layoutClient.set(owner, new Set()).get(owner)!).add(p);
            const pm = layoutPaths.get(owner) ?? layoutPaths.set(owner, new Map()).get(owner)!;
            for (const path of s.paths) {
              const g = s.prefixes.find((x) => path === x || path.startsWith(`${x}.`)) ?? path;
              (pm.get(g) ?? pm.set(g, new Set()).get(g)!).add(path);
            }
          } else {
            serverSeen.add(s.id);
            for (const p of s.prefixes) (layoutServer.get(owner) ?? layoutServer.set(owner, new Set()).get(owner)!).add(p);
          }
        }
      }
    }
    const sites: SiteRow[] = siteCache.map((s) => ({
      ...s,
      clientLayouts: [...(clientLayouts.get(s.id) ?? [])].sort(),
      clientRoutes: [...(clientRoutes.get(s.id) ?? [])].sort(),
      serverReached: serverSeen.has(s.id),
      unreachable: !reached.has(s.file),
    }));
    const ids = ["root", ...[...layoutDirs].map((d) => layoutIdOf(d, loc)).filter((x) => x !== "root")].sort((a, b) => (a === "root" ? -1 : b === "root" ? 1 : a.localeCompare(b)));
    const covers = (parent: Set<string>, p: string) => [...parent].some((q) => p === q || p.startsWith(q + "."));
    const layouts: Record<string, LayoutNeeds> = {};
    for (const id of ids) {
      const chain = ids.filter((o) => o !== id && (o === "root" || id.startsWith(o + "/")));
      const needs = layoutClient.get(id) ?? new Set<string>();
      const inherited = new Set<string>();
      for (const c of chain) for (const p of layoutClient.get(c) ?? []) inherited.add(p);
      const entry = [...needs].filter((p) => !covers(inherited, p)).sort();
      const serverOnly = [...(layoutServer.get(id) ?? [])].filter((p) => !needs.has(p)).sort();
      const paths: Record<string, string[]> = {};
      for (const [g, set] of layoutPaths.get(id) ?? []) paths[g] = [...set].sort();
      layouts[id] = { chain, needs: [...needs].sort(), entry, serverOnly, paths };
    }
    const unresolvedEdges: { file: string; spec: string }[] = [];
    for (const fi of files.values()) for (const e of fi.edges) {
      const local = e.spec.startsWith(".") || e.spec.startsWith("@/") || e.spec.startsWith("@reading-advantage/") || e.spec.startsWith("<");
      if (!e.target && local && !NON_CODE.test(e.spec)) unresolvedEdges.push({ file: fi.rel, spec: e.spec });
    }
    return { sites, routes, layouts, factoryCalls: factoryCalls(), unresolvedEdges, reachedFiles: [...reached].sort() };
  };

  const factoryCalls = (): { file: string; line: number }[] => {
    const out: { file: string; line: number }[] = [];
    for (const fi of files.values()) for (const { node } of fi.calls) if (calleeFactory(node, fi)) out.push({ file: fi.rel, line: lineOf(fi, node.start) });
    return out.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  };

  return {
    load,
    sites: () => { computeSites(); return [...siteCache]; },
    factoryCalls,
    reach,
    inventory,
  };
}

/**
 * Lists the groups of a message catalogue at the FR-1 depth. Keys only, no text.
 * @param messages Effective catalogue of a locale.
 * @param twoSegment First segments that split at the second segment.
 * @returns Sorted group paths.
 */
export function groupPaths(messages: Record<string, unknown>, twoSegment: readonly string[]): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(messages)) {
    if (twoSegment.includes(k) && v && typeof v === "object") for (const c of Object.keys(v as object)) out.push(`${k}.${c}`);
    else out.push(k);
  }
  return out.sort();
}

/**
 * Finds the required paths that the catalogue lacks. A recorded gap does not fail the split.
 * @param paths Required dot paths.
 * @param messages Effective catalogue of a locale.
 * @returns The sorted paths that are absent.
 */
export function missingPaths(paths: readonly string[], messages: Record<string, unknown>): string[] {
  const out = new Set<string>();
  for (const p of paths) {
    let cur: unknown = messages;
    for (const seg of p.split(".")) {
      if (cur && typeof cur === "object" && seg in (cur as object)) cur = (cur as Record<string, unknown>)[seg];
      else { out.add(p); break; }
    }
  }
  return [...out].sort();
}

/**
 * Creates an in-memory host for fixtures. Files are absolute virtual paths such as `/fx/a.tsx`.
 * @param files Virtual file texts by path. `@/` resolves to `/fx/`.
 * @returns A host that reads the map and resolves relative and `@/` specifiers.
 */
export function createMemoryHost(files: Record<string, string>): Host {
  const exts = ["", ".ts", ".tsx", ".js", ".jsx"];
  const join = (base: string, rel: string): string => {
    const out: string[] = base.split("/");
    for (const seg of rel.split("/")) {
      if (seg === "..") out.pop();
      else if (seg !== ".") out.push(seg);
    }
    return out.join("/");
  };
  return {
    read: (file) => (file in files ? files[file] : null),
    resolve: (from, spec) => {
      let base: string;
      if (spec.startsWith("@/")) base = `/fx/${spec.slice(2)}`;
      else if (spec.startsWith(".")) base = join(from.slice(0, from.lastIndexOf("/")), spec);
      else return null;
      const found = [...exts.map((e) => base + e), ...exts.slice(1).map((e) => `${base}/index${e}`)].find((c) => c in files);
      return found ?? null;
    },
  };
}

const SCAN_SKIP_DIRS = new Set(["node_modules", ".next", ".turbo", "dist", "build", "coverage", "out", "__tests__", "__test__", "__mocks__", "test-support", "tests", "e2e", "test-results", "playwright-report", "playwright", "cache"]);
const SCAN_SKIP_FILE = /(\.(test|spec)\.[cm]?[jt]sx?$)|(\.d\.ts$)/;
const SCAN_CODE = /\.[cm]?[jt]sx?$/;

/**
 * Lists the production code files of an app folder. Tests, dependencies and generated output stay out.
 * @param dir Absolute path of the app folder.
 * @param readDir Function that lists a folder as entries with a directory flag.
 * @returns Sorted absolute paths of production modules.
 */
export function listProductionFiles(dir: string, readDir: (d: string) => { name: string; dir: boolean }[]): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readDir(d)) {
      if (e.dir) { if (!SCAN_SKIP_DIRS.has(e.name) && !e.name.startsWith(".")) walk(`${d}/${e.name}`); }
      else if (SCAN_CODE.test(e.name) && !SCAN_SKIP_FILE.test(e.name)) out.push(`${d}/${e.name}`);
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * Normalizes site rows for the cross-parser comparison: no file path, no offsets.
 * @param sites Sites of one fixture project.
 * @returns Rows with class, method, factory, origin, paths and prefixes only.
 */
export function normalizeSites(sites: Site[]): { cls: string; method: string; factory: string; origin: string; paths: string[]; prefixes: string[]; whole: boolean; reason: string | null }[] {
  return sites
    .map((s) => ({ cls: s.cls, method: s.method, factory: s.factory, origin: s.origin, paths: s.paths, prefixes: s.prefixes, whole: s.whole, reason: s.reason ?? null }))
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

/**
 * Fails on any unresolved site. The message names the file, the expression and the prefix.
 * @param sites Sites of a scan.
 * @throws When at least one site is unresolved.
 */
export function assertNoUnresolved(sites: readonly Site[]): void {
  const bad = sites.filter((s) => s.cls === "unresolved");
  if (!bad.length) return;
  throw new Error(`unresolved translation site: ${bad.map((s) => `${s.file}:${s.line} ${s.expr} (${s.reason ?? "no prefix"})`).join("; ")}`);
}
