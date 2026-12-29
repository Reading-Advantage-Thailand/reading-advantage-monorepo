import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { hashPassword } from "@reading-advantage/auth";
import { createLoginHandler, handleLogin } from "../routes/auth/login.js";

const mockDb = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
}));
const authMocks = vi.hoisted(() => ({
  recordFailure: vi.fn(),
  resetLimit: vi.fn(),
}));

vi.mock("@reading-advantage/db", () => ({ db: mockDb }));
vi.mock("@reading-advantage/db/schema", () => ({
  users: { id: "users.id", username: "users.username", password: "users.password", email: "users.email" },
  accounts: {
    id: "accounts.id",
    userId: "accounts.user_id",
    providerId: "accounts.provider_id",
    password: "accounts.password",
  },
  schools: { id: "schools.id", name: "schools.name" },
}));
vi.mock("drizzle-orm", () => ({
  eq: vi.fn(() => ({})),
  and: vi.fn(() => ({})),
  isNull: vi.fn(() => ({})),
  sql: vi.fn(() => ({})),
}));
vi.mock("@reading-advantage/auth", async () => {
  const actual = await vi.importActual<typeof import("@reading-advantage/auth")>(
    "@reading-advantage/auth",
  );
  return {
    ...actual,
    ...authMocks,
    createSession: vi.fn().mockResolvedValue({ token: "session-token" }),
    checkRateLimit: vi.fn().mockReturnValue({ allowed: true }),
    SESSION_COOKIE_NAME: "session_token",
    recordAuditEvent: vi.fn().mockResolvedValue(undefined),
    configurePostgresRateLimiter: vi.fn(),
  };
});

function selectResult(rows: unknown[]) {
  return {
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue(rows) }),
    }),
  };
}

function queueLogin(user: Record<string, unknown>, accountRows: unknown[]) {
  mockDb.select
    .mockReturnValueOnce(selectResult([user]))
    .mockReturnValueOnce(selectResult(accountRows))
    .mockReturnValueOnce(selectResult([{ xp: 0, level: 1, cefrLevel: "A1-", email: null, image: null }]));
}

function req(username: string, password: string) {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockDb.select.mockReset();
  mockDb.transaction.mockReset();
});

vi.setConfig({ testTimeout: 30000 });

describe("staff username password refusal (FR-5)", () => {
  it("refuses a staff- username with a right password with 401, no cookie, no session", async () => {
    const password = "CorrectPassword123";
    const passwordHash = await hashPassword(password);
    const staffUser = {
      id: "reading:30000000-0000-4000-8000-000000000001",
      username: "staff-30000000-0000-4000-8000-000000000001",
      name: "Staff",
      role: "SYSTEM",
      schoolId: null,
    };
    queueLogin(staffUser, [{ password: passwordHash }]);

    const response = await handleLogin(req("staff-30000000-0000-4000-8000-000000000001", password));

    expect(response.status).toBe(401);
    expect(response.cookies.get("session_token")?.value).toBeUndefined();
    const body = await response.json();
    expect(body.message).toBe("Invalid username or password");
  });

  it("refuses a Staff- username with a right password (case-insensitive prefix)", async () => {
    const password = "CorrectPassword123";
    const passwordHash = await hashPassword(password);
    const staffUser = {
      id: "reading:30000000-0000-4000-8000-000000000001",
      username: "Staff-30000000-0000-4000-8000-000000000001",
      name: "Staff",
      role: "SYSTEM",
      schoolId: null,
    };
    queueLogin(staffUser, [{ password: passwordHash }]);

    const response = await handleLogin(req("Staff-30000000-0000-4000-8000-000000000001", password));

    expect(response.status).toBe(401);
    expect(response.cookies.get("session_token")?.value).toBeUndefined();
  });

  it("refuses an email identifier that resolves to a staff- row", async () => {
    const password = "CorrectPassword123";
    const passwordHash = await hashPassword(password);
    const staffUser = {
      id: "reading:30000000-0000-4000-8000-000000000001",
      username: "staff-30000000-0000-4000-8000-000000000001",
      name: "Staff",
      role: "SYSTEM",
      schoolId: null,
      email: "staff@example.com",
    };
    // username lookup misses, email lookup finds the staff row
    mockDb.select
      .mockReturnValueOnce(selectResult([]))
      .mockReturnValueOnce(selectResult([staffUser]))
      .mockReturnValueOnce(selectResult([{ password: passwordHash }]))
      .mockReturnValueOnce(selectResult([{ xp: 0, level: 1, cefrLevel: "A1-", email: "staff@example.com", image: null }]));

    const response = await handleLogin(req("staff@example.com", password));
    expect(response.status).toBe(401);
    expect(response.cookies.get("session_token")?.value).toBeUndefined();
  });

  it("returns 401 not 403 when temporaryPasswordChange is enabled", async () => {
    const password = "CorrectPassword123";
    const passwordHash = await hashPassword(password);
    const staffUser = {
      id: "reading:30000000-0000-4000-8000-000000000001",
      username: "staff-30000000-0000-4000-8000-000000000001",
      name: "Staff",
      role: "SYSTEM",
      schoolId: null,
    };
    queueLogin(staffUser, [{ password: passwordHash, temporaryPasswordIssuedAt: new Date() }]);
    const handler = createLoginHandler({ temporaryPasswordChange: true });
    const response = await handler(req("staff-30000000-0000-4000-8000-000000000001", password));
    expect(response.status).toBe(401);
  });

  it("returns the same body as a wrong password", async () => {
    const password = "CorrectPassword123";
    const passwordHash = await hashPassword(password);
    const staffUser = {
      id: "reading:30000000-0000-4000-8000-000000000001",
      username: "staff-30000000-0000-4000-8000-000000000001",
      name: "Staff",
      role: "SYSTEM",
      schoolId: null,
    };
    queueLogin(staffUser, [{ password: passwordHash }]);
    const staffResponse = await handleLogin(req("staff-30000000-0000-4000-8000-000000000001", password));

    // wrong password on a normal user
    vi.clearAllMocks();
    mockDb.select.mockReset();
    queueLogin({ id: "u1", username: "teacher1", name: "Teacher", role: "TEACHER", schoolId: "s1" }, [{ password: passwordHash }]);
    const wrongResponse = await handleLogin(req("teacher1", "WrongPassword123"));

    expect(staffResponse.status).toBe(401);
    expect(wrongResponse.status).toBe(401);
    expect(await staffResponse.clone().json()).toEqual(await wrongResponse.clone().json());
  });

  it("still signs in a normal username that starts with staffan", async () => {
    const password = "CorrectPassword123";
    const passwordHash = await hashPassword(password);
    const user = { id: "u-staffan", username: "staffan", name: "Staffan", role: "TEACHER", schoolId: "s1" };
    queueLogin(user, [{ password: passwordHash }]);
    const response = await handleLogin(req("staffan", password));
    expect(response.status).toBe(200);
  });
});
