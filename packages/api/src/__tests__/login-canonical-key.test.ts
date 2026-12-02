/**
 * P5.0 review B, F6: the email and the username of one user share one attempt budget,
 * and an email-shaped identifier costs the same database work whether the email is known or not.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createLoginHandler } from "../routes/auth/login.js";

const mockDb = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  transaction: vi.fn(),
}));
const authMocks = vi.hoisted(() => ({
  verifyPassword: vi.fn(),
  createSession: vi.fn().mockResolvedValue({ token: "session-token" }),
  checkRateLimit: vi.fn(),
  recordFailure: vi.fn(),
  resetLimit: vi.fn(),
  rehashOnLogin: vi.fn().mockResolvedValue({ migrated: false }),
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@reading-advantage/db", () => ({ db: mockDb }));
vi.mock("@reading-advantage/db/schema", () => ({
  users: { id: "users.id", username: "users.username", email: "users.email" },
  accounts: { userId: "accounts.user_id", providerId: "accounts.provider_id", password: "accounts.password" },
  schools: { id: "schools.id", name: "schools.name" },
}));
vi.mock("drizzle-orm", () => ({
  eq: vi.fn(() => ({})),
  and: vi.fn(() => ({})),
  sql: vi.fn(() => ({})),
}));
vi.mock("@reading-advantage/auth", async () => {
  const actual = await vi.importActual<typeof import("@reading-advantage/auth")>(
    "@reading-advantage/auth",
  );
  return { ...actual, ...authMocks, SESSION_COOKIE_NAME: "session_token" };
});

function selectResult(rows: unknown[]) {
  return {
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue(rows) }),
    }),
  };
}

const userRow = { id: "u1", username: "teacher1", name: "T", role: "TEACHER", schoolId: "s1" };
const enrichRow = { xp: 0, level: 1, cefrLevel: "A1-", email: "teacher@example.com", image: null };

function login(identifier: string) {
  return createLoginHandler({})(
    new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: identifier, password: "Password123!" }),
      headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.9" },
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockDb.select.mockReset();
  authMocks.checkRateLimit.mockResolvedValue({ allowed: true });
  authMocks.verifyPassword.mockResolvedValue(false);
});

describe("login attempt budget", () => {
  it("an email login counts failures on the account username key too", async () => {
    mockDb.select
      .mockReturnValueOnce(selectResult([]))
      .mockReturnValueOnce(selectResult([userRow]))
      .mockReturnValueOnce(selectResult([{ password: "stored-hash" }]));
    const res = await login("Teacher@Example.com");
    expect(res.status).toBe(401);
    const failureKeys = authMocks.recordFailure.mock.calls.map((c) => c[0]);
    expect(failureKeys).toContain("teacher1");
    expect(failureKeys).toContain("teacher@example.com");
  });

  it("the username key blocks an email login", async () => {
    authMocks.checkRateLimit.mockImplementation(async (key: string) =>
      key === "teacher1" ? { allowed: false, retriesAfter: 30 } : { allowed: true },
    );
    mockDb.select
      .mockReturnValueOnce(selectResult([]))
      .mockReturnValueOnce(selectResult([userRow]));
    const res = await login("teacher@example.com");
    expect(res.status).toBe(429);
    expect(authMocks.verifyPassword).not.toHaveBeenCalled();
  });

  it("a username login keeps one key", async () => {
    mockDb.select
      .mockReturnValueOnce(selectResult([userRow]))
      .mockReturnValueOnce(selectResult([{ password: "stored-hash" }]));
    await login("teacher1");
    expect(authMocks.checkRateLimit.mock.calls.map((c) => c[0])).toEqual(["teacher1"]);
    expect(authMocks.recordFailure.mock.calls.map((c) => c[0])).toEqual(["teacher1"]);
  });

  it("success clears both keys", async () => {
    authMocks.verifyPassword.mockResolvedValue(true);
    mockDb.select
      .mockReturnValueOnce(selectResult([]))
      .mockReturnValueOnce(selectResult([userRow]))
      .mockReturnValueOnce(selectResult([{ password: "stored-hash" }]))
      .mockReturnValueOnce(selectResult([enrichRow]));
    const res = await login("teacher@example.com");
    expect(res.status).toBe(200);
    const resetKeys = authMocks.resetLimit.mock.calls.map((c) => c[0]);
    expect(resetKeys).toContain("teacher1");
    expect(resetKeys).toContain("teacher@example.com");
  });
});

describe("login email lookup shape", () => {
  it("an unknown email runs the same lookups as a known one, then a dummy verify", async () => {
    mockDb.select.mockReturnValue(selectResult([]));
    const res = await login("nobody@example.com");
    expect(res.status).toBe(401);
    // username lookup, email lookup, dummy account lookup
    const lookupCount = mockDb.select.mock.calls.length;
    expect(lookupCount).toBe(3);
    expect(authMocks.verifyPassword).toHaveBeenCalledTimes(1);
  });

  it("an email shared by two users matches nobody", async () => {
    mockDb.select
      .mockReturnValueOnce(selectResult([]))
      .mockReturnValueOnce(selectResult([userRow, { ...userRow, id: "u2", username: "teacher2" }]))
      .mockReturnValue(selectResult([]));
    const res = await login("teacher@example.com");
    expect(res.status).toBe(401);
    expect(authMocks.createSession).not.toHaveBeenCalled();
  });
});
