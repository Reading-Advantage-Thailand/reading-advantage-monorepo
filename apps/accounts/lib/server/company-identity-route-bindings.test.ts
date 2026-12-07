import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseSync } from "oxc-parser";
import { describe, expect, it } from "vitest";

import { httpMethodSchema } from "@reading-advantage/backend";

import {
  companyIdentityRouteBindings,
  companyIdentityRouteHandlers,
} from "./company-identity-route-bindings";

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../app");
const ROUTE_DENOMINATOR_FIXTURE_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "__fixtures__/company-identity-route-denominator",
);
const HTTP_METHODS = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
] as const);
type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

interface RouteSource {
  readonly filePath: string;
  readonly path: string;
  readonly methods: readonly HttpMethod[];
}

interface RouteProvenance {
  readonly operation: string;
  readonly capabilityId: string;
}

const OPERATION_BY_BINDING_ID: Readonly<Record<string, string>> = {
  "company-identity.employees.list": "employeesList",
  "company-identity.employees.create": "employeesCreate",
  "company-identity.employees.set-status": "employeeStatus",
  "company-identity.employees.set-application-roles": "employeeApplicationRoles",
  "company-identity.employees.set-company-roles": "employeeCompanyRoles",
  "company-identity.employees.reset-credential": "employeeCredential",
  "company-identity.employees.revoke-sessions": "employeeSessions",
  "accounts.discovery.openid-configuration": "discovery",
  "accounts.health": "health",
  "accounts.ready": "ready",
  "accounts.oidc.authorize": "authorize",
  "accounts.oidc.introspect": "introspect",
  "accounts.oidc.jwks": "jwks",
  "accounts.oidc.logout": "oidcLogout",
  "accounts.oidc.token": "token",
  "accounts.session.login": "login",
  "accounts.session.logout": "sessionLogout",
};

const CAPABILITY_BY_OPERATION: Readonly<Record<string, string>> = {
  employeesList: "listEmployees",
  employeesCreate: "createEmployee",
  employeeStatus: "setEmployeeStatus",
  employeeApplicationRoles: "setApplicationRoles",
  employeeCompanyRoles: "setCompanyRoles",
  employeeCredential: "resetCredential",
  employeeSessions: "revokeSessions",
  discovery: "discovery",
  health: "health",
  ready: "ready",
  authorize: "authorize",
  introspect: "introspect",
  jwks: "jwks",
  oidcLogout: "oidcLogout",
  token: "token",
  login: "login",
  sessionLogout: "sessionLogout",
};
/** The ESTree node shape that `oxc-parser` returns. Only the fields that the checks read are named. */
type AstNode = { type: string; start: number; end: number; [key: string]: unknown };

function isAstNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null && typeof (value as AstNode).type === "string";
}

/** Parses one route source. A syntax error fails loudly: the parser returns an empty program for it. */
function parseRoute(source: string, filePath: string): AstNode[] {
  const result = parseSync(filePath, source, { lang: "ts", sourceType: "module" });
  if (result.errors.length > 0) {
    throw new Error(`syntax error in ${filePath}: ${result.errors[0]?.message ?? "unknown"}`);
  }
  return (result.program as unknown as { body: AstNode[] }).body;
}

/** Reads the declaration of a top-level statement with its export wrapper removed. */
function unwrapExport(statement: AstNode): { node: AstNode; exported: boolean } {
  const wrapped =
    statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration";
  if (wrapped && statement.declaration) {
    return { node: statement.declaration as AstNode, exported: true };
  }
  return { node: statement, exported: false };
}

function isFunctionNode(node: AstNode): boolean {
  return node.type === "FunctionDeclaration" || node.type === "TSDeclareFunction";
}

/** Tells whether a top-level declaration is a function or a variable with the given name. */
function declaresName(node: AstNode, name: string): boolean {
  if (isFunctionNode(node)) return (node.id as AstNode | null)?.name === name;
  if (node.type === "VariableDeclaration") {
    return (node.declarations as AstNode[]).some((declaration) => {
      const id = declaration.id as AstNode;
      return id.type === "Identifier" && id.name === name;
    });
  }
  return false;
}

function routeProvenance(
  source: string,
  filePath: string,
  method: HttpMethod,
): RouteProvenance[] {
  const results: RouteProvenance[] = [];
  const root = parseRoute(source, filePath).find((statement) =>
    declaresName(unwrapExport(statement).node, method),
  );
  if (!root) return results;
  const found: Array<{ start: number; operation: string }> = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (!isAstNode(value)) return;
    if (value.type === "MemberExpression" && value.computed !== true) {
      const object = value.object as AstNode;
      const property = value.property as AstNode;
      if (
        object.type === "Identifier" &&
        object.name === "companyIdentityRouteHandlers" &&
        property.type === "Identifier"
      ) {
        found.push({ start: value.start, operation: property.name as string });
      }
    }
    for (const child of Object.values(value)) visit(child);
  };
  visit(root);
  found.sort((left, right) => left.start - right.start);
  const text = source.slice(root.start, root.end);
  for (const { operation } of found) {
    let capabilityId = "";
    const capabilityMatch = text.match(/companyIdentityCapabilityIds\.([A-Za-z0-9_]+)/);
    if (capabilityMatch) capabilityId = capabilityMatch[1];
    if (!capabilityId) capabilityId = CAPABILITY_BY_OPERATION[operation.replace(/(Head|Options)$/, "")] ?? "";
    results.push({ operation, capabilityId });
  }
  return results;
}

function methodFromName(name: string | undefined): HttpMethod | undefined {
  return name !== undefined && HTTP_METHODS.has(name as HttpMethod)
    ? (name as HttpMethod)
    : undefined;
}

/** Parses function and const Next handler exports from one route source file. */
function explicitRouteMethods(source: string, filePath: string): HttpMethod[] {
  const methods: HttpMethod[] = [];
  for (const statement of parseRoute(source, filePath)) {
    const { node, exported } = unwrapExport(statement);
    if (!exported) continue;
    if (isFunctionNode(node)) {
      const method = methodFromName((node.id as AstNode | null)?.name as string | undefined);
      if (method !== undefined) methods.push(method);
      continue;
    }
    if (node.type === "VariableDeclaration") {
      for (const declaration of node.declarations as AstNode[]) {
        const id = declaration.id as AstNode;
        if (id.type !== "Identifier") continue;
        const method = methodFromName(id.name as string);
        if (method !== undefined) methods.push(method);
      }
    }
  }
  return methods;
}

/** Finds route files and their explicit exported methods using the parser AST. */
function routeSources(
  directory: string,
  segments: readonly string[] = [],
): RouteSource[] {
  const routes: RouteSource[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      routes.push(
        ...routeSources(entryPath, [
          ...segments,
          entry.name.replace(/^\[([^\]]+)\]$/, ":$1"),
        ]),
      );
      continue;
    }
    if (!entry.isFile() || entry.name !== "route.ts") continue;
    routes.push({
      filePath: entryPath,
      path: `/${segments.join("/")}`,
      methods: explicitRouteMethods(readFileSync(entryPath, "utf8"), entryPath),
    });
  }
  return routes;
}

/** Adds Next's automatic HEAD and OPTIONS obligations to explicit route exports. */
function effectiveRouteMethods(methods: readonly HttpMethod[]): HttpMethod[] {
  const effective = new Set(methods);
  if (effective.has("GET")) effective.add("HEAD");
  effective.add("OPTIONS");
  return [...effective].sort();
}

function sortedRouteMethods(routes: readonly RouteSource[]) {
  return routes
    .flatMap((route) =>
      effectiveRouteMethods(route.methods).map(
        (method) => [method, route.path] as const,
      ),
    )
    .sort(([leftMethod, leftPath], [rightMethod, rightPath]) =>
      `${leftMethod} ${leftPath}`.localeCompare(`${rightMethod} ${rightPath}`),
    );
}

function hasRouteHandlerIdentifier(source: string, filePath: string): boolean {
  const program = parseRoute(source, filePath);
  const visit = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(visit);
    if (!isAstNode(value)) return false;
    if (value.type === "Identifier" && value.name === "companyIdentityRouteHandlers") return true;
    return Object.values(value).some(visit);
  };
  return visit(program);
}

describe("Accounts company-identity route registry", () => {
  it("matches the backend-owned denominator to every actual route and framework method", () => {
    const routes = routeSources(APP_ROOT);
    const actualRoutes = sortedRouteMethods(routes);
    const declaredRoutes = companyIdentityRouteBindings
      .map((binding) => [binding.method, binding.path] as const)
      .sort(([leftMethod, leftPath], [rightMethod, rightPath]) =>
        `${leftMethod} ${leftPath}`.localeCompare(
          `${rightMethod} ${rightPath}`,
        ),
      );

    expect(companyIdentityRouteBindings).toHaveLength(actualRoutes.length);
    expect(Object.isFrozen(companyIdentityRouteBindings)).toBe(true);
    expect(declaredRoutes).toEqual(actualRoutes);
    expect(
      new Set(declaredRoutes.map(([method, path]) => `${method} ${path}`)).size,
    ).toBe(declaredRoutes.length);
    for (const route of routes) {
      expect(
        hasRouteHandlerIdentifier(
          readFileSync(route.filePath, "utf8"),
          route.filePath,
        ),
      ).toBe(true);
    }
  });

  it("binds every source method to its exact named operation and capability", () => {
    const bindingsByRoute = new Map(
      companyIdentityRouteBindings.map((binding) => [
        `${binding.method} ${binding.path}`,
        binding,
      ]),
    );
    for (const route of routeSources(APP_ROOT)) {
      for (const method of route.methods) {
        const binding = bindingsByRoute.get(`${method} ${route.path}`);
        expect(binding, `${method} ${route.path} has a binding`).toBeDefined();
        const baseOperation = OPERATION_BY_BINDING_ID[binding!.bindingId.replace(/\.(head|options)$/, "")];
        const expectedOperation = `${baseOperation ?? ""}${method === "OPTIONS" ? "Options" : method === "HEAD" ? "Head" : ""}`;
        const candidates = routeProvenance(readFileSync(route.filePath, "utf8"), route.filePath, method)
          .filter(({ operation }) => method === "OPTIONS" ? operation.endsWith("Options") : method === "HEAD" ? operation.endsWith("Head") : !operation.endsWith("Options") && !operation.endsWith("Head"));
        expect(candidates).toEqual([{ operation: expectedOperation, capabilityId: CAPABILITY_BY_OPERATION[baseOperation] }]);
      }
    }
  });

  it("rejects a paired operation and capability swap in the route source", () => {
    const fixturePath = join(ROUTE_DENOMINATOR_FIXTURE_ROOT, "paired-swap-route.ts");
    const [provenance] = routeProvenance(readFileSync(fixturePath, "utf8"), fixturePath, "PATCH");
    const expected = { operation: "employeeStatus", capabilityId: "set-status" };
    expect(provenance).not.toEqual(expected);
    expect(provenance).toEqual({ operation: "employeeCompanyRoles", capabilityId: "setCompanyRoles" });
  });
  it("accounts for Next automatic HEAD and OPTIONS on function and const fixtures", () => {
    const fixtureRoutes = sortedRouteMethods(
      routeSources(ROUTE_DENOMINATOR_FIXTURE_ROOT),
    );

    expect(fixtureRoutes).toEqual([
      ["GET", "/function-handler"],
      ["HEAD", "/function-handler"],
      ["OPTIONS", "/const-handler"],
      ["OPTIONS", "/function-handler"],
      ["POST", "/const-handler"],
    ]);
    expect(
      fixtureRoutes.every(
        ([method]) => httpMethodSchema.safeParse(method).success,
      ),
    ).toBe(true);
  });

  it("keeps HEAD factual and isolates explicit OPTIONS context", () => {
    const headContext = companyIdentityRouteHandlers.discoveryHead(
      (context) => context,
    );
    const optionsContext = companyIdentityRouteHandlers.discoveryOptions(
      (context) => context,
    );

    expect(headContext).toMatchObject({
      method: "HEAD",
      path: "/.well-known/openid-configuration",
    });
    expect(optionsContext).toMatchObject({
      method: "OPTIONS",
      path: "/.well-known/openid-configuration",
    });
  });

  it("labels HEAD and OPTIONS with their true runtime exposure", () => {
    const frameworkBindings = companyIdentityRouteBindings.filter(
      ({ method }) => method === "HEAD" || method === "OPTIONS",
    );

    expect({ "Framework method bindings": frameworkBindings.length }).toEqual({
      "Framework method bindings": 22,
    });
    for (const binding of frameworkBindings) {
      expect(binding.exposure).toBe("public");
    }
  });

  it("does not expose a generic Accounts runner or binding IDs from the backend package", async () => {
    const backendPublicApi = await import("@reading-advantage/backend");
    expect(backendPublicApi).not.toHaveProperty("runWithCompanyIdentityRoute");
    expect(backendPublicApi).not.toHaveProperty(
      "companyIdentityRouteBindingIds",
    );
    expect(backendPublicApi).not.toHaveProperty("getCapabilityRequestContext");
    expect(companyIdentityRouteHandlers).not.toHaveProperty("run");
  });

  it("imports the route adapter through the backend package boundary", async () => {
    const source = readFileSync(
      resolve(dirname(fileURLToPath(import.meta.url)), "company-identity-route-bindings.ts"),
      "utf8",
    );

    expect(source).toContain(
      '@reading-advantage/backend/company-identity/accounts-route-adapter',
    );
    expect(source).not.toMatch(/from\s+"\.\..*packages\/backend/);
  });
});
