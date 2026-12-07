// @vitest-environment node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ResolverFactory } from "unrs-resolver";
import { describe, expect, it } from "vitest";
import * as oxc from "./helpers/oxc-ast";

const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(app, "../..");

/**
 * Detect whether a resolved import enters the other app.
 * @param path The resolved import path.
 * @param directory The other app directory.
 * @returns Whether the path enters the other app.
 */
function inside(path: string, directory: string): boolean {
  const suffix = relative(directory, path);
  return suffix === "" || (!suffix.startsWith("..") && !isAbsolute(suffix));
}

/** The resolver settings that `crossesBoundary` reads. `tsconfigPath` names the importing app tsconfig. */
interface ResolveOptions {
  tsconfigPath?: string;
}

const resolvers = new Map<string, ResolverFactory>();

/**
 * Returns one resolver for a tsconfig path. The settings follow the bundler resolution of the apps:
 * the `types` and `import` conditions, TypeScript extensions first, and `.js` specifiers that name `.ts` files.
 * @param tsconfigPath The tsconfig of the importing app, or undefined.
 * @returns The cached resolver.
 */
function resolverFor(tsconfigPath: string | undefined): ResolverFactory {
  const key = tsconfigPath ?? "";
  let resolver = resolvers.get(key);
  if (!resolver) {
    resolver = new ResolverFactory({
      ...(tsconfigPath ? { tsconfig: { configFile: tsconfigPath } } : {}),
      extensions: [".ts", ".tsx", ".d.ts", ".js", ".jsx", ".mjs", ".cjs", ".json"],
      extensionAlias: { ".js": [".ts", ".tsx", ".js"], ".jsx": [".tsx", ".jsx"], ".mjs": [".mts", ".mjs"], ".cjs": [".cts", ".cjs"] },
      conditionNames: ["types", "import", "node", "default"],
      mainFields: ["types", "module", "main"],
    });
    resolvers.set(key, resolver);
  }
  return resolver;
}

/**
 * The four compiler members that this scan used, backed by `unrs-resolver` and `node:fs`. The names follow the
 * former compiler API, so the scan below keeps its shape. `readConfigFile` reads a plain JSON tsconfig;
 * the resolver itself follows `extends` and `paths` of that file.
 */
const ts = {
  sys: {
    readFile: (path: string): string | undefined => (existsSync(path) ? readFileSync(path, "utf8") : undefined),
  },
  readConfigFile(path: string, readFile: (path: string) => string | undefined): { config: { path: string }; error?: Error } {
    const text = readFile(path);
    if (text === undefined) return { config: { path }, error: new Error(`Cannot read ${path}`) };
    try {
      JSON.parse(text);
    } catch (error) {
      return { config: { path }, error: error as Error };
    }
    return { config: { path } };
  },
  parseJsonConfigFileContent(config: { path: string }, _host: unknown, _directory: string): { options: ResolveOptions } {
    return { options: { tsconfigPath: config.path } };
  },
  resolveModuleName(
    specifier: string,
    containingFile: string,
    options: ResolveOptions,
    _host: unknown,
  ): { resolvedModule: { resolvedFileName: string } | undefined } {
    const result = resolverFor(options.tsconfigPath).sync(dirname(containingFile), specifier);
    return { resolvedModule: result.path ? { resolvedFileName: result.path } : undefined };
  },
};

/**
 * Extract the module references with the `oxc-parser` parser.
 * @param source The source text.
 * @param file The source path.
 * @returns The literal module references.
 */
function imports(source: string, file = "source.ts"): string[] {
  const result: string[] = [];
  const ast = oxc.parseSource(file, source);
  const visit = (node: oxc.AstNode): void => {
    const specifier = oxc.moduleSpecifier(node);
    if (specifier && oxc.isStringLiteralLike(specifier)) result.push(oxc.stringValue(specifier));
    const reference = oxc.externalModuleExpression(node);
    if (reference && oxc.isStringLiteralLike(reference)) result.push(oxc.stringValue(reference));
    const call = oxc.callParts(node);
    if (call && (call.callee === null || (oxc.isIdentifier(call.callee) && oxc.identifierName(call.callee) === "require"))
      && call.args[0] && oxc.isStringLiteralLike(call.args[0])) result.push(oxc.stringValue(call.args[0]));
    oxc.forEachChild(node, visit);
  };
  visit(ast);
  return result;
}

/**
 * Reports whether one import specifier enters the other app: by its direct path, by its module
 * resolution, or by its app package name (finding F126). The scan and the self-test share this
 * one predicate.
 * @param specifier The literal import specifier.
 * @param fromFile The absolute path of the importing file.
 * @param options The compiler options of the importing app.
 * @param root The monorepo root.
 * @param other The absolute directory of the other app.
 * @param packageName The bare name of the other app package.
 * @returns Whether the import crosses the app boundary.
 */
function crossesBoundary(
  specifier: string,
  fromFile: string,
  options: ResolveOptions,
  root: string,
  other: string,
  packageName: string,
): boolean {
  const resolved = ts.resolveModuleName(specifier, fromFile, options, ts.sys)
    .resolvedModule?.resolvedFileName;
  const direct = specifier.startsWith(".") ? resolve(dirname(fromFile), specifier)
    : resolve(root, specifier);
  return inside(direct, other) || (resolved !== undefined && inside(resolved, other))
    || specifier === packageName || specifier.startsWith(`${packageName}/`);
}

describe("AC-1.3 bidirectional app boundary", () => {
  it("detects each import form without treating comments as imports", () => {
    expect(imports(`
      // import ignored from "comment";
      import value from "static";
      export { value } from "reexport";
      const a = import("dynamic");
      const b = require("commonjs");
      import c = require("equals");
    `)).toEqual(["static", "reexport", "dynamic", "commonjs", "equals"]);
    expect(inside(resolve(app, "page.tsx"), app)).toBe(true);
    expect(inside(`${app}-other/page.tsx`, app)).toBe(false);
  });

  it("detects bare and subpath app package names", () => {
    const refs = imports('import a from "primary-advantage"; import b from "primary-advantage/lib/x";');
    expect(refs).toEqual(["primary-advantage", "primary-advantage/lib/x"]);
    // The shared predicate must flag both forms; a false result here fails the case (finding
    // F126).
    for (const specifier of refs) {
      expect(
        crossesBoundary(
          specifier,
          resolve(app, "page.tsx"),
          {},
          root,
          resolve(root, "apps/primary-advantage"),
          "primary-advantage",
        ),
        `the boundary predicate must flag ${specifier}`,
      ).toBe(true);
    }
    expect(crossesBoundary(
      "reading-advantage",
      resolve(app, "page.tsx"),
      {},
      root,
      resolve(root, "apps/primary-advantage"),
      "primary-advantage",
    )).toBe(false);
  });

  it("has real app sources and no cross-app imports in either direction", () => {
    expect(existsSync(resolve(app, "package.json")), "Missing Storytime app; an empty scan cannot prove isolation").toBe(true);
    const violations: string[] = [];
    for (const [from, to] of [["storytime", "primary-advantage"], ["primary-advantage", "storytime"]]) {
      const directory = resolve(root, "apps", from);
      const other = resolve(root, "apps", to);
      const configPath = resolve(directory, "tsconfig.json");
      expect(existsSync(configPath), `Missing ${from} tsconfig`).toBe(true);
      const config = ts.readConfigFile(configPath, ts.sys.readFile);
      expect(config.error).toBeUndefined();
      const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, directory);
      // Include Green's new files. Preserve the unrelated untracked Primary files.
      const selection = from === "storytime" ? ["--cached", "--others", "--exclude-standard"] : [];
      const files = execFileSync("git", ["ls-files", "-z", ...selection, "--", `apps/${from}`], { cwd: root })
        .toString().split("\0").filter((path) => /\.[cm]?[jt]sx?$/.test(path)
          && !/(?:node_modules|\.next)\//.test(path));
      const production = files.filter((path) => !/(?:__tests__|tests)\//.test(path)
        && !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(path));
      expect(production.length, `No production sources in ${from}`).toBeGreaterThan(0);
      for (const file of files) {
        const absolute = resolve(root, file);
        for (const specifier of imports(readFileSync(absolute, "utf8"), file)) {
          if (crossesBoundary(specifier, absolute, options, root, other, to)) {
            violations.push(`${file}: ${specifier}`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
