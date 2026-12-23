/** @jest-environment node */
// Phase 4, spec 6.1: the production dependencies of the APK routes expose `getCurrentUser`, built on adapter.getCurrentUser.
// Rows: challenge-dependencies.ts:12, completion-dependencies.ts:13, content-dependencies.ts:35.
jest.mock("@reading-advantage/auth", () => ({
  ROLES: { STUDENT: "STUDENT", TEACHER: "TEACHER", ADMIN: "ADMIN", SYSTEM: "SYSTEM" },
  SESSION_COOKIE_NAME: "session_token",
  assertCan: jest.fn(),
  registerDomainModulePermissions: jest.fn(),
  validateSession: jest.fn(),
}));
jest.mock("@reading-advantage/auth/account-adapter", () => {
  const adapter = { getCurrentUser: jest.fn() };
  return { createAccountAdapter: () => adapter, mockAccountAdapter: adapter, resolveSessionCookie: jest.fn(() => ({ name: "session_token" })) };
});
jest.mock("@reading-advantage/db", () => ({ db: { kind: "mock-db" } }));
jest.mock("@reading-advantage/domain/db-contract", () => ({ createTenantDB: jest.fn() }));
jest.mock("@reading-advantage/domain/games", () => ({
  recordGameCompletion: jest.fn(),
  listGameLearningContent: jest.fn(),
  createStoredSpeechClipLookup: jest.fn(),
  createConfiguredSpeechObjectResolver: jest.fn(),
}));
jest.mock("@reading-advantage/domain/challenges", () => ({
  createClassChallenge: jest.fn(),
  listClassChallenges: jest.fn(),
  listOwnedChallengeClasses: jest.fn(),
  listStudentChallengeClasses: jest.fn(),
  startClassChallengeRun: jest.fn(),
}));
jest.mock("@reading-advantage/game-cartridges", () => ({ CARTRIDGE_CHALLENGE_CAPABILITIES: {}, cartridgeLoaders: {} }));
jest.mock("@reading-advantage/storage", () => ({ getStorageClient: jest.fn() }), { virtual: true });

import { validateSession } from "@reading-advantage/auth";
import { apkChallengeDependencies } from "./challenge-dependencies";
import { apkCompletionDependencies } from "./completion-dependencies";
import { apkContentDependencies } from "./content-dependencies";

const { mockAccountAdapter } = jest.requireMock("@reading-advantage/auth/account-adapter") as {
  mockAccountAdapter: { getCurrentUser: jest.Mock };
};
const user = { id: "student-1", username: "s", name: "S", role: "STUDENT", schoolId: "school-1", xp: 0, level: 1, cefrLevel: "A1" };

const cases = [
  ["challenge-dependencies.ts:12", apkChallengeDependencies],
  ["completion-dependencies.ts:13", apkCompletionDependencies],
  ["content-dependencies.ts:35", apkContentDependencies],
] as const;

describe.each(cases)("6.1 %s getCurrentUser dependency member", (_row, dependencies) => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAccountAdapter.getCurrentUser.mockReset();
  });

  it("calls adapter.getCurrentUser with the token and the db as executor and returns { user }", async () => {
    mockAccountAdapter.getCurrentUser.mockResolvedValue({ ...user, schoolChoiceRequired: false });
    const member = (dependencies as unknown as { getCurrentUser?: (token: string) => Promise<{ user: unknown } | null> }).getCurrentUser;
    expect(typeof member).toBe("function");
    const session = await member!("opaque-token");
    expect(mockAccountAdapter.getCurrentUser).toHaveBeenCalledWith(
      expect.objectContaining({ token: "opaque-token", executor: { kind: "mock-db" } }),
    );
    expect(session?.user).toMatchObject({ id: "student-1", role: "STUDENT", schoolId: "school-1" });
    expect(validateSession).not.toHaveBeenCalled();
  });

  it("returns null when adapter.getCurrentUser returns null", async () => {
    mockAccountAdapter.getCurrentUser.mockResolvedValue(null);
    const member = (dependencies as unknown as { getCurrentUser?: (token: string) => Promise<unknown> }).getCurrentUser;
    expect(typeof member).toBe("function");
    await expect(member!("unknown-token")).resolves.toBeNull();
  });

  it("has no validateSession member after the rename", () => {
    expect("validateSession" in (dependencies as object)).toBe(false);
  });
});

/**
 * Loads one dependency module in a fresh registry, with `resolveSessionCookie` set to a probe cookie name.
 * A fresh load records the calls that the module makes at import time.
 */
function loadWithProbeCookieName(path: string, member: string) {
  let loaded!: { sessionCookieName: string; resolveSessionCookie: jest.Mock };
  jest.isolateModules(() => {
    const adapterMock = jest.requireMock("@reading-advantage/auth/account-adapter") as { resolveSessionCookie: jest.Mock };
    adapterMock.resolveSessionCookie.mockReturnValue({ name: "rb62_probe" });
    const dependencies = jest.requireActual(path)[member] as { sessionCookieName: string };
    loaded = { sessionCookieName: dependencies.sessionCookieName, resolveSessionCookie: adapterMock.resolveSessionCookie };
  });
  return loaded;
}

describe("6.2 cookie rows use resolveSessionCookie (spec 6.2)", () => {
  it("challenge-dependencies.ts:11 resolves session cookie name via resolveSessionCookie", () => {
    const { sessionCookieName, resolveSessionCookie } = loadWithProbeCookieName("./challenge-dependencies", "apkChallengeDependencies");
    expect(sessionCookieName).toBe("rb62_probe");
    expect(resolveSessionCookie).toHaveBeenCalled();
  });

  it("completion-dependencies.ts:12 resolves session cookie name via resolveSessionCookie", () => {
    const { sessionCookieName, resolveSessionCookie } = loadWithProbeCookieName("./completion-dependencies", "apkCompletionDependencies");
    expect(sessionCookieName).toBe("rb62_probe");
    expect(resolveSessionCookie).toHaveBeenCalled();
  });

  it("content-dependencies.ts:34 resolves session cookie name via resolveSessionCookie", () => {
    const { sessionCookieName, resolveSessionCookie } = loadWithProbeCookieName("./content-dependencies", "apkContentDependencies");
    expect(sessionCookieName).toBe("rb62_probe");
    expect(resolveSessionCookie).toHaveBeenCalled();
  });
});
