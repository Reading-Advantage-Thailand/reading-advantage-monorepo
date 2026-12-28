import { NextRequest } from "next/server";
import app from "vinext/server/app-router-entry";
import localeMiddleware from "../src/proxy";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };
type Context = Parameters<typeof app.fetch>[2];
type StoredIndex = Record<string, [number, Record<string, string>]>;

const FILE_PATH = /\.[a-z0-9]+$/i;
const PAGE_PATH = /^\/(en|th|zh)(\/[a-z0-9-]+)*$/;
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
 * Serves the page that the build stored, with the headers of the locale middleware.
 * @param request The incoming request.
 * @param url The request address.
 * @param env The Pages bindings.
 * @returns The stored page or page data, or null when the build stored none.
 */
async function stored(request: Request, url: URL, env: Env): Promise<Response | null> {
  if (!PAGE_PATH.test(url.pathname)) return null;
  const data = request.headers.get("rsc") === "1";
  const variant =
    (url.searchParams.get("request") === "demo" ? ".demo" : "") +
    (url.searchParams.get("program") === "science" ? ".science" : "");
  const key = `${url.pathname.slice(1)}${variant}.${data ? "data" : "page"}`;
  const entry = (await loadIndex(request, env))[key];
  if (!entry) return null;

  const locale = localeMiddleware(new NextRequest(request));
  if (locale.status >= 300 && locale.status < 400) return locale;

  const file = await env.ASSETS.fetch(
    new Request(new URL(STORE + key, url), { method: request.method, headers: request.headers }),
  );
  const [status, saved] = entry;
  const headers = new Headers(saved);
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  headers.set("vary", "RSC");
  const etag = file.headers.get("etag");
  if (etag) headers.set("etag", etag);
  const links = [locale.headers.get("link"), saved.link].filter(Boolean).join(", ");
  if (links) headers.set("link", links);
  const cookie = locale.headers.get("set-cookie");
  if (cookie) headers.set("set-cookie", cookie);
  return new Response(file.body, { status: file.status === 304 ? 304 : status, headers });
}

/**
 * Serves a static file or a stored page, and renders the address when neither matches.
 * @param request The incoming request.
 * @param env The Pages bindings.
 * @param ctx The execution context.
 * @returns The response.
 */
async function route(request: Request, env: Env, ctx: Context): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" || request.method === "HEAD") {
    if (url.pathname.startsWith(STORE)) return new Response("Not found", { status: 404 });
    if (url.pathname === "/") return localeMiddleware(new NextRequest(request));
    if (FILE_PATH.test(url.pathname)) {
      const file = await env.ASSETS.fetch(request);
      if (file.status !== 404) return file;
    } else {
      const page = await stored(request, url, env);
      if (page) return page;
    }
  }
  return app.fetch(request, env, ctx);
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
