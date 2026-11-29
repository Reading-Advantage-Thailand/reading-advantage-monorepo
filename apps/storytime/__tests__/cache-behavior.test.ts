/**
 * Ordinary response caching of the Storytime proxy.
 *
 * `apps/storytime/proxy.ts` redirects a protected story or teacher path
 * without a session to the sign-in page with `Cache-Control: no-store`, so a
 * browser never caches the redirect in place of the lesson. The boundary case
 * covers build assets passing through without a redirect, so the platform
 * keeps serving cached static files. Both cases call the real proxy.
 */
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/auth/store", () => ({
  DATABASE_URL_ENV: "STORYTIME_DATABASE_URL",
  getStore: vi.fn(),
}));

import proxy from "../proxy";

const BASE = "https://storytime.example";

/** Builds one request for the proxy. */
function request(path: string): NextRequest {
  return new NextRequest(new URL(path, BASE));
}

describe("storytime protected-path response caching", () => {
  it("protected story path without a session redirects to sign-in with a no-store header (ordinary)", () => {
    const response = proxy(request("/th/st/2/1")) as Response;

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/th/sign-in?next=");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("build asset passes through without a redirect (ordinary boundary)", () => {
    const response = proxy(request("/_next/static/chunks/app.js")) as Response;

    expect(response.headers.get("location")).toBeNull();
  });
});
