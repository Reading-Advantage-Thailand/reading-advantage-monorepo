/** @jest-environment node */
/**
 * P5.0 Red: sign-in parity with the legacy app (signin-parity-spec.md).
 *
 * Each spec Red item maps to one test below. Tests that fail at the Red
 * HEAD are marked RED. Tests that pass at the Red HEAD guard behavior that
 * already exists and are marked CHARACTERIZATION (or GUARD). The suite as
 * a whole exits non-zero until Green lands.
 *
 * Google behavior tests use fake token/userinfo responses through the
 * global fetch mock. No test performs network I/O: any unexpected URL
 * throws. Password values below are synthetic test credentials, never
 * real accounts.
 */
import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

/* App root (this file lives at __tests__/signin-parity/) and repo root. */
const APP_ROOT = path.join(__dirname, "..", "..");
const REPO_ROOT = path.join(APP_ROOT, "..", "..");

/* ------------------------------------------------------------------ */
/* Mocked database: table-aware queues consumed in call order.        */
/* ------------------------------------------------------------------ */

interface P50DbState {
  /** Rows served to selects on the users table, one entry per select. */
  users: unknown[][];
  /** Rows served to selects on the accounts table, one entry per select. */
  accounts: unknown[][];
  /** Rows served to selects on any other table. */
  fallback: unknown[];
  /** Credential password values written through update(). */
  updatedCredentials: unknown[];
  /** Rows written through insert(). */
  insertedRows: Array<{ table: string; values: unknown }>;
}

function freshDbState(): P50DbState {
  return {
    users: [],
    accounts: [],
    fallback: [],
    updatedCredentials: [],
    insertedRows: [],
  };
}

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  const schema = jest.requireActual("@reading-advantage/db/schema");
  const p50state: P50DbState = freshDbState();

  function describeTable(table: unknown): string {
    if (table === schema.users) return "users";
    if (table === schema.accounts) return "accounts";
    return "other";
  }

  function makeSelect() {
    let table: unknown = null;
    const chain = {
      from: (t: unknown) => {
        table = t;
        return chain;
      },
      where: () => chain,
      limit: async () => {
        const name = describeTable(table);
        if (name === "users") {
          return p50state.users.length > 0 ? p50state.users.shift() : [];
        }
        if (name === "accounts") {
          return p50state.accounts.length > 0 ? p50state.accounts.shift() : [];
        }
        return p50state.fallback;
      },
    };
    return chain;
  }

  const txStub = {
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        p50state.insertedRows.push({ table: describeTable(table), values });
        const chain: Record<string, unknown> = {};
        chain.onConflictDoNothing = () => chain;
        chain.onConflictDoUpdate = () => chain;
        chain.returning = async () => [{ id: "p50-inserted-row" }];
        return chain;
      },
    }),
    update: (table: unknown) => ({
      set: (values: unknown) => {
        if (describeTable(table) === "accounts") {
          p50state.updatedCredentials.push(values);
        }
        return { where: async () => [{ id: "p50-updated-row" }] };
      },
    }),
    delete: () => ({ where: async () => [] }),
  };

  const db = {
    select: jest.fn(() => makeSelect()),
    insert: jest.fn((table: unknown) => ({
      values: (values: unknown) => {
        p50state.insertedRows.push({ table: describeTable(table), values });
        const chain: Record<string, unknown> = {};
        chain.onConflictDoNothing = () => chain;
        chain.onConflictDoUpdate = () => chain;
        chain.returning = async () => [{ id: "p50-inserted-row" }];
        return chain;
      },
    })),
    update: jest.fn(() => ({
      set: (values: unknown) => {
        p50state.updatedCredentials.push(values);
        return { where: jest.fn(async () => [{ id: "p50-updated-row" }]) };
      },
    })),
    delete: jest.fn(() => ({ where: jest.fn(async () => []) })),
    transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(txStub)),
  };
  return { ...actual, db, __p50state: p50state };
});

/* ------------------------------------------------------------------ */
/* Mocked auth package: real password fns, mocked sessions/rate/audit.*/
/* ------------------------------------------------------------------ */

jest.mock("@reading-advantage/auth", () => {
  const actual = jest.requireActual("@reading-advantage/auth");
  return {
    ...actual,
    createSession: jest.fn(async () => ({ token: "p50-test-session-token" })),
    checkRateLimit: jest.fn(async () => ({ allowed: true })),
    recordFailure: jest.fn(async () => undefined),
    resetLimit: jest.fn(async () => undefined),
    recordAuditEvent: jest.fn(async () => undefined),
    configurePostgresRateLimiter: jest.fn(() => undefined),
  };
});

import { handleLogin } from "../../../../packages/api/src/routes/auth/login";
import {
  hashPassword,
  verifyPassword,
  SESSION_COOKIE_NAME,
} from "@reading-advantage/auth";

const mockDbModule = jest.requireMock("@reading-advantage/db") as unknown as {
  db: {
    select: jest.Mock;
    insert: jest.Mock;
    update: jest.Mock;
    transaction: jest.Mock;
  };
  __p50state: P50DbState;
};

const mockAuthModule = jest.requireMock("@reading-advantage/auth") as unknown as {
  createSession: jest.Mock;
  recordAuditEvent: jest.Mock;
  checkRateLimit: jest.Mock;
};

function p50state(): P50DbState {
  return mockDbModule.__p50state;
}

function resetP50Mocks(): void {
  const st = p50state();
  st.users = [];
  st.accounts = [];
  st.fallback = [];
  st.updatedCredentials = [];
  st.insertedRows = [];
  mockDbModule.db.select.mockClear();
  mockDbModule.db.insert.mockClear();
  mockDbModule.db.update.mockClear();
  mockAuthModule.createSession.mockClear();
  mockAuthModule.recordAuditEvent.mockClear();
  mockAuthModule.checkRateLimit.mockClear();
}

function loginRequest(identifier: string, password: string): NextRequest {
  return new NextRequest("http://localhost.test/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: identifier, password }),
    headers: { "Content-Type": "application/json" },
  });
}

/* Synthetic credentials for this file only. Never real accounts. */
const USER_PASSWORD = "P50-Username-Test-Pass!";
const EMAIL_IDENTIFIER = "p50mailuser@example.com";
const LEGACY_BCRYPT_PASSWORD = "P50-Legacy-C12-Test!";
/* bcrypt cost-12 hash of LEGACY_BCRYPT_PASSWORD, generated 2026-12-02. */
const LEGACY_BCRYPT_HASH =
  "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC";
const LEGACY_BCRYPT_HASH_Y = LEGACY_BCRYPT_HASH.replace("$2b$", "$2y$");

const GOOGLE_ROUTE_PATH = path.join(
  APP_ROOT,
  "app",
  "api",
  "auth",
  "callback",
  "google",
  "route.ts",
);

function googleRoutePresent(): number {
  return fs.existsSync(GOOGLE_ROUTE_PATH) ? 1 : 0;
}

function googleAdapterPresent(): number {
  const srcDir = path.join(REPO_ROOT, "packages", "auth", "src");
  const names = fs.readdirSync(srcDir);
  if (names.length === 0) return 0;
  const hits = names.filter(
    (n) => n.includes("google") && !n.includes("__tests__") && !n.includes(".test."),
  );
  return hits.length >= 1 ? 1 : 0;
}

async function loadGoogleCallback(): Promise<{ GET?: unknown } | null> {
  try {
    const mod: unknown = await import(GOOGLE_ROUTE_PATH);
    if (mod !== null && typeof mod === "object") {
      return mod as { GET?: unknown };
    }
    return null;
  } catch {
    return null;
  }
}

const FAKE_GOOGLE_USERINFO = {
  sub: "google-sub-p50-001",
  email: "p50google@example.com",
  email_verified: true,
  name: "P50 Google User",
  picture: "https://example.test/p50.png",
};

let fakeUserinfo: Record<string, unknown> = { ...FAKE_GOOGLE_USERINFO };

function installFakeGoogleFetch(): jest.Mock {
  const spy = jest.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes("token")) {
      return new Response(
        JSON.stringify({
          access_token: "fake-access-token",
          token_type: "Bearer",
          expires_in: 3600,
          id_token: "fake-id-token",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("userinfo")) {
      return new Response(JSON.stringify(fakeUserinfo), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    throw new Error(`unexpected network call in P5.0 Red: ${url}`);
  });
  global.fetch = spy as unknown as typeof fetch;
  return spy;
}

function googleCallbackRequest(query: string, cookie: string): NextRequest {
  const headers: Record<string, string> = {};
  if (cookie) headers.cookie = cookie;
  return new NextRequest(
    `https://app.reading-advantage.com/api/auth/callback/google${query}`,
    { headers },
  );
}

function responseSessionCookie(res: NextResponse): string | undefined {
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) return undefined;
  const found = setCookie
    .split(",")
    .map((part) => part.trim().split(";")[0])
    .find((pair) => pair?.startsWith(`${SESSION_COOKIE_NAME}=`));
  return found;
}

describe("P5.0 sign-in parity Red", () => {
  beforeEach(() => {
    resetP50Mocks();
    fakeUserinfo = { ...FAKE_GOOGLE_USERINFO };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("uses the app host for the Reading production sign-in base URL", () => {
    expect(process.env.NEXT_PUBLIC_BASE_URL).toBe(
      "https://app.reading-advantage.com",
    );
  });

  it("RED: Google callback route exists at the legacy path", () => {
    const google_route_present = googleRoutePresent();
    expect(google_route_present).toBe(1);
  });

  it("RED: auth adapter holds a Google provider seam", () => {
    const google_adapter_present = googleAdapterPresent();
    expect(google_adapter_present).toBe(1);
  });

  it("RED: Google callback refuses a missing state", async () => {
    const mod = await loadGoogleCallback();
    const google_callback_get_present =
      mod !== null && typeof mod.GET === "function" ? 1 : 0;
    expect(google_callback_get_present).toBe(1);
    const GET = (mod as { GET: (req: NextRequest) => Promise<NextResponse> }).GET;
    installFakeGoogleFetch();
    const res = await GET(googleCallbackRequest("?code=fake-code", ""));
    const sessionCalls = mockAuthModule.createSession.mock.calls.length;
    expect(sessionCalls).toBe(0);
    const cookie = responseSessionCookie(res);
    expect(cookie).toBeUndefined();
    expect([400, 401, 403, 302].includes(res.status) ? 1 : 0).toBe(1);
  });

  it("RED: Google callback refuses a wrong state", async () => {
    const mod = await loadGoogleCallback();
    const google_callback_get_present =
      mod !== null && typeof mod.GET === "function" ? 1 : 0;
    expect(google_callback_get_present).toBe(1);
    const GET = (mod as { GET: (req: NextRequest) => Promise<NextResponse> }).GET;
    installFakeGoogleFetch();
    const res = await GET(
      googleCallbackRequest(
        "?code=fake-code&state=wrong-state",
        "oauth_state=right-state; oauth_code_verifier=p50-verifier",
      ),
    );
    expect(mockAuthModule.createSession.mock.calls.length).toBe(0);
    expect(responseSessionCookie(res)).toBeUndefined();
  });

  it("RED: a linked Google account signs in", async () => {
    const mod = await loadGoogleCallback();
    const google_callback_get_present =
      mod !== null && typeof mod.GET === "function" ? 1 : 0;
    expect(google_callback_get_present).toBe(1);
    const GET = (mod as { GET: (req: NextRequest) => Promise<NextResponse> }).GET;
    installFakeGoogleFetch();
    const st = p50state();
    st.users = [
      [
        {
          id: "u-google-1",
          username: "p50google",
          name: "P50 Google User",
          role: "STUDENT",
          schoolId: null,
        },
      ],
    ];
    st.accounts = [
      [{ userId: "u-google-1", providerId: "google", password: null }],
    ];
    const res = await GET(
      googleCallbackRequest(
        "?code=fake-code&state=p50-state",
        "oauth_state=p50-state; oauth_code_verifier=p50-verifier",
      ),
    );
    expect(mockAuthModule.createSession.mock.calls.length).toBe(1);
    expect(responseSessionCookie(res)).toBeDefined();
  });

  it("RED: a verified Google email links to the existing user", async () => {
    const mod = await loadGoogleCallback();
    const google_callback_get_present =
      mod !== null && typeof mod.GET === "function" ? 1 : 0;
    expect(google_callback_get_present).toBe(1);
    const GET = (mod as { GET: (req: NextRequest) => Promise<NextResponse> }).GET;
    installFakeGoogleFetch();
    const st = p50state();
    st.users = [
      [
        {
          id: "u-google-2",
          username: "p50mailuser",
          email: "p50google@example.com",
          name: "P50 Mail User",
          role: "STUDENT",
          schoolId: null,
        },
      ],
    ];
    st.accounts = [[]];
    const res = await GET(
      googleCallbackRequest(
        "?code=fake-code&state=p50-state",
        "oauth_state=p50-state; oauth_code_verifier=p50-verifier",
      ),
    );
    expect(mockAuthModule.createSession.mock.calls.length).toBe(1);
    expect(responseSessionCookie(res)).toBeDefined();
    const linkedInserts = st.insertedRows.filter((row) => row.table === "accounts");
    expect(linkedInserts.length >= 1 ? 1 : 0).toBe(1);
  });

  it("RED: an unverified Google email is refused", async () => {
    const mod = await loadGoogleCallback();
    const google_callback_get_present =
      mod !== null && typeof mod.GET === "function" ? 1 : 0;
    expect(google_callback_get_present).toBe(1);
    const GET = (mod as { GET: (req: NextRequest) => Promise<NextResponse> }).GET;
    fakeUserinfo = { ...FAKE_GOOGLE_USERINFO, email_verified: false };
    installFakeGoogleFetch();
    const st = p50state();
    st.users = [[]];
    st.accounts = [[]];
    const res = await GET(
      googleCallbackRequest(
        "?code=fake-code&state=p50-state",
        "oauth_state=p50-state; oauth_code_verifier=p50-verifier",
      ),
    );
    expect(mockAuthModule.createSession.mock.calls.length).toBe(0);
    expect(responseSessionCookie(res)).toBeUndefined();
    expect([400, 401, 403, 302].includes(res.status) ? 1 : 0).toBe(1);
  });

  it("RED: a new Google user is created with the map defaults", async () => {
    const mod = await loadGoogleCallback();
    const google_callback_get_present =
      mod !== null && typeof mod.GET === "function" ? 1 : 0;
    expect(google_callback_get_present).toBe(1);
    const GET = (mod as { GET: (req: NextRequest) => Promise<NextResponse> }).GET;
    installFakeGoogleFetch();
    const st = p50state();
    st.users = [[]];
    st.accounts = [[]];
    const res = await GET(
      googleCallbackRequest(
        "?code=fake-code&state=p50-state",
        "oauth_state=p50-state; oauth_code_verifier=p50-verifier",
      ),
    );
    expect(mockAuthModule.createSession.mock.calls.length).toBe(1);
    expect(responseSessionCookie(res)).toBeDefined();
    const createdUsers = st.insertedRows.filter((row) => row.table === "users");
    expect(createdUsers.length >= 1 ? 1 : 0).toBe(1);
    const created = createdUsers[0]?.values as Record<string, unknown>;
    expect(typeof created["username"] === "string" && created["username"] !== "").toBe(true);
    expect(created["role"]).toBeDefined();
  });

  it("RED: sign-in accepts an email identifier", async () => {
    const st = p50state();
    /* Username rule first (miss), then the email match (hit), then enrich. */
    st.users = [
      [],
      [
        {
          id: "u-mail-1",
          username: "p50mailuser",
          email: EMAIL_IDENTIFIER,
          name: "P50 Mail User",
          role: "STUDENT",
          schoolId: null,
        },
      ],
      [
        {
          id: "u-mail-1",
          username: "p50mailuser",
          email: EMAIL_IDENTIFIER,
          name: "P50 Mail User",
          role: "STUDENT",
          schoolId: null,
        },
      ],
    ];
    const argonHash = await hashPassword(USER_PASSWORD);
    st.accounts = [[{ password: argonHash }]];
    st.fallback = [
      { xp: 0, level: 1, cefrLevel: "A1-", email: EMAIL_IDENTIFIER, image: null },
    ];
    const res = await handleLogin(loginRequest(EMAIL_IDENTIFIER, USER_PASSWORD));
    expect(res.status).toBe(200);
  });

  it("CHARACTERIZATION: sign-in accepts a username", async () => {
    const st = p50state();
    const user = {
      id: "u-name-1",
      username: "p50nameuser",
      name: "P50 Name User",
      role: "STUDENT",
      schoolId: null,
    };
    st.users = [[user], [user]];
    const argonHash = await hashPassword(USER_PASSWORD);
    st.accounts = [[{ password: argonHash }]];
    st.fallback = [
      { xp: 0, level: 1, cefrLevel: "A1-", email: null, image: null },
    ];
    const res = await handleLogin(loginRequest("p50nameuser", USER_PASSWORD));
    expect(res.status).toBe(200);
    expect(responseSessionCookie(res)).toBeDefined();
  });

  it("CHARACTERIZATION: the transform hash maps plain text to Argon2id", async () => {
    /* Map decision: plain-text legacy passwords become Argon2id through
       hashPassword (packages/auth/src/password.ts). */
    const migrated = await hashPassword("P50-Plain-Legacy!");
    const transform_hash_is_argon2id = migrated.startsWith("$argon2id$") ? 1 : 0;
    expect(transform_hash_is_argon2id).toBe(1);
    expect(await verifyPassword("P50-Plain-Legacy!", migrated)).toBe(true);
  });

  it("CHARACTERIZATION: legacy bcrypt $2 cost-12 verifies", async () => {
    expect(LEGACY_BCRYPT_HASH.startsWith("$2b$12$") ? 1 : 0).toBe(1);
    expect(await verifyPassword(LEGACY_BCRYPT_PASSWORD, LEGACY_BCRYPT_HASH)).toBe(true);
    expect(await verifyPassword(LEGACY_BCRYPT_PASSWORD, LEGACY_BCRYPT_HASH_Y)).toBe(true);
  });

  it("CHARACTERIZATION: kept bcrypt rehashes to Argon2id on sign-in", async () => {
    const st = p50state();
    const user = {
      id: "u-bcrypt-1",
      username: "p50bcrypt",
      name: "P50 Bcrypt",
      role: "STUDENT",
      schoolId: null,
    };
    st.users = [[user], [user]];
    st.accounts = [[{ password: LEGACY_BCRYPT_HASH_Y }]];
    st.fallback = [
      { xp: 0, level: 1, cefrLevel: "A1-", email: null, image: null },
    ];
    const res = await handleLogin(loginRequest("p50bcrypt", LEGACY_BCRYPT_PASSWORD));
    expect(res.status).toBe(200);
    expect(st.updatedCredentials.length >= 1 ? 1 : 0).toBe(1);
    const next = (st.updatedCredentials[0] as Record<string, unknown>)["password"];
    expect(typeof next === "string" && next.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(LEGACY_BCRYPT_PASSWORD, next as string)).toBe(true);
  });

  it("CHARACTERIZATION: an Argon2id password verifies", async () => {
    const stored = await hashPassword("P50-Argon-Test!");
    expect(await verifyPassword("P50-Argon-Test!", stored)).toBe(true);
    expect(await verifyPassword("wrong-password", stored)).toBe(false);
  });

  it("GUARD: no password or token enters any log line", async () => {
    const marker = "P50-NoLeak-Marker-9z!";
    const seen: string[] = [];
    const spy = (...args: unknown[]) => {
      seen.push(
        args
          .map((a) => {
            try {
              return typeof a === "string" ? a : JSON.stringify(a);
            } catch {
              return "[unstringifiable]";
            }
          })
          .join(" "),
      );
    };
    const spies = [
      jest.spyOn(console, "error").mockImplementation(spy),
      jest.spyOn(console, "warn").mockImplementation(spy),
      jest.spyOn(console, "log").mockImplementation(spy),
      jest.spyOn(console, "info").mockImplementation(spy),
      jest.spyOn(console, "debug").mockImplementation(spy),
    ];
    try {
      const st = p50state();
      st.users = [[], []];
      await handleLogin(loginRequest("nosuchuser", marker));
      const user = {
        id: "u-leak-1",
        username: "p50leak",
        name: "P50 Leak",
        role: "STUDENT",
        schoolId: null,
      };
      st.users = [[user], [user]];
      const argonHash = await hashPassword(marker);
      st.accounts = [[{ password: argonHash }]];
      st.fallback = [{ xp: 0, level: 1, cefrLevel: "A1-", email: null, image: null }];
      await handleLogin(loginRequest("p50leak", marker));
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
    const hits = seen.filter((line) => line.includes(marker));
    expect(`log_lines_checked=${seen.length} markers_found=${hits.length}`).toBe(
      `log_lines_checked=${seen.length} markers_found=0`,
    );
  });

  it("CHARACTERIZATION: a successful login records the login audit event", async () => {
    const st = p50state();
    const user = {
      id: "u-audit-1",
      username: "p50audit",
      name: "P50 Audit",
      role: "STUDENT",
      schoolId: null,
    };
    st.users = [[user], [user]];
    const argonHash = await hashPassword(USER_PASSWORD);
    st.accounts = [[{ password: argonHash }]];
    st.fallback = [
      { xp: 0, level: 1, cefrLevel: "A1-", email: null, image: null },
    ];
    const res = await handleLogin(loginRequest("p50audit", USER_PASSWORD));
    expect(res.status).toBe(200);
    const actions = mockAuthModule.recordAuditEvent.mock.calls.map(
      (call) => (call[1] as { action: string }).action,
    );
    expect(actions.includes("auth:login") ? 1 : 0).toBe(1);
  });

  it("RED: an account-linking audit event exists", async () => {
    const mod = await loadGoogleCallback();
    const google_callback_get_present =
      mod !== null && typeof mod.GET === "function" ? 1 : 0;
    expect(google_callback_get_present).toBe(1);
    const GET = (mod as { GET: (req: NextRequest) => Promise<NextResponse> }).GET;
    installFakeGoogleFetch();
    const st = p50state();
    st.users = [
      [
        {
          id: "u-google-3",
          username: "p50linkuser",
          email: "p50google@example.com",
          name: "P50 Link User",
          role: "STUDENT",
          schoolId: null,
        },
      ],
    ];
    st.accounts = [[]];
    await GET(
      googleCallbackRequest(
        "?code=fake-code&state=p50-state",
        "oauth_state=p50-state; oauth_code_verifier=p50-verifier",
      ),
    );
    const calls = mockAuthModule.recordAuditEvent.mock.calls.map((call) => ({
      action: (call[1] as { action: string }).action,
      metadata: (call[1] as { metadata?: Record<string, unknown> }).metadata ?? {},
    }));
    const linkEvidence = calls.filter(
      (c) =>
        c.action.toLowerCase().includes("link") ||
        Object.entries(c.metadata).some(
          ([k, v]) => k.toLowerCase().includes("link") && v !== false && v != null,
        ),
    );
    expect(linkEvidence.length >= 1 ? 1 : 0).toBe(1);
  });
});
