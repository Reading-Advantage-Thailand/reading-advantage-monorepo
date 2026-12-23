/** @jest-environment node */
/**
 * Phase 4, spec 6.1 `scripts/seed/create-test-session.ts:11`: the seed script creates the session
 * through `adapter.session.create` with the db as executor (D9).
 */
const mockCreateSession = jest.fn();
const mockAdapter = { session: { create: jest.fn() } };
jest.mock("@reading-advantage/db", () => ({ db: { marker: "db" } }));
jest.mock("@reading-advantage/auth", () => ({ createSession: (...args: unknown[]) => mockCreateSession(...args) }));
jest.mock("@reading-advantage/auth/account-adapter", () => ({ createAccountAdapter: () => mockAdapter }));

describe("6.1 create-test-session.ts:11 creates the session through adapter.session.create", () => {
  it("calls adapter.session.create with the user id, the test client and the db as executor, and prints the token", async () => {
    const token = "f".repeat(64);
    mockAdapter.session.create.mockResolvedValue({
      id: "ses-1", token, expiresAt: "2026-12-30T00:00:00.000Z", authStrength: "full",
      cookie: { name: "session_token", value: token, path: "/", httpOnly: true, secure: false, sameSite: "lax", maxAge: 604800 },
    });
    mockCreateSession.mockResolvedValue({ token: "legacy-token" });
    const printed: string[] = [];
    jest.spyOn(console, "log").mockImplementation((...args: unknown[]) => { printed.push(args.join(" ")); });
    const exited = new Promise<number>((resolve) => {
      jest.spyOn(process, "exit").mockImplementation(((code?: number) => { resolve(code ?? 0); return undefined as never; }) as never);
    });
    process.argv = ["node", "create-test-session.ts", "user-9"];

    await import("../../scripts/seed/create-test-session");
    expect(await exited).toBe(0);

    expect(mockAdapter.session.create).toHaveBeenCalledTimes(1);
    expect(mockAdapter.session.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-9", ipAddress: "127.0.0.1", userAgent: "playwright-test", executor: { marker: "db" } }),
    );
    expect(mockCreateSession).not.toHaveBeenCalled();
    expect(printed).toEqual([token]);
  });
});
