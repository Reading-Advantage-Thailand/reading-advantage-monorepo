// @vitest-environment node
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  legacyMode: vi.fn(),
  handleLogin: vi.fn(),
  resolveLegacy: vi.fn(),
  deleteSession: vi.fn(),
}));

vi.mock("@reading-advantage/api/routes/auth", () => ({
  handleLogin: mocks.handleLogin,
}));
vi.mock("@reading-advantage/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@reading-advantage/auth")>()),
  deleteSession: mocks.deleteSession,
  SESSION_COOKIE_NAME: "session_token",
}));
// Phase 4, spec 6.1 login/route.ts:73,91: the session ends through adapter.logout.
const adapterMock = vi.hoisted(() => ({ logout: vi.fn(), readSessionCookie: vi.fn(), setSessionCookie: vi.fn(), clearSessionCookie: vi.fn() }));
vi.mock("@reading-advantage/auth/account-adapter", () => ({ createAccountAdapter: () => adapterMock }));
// Wiring of the earlier rows: the adapter member runs the legacy delete mock that they assert.
adapterMock.logout.mockImplementation((request: { token: string; executor: unknown }) =>
  mocks.deleteSession(request.executor, request.token),
);
adapterMock.readSessionCookie.mockImplementation(async ({ cookieHeader }: { cookieHeader?: string | null }) => {
  const first = (cookieHeader ?? "").split(";")[0] ?? "";
  const index = first.indexOf("=");
  return {
    name: index >= 0 ? first.slice(0, index).trim() : "session_token",
    value: index >= 0 ? first.slice(index + 1).trim() : null,
  };
});
adapterMock.setSessionCookie.mockImplementation(async ({ token }: { token: string }) => ({
  cookie: { name: "session_token", value: token, path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 604800 },
}));
adapterMock.clearSessionCookie.mockImplementation(async () => ({
  cookie: { name: "session_token", value: "", path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 0 },
}));
vi.mock("@reading-advantage/db", () => ({ db: { kind: "database" } }));
vi.mock("@reading-advantage/domain", () => ({
  resolveLegacySalesCompanyPrincipal: mocks.resolveLegacy,
}));
vi.mock("@/lib/auth-mode", () => ({
  isLegacySalesAuthEnabled: mocks.legacyMode,
}));

import { POST } from "./route";

function request(): NextRequest {
  return new NextRequest(
    "https://sales.reading-advantage.com/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ username: "rep", password: "pw" }),
    },
  );
}

function successfulSourceLogin(): NextResponse {
  const response = NextResponse.json({
    success: true,
    user: {
      id: "00000000-0000-4000-8000-000000000001",
      role: "ADMIN",
      schoolId: "00000000-0000-4000-8000-000000000099",
    },
  });
  response.cookies.set("session_token", "legacy-session-token", {
    httpOnly: true,
    path: "/",
  });
  return response;
}

const mappedPrincipal = {
  user: {
    id: "sales:00000000-0000-4000-8000-000000000001",
    username: "sales:00000000-0000-4000-8000-000000000001",
    name: "Sales Rep",
    role: "SALES_REP",
    schoolId: null,
    xp: 0,
    level: 1,
    cefrLevel: "N/A",
  },
  scope: {
    kind: "company",
    applicationKey: "sales",
    organizationId: "20000000-0000-4000-8000-000000000003",
    organizationKey: "internal-company",
  },
};

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.legacyMode.mockReturnValue(false);
    mocks.handleLogin.mockResolvedValue(successfulSourceLogin());
    mocks.resolveLegacy.mockResolvedValue(mappedPrincipal);
  });

  it("keeps credential login retired in company mode", async () => {
    const response = await POST(request());

    expect(response.status).toBe(409);
    expect(mocks.handleLogin).not.toHaveBeenCalled();
  });

  it("returns a structured failure when the legacy adapter throws", async () => {
    mocks.legacyMode.mockReturnValue(true);
    mocks.handleLogin.mockRejectedValue(new Error("database unavailable"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("sales_legacy_login_error"),
    );
    error.mockRestore();
  });

  it("authenticates repaired source credentials and returns only the mapped Sales user", async () => {
    mocks.legacyMode.mockReturnValue(true);
    const loginRequest = request();

    const response = await POST(loginRequest);

    expect(response.status).toBe(200);
    expect(mocks.handleLogin).toHaveBeenCalledWith(loginRequest);
    expect(mocks.resolveLegacy).toHaveBeenCalledWith(
      { kind: "database" },
      "00000000-0000-4000-8000-000000000001",
    );
    await expect(response.json()).resolves.toEqual({
      success: true,
      user: mappedPrincipal.user,
    });
    expect(response.headers.get("set-cookie")).toContain(
      "session_token=legacy-session-token",
    );
  });

  it("passes through an invalid-credential response without mapping access", async () => {
    mocks.legacyMode.mockReturnValue(true);
    mocks.handleLogin.mockResolvedValue(
      NextResponse.json(
        { message: "Invalid username or password" },
        { status: 401 },
      ),
    );

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mocks.resolveLegacy).not.toHaveBeenCalled();
  });

  it("deletes the new source session and denies a missing or revoked Sales mapping", async () => {
    mocks.legacyMode.mockReturnValue(true);
    mocks.resolveLegacy.mockResolvedValue(null);

    const response = await POST(request());

    expect(response.status).toBe(403);
    expect(mocks.deleteSession).toHaveBeenCalledWith(
      { kind: "database" },
      "legacy-session-token",
    );
    expect(response.headers.get("set-cookie")).toContain("session_token=");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

describe("6.2 POST /api/auth/login cookie rows use adapter cookie calls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.legacyMode.mockReturnValue(true);
    mocks.handleLogin.mockResolvedValue(successfulSourceLogin());
    mocks.resolveLegacy.mockResolvedValue(mappedPrincipal);
    adapterMock.logout.mockResolvedValue({
      cookie: { name: "session_token", value: "", path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 0 },
    });
    adapterMock.readSessionCookie.mockResolvedValue({ name: "session_token", value: "legacy-session-token" });
    adapterMock.setSessionCookie.mockResolvedValue({
      cookie: { name: "session_token", value: "legacy-session-token", path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 604800 },
    });
    adapterMock.clearSessionCookie.mockResolvedValue({
      cookie: { name: "session_token", value: "", path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 0 },
    });
  });

  it("login/route.ts:63 reads the issued source cookie via adapter.readSessionCookie", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(adapterMock.readSessionCookie).toHaveBeenCalled();
  });

  it("login/route.ts:81 sets the session cookie via adapter.setSessionCookie", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(adapterMock.setSessionCookie).toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toContain("session_token=legacy-session-token");
  });

  it("login/route.ts:29 clears the cookie via adapter.clearSessionCookie on the denied-legacy response", async () => {
    mocks.resolveLegacy.mockResolvedValue(null);
    const response = await POST(request());
    expect(response.status).toBe(403);
    expect(adapterMock.clearSessionCookie).toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

describe("6.1 POST /api/auth/login ends the source session through adapter.logout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.legacyMode.mockReturnValue(true);
    mocks.handleLogin.mockResolvedValue(successfulSourceLogin());
    mocks.resolveLegacy.mockResolvedValue(mappedPrincipal);
    mocks.deleteSession.mockResolvedValue(undefined);
    adapterMock.logout.mockResolvedValue({
      cookie: { name: "session_token", value: "", path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 0 },
    });
  });

  it("route.ts:73 a missing or revoked Sales mapping calls adapter.logout with the issued token, never deleteSession", async () => {
    mocks.resolveLegacy.mockResolvedValue(null);
    const response = await POST(request());
    expect(response.status).toBe(403);
    expect(adapterMock.logout).toHaveBeenCalledTimes(1);
    expect(adapterMock.logout).toHaveBeenCalledWith(
      expect.objectContaining({ token: "legacy-session-token", executor: { kind: "database" } }),
    );
    expect(mocks.deleteSession).not.toHaveBeenCalled();
  });

  it("route.ts:91 a failure after the token was issued calls adapter.logout with the issued token, never deleteSession", async () => {
    mocks.resolveLegacy.mockRejectedValue(new Error("mapping unavailable"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await POST(request());
    error.mockRestore();
    expect(response.status).toBe(500);
    expect(adapterMock.logout).toHaveBeenCalledTimes(1);
    expect(adapterMock.logout).toHaveBeenCalledWith(
      expect.objectContaining({ token: "legacy-session-token", executor: { kind: "database" } }),
    );
    expect(mocks.deleteSession).not.toHaveBeenCalled();
  });
});
