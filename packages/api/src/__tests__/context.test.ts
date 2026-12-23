import { beforeEach, describe, it, expect, vi } from "vitest";
import { validateSession } from "@reading-advantage/auth";
import { createContext, roleSchema } from "../context.js";

// Phase 4, spec 6.1 context.ts:100: the context reads the user with `adapter.getCurrentUser`.
const mockDb = vi.hoisted(() => ({ marker: "db" }));
const mockAdapter = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  // Wiring for the 6.2 context.ts cookie row: the real db read stays in getCurrentUser.
  readSessionCookie: vi.fn(async () => ({ name: "session_token", value: null })),
}));
vi.mock("@reading-advantage/db", () => ({ db: mockDb }));
vi.mock("@reading-advantage/domain/db-contract", () => ({
  createTenantDB: vi.fn((db: unknown, tenant: unknown) => ({ db, tenant })),
}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined })),
}));
vi.mock("@reading-advantage/auth", async () => {
  const actual = await vi.importActual<typeof import("@reading-advantage/auth")>("@reading-advantage/auth");
  return { ...actual, validateSession: vi.fn().mockResolvedValue(null) };
});
vi.mock("@reading-advantage/auth/account-adapter", async () => {
  const actual = await vi.importActual<typeof import("@reading-advantage/auth/account-adapter")>(
    "@reading-advantage/auth/account-adapter",
  );
  return { ...actual, createAccountAdapter: vi.fn(() => mockAdapter) };
});

describe("roleSchema", () => {
  it("accepts valid roles", () => {
    expect(roleSchema.parse("STUDENT")).toBe("STUDENT");
    expect(roleSchema.parse("TEACHER")).toBe("TEACHER");
    expect(roleSchema.parse("ADMIN")).toBe("ADMIN");
    expect(roleSchema.parse("SYSTEM")).toBe("SYSTEM");
  });

  it("throws on invalid role strings", () => {
    expect(() => roleSchema.parse("HACKER")).toThrow();
    expect(() => roleSchema.parse("")).toThrow();
    expect(() => roleSchema.parse("student")).toThrow(); // lowercase
  });
});

describe("6.1 context.ts:100 createContext reads the user through adapter.getCurrentUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdapter.getCurrentUser.mockReset();
  });

  it("calls adapter.getCurrentUser with the bearer token and the db as executor, never validateSession", async () => {
    mockAdapter.getCurrentUser.mockResolvedValue({
      id: "u1", username: "kru", name: "Kru", role: "TEACHER", schoolId: "school-1",
      xp: 5, level: 2, cefrLevel: "A2", schoolChoiceRequired: false,
    });
    const ctx = await createContext({ authorization: "Bearer tok-ctx" });
    expect(mockAdapter.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(mockAdapter.getCurrentUser).toHaveBeenCalledWith(expect.objectContaining({ token: "tok-ctx", executor: mockDb }));
    expect(vi.mocked(validateSession)).not.toHaveBeenCalled();
    expect(ctx.auth?.user).toMatchObject({ id: "u1", role: "TEACHER", schoolId: "school-1", xp: 5, level: 2, cefrLevel: "A2" });
    expect(ctx.auth?.tenant).toEqual({ schoolId: "school-1" });
  });

  it("leaves auth null when adapter.getCurrentUser returns null", async () => {
    mockAdapter.getCurrentUser.mockResolvedValue(null);
    const ctx = await createContext({ authorization: "Bearer tok-unknown" });
    expect(mockAdapter.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(ctx.auth).toBeNull();
  });

  it("leaves auth null when adapter.getCurrentUser throws (fail closed)", async () => {
    mockAdapter.getCurrentUser.mockRejectedValue(new Error("store down"));
    const ctx = await createContext({ authorization: "Bearer tok-err" });
    expect(mockAdapter.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(ctx.auth).toBeNull();
  });
});
