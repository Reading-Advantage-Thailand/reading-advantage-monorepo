import { NextRequest, type NextResponse } from "next/server";
import { matchRedirect } from "vinext/config/config-matchers";
import app from "vinext/server/app-router-entry";
import localeMiddleware, { config } from "../src/proxy";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Set only by scripts/pages-snapshot.mjs, on the local server that renders each page once. */
  SNAPSHOT?: string;
};
type Context = Parameters<typeof app.fetch>[2];
type StoredIndex = Record<string, [number, Record<string, string>]>;

/** The redirects of next.config.ts. vite.config.ts puts them in at build time. */
declare const __REDIRECTS__: Parameters<typeof matchRedirect>[1];

const FILE_PATH = /\.[a-z0-9]+$/i;
const PAGE_PATH = /^\/(en|th|zh)(\/[a-z0-9-]+)*$/;
const LANGUAGE = /^\/(en|th|zh)(\/|$)/;
const MIDDLEWARE_PATH = new RegExp(`^${config.matcher[0]}$`);
const STORE = "/_prerender/";

let storedIndex: Promise<StoredIndex> | undefined;

/**
 * Reads the list of stored pages once for each isolate.
 * @param request The incoming request.
 * @param env The Pages bindings.
 * @returns The status and headers of each stored file.
 */
function loadIndex(request: Request, env: Env): Promise<StoredIndex> {
  storedIndex ??= env.ASSETS.fetch(new Request(new URL(`${STORE}index.json`, request.url))).then(
    async (response) => (response.ok ? ((await response.json()) as StoredIndex) : {}),
  );
  return storedIndex;
}

/**
 * Tells if vinext answers the address with a redirect, before any render.
 * @param url The request address.
 * @returns True for a next.config redirect or a surplus slash.
 */
function isRedirect(url: URL): boolean {
  const { pathname } = url;
  if (pathname !== "/" && pathname.endsWith("/") && !pathname.startsWith("/api/")) return true;
  if (pathname.includes("//")) return true;
  const context = { headers: new Headers(), cookies: {}, query: url.searchParams, host: url.host };
  return matchRedirect(pathname, __REDIRECTS__, context) !== null;
}

/**
 * Serves one file that the build stored, with the headers of the locale middleware.
 * @param key The file name below the store.
 * @param request The incoming request.
 * @param locale The locale middleware response, if the middleware runs on this address.
 * @param env The Pages bindings.
 * @returns The stored page or page data, or null when the build stored none.
 */
async function stored(
  key: string,
  request: Request,
  locale: NextResponse | null,
  env: Env,
): Promise<Response | null> {
  const entry = (await loadIndex(request, env))[key];
  if (!entry) return null;

  const file = await env.ASSETS.fetch(
    new Request(new URL(STORE + key, request.url), { method: request.method, headers: request.headers }),
  );
  const [status, saved] = entry;
  const headers = new Headers(saved);
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  headers.set("vary", "RSC");
  const etag = file.headers.get("etag");
  if (etag) headers.set("etag", etag);
  const links = [locale?.headers.get("link"), saved.link].filter(Boolean).join(", ");
  if (links) headers.set("link", links);
  const cookie = locale?.headers.get("set-cookie");
  if (cookie) headers.set("set-cookie", cookie);
  return new Response(file.body, { status: file.status === 304 ? 304 : status, headers });
}

/**
 * Serves a redirect, a static file, a stored page, or the stored 404 page.
 * No request renders a page, except on the local server of the build.
 * @param request The incoming request.
 * @param env The Pages bindings.
 * @param ctx The execution context.
 * @returns The response.
 */
async function route(request: Request, env: Env, ctx: Context): Promise<Response> {
  if (env.SNAPSHOT) return app.fetch(request, env, ctx);
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  const url = new URL(request.url);
  const notFound = () => new Response("Not found", { status: 404 });
  if (url.pathname.startsWith(STORE)) return notFound();
  if (url.pathname === "/") return localeMiddleware(new NextRequest(request));
  if (isRedirect(url)) return app.fetch(request, env, ctx);
  if (FILE_PATH.test(url.pathname)) {
    const file = await env.ASSETS.fetch(request);
    if (file.status !== 404) return file;
  }

  const locale = MIDDLEWARE_PATH.test(url.pathname) ? localeMiddleware(new NextRequest(request)) : null;
  if (locale && locale.status >= 300 && locale.status < 400) return locale;

  const kind = request.headers.get("rsc") === "1" ? "data" : "page";
  if (PAGE_PATH.test(url.pathname)) {
    const variant =
      (url.searchParams.get("request") === "demo" ? ".demo" : "") +
      (url.searchParams.get("program") === "science" ? ".science" : "");
    const page = await stored(`${url.pathname.slice(1)}${variant}.${kind}`, request, locale, env);
    if (page) return page;
  }
  const language = LANGUAGE.exec(url.pathname)?.[1] ?? "en";
  return (await stored(`${language}/404.${kind}`, request, locale, env)) ?? notFound();
}

const worker = {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const response = await route(request, env, ctx);
    if (!new URL(request.url).hostname.endsWith(".pages.dev")) return response;
    const headers = new Headers(response.headers);
    headers.set("x-robots-tag", "noindex");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};

export default worker;
