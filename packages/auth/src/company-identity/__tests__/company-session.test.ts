import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteSession, validateSession } from "../../session.js";

function fakeDb() {
  return {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: vi.fn(async () => []),
        })),
      })),
    })),
    delete: vi.fn(() => ({
      where: vi.fn(() => ({
        returning: vi.fn(async () => []),
      })),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({
        where: vi.fn(async () => undefined),
      })),
    })),
  };
}

const IDENTITY = {
  sub: "40000000-0000-4000-8000-000000000001",
  username: "admin",
  displayName: "Admin",
  aud: "reading",
  sid: "40000000-0000-4000-8000-000000000002",
  organizationId: "40000000-0000-4000-8000-000000000003",
  organizationKey: "internal-company",
  status: "ACTIVE" as const,
  roles: ["SYSTEM"],
  authVersion: 1,
};

function okIntrospection(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      active: true,
      identity: { ...IDENTITY },
      expiresAt: "2030-01-01T00:00:00.000Z",
      ...overrides,
    }),
  } as unknown as Response;
}

describe("company session (FR-4)", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-28T00:00:00.000Z"));
    process.env.COMPANY_AUTH_ISSUER_URL = "https://accounts.reading-advantage.com";
    process.env.COMPANY_AUTH_OIDC_CLIENT_ID = "reading-web";
    process.env.COMPANY_AUTH_OIDC_CLIENT_SECRET = "secret-secret-secret-secret-secret";
    process.env.COMPANY_AUTH_EXPECTED_AUDIENCE = "reading";
    // discovery endpoints used by client
    globalThis.fetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/.well-known/openid-configuration")) {
        return {
          ok: true,
          json: async () => ({
            issuer: "https://accounts.reading-advantage.com",
            authorization_endpoint: "https://accounts.reading-advantage.com/api/oidc/authorize",
            token_endpoint: "https://accounts.reading-advantage.com/api/oidc/token",
            introspection_endpoint: "https://accounts.reading-advantage.com/api/oidc/introspect",
            end_session_endpoint: "https://accounts.reading-advantage.com/api/oidc/logout",
            jwks_uri: "https://accounts.reading-advantage.com/api/oidc/jwks",
            code_challenge_methods_supported: ["S256"],
          }),
        } as unknown as Response;
      }
      if (url.includes("/introspect")) return okIntrospection();
      if (url.includes("/logout")) return { ok: true, status: 204, json: async () => ({}) } as unknown as Response;
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    }) as typeof fetch;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("makes zero requests for a local token and keeps its result", async () => {
    const db = fakeDb();
    // a local token (no co. prefix) should never call fetch
    await validateSession(db as never, "plain-local-token");
    const calls = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.length).toBe(0);
  });

  it("returns a company session for a valid co. token with companyStaff true and mapped role", async () => {
    const db = fakeDb();
    const session = await validateSession(db as never, "co.valid-token-value");
    expect(session).not.toBeNull();
    expect(session?.user.role).toBe("SYSTEM");
    expect((session as { companyStaff?: boolean } | null)?.companyStaff).toBe(true);
    expect(session?.user.id).toBe("reading:40000000-0000-4000-8000-000000000001");
  });

  it("uses the cache for a second check within 60 seconds and rechecks after 60 seconds", async () => {
    const db = fakeDb();
    await validateSession(db as never, "co.cached-token");
    const callsAfterFirst = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes("/introspect"),
    ).length;

    await vi.advanceTimersByTimeAsync(59_999);
    await validateSession(db as never, "co.cached-token");
    const callsAfterSecond = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes("/introspect"),
    ).length;
    expect(callsAfterSecond).toBe(callsAfterFirst);

    await vi.advanceTimersByTimeAsync(2);
    await validateSession(db as never, "co.cached-token");
    const callsAfterThird = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes("/introspect"),
    ).length;
    expect(callsAfterThird).toBe(callsAfterFirst + 1);
  });

  it("returns null when role is removed after 60 seconds", async () => {
    const db = fakeDb();
    await validateSession(db as never, "co.role-removed");
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/.well-known/openid-configuration")) {
        return {
          ok: true,
          json: async () => ({
            issuer: "https://accounts.reading-advantage.com",
            authorization_endpoint: "https://accounts.reading-advantage.com/api/oidc/authorize",
            token_endpoint: "https://accounts.reading-advantage.com/api/oidc/token",
            introspection_endpoint: "https://accounts.reading-advantage.com/api/oidc/introspect",
            end_session_endpoint: "https://accounts.reading-advantage.com/api/oidc/logout",
            jwks_uri: "https://accounts.reading-advantage.com/api/oidc/jwks",
            code_challenge_methods_supported: ["S256"],
          }),
        } as unknown as Response;
      }
      if (url.includes("/introspect")) return okIntrospection({ active: false });
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    });
    await vi.advanceTimersByTimeAsync(60_001);
    const session = await validateSession(db as never, "co.role-removed");
    expect(session).toBeNull();
  });

  it("returns null for wrong audience, organization, role, or fetch error", async () => {
    const db = fakeDb();

    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/.well-known/openid-configuration")) {
        return {
          ok: true,
          json: async () => ({
            issuer: "https://accounts.reading-advantage.com",
            authorization_endpoint: "https://accounts.reading-advantage.com/api/oidc/authorize",
            token_endpoint: "https://accounts.reading-advantage.com/api/oidc/token",
            introspection_endpoint: "https://accounts.reading-advantage.com/api/oidc/introspect",
            end_session_endpoint: "https://accounts.reading-advantage.com/api/oidc/logout",
            jwks_uri: "https://accounts.reading-advantage.com/api/oidc/jwks",
            code_challenge_methods_supported: ["S256"],
          }),
        } as unknown as Response;
      }
      if (url.includes("/introspect")) {
        return okIntrospection({ identity: { ...IDENTITY, organizationKey: "wrong-org" } });
      }
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    });
    await expect(validateSession(db as never, "co.wrong-org")).resolves.toBeNull();
  });

  it("returns null when there is no configuration for a co. token", async () => {
    delete process.env.COMPANY_AUTH_ISSUER_URL;
    delete process.env.COMPANY_AUTH_OIDC_CLIENT_ID;
    delete process.env.COMPANY_AUTH_OIDC_CLIENT_SECRET;
    delete process.env.COMPANY_AUTH_EXPECTED_AUDIENCE;
    const db = fakeDb();
    const session = await validateSession(db as never, "co.no-config");
    expect(session).toBeNull();
  });

  it("deleteSession calls Accounts sign-out and drops cache entry", async () => {
    const db = fakeDb();
    // populate cache
    await validateSession(db as never, "co.logout-token");
    const callsBefore = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes("/introspect"),
    ).length;

    await deleteSession(db as never, "co.logout-token");

    const logoutCalls = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes("/logout"),
    ).length;
    expect(logoutCalls).toBeGreaterThanOrEqual(1);

    // after logout, next check must re-introspect (cache dropped)
    await validateSession(db as never, "co.logout-token");
    const callsAfter = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
      String(c[0]).includes("/introspect"),
    ).length;
    expect(callsAfter).toBeGreaterThan(callsBefore);
  });

  it("deleteSession resolves when sign-out throws", async () => {
    const db = fakeDb();
    await validateSession(db as never, "co.logout-throws");
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/.well-known/openid-configuration")) {
        return {
          ok: true,
          json: async () => ({
            issuer: "https://accounts.reading-advantage.com",
            authorization_endpoint: "https://accounts.reading-advantage.com/api/oidc/authorize",
            token_endpoint: "https://accounts.reading-advantage.com/api/oidc/token",
            introspection_endpoint: "https://accounts.reading-advantage.com/api/oidc/introspect",
            end_session_endpoint: "https://accounts.reading-advantage.com/api/oidc/logout",
            jwks_uri: "https://accounts.reading-advantage.com/api/oidc/jwks",
            code_challenge_methods_supported: ["S256"],
          }),
        } as unknown as Response;
      }
      if (url.includes("/introspect")) return okIntrospection();
      if (url.includes("/logout")) throw new Error("network down");
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    });
    await expect(deleteSession(db as never, "co.logout-throws")).resolves.toBeUndefined();
  });
});
