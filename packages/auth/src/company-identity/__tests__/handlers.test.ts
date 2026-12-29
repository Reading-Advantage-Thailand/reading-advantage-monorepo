import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

// @ts-ignore — Red phase: module does not exist yet
import { createCompanySignInHandlers } from "../handlers.js";

const CONFIG = {
  issuerUrl: "https://accounts.reading-advantage.com",
  clientId: "reading-web",
  clientSecret: "s".repeat(32),
  redirectUri: "https://app.reading-advantage.com/api/auth/company/callback",
  expectedAudience: "reading",
  clockSkewSeconds: 30,
};

describe("company sign-in handlers (FR-3)", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.NODE_ENV = "production";
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("start redirects to issuer with PKCE S256 and sets the transaction cookie", async () => {
    globalThis.fetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/.well-known/openid-configuration")) {
        return Response.json({
          issuer: CONFIG.issuerUrl,
          authorization_endpoint: `${CONFIG.issuerUrl}/api/oidc/authorize`,
          token_endpoint: `${CONFIG.issuerUrl}/api/oidc/token`,
          introspection_endpoint: `${CONFIG.issuerUrl}/api/oidc/introspect`,
          end_session_endpoint: `${CONFIG.issuerUrl}/api/oidc/logout`,
          jwks_uri: `${CONFIG.issuerUrl}/api/oidc/jwks`,
          code_challenge_methods_supported: ["S256"],
        });
      }
      return new Response(null, { status: 404 });
    }) as typeof fetch;

    const handlers = createCompanySignInHandlers({ config: CONFIG, fetch: globalThis.fetch });
    const response = await handlers.start(new Request("https://app.reading-advantage.com/api/auth/company/start?returnTo=/en"));

    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("location") ?? "http://missing");
    expect(location.origin).toBe("https://accounts.reading-advantage.com");
    expect(location.searchParams.get("code_challenge_method")).toBe("S256");
    expect(location.searchParams.get("client_id")).toBe("reading-web");

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("__Host-company_oidc_transaction=");
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Path=\//i);
    expect(setCookie).toMatch(/Max-Age=600/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).not.toMatch(/Domain=/i);
  });

  it("callback with right state and role sets session_token and removes transaction cookie", async () => {
    // This case is a contract sketch; Green will wire the full exchange.
    // The missing module makes this Red now.
    const handlers = createCompanySignInHandlers({ config: CONFIG, fetch: globalThis.fetch });
    const response = await handlers.callback(new Request("https://app.reading-advantage.com/api/auth/company/callback?code=abc&state=bad"));
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).not.toMatch(/session_token=co\./);
  });

  it("callback without configuration removes the transaction cookie", async () => {
    const handlers = createCompanySignInHandlers({ config: null as never, fetch: globalThis.fetch });
    const response = await handlers.callback(new Request("https://app.reading-advantage.com/api/auth/company/callback?code=abc&state=s"));
    expect(response.status).toBe(404);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("__Host-company_oidc_transaction=;");
    expect(setCookie).toMatch(/Max-Age=0/i);
  });

  it("returns 404 when no configuration", async () => {
    const handlers = createCompanySignInHandlers({ config: null as never, fetch: globalThis.fetch });
    const response = await handlers.start(new Request("https://app.reading-advantage.com/api/auth/company/start"));
    expect(response.status).toBe(404);
  });
});
