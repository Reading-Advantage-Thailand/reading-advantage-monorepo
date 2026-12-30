// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";

/*
 * Track www_cloudflare_move_20261228. The Pages worker answers each address from
 * stored files. It calls the vinext server for a redirect only.
 */

const render = vi.fn(async () => new Response(null, { status: 308 }));
vi.mock("vinext/server/app-router-entry", () => ({ default: { fetch: render } }));

const html = (status: number) => [status, { "content-type": "text/html" }];
const files: Record<string, string> = {
  "/_prerender/index.json": JSON.stringify({
    "en/about.page": html(200),
    "en/about.data": html(200),
    "en/404.page": html(404),
    "en/404.data": html(404),
    "th/404.page": html(404),
  }),
  "/_prerender/en/about.page": "about",
  "/_prerender/en/about.data": "about data",
  "/_prerender/en/404.page": "English 404",
  "/_prerender/en/404.data": "English 404 data",
  "/_prerender/th/404.page": "Thai 404",
  "/favicon.ico": "icon",
};
const env = {
  ASSETS: {
    async fetch(request: Request) {
      const body = files[new URL(request.url).pathname];
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body);
    },
  },
};

let worker: typeof import("../../worker/index").default;

beforeAll(async () => {
  vi.stubGlobal("__REDIRECTS__", await nextConfig.redirects!());
  worker = (await import("../../worker/index")).default;
});

const get = (path: string, init?: RequestInit, host = "www.reading-advantage.com") =>
  worker.fetch(new Request(`https://${host}${path}`, init), env, {} as never);

describe("Pages worker", () => {
  it("serves a stored page and its page data", async () => {
    expect(await (await get("/en/about")).text()).toBe("about");
    expect(await (await get("/en/about", { headers: { rsc: "1" } })).text()).toBe("about data");
    expect(render).not.toHaveBeenCalled();
  });

  it.each([
    ["/en/nope", "English 404"],
    ["/th/blog/no-such-post", "Thai 404"],
    ["/en/nope.png", "English 404"],
    ["/wp-login.php", "English 404"],
    ["/api/x", "English 404"],
  ])("gives %s the saved 404 page of its language, with no render", async (path, body) => {
    const response = await get(path);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe(body);
    expect(render).not.toHaveBeenCalled();
  });

  it("sends an address with no language to the language address", async () => {
    const response = await get("/nope");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/en/nope");
  });

  it.each(["/login", "/th/login", "/case-studies", "/zh/blog/the-1-percent-club", "/en/about/", "/en//about", "/en/blog/page/1"])(
    "passes the redirect of %s to vinext",
    async (path) => {
      render.mockClear();
      expect((await get(path)).status).toBe(308);
      expect(render).toHaveBeenCalledTimes(1);
    },
  );

  it("serves a file, and refuses other methods", async () => {
    expect(await (await get("/favicon.ico")).text()).toBe("icon");
    expect((await get("/en/about", { method: "POST" })).status).toBe(405);
  });

  it("renders each address on the local server of the build", async () => {
    render.mockClear();
    await worker.fetch(new Request("http://127.0.0.1:8788/en/about"), { ...env, SNAPSHOT: "1" }, {} as never);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("keeps a pages.dev address out of search, and no other address", async () => {
    expect((await get("/en/about", undefined, "x.pages.dev")).headers.get("x-robots-tag")).toBe("noindex");
    expect((await get("/en/about")).headers.get("x-robots-tag")).toBeNull();
  });
});
