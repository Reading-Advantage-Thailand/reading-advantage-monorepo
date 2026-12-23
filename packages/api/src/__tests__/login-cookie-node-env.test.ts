/**
 * The Set-Cookie header of the shared api sign-in and sign-out for each value of
 * NODE_ENV.
 *
 * Each case loads the route and its adapter fresh, and no case passes
 * `production` to the adapter. The adapter, the password check and the session
 * functions run for real over a fake database. Only the rate limit store and the
 * audit writer are replaced.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest, type NextResponse } from "next/server";
import { hashPassword } from "@reading-advantage/auth/password";

const PASSWORD = "Password123!";
const state = vi.hoisted(() => ({ passwordHash: "" }));

vi.mock("@reading-advantage/db", async () => {
  // The db package re-exports the query operators, so the mock passes them on.
  const drizzle = await import("drizzle-orm");
  const { getTableName } = drizzle;
  const user = {
    id: "u1",
    username: "teacher1",
    name: "Teacher",
    role: "TEACHER",
    schoolId: "s1",
    xp: 0,
    level: 1,
    cefrLevel: "A1-",
    email: null,
    image: null,
  };
  /** The rows that the fake database holds for a table. */
  const rowsOf = (table: Parameters<typeof getTableName>[0]): unknown[] => {
    switch (getTableName(table)) {
      case "users":
        return [user];
      case "accounts":
        return [{ id: "a1", userId: "u1", providerId: "credential", password: state.passwordHash }];
      case "sessions":
        return [{ value: 0 }];
      default:
        throw new Error(`Unexpected table ${getTableName(table)}`);
    }
  };
  /** A query that resolves to the rows, after any of the filter steps. */
  const query = (rows: unknown[]) => {
    const chain = {
      where: () => chain,
      limit: () => chain,
      orderBy: () => chain,
      for: () => chain,
      then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
    };
    return chain;
  };
  const db = {
    select: () => ({ from: (table: Parameters<typeof getTableName>[0]) => query(rowsOf(table)) }),
    insert: () => ({ values: (row: object) => ({ returning: async () => [row] }) }),
    delete: () => ({ where: () => ({ returning: async () => [] }) }),
    transaction: async (run: (tx: unknown) => Promise<unknown>) => run(db),
  };
  return { ...drizzle, db };
});
vi.mock("@reading-advantage/auth", async () => ({
  ...(await vi.importActual<typeof import("@reading-advantage/auth")>("@reading-advantage/auth")),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
  configurePostgresRateLimiter: vi.fn(),
}));
vi.mock("@reading-advantage/auth/rate-limit", async () => ({
  ...(await vi.importActual<object>("@reading-advantage/auth/rate-limit")),
  isRateLimitStoreConfigured: () => true,
  checkRateLimit: async () => ({ allowed: true, remaining: 5, retry_after_seconds: null }),
  checkRateLimitByIp: async () => ({ allowed: true, remaining: 30, retry_after_seconds: null }),
  recordFailureForBucket: async () => undefined,
  resetLimit: async () => undefined,
}));

vi.setConfig({ testTimeout: 30000 });

/** Sets NODE_ENV, or removes it for `undefined`, and drops every loaded module. */
function setNodeEnv(value: string | undefined): void {
  vi.stubEnv("NODE_ENV", value);
  vi.resetModules();
}

/** The value and the attributes of the one session cookie, without the Expires date. */
function sessionCookie(response: NextResponse) {
  const headers = response.headers.getSetCookie();
  expect(headers).toHaveLength(1);
  const [pair, ...attributes] = headers[0]!.split("; ");
  const [name, value] = pair!.split("=");
  expect(name).toBe("session_token");
  return {
    value,
    attributes: attributes
      .filter((attribute) => !attribute.startsWith("Expires="))
      .map((attribute) => attribute.toLowerCase())
      .sort(),
  };
}

/** Loads the route fresh and signs the teacher in through the real `handleLogin`. */
async function signIn() {
  state.passwordHash ||= await hashPassword(PASSWORD);
  const { handleLogin } = await import("../routes/auth/login.js");
  const response = await handleLogin(
    new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: "teacher1", password: PASSWORD }),
      headers: { "Content-Type": "application/json" },
    }),
  );
  expect(response.status).toBe(200);
  const cookie = sessionCookie(response);
  expect(cookie.value).toMatch(/^[0-9a-f]{64}$/);
  return cookie;
}

const WITHOUT_SECURE = ["httponly", "max-age=604800", "path=/", "samesite=lax"];

describe("shared api session cookie for each NODE_ENV", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("production: sign-in sends a Secure 7 day session_token with no Domain", async () => {
    setNodeEnv("production");

    const cookie = await signIn();

    expect(cookie.attributes).toEqual([...WITHOUT_SECURE, "secure"]);
  });

  it("production: sign-out clears session_token with Secure and Max-Age 0", async () => {
    setNodeEnv("production");
    const { handleLogout } = await import("../routes/auth/logout.js");

    const response = await handleLogout(
      new NextRequest("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { cookie: `session_token=${"a".repeat(64)}` },
      }),
    );

    expect(response.status).toBe(200);
    expect(sessionCookie(response)).toEqual({
      value: "",
      attributes: ["httponly", "max-age=0", "path=/", "samesite=lax", "secure"],
    });
  });

  it.each(["development", "test", undefined])(
    "NODE_ENV %o: sign-in sends the same cookie without Secure",
    async (value) => {
      setNodeEnv(value);

      const cookie = await signIn();

      expect(cookie.attributes).toEqual(WITHOUT_SECURE);
    },
  );

  it.each(["", "staging"])(
    "NODE_ENV %o: uses the configured cookie policy for each environment value",
    async (value) => {
      setNodeEnv(value);

      const cookie = await signIn();

      expect(cookie.attributes).toEqual(WITHOUT_SECURE);
    },
  );
});
