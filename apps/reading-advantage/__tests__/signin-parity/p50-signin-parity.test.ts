/** @jest-environment node */
/**
 * P5.0 sign-in parity suite, rewritten for P5.9 (Google sign-in removed).
 *
 * Daniel 2026-12-04: "No advantage apps support Google. Reading Advantage is
 * supposed to move to the new Auth package which is only user/pass."
 * This reverses P5.0 option A. The Google cases of the P5.0 Red list are
 * removed here; `p59-google-removal.test.ts` asserts the absence. The
 * password cases stay: username or email sign-in, plain text to Argon2id,
 * bcrypt verify and rehash, no password in logs, the login audit event.
 *
 * No test performs network I/O. Password values below are synthetic test
 * credentials, never real accounts.
 */
import { NextRequest, NextResponse } from "next/server";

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
          const rows = p50state.accounts.length > 0 ? p50state.accounts.shift()! : [];
          /* A stored credential row has these columns; the adapter reads them. */
          return rows.map((row) => ({
            id: "p50-account",
            userId: "p50-account-user",
            providerId: "credential",
            temporaryPasswordIssuedAt: null,
            ...(row as object),
          }));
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
    /* A session token has 64 characters; the adapter checks the length. */
    createSession: jest.fn(async () => ({ token: "p50-test-session-token".padEnd(64, "0") })),
    checkRateLimit: jest.fn(async () => ({ allowed: true })),
    recordFailure: jest.fn(async () => undefined),
    resetLimit: jest.fn(async () => undefined),
    recordAuditEvent: jest.fn(async () => undefined),
    configurePostgresRateLimiter: jest.fn(() => undefined),
  };
});

/* The login runs in the account adapter. The adapter reaches its rate limit  */
/* and its session insert inside the auth package, not through the barrel.    */
/* Both modules send those calls to the barrel mocks above (8.4).             */

jest.mock("@reading-advantage/auth/rate-limit", () => {
  const actual = jest.requireActual("@reading-advantage/auth/rate-limit");
  const barrel = () => jest.requireMock("@reading-advantage/auth");
  return {
    ...actual,
    isRateLimitStoreConfigured: () => true,
    checkRateLimit: (key: string) => barrel().checkRateLimit(key),
    recordFailureForBucket: () => barrel().recordFailure(),
    resetLimit: (username: string) => barrel().resetLimit(username),
  };
});

jest.mock("../../../../packages/auth/dist/session.js", () => {
  const actual = jest.requireActual("../../../../packages/auth/dist/session.js");
  return {
    ...actual,
    createSession: async (executor: unknown, userId: string) => ({
      id: "p50-session",
      userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      authStrength: "full",
      user: {
        id: userId,
        username: "p50-session-user",
        name: null,
        role: "STUDENT",
        schoolId: null,
        xp: 0,
        level: 1,
        cefrLevel: "A1-",
      },
      ...(await jest.requireMock("@reading-advantage/auth").createSession(executor, userId)),
    }),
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

function responseSessionCookie(res: NextResponse): string | undefined {
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) return undefined;
  const found = setCookie
    .split(",")
    .map((part) => part.trim().split(";")[0])
    .find((pair) => pair?.startsWith(`${SESSION_COOKIE_NAME}=`));
  return found;
}

describe("P5.0 sign-in parity (password cases)", () => {
  beforeEach(() => {
    resetP50Mocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("uses the app host for the Reading production sign-in base URL", () => {
    expect(process.env.NEXT_PUBLIC_BASE_URL).toBe(
      "https://app.reading-advantage.com",
    );
  });

  it("GUARD: sign-in accepts an email identifier", async () => {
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
  }, 30000);

  it("CHARACTERIZATION: legacy bcrypt $2 cost-12 verifies", async () => {
    expect(LEGACY_BCRYPT_HASH.startsWith("$2b$12$") ? 1 : 0).toBe(1);
    expect(await verifyPassword(LEGACY_BCRYPT_PASSWORD, LEGACY_BCRYPT_HASH)).toBe(true);
    expect(await verifyPassword(LEGACY_BCRYPT_PASSWORD, LEGACY_BCRYPT_HASH_Y)).toBe(true);
  }, 30000);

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
  }, 30000);

  it("CHARACTERIZATION: an Argon2id password verifies", async () => {
    const stored = await hashPassword("P50-Argon-Test!");
    expect(await verifyPassword("P50-Argon-Test!", stored)).toBe(true);
    expect(await verifyPassword("wrong-password", stored)).toBe(false);
  }, 30000);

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
    let refused: NextResponse;
    let accepted: NextResponse;
    try {
      const st = p50state();
      st.users = [[], []];
      refused = await handleLogin(loginRequest("nosuchuser", marker));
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
      accepted = await handleLogin(loginRequest("p50leak", marker));
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
    const hits = seen.filter((line) => line.includes(marker));
    expect(`log_lines_checked=${seen.length} markers_found=${hits.length}`).toBe(
      `log_lines_checked=${seen.length} markers_found=0`,
    );
    /* The case proves something only when each sign-in ran to its answer. */
    expect(refused.status).toBe(401);
    expect(accepted.status).toBe(200);
    expect(responseSessionCookie(accepted)).toContain("p50-test-session-token");
    expect(seen.filter((line) => line.includes("p50-test-session-token"))).toEqual([]);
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
});
