/**
 * The company sign-in end to end: a fake Accounts server, a drizzle database over PGlite with
 * the product migrations, and the real handlers and session check.
 */
import { generateKeyPairSync, sign as signBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { users } from "@reading-advantage/db/schema";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createCompanyOidcClient } from "../client.js";
import {
  createCompanySignInHandlers,
  deleteCompanySession,
  linkCompanyStaffUser,
  revokeCompanyStaffPrincipal,
  staffUserExclusion,
  validateCompanySession,
} from "../index.js";

// The barrel above must not create the product database client.
vi.mock("@reading-advantage/db", () => {
  throw new Error("The product database client was imported.");
});

const issuer = "https://accounts.reading-advantage.com";
const redirectUri = "https://app.reading-advantage.com/api/auth/company/callback";
const config = {
  issuerUrl: issuer,
  clientId: "reading-web",
  clientSecret: "s".repeat(32),
  redirectUri,
  expectedAudience: "reading",
  clockSkewSeconds: 30,
};
const organizationId = "50000000-0000-4000-8000-000000000099";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });

function account(n: number): string {
  return `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** The answers of the fake Accounts server. A test changes them. */
const accounts = {
  sub: account(1),
  roles: ["SYSTEM"] as string[],
  organizationKey: "internal-company",
  nonce: "",
  expiresAt: "",
  introspections: 0,
  signOuts: 0,
  signals: [] as unknown[],
  holdIntrospection: undefined as Promise<void> | undefined,
};

function identity() {
  return {
    sub: accounts.sub,
    username: "admin",
    displayName: "Admin Person",
    aud: "reading",
    sid: "50000000-0000-4000-8000-0000000000aa",
    organizationId,
    organizationKey: accounts.organizationKey,
    status: "ACTIVE",
    roles: accounts.roles,
    authVersion: 1,
  };
}

function idToken(): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k", typ: "JWT" })).toString("base64url");
  const seconds = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({ ...identity(), iss: issuer, exp: seconds + 3600, iat: seconds, nonce: accounts.nonce }),
  ).toString("base64url");
  const signature = signBytes("RSA-SHA256", Buffer.from(`${header}.${payload}`), {
    key: privateKey,
    padding: 1,
  }).toString("base64url");
  return `${header}.${payload}.${signature}`;
}

const fakeAccounts = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input);
  accounts.signals.push(init?.signal);
  if (url.endsWith("/.well-known/openid-configuration")) {
    return Response.json({
      issuer,
      authorization_endpoint: `${issuer}/api/oidc/authorize`,
      token_endpoint: `${issuer}/api/oidc/token`,
      introspection_endpoint: `${issuer}/api/oidc/introspect`,
      end_session_endpoint: `${issuer}/api/oidc/logout`,
      jwks_uri: `${issuer}/api/oidc/jwks`,
      code_challenge_methods_supported: ["S256"],
    });
  }
  if (url.endsWith("/api/oidc/jwks")) {
    return Response.json({
      keys: [{ ...publicKey.export({ format: "jwk" }), alg: "RS256", use: "sig", kid: "k" }],
    });
  }
  if (url.endsWith("/api/oidc/token")) {
    return Response.json({
      access_token: "a".repeat(43),
      token_type: "Bearer",
      expires_in: 3600,
      id_token: idToken(),
    });
  }
  if (url.endsWith("/api/oidc/introspect")) {
    accounts.introspections += 1;
    const answer = { active: true, identity: identity(), expiresAt: accounts.expiresAt };
    await accounts.holdIntrospection;
    return Response.json(answer);
  }
  accounts.signOuts += 1;
  return new Response(null, { status: 200 });
}) as typeof fetch;

describe("company sign-in on a product database", () => {
  let pg: PGlite;
  let db: never;

  beforeAll(async () => {
    pg = new PGlite({ extensions: { pgcrypto } });
    await pg.exec("create extension if not exists pgcrypto;");
    const directory = join(process.cwd(), "../db/drizzle");
    for (const file of readdirSync(directory).filter((name) => name.endsWith(".sql")).sort()) {
      await pg.exec(readFileSync(join(directory, file), "utf8").replace(/--> statement-breakpoint/g, "\n"));
    }
    db = drizzle(pg) as never;
  }, 60_000);

  afterAll(async () => {
    await pg.close();
  });

  beforeEach(() => {
    vi.stubEnv("COMPANY_AUTH_ISSUER_URL", issuer);
    vi.stubEnv("COMPANY_AUTH_OIDC_CLIENT_ID", config.clientId);
    vi.stubEnv("COMPANY_AUTH_OIDC_CLIENT_SECRET", config.clientSecret);
    vi.stubEnv("COMPANY_AUTH_OIDC_REDIRECT_URI", redirectUri);
    vi.stubEnv("COMPANY_AUTH_EXPECTED_AUDIENCE", "reading");
    vi.stubGlobal("fetch", fakeAccounts);
    Object.assign(accounts, {
      sub: account(1),
      roles: ["SYSTEM"],
      organizationKey: "internal-company",
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      introspections: 0,
      signOuts: 0,
      signals: [],
      holdIntrospection: undefined,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  async function signIn(returnTo = "/en/system") {
    const handlers = createCompanySignInHandlers({ config, db, fetch: fakeAccounts });
    const started = await handlers.start(
      new Request(`https://internal.invalid/api/auth/company/start?returnTo=${encodeURIComponent(returnTo)}`),
    );
    const authorization = new URL(started.headers.get("location")!);
    accounts.nonce = authorization.searchParams.get("nonce")!;
    const transaction = started.headers.get("set-cookie")!.split(";")[0]!;
    return handlers.callback(
      new Request(`${redirectUri}?code=c&state=${authorization.searchParams.get("state")}`, {
        headers: { cookie: transaction },
      }),
    );
  }

  async function rows(text: string, parameters: unknown[]) {
    return (await pg.query<Record<string, unknown>>(text, parameters)).rows;
  }

  function principal(sub: string) {
    return rows("select local_user_id, role_key from company_product_principals where company_account_id = $1", [sub]);
  }

  it("signs in, sets the company cookie, and writes the staff row and one audit event", async () => {
    const response = await signIn();

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://app.reading-advantage.com/en/system");
    const [clear, session] = response.headers.getSetCookie();
    expect(clear).toMatch(/^company_oidc_transaction=; .*Max-Age=0$/);
    expect(session).toContain(`session_token=co.${"a".repeat(43)}; Path=/; HttpOnly; SameSite=Lax; Expires=`);
    expect(session).not.toMatch(/Domain=|Secure/);
    const expires = Date.parse(session!.split("Expires=")[1]!);
    expect(Math.abs(expires - (Date.now() + 3_600_000))).toBeLessThan(5_000);
    expect(await principal(account(1))).toEqual([{ local_user_id: `reading:${account(1)}`, role_key: "SYSTEM" }]);
    await signIn();
    expect(
      await rows("select action from audit_events where actor_user_id = $1", [`reading:${account(1)}`]),
    ).toEqual([{ action: "identity:company-staff-create" }]);
    expect(accounts.signals.every((signal) => signal instanceof AbortSignal)).toBe(true);
  });

  it.each(["https://x.example", "//x.example", "/\\x.example"])("keeps the origin for %s", async (path) => {
    const response = await signIn(path);
    expect(response.headers.get("location")).toBe("https://app.reading-advantage.com/");
  });

  it.each([
    ["no role", { roles: ["SYSTEM_VIEWER"] }],
    ["another organization", { organizationKey: "other" }],
  ])("refuses %s with no session cookie and no row", async (_name, change) => {
    Object.assign(accounts, { sub: account(2), ...change });
    const response = await signIn();

    expect(response.headers.get("location")).toBe("https://app.reading-advantage.com/auth/signin?reason=error");
    expect(response.headers.get("set-cookie")).not.toContain("session_token");
    expect(await principal(account(2))).toEqual([]);
    expect(accounts.signOuts).toBe(1);
  });

  it("gives no session cookie when the staff row cannot be written", async () => {
    accounts.sub = account(3);
    await pg.query(
      "insert into users (id, username, display_username, role) values ($1, 'taken-3', 'taken-3', 'STUDENT')",
      [`reading:${account(3)}`],
    );
    const response = await signIn();

    expect(response.headers.get("set-cookie")).not.toContain("session_token");
    expect(await principal(account(3))).toEqual([]);
  });

  it("marks a lost role as revoked, restores it, and leaves the user row", async () => {
    accounts.sub = account(4);
    await signIn();
    const userRow = () => rows("select * from users where id = $1", [`reading:${account(4)}`]);
    const before = await userRow();

    accounts.roles = [];
    await expect(validateCompanySession(db, "co.lost-role")).resolves.toBeNull();
    expect((await principal(account(4)))[0]?.role_key).toBe("REVOKED");

    accounts.roles = ["SYSTEM"];
    await signIn();
    expect((await principal(account(4)))[0]?.role_key).toBe("SYSTEM");
    expect(await userRow()).toEqual(before);

    await revokeCompanyStaffPrincipal(db, { applicationKey: "reading", companyAccountId: account(4) });
    expect((await principal(account(4)))[0]?.role_key).toBe("REVOKED");
  });

  it("links only a free system row and then gives its local ID to the session", async () => {
    await pg.exec(`
      insert into schools (id, name) values ('50000000-0000-4000-8000-0000000000bb', 'School');
      insert into users (id, username, display_username, role, school_id)
        values ('school-system', 'school-system', 'school-system', 'SYSTEM', '50000000-0000-4000-8000-0000000000bb');
      insert into users (id, username, display_username, role, license_id)
        values ('licensed-system', 'licensed-system', 'licensed-system', 'SYSTEM', 'licence-1');
      insert into users (id, username, display_username, role)
        values ('free-system', 'free-system', 'free-system', 'SYSTEM'),
               ('free-system-2', 'free-system-2', 'free-system-2', 'SYSTEM');
    `);
    const link = (localUserId: string, n: number) =>
      linkCompanyStaffUser(db, {
        applicationKey: "reading",
        companyAccountId: account(n),
        companyOrganizationId: organizationId,
        localUserId,
      });

    await expect(link("school-system", 10)).rejects.toThrow("COMPANY_STAFF_LINK_REFUSED");
    await expect(link("licensed-system", 10)).rejects.toThrow("COMPANY_STAFF_LINK_REFUSED");
    await link("free-system", 10);
    await expect(link("free-system", 11)).rejects.toThrow("COMPANY_STAFF_ALREADY_LINKED");
    await expect(link("free-system-2", 10)).rejects.toThrow("COMPANY_STAFF_ALREADY_LINKED");
    expect(
      await rows("select action, actor_user_id from audit_events where target_id = 'free-system'", []),
    ).toEqual([{ action: "identity:company-staff-link", actor_user_id: null }]);

    accounts.sub = account(10);
    await expect(validateCompanySession(db, "co.linked")).resolves.toMatchObject({
      userId: "free-system",
      companyStaff: true,
      user: { id: "free-system", username: "free-system", role: "SYSTEM", schoolId: null },
    });
  });

  it("leaves staff out of a total of users", async () => {
    const found = await (db as ReturnType<typeof drizzle>)
      .select({ id: users.id })
      .from(users)
      .where(staffUserExclusion("reading"));
    const ids = found.map((row) => row.id);

    expect(ids).toContain("free-system-2");
    expect(ids).not.toContain("free-system");
    expect(ids).not.toContain(`reading:${account(1)}`);
  });

  it("ends the cached answer with the token and keeps it out after an overlapping sign-out", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    accounts.expiresAt = new Date(Date.now() + 10_000).toISOString();
    await expect(validateCompanySession(db, "co.short")).resolves.not.toBeNull();
    vi.setSystemTime(Date.now() + 11_000);
    await expect(validateCompanySession(db, "co.short")).resolves.toBeNull();

    accounts.expiresAt = new Date(Date.now() + 3_600_000).toISOString();
    let release!: () => void;
    accounts.holdIntrospection = new Promise((resolve) => {
      release = resolve;
    });
    accounts.introspections = 0;
    const open = validateCompanySession(db, "co.overlap");
    await vi.waitFor(() => expect(accounts.introspections).toBe(1));
    await deleteCompanySession("co.overlap");
    release();
    await open;
    accounts.holdIntrospection = undefined;
    await validateCompanySession(db, "co.overlap");
    expect(accounts.introspections).toBe(2);
  });

  it("drops the oldest inserted entry when the cache holds 1,000", async () => {
    for (let n = 1; n <= 1_000; n += 1) await validateCompanySession(db, `co.fifo-${n}`);
    accounts.introspections = 0;
    await validateCompanySession(db, "co.fifo-1");
    expect(accounts.introspections).toBe(0);
    await validateCompanySession(db, "co.fifo-1001");
    await validateCompanySession(db, "co.fifo-1");
    expect(accounts.introspections).toBe(2);
  }, 120_000);

  it("asks for discovery again after a failed request", async () => {
    let fail = true;
    const client = createCompanyOidcClient({
      config,
      fetch: ((url, init) => (fail ? Promise.reject(new Error("down")) : fakeAccounts(url, init))) as typeof fetch,
    });
    await expect(client.introspect("t")).rejects.toThrow();
    fail = false;
    await expect(client.introspect("t")).resolves.not.toBeNull();
  });
});
