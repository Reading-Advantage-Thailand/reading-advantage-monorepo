import { describe, expect, it, vi } from "vitest";

// An import of the barrel must not create the product database client.
vi.mock("@reading-advantage/db", () => {
  throw new Error("The product database client was imported.");
});

const config = {
  issuerUrl: "https://accounts.reading-advantage.com",
  clientId: "reading-web",
  clientSecret: "s".repeat(32),
  redirectUri: "https://app.reading-advantage.com/api/auth/company/callback",
  expectedAudience: "reading",
  clockSkewSeconds: 30,
};

const identity = {
  sub: "60000000-0000-4000-8000-000000000001",
  displayName: "Admin",
  organizationId: "60000000-0000-4000-8000-000000000099",
  organizationKey: "internal-company",
  roles: ["SYSTEM"],
};

describe("company sign-in database access", () => {
  it("loads the barrel without the product database client", async () => {
    await expect(import("../index.js")).resolves.toHaveProperty("createCompanySignInHandlers");
  });

  it("uses the database of the session module when the caller gives none", async () => {
    const statements: string[] = [];
    vi.doMock("../../session.js", () => ({
      companySignInDatabase: () => ({
        transaction: (work: (tx: unknown) => Promise<unknown>) =>
          work({
            query: async (text: string) => {
              statements.push(text);
              return { rows: [] };
            },
          }),
      }),
    }));
    vi.doMock("../client.js", async (load) => ({
      ...(await load<typeof import("../client.js")>()),
      createCompanyOidcClient: () => ({
        exchange: async () => ({
          accessToken: "a".repeat(43),
          expiresAt: "2030-01-01T00:00:00.000Z",
          returnTo: "/en",
          identity,
        }),
      }),
    }));
    vi.resetModules();
    const { createCompanySignInHandlers } = await import("../handlers.js");

    const response = await createCompanySignInHandlers({ config }).callback(
      new Request(`${config.redirectUri}?code=c&state=s`, {
        headers: { cookie: "company_oidc_transaction=sealed" },
      }),
    );

    expect(response.headers.get("set-cookie")).toContain("session_token=co.");
    expect(statements.some((text) => text.includes("insert into users"))).toBe(true);
  });
});
