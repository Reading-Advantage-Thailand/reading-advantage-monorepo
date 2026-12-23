/**
 * FR-9: the shared login applies the student session policy only when the app opts in
 * and only for the STUDENT role. Staff and other apps keep the 7-day session.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createLoginHandler } from "../routes/auth/login.js";

const mockDb = vi.hoisted(() => ({ select: vi.fn() }));
const authMocks = vi.hoisted(() => ({
  rehashOnLogin: vi.fn().mockResolvedValue({ migrated: false }),
  verifyPassword: vi.fn().mockResolvedValue(true),
  createSession: vi.fn(),
}));

vi.mock("@reading-advantage/db", () => ({ db: mockDb }));
vi.mock("@reading-advantage/db/schema", () => ({
  users: { id: "users.id", username: "users.username" },
  accounts: { id: "a.id", userId: "a.user_id", providerId: "a.provider_id", password: "a.password" },
  schools: { id: "schools.id", name: "schools.name" },
}));
vi.mock("drizzle-orm", () => ({ eq: vi.fn(() => ({})), and: vi.fn(() => ({})) }));
vi.mock("@reading-advantage/auth", async () => {
  const actual = await vi.importActual<typeof import("@reading-advantage/auth")>("@reading-advantage/auth");
  return {
    ...actual,
    ...authMocks,
    checkRateLimit: vi.fn().mockReturnValue({ allowed: true }),
    resetLimit: vi.fn(),
    recordFailure: vi.fn(),
    SESSION_COOKIE_NAME: "session_token",
    recordAuditEvent: vi.fn().mockResolvedValue(undefined),
  };
});

// Phase 4, spec 6.1 login.ts:344: the handler delegates the sign-in to `adapter.login`.
const mockAdapter = vi.hoisted(() => ({ login: vi.fn() }));
// The member under test forwards to the real login of the adapter in use.
const activeLogin = vi.hoisted(() => ({ current: undefined as ((request: never) => unknown) | undefined }));
mockAdapter.login.mockImplementation((request: unknown) => activeLogin.current!(request as never));
vi.mock("../account-adapter.js", async () => {
  const { createAccountAdapter } = await vi.importActual<typeof import("@reading-advantage/auth/account-adapter")>(
    "@reading-advantage/auth/account-adapter",
  );
  const build = (options: Record<string, unknown> = {}) => {
    const adapter = createAccountAdapter({
      store: "local",
      db: mockDb,
      audit: { record: async () => undefined },
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 5, retry_after_seconds: null }),
        recordFailure: async () => undefined,
        resetLimit: async () => undefined,
      },
      production: false,
      now: () => new Date(),
      ...options,
    });
    activeLogin.current = adapter.login;
    return { ...adapter, login: mockAdapter.login };
  };
  return { createApiAccountAdapter: build, accountAdapter: build() };
});

// Phase 4 wiring (spec 6.1): the login route builds the real adapter. The
// module mocks below stand in for the modules it calls, so the assertions of
// this suite keep observing them. No assertion of this suite changes.
vi.mock("@reading-advantage/auth/password", async () => {
  const actual = await vi.importActual("@reading-advantage/auth/password");
  return {
    ...(actual as object),
    verifyPassword: authMocks.verifyPassword,
    rehashOnLogin: authMocks.rehashOnLogin,
  };
});
vi.mock("../../../auth/dist/session.js", async () => {
  const actual = await vi.importActual("../../../auth/dist/session.js");
  const DEFAULT_SESSION_MS = 7 * 86400000;
  return {
    ...(actual as object),
    createSession: async (executor: unknown, userId: string, opts: Record<string, unknown> = {}) => {
      // The adapter always names the expiry and the policy fields. The row
      // observes the policy shape of the legacy call: no field with an
      // undefined value, and the expiry only when it is not the 7-day default.
      const observed: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(opts)) {
        if (value === undefined) continue;
        if (
          key === "expiresAt" &&
          value instanceof Date &&
          Math.abs(value.getTime() - (Date.now() + DEFAULT_SESSION_MS)) < 5000
        ) {
          continue;
        }
        observed[key] = value;
      }
      return {
        id: "s1",
        userId,
        expiresAt: new Date(Date.now() + DEFAULT_SESSION_MS),
        authStrength: "full",
        user: {
          id: userId,
          username: "u",
          name: "U",
          role: "TEACHER",
          schoolId: "s1",
          xp: 0,
          level: 1,
          cefrLevel: "A1-",
        },
        ...(await authMocks.createSession(executor as never, userId, observed as never)),
      };
    },
  };
});

const rows = (r: unknown[]) => ({ from: () => ({ where: () => ({ limit: () => Promise.resolve(r) }) }) });

function queueLogin(role: string) {
  mockDb.select
    .mockReturnValueOnce(rows([{ id: "u1", username: "u", name: "U", role, schoolId: "s1", password: null }]))
    .mockReturnValueOnce(rows([{ id: "a1", userId: "u1", providerId: "credential", password: "$argon2id$x" }]))
    .mockReturnValueOnce(rows([{ xp: 0, level: 1, cefrLevel: "A1-", email: null, image: null }]));
}

const login = (options: Parameters<typeof createLoginHandler>[0]) =>
  createLoginHandler(options)(
    new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: "u", password: "pw" }),
      headers: { "Content-Type": "application/json" },
    }),
  );

describe("shared login student session policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.select.mockReset();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-05T02:00:00Z"));
    authMocks.createSession.mockImplementation(async (_db, _id, opts) => ({ token: "s".repeat(64), expiresAt: opts?.expiresAt ?? new Date("2026-10-12T02:00:00Z") }));
  });
  afterEach(() => vi.useRealTimers());

  it("gives a student the school-day expiry, idle limit, and single device when enabled", async () => {
    queueLogin("STUDENT");
    const res = await login({ studentSessionPolicy: true });
    expect(res.status).toBe(200);
    expect(authMocks.createSession).toHaveBeenCalledWith(
      mockDb,
      "u1",
      expect.objectContaining({ expiresAt: new Date("2026-10-05T10:00:00Z"), idleTimeoutSeconds: 1800, singleDevice: true }),
    );
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("Expires=Mon, 05 Oct 2026 10:00:00 GMT");
  });

  it("keeps the default session for a teacher when enabled", async () => {
    queueLogin("TEACHER");
    const res = await login({ studentSessionPolicy: true });
    const opts = authMocks.createSession.mock.calls[0]![2];
    expect(opts).not.toHaveProperty("expiresAt");
    expect(opts).not.toHaveProperty("idleTimeoutSeconds");
    expect(res.headers.get("set-cookie") ?? "").toContain("Max-Age=604800");
  });

  it("keeps the default session for a student when the app does not enable it", async () => {
    queueLogin("STUDENT");
    await login({});
    expect(authMocks.createSession.mock.calls[0]![2]).not.toHaveProperty("idleTimeoutSeconds");
  });
});

describe("6.1 login.ts:344 the session comes from adapter.login", () => {
  const TOKEN = "d".repeat(64);
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.select.mockReset();
    mockDb.select.mockReturnValue(rows([{ xp: 0, level: 1, cefrLevel: "A1-", email: null, image: null }]));
    mockAdapter.login.mockReset();
    mockAdapter.login.mockResolvedValue({
      token: TOKEN,
      expiresAt: "2026-10-12T02:00:00.000Z",
      authStrength: "full",
      user: { id: "u1", username: "u", name: "U", role: "TEACHER", schoolId: "s1", schoolChoiceRequired: false },
      schoolChoiceRequired: false,
      cookie: { name: "session_token", value: TOKEN, path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 604800 },
    });
  });

  it("calls adapter.login with the username, the password and the db as executor, never createSession", async () => {
    const res = await login({});
    expect(mockAdapter.login).toHaveBeenCalledTimes(1);
    expect(mockAdapter.login).toHaveBeenCalledWith(
      expect.objectContaining({ username: "u", password: "pw", executor: mockDb }),
    );
    expect(authMocks.createSession).not.toHaveBeenCalled();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, user: { id: "u1", role: "TEACHER" } });
  });

  it("sets the session cookie from the token of the adapter result", async () => {
    const res = await login({});
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`session_token=${TOKEN}`);
    expect(cookie).toMatch(/HttpOnly/i);
  });
});
