import { scanPrimaryApp } from "./scan";

let siteRoutes: { prefixes: string[]; routes: string[] }[] | undefined;

/** Reads the independent scan once. It lists the client routes that read each translation prefix. */
function sites(): { prefixes: string[]; routes: string[] }[] {
  siteRoutes ??= scanPrimaryApp()
    .inventory()
    .sites.map((s) => ({ prefixes: s.prefixes, routes: s.clientRoutes.map((r) => r.replace(/ \([a-z-]+\)$/, "")) }));
  return siteRoutes;
}

/**
 * Lists the routes whose client components read a translation path.
 * @param path The dotted path that a translator could not resolve.
 * @returns The sorted routes that read this path, a prefix of it or a child of it.
 */
export function routesForPath(path: string): string[] {
  const related = (p: string) => p === path || path.startsWith(`${p}.`) || p.startsWith(`${path}.`);
  const routes = new Set<string>();
  for (const s of sites()) if (s.prefixes.some(related)) for (const r of s.routes) routes.add(r);
  return [...routes].sort();
}

interface IntlErrorLike extends Error {
  code: string;
  originalMessage?: string;
}

/**
 * Adds the routes and the missing prefix to a missing-message error of next-intl.
 * @param error The error that the provider reports.
 * @returns A new error of the same class that names the routes and the prefix, or the input for any other error.
 */
export function withRouteDiagnostic(error: IntlErrorLike): IntlErrorLike {
  if (error.code !== "MISSING_MESSAGE" || !error.originalMessage) return error;
  const path = /^Could not resolve `([^`]+)`/.exec(error.originalMessage)?.[1] ?? error.originalMessage;
  const routes = routesForPath(path);
  const Class = error.constructor as new (code: string, message: string) => IntlErrorLike;
  return new Class(error.code, `${error.originalMessage} [route: ${routes.join(", ") || "unknown"}; prefix: ${path}]`);
}
