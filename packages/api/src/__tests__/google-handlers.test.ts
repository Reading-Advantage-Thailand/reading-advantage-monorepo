/**
 * Google sign-in handlers (P5.0 review B, F3, F4, F7): trusted origin, one-use state,
 * and fixed-code logging. The auth adapter functions that touch Google or the database are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMocks = vi.hoisted(() => ({
  consumeOAuthState: vi.fn(),
  fetchGoogleProfile: vi.fn(),
  resolveGoogleSignIn: vi.fn(),
  createSession: vi.fn(),
  recordAuditEvent: vi.fn(),
}));

vi.mock("@reading-advantage/db", () => ({ db: {} }));
vi.mock("@reading-advantage/auth", async () => {
  const actual = await vi.importActual<typeof import("@reading-advantage/auth")>(
    "@reading-advantage/auth",
  );
  return { ...actual, ...authMocks };
});

import { createGoogleCallbackHandler, createGoogleStartHandler } from "../routes/auth/google.js";

const SECRET_MARKER = "sk-secret-looking-9f8e7d";
const configured = {
  clientId: "client-id",
  clientSecret: "client-secret",
  baseUrl: "https://reading-advantage.com",
};

function callbackRequest(origin = "https://reading-advantage.com", state = "s1"): NextRequest {
  return new NextRequest(`${origin}/api/auth/callback/google?code=c1&state=${state}`, {
    headers: { cookie: `oauth_state=${state}; oauth_code_verifier=v1` },
  });
}

let logged: string[];

beforeEach(() => {
  vi.clearAllMocks();
  logged = [];
  const capture = (...args: unknown[]) => {
    logged.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
  };
  vi.spyOn(console, "error").mockImplementation(capture);
  vi.spyOn(console, "warn").mockImplementation(capture);
  vi.spyOn(console, "log").mockImplementation(capture);
  authMocks.consumeOAuthState.mockResolvedValue(true);
  authMocks.fetchGoogleProfile.mockResolvedValue({ sub: "g1", email: "a@b.c", email_verified: true });
  authMocks.resolveGoogleSignIn.mockResolvedValue({
    kind: "signed_in",
    origin: "linked",
    user: { id: "u1", username: "u", name: null, role: "STUDENT", schoolId: null },
  });
  authMocks.createSession.mockResolvedValue({ token: "session-token" });
  authMocks.recordAuditEvent.mockResolvedValue(undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("F3: trusted origin", () => {
  it("start returns 503 and no redirect without a base URL", () => {
    const res = createGoogleStartHandler(() => ({ ...configured, baseUrl: undefined }))();
    expect(res.status).toBe(503);
    expect(res.headers.get("location")).toBeNull();
  });

  it("callback returns 503 before any provider call without a base URL", async () => {
    const res = await createGoogleCallbackHandler(() => ({ ...configured, baseUrl: undefined }))(
      callbackRequest(),
    );
    expect(res.status).toBe(503);
    expect(res.headers.get("location")).toBeNull();
    expect(authMocks.fetchGoogleProfile).not.toHaveBeenCalled();
  });

  it("callback returns 503 without a client secret", async () => {
    const res = await createGoogleCallbackHandler(() => ({ ...configured, clientSecret: undefined }))(
      callbackRequest(),
    );
    expect(res.status).toBe(503);
    expect(authMocks.fetchGoogleProfile).not.toHaveBeenCalled();
  });

  it("every callback redirect uses the configured origin, not the request origin", async () => {
    const handler = createGoogleCallbackHandler(() => configured);
    const ok = await handler(callbackRequest("https://evil.example"));
    expect(ok.headers.get("location")).toBe("https://reading-advantage.com/");
    authMocks.consumeOAuthState.mockResolvedValue(false);
    const refused = await handler(callbackRequest("https://evil.example"));
    expect(refused.headers.get("location")).toMatch(/^https:\/\/reading-advantage\.com\/auth\/signin\?/);
  });

  it("start builds the redirect URI from the configured origin", () => {
    const res = createGoogleStartHandler(() => configured)();
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.origin).toBe("https://accounts.google.com");
    expect(location.searchParams.get("redirect_uri")).toBe(
      "https://reading-advantage.com/api/auth/callback/google",
    );
  });
});

describe("F4: one-use state", () => {
  it("a replayed state fails before the token exchange", async () => {
    authMocks.consumeOAuthState.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const handler = createGoogleCallbackHandler(() => configured);
    const first = await handler(callbackRequest());
    expect(first.headers.get("set-cookie")).toContain("session_token=");
    const replay = await handler(callbackRequest());
    expect(replay.headers.get("set-cookie") ?? "").not.toContain("session_token=");
    expect(authMocks.fetchGoogleProfile).toHaveBeenCalledTimes(1);
    expect(authMocks.createSession).toHaveBeenCalledTimes(1);
  });

  it("a state that does not match the cookie is never claimed", async () => {
    const req = new NextRequest("https://reading-advantage.com/api/auth/callback/google?code=c1&state=a", {
      headers: { cookie: "oauth_state=b; oauth_code_verifier=v1" },
    });
    const res = await createGoogleCallbackHandler(() => configured)(req);
    expect(res.status).toBe(302);
    expect(authMocks.consumeOAuthState).not.toHaveBeenCalled();
  });
});

describe("F7: fixed diagnostics", () => {
  const leaky = () => new Error(`provider said ${SECRET_MARKER}`);

  it.each([
    ["token_exchange", () => authMocks.fetchGoogleProfile.mockRejectedValue(leaky())],
    ["resolve_user", () => authMocks.resolveGoogleSignIn.mockRejectedValue(leaky())],
    ["create_session", () => authMocks.createSession.mockRejectedValue(leaky())],
    ["state_store", () => authMocks.consumeOAuthState.mockRejectedValue(leaky())],
  ])("logs only a fixed code for %s", async (code, arrange) => {
    arrange();
    const res = await createGoogleCallbackHandler(() => configured)(callbackRequest());
    expect(res.status).toBe(302);
    expect(res.headers.get("set-cookie") ?? "").not.toContain("session_token=");
    expect(logged.some((line) => line.includes(`code=${code}`))).toBe(true);
    expect(logged.filter((line) => line.includes(SECRET_MARKER))).toHaveLength(0);
  });

  it("logs only a fixed code when the audit write fails", async () => {
    authMocks.recordAuditEvent.mockRejectedValue(leaky());
    const res = await createGoogleCallbackHandler(() => configured)(callbackRequest());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(res.headers.get("set-cookie")).toContain("session_token=");
    expect(logged.some((line) => line.includes("code=audit_write"))).toBe(true);
    expect(logged.filter((line) => line.includes(SECRET_MARKER))).toHaveLength(0);
  });

  it("never logs the client secret", async () => {
    await createGoogleCallbackHandler(() => configured)(callbackRequest());
    createGoogleStartHandler(() => ({ ...configured, baseUrl: undefined }))();
    expect(logged.filter((line) => line.includes(configured.clientSecret))).toHaveLength(0);
  });
});
