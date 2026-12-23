// @vitest-environment node
/**
 * Phase 4, spec 6.1 `lib/session.ts:14`: the session read goes through `adapter.getCurrentUser`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const adapterMock = vi.hoisted(() => ({ getCurrentUser: vi.fn(), readSessionCookie: vi.fn() }));
const authMock = vi.hoisted(() => ({ validateSession: vi.fn().mockResolvedValue(null), SESSION_COOKIE_NAME: "session_token" }));
vi.mock("next/headers", () => ({
  // Supports both wiring shapes: `cookies().get(name)` (science wrapper) and `cookies().toString()` (one header).
  cookies: async () => ({
    get: (name: string) => (name === "session_token" ? { value: "tok-primary" } : undefined),
    toString: () => "session_token=tok-primary",
  }),
}));
vi.mock("@reading-advantage/db", () => ({ db: { marker: "db" } }));
vi.mock("@reading-advantage/auth", () => authMock);
vi.mock("@reading-advantage/auth/account-adapter", () => ({ createAccountAdapter: () => adapterMock }));

import { currentRole, getCurrentSession, getCurrentUser } from "../session";

const teacher = {
  id: "t1", username: "kru", name: "Kru", role: "TEACHER", schoolId: "school-1",
  xp: 1, level: 1, cefrLevel: "A1", authStrength: "full", schoolChoiceRequired: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  // The local cookie read of the adapter: resolve the name, then parse the header.
  adapterMock.readSessionCookie.mockReset();
  adapterMock.readSessionCookie.mockImplementation(async ({ cookieHeader }: { cookieHeader?: string | null } = {}) => {
    if (!cookieHeader) return { name: "session_token", value: null };
    const match = /(?:^|;\s*)session_token=([^;]+)/.exec(cookieHeader);
    return { name: "session_token", value: match ? match[1] : null };
  });
});

describe("6.1 lib/session.ts:14 the current session comes from adapter.getCurrentUser", () => {
  beforeEach(() => {
    adapterMock.getCurrentUser.mockReset();
  });

  it("calls adapter.getCurrentUser with the cookie token and the db as executor, never validateSession", async () => {
    adapterMock.getCurrentUser.mockResolvedValue(teacher);
    const user = await getCurrentUser();
    expect(adapterMock.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(adapterMock.getCurrentUser).toHaveBeenCalledWith(expect.objectContaining({ token: "tok-primary", executor: { marker: "db" } }));
    expect(authMock.validateSession).not.toHaveBeenCalled();
    expect(user).toMatchObject({ id: "t1", role: "TEACHER", schoolId: "school-1" });
    expect(await currentRole()).toBe("TEACHER");
  });

  it("keeps authStrength on the session", async () => {
    adapterMock.getCurrentUser.mockResolvedValue({ ...teacher, authStrength: "code_only" });
    const session = await getCurrentSession();
    expect(session?.authStrength).toBe("code_only");
  });

  it("returns null when adapter.getCurrentUser returns null", async () => {
    adapterMock.getCurrentUser.mockResolvedValue(null);
    expect(await getCurrentSession()).toBeNull();
    expect(await getCurrentUser()).toBeNull();
  });
});

describe("6.2 lib/session.ts:11 the session token comes from adapter.readSessionCookie", () => {
  it("reads the cookie header through adapter.readSessionCookie", async () => {
    adapterMock.getCurrentUser.mockResolvedValue(teacher);
    await getCurrentSession();
    expect(adapterMock.readSessionCookie).toHaveBeenCalledWith(
      expect.objectContaining({ cookieHeader: expect.stringContaining("session_token=tok-primary") }),
    );
  });

  it("uses the token value that adapter.readSessionCookie returns, not the cookie store value", async () => {
    adapterMock.readSessionCookie.mockImplementation(async ({ cookieHeader }: { cookieHeader?: string | null } = {}) =>
      cookieHeader ? { name: "session_token", value: "tok-from-adapter" } : { name: "session_token", value: null },
    );
    adapterMock.getCurrentUser.mockResolvedValue(teacher);
    await getCurrentSession();
    expect(adapterMock.getCurrentUser).toHaveBeenCalledWith(expect.objectContaining({ token: "tok-from-adapter" }));
  });
});
