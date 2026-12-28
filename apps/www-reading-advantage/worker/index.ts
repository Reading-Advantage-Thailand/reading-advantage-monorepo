import app from "vinext/server/app-router-entry";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };
type Context = Parameters<typeof app.fetch>[2];

const FILE_PATH = /\.[a-z0-9]+$/i;

/**
 * Serves a static file when one matches, and renders the page when none does.
 * @param request The incoming request.
 * @param env The Pages bindings.
 * @param ctx The execution context.
 * @returns The file or page response.
 */
async function route(request: Request, env: Env, ctx: Context): Promise<Response> {
  const reads = request.method === "GET" || request.method === "HEAD";
  if (reads && FILE_PATH.test(new URL(request.url).pathname)) {
    const file = await env.ASSETS.fetch(request);
    if (file.status !== 404) return file;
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
