/** @jest-environment node */
/**
 * Phase 4, spec 6.1 `lib/session.ts:77`: the session read goes through `adapter.getCurrentUser`.
 * Phase 4, spec 6.2 `lib/session.ts:70`: the cookie read goes through `adapter.readSessionCookie`.
 */
const mockValidateSession = jest.fn();
const mockAdapter = { getCurrentUser: jest.fn(), readSessionCookie: jest.fn() };
jest.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === "session_token" ? { value: "tok-reading" } : undefined) }),
}));
jest.mock("@reading-advantage/auth", () => ({ validateSession: (...args: unknown[]) => mockValidateSession(...args) }));
jest.mock("@reading-advantage/auth/account-adapter", () => ({ createAccountAdapter: () => mockAdapter }));
jest.mock("@reading-advantage/db", () => {
  const empty = { from: () => ({ where: () => ({ limit: async () => [] }) }) };
  return { db: { marker: "db", select: () => empty }, eq: jest.fn() };
});

import { getCurrentUser } from "../session";

describe("6.1 lib/session.ts:77 getCurrentUser reads the session through adapter.getCurrentUser", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAdapter.getCurrentUser.mockReset();
    mockAdapter.readSessionCookie.mockReset();
    mockAdapter.readSessionCookie.mockResolvedValue({ name: "session_token", value: "tok-reading" });
  });

  it("calls adapter.getCurrentUser with the cookie token and the db as executor, never validateSession", async () => {
    mockAdapter.getCurrentUser.mockResolvedValue({
      id: "u1", username: "kru", name: "Kru", role: "TEACHER", schoolId: "school-1", xp: 1, level: 1, cefrLevel: "A1", schoolChoiceRequired: false,
    });
    await getCurrentUser();
    expect(mockAdapter.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(mockAdapter.getCurrentUser).toHaveBeenCalledWith(expect.objectContaining({ token: "tok-reading", executor: expect.objectContaining({ marker: "db" }) }));
    expect(mockValidateSession).not.toHaveBeenCalled();
  });

  it("returns null and reads nothing more when adapter.getCurrentUser returns null", async () => {
    mockAdapter.getCurrentUser.mockResolvedValue(null);
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(mockAdapter.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(mockValidateSession).not.toHaveBeenCalled();
  });
});

describe("6.2 lib/session.ts:70 cookie read uses adapter.readSessionCookie", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAdapter.getCurrentUser.mockReset();
    mockAdapter.readSessionCookie.mockReset();
    mockAdapter.readSessionCookie.mockResolvedValue({ name: "session_token", value: "tok-reading" });
  });

  it("reads the session token via adapter.readSessionCookie (not a literal session_token cookie read)", async () => {
    mockAdapter.getCurrentUser.mockResolvedValue(null);
    await getCurrentUser();
    expect(mockAdapter.readSessionCookie).toHaveBeenCalled();
  });
});
