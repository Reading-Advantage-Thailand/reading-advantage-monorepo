// @vitest-environment node
/**
 * Phase 4, spec 6.1 `lib/apk/challenge-dependencies.ts:12`: the dependency member is renamed to `getCurrentUser`.
 */
import { describe, expect, it, vi } from "vitest";

const sessionMock = vi.hoisted(() => ({ getCurrentUser: vi.fn() }));
// A distinct name: a literal "session_token" in the dependency fails the assertion below.
const resolveSessionCookieMock = vi.hoisted(() => vi.fn(() => ({ name: "resolved_cookie_name" })));
vi.mock("@reading-advantage/auth/account-adapter", () => ({ resolveSessionCookie: resolveSessionCookieMock }));
vi.mock("@/lib/session", () => sessionMock);
vi.mock("@reading-advantage/db", () => ({ db: { marker: "db" } }));
vi.mock("@reading-advantage/domain", () => ({ createTenantDB: vi.fn() }));
vi.mock("@reading-advantage/domain/challenges", () => ({
  createClassChallenge: vi.fn(), listClassChallenges: vi.fn(), listOwnedChallengeClasses: vi.fn(),
  listStudentChallengeClasses: vi.fn(), startClassChallengeRun: vi.fn(),
}));
vi.mock("@/lib/games/catalog", () => ({ challengeCapabilityOf: vi.fn() }));

import { apkChallengeDependencies } from "../challenge-dependencies";

describe("6.1 challenge-dependencies.ts:12 getCurrentUser dependency member", () => {
  it("exposes getCurrentUser, wraps the user of lib/session in { user }, and has no validateSession member", async () => {
    const user = { id: "s1", role: "STUDENT", schoolId: "school-1" };
    sessionMock.getCurrentUser.mockResolvedValue(user);
    const member = (apkChallengeDependencies as unknown as { getCurrentUser?: (token: string) => Promise<unknown> }).getCurrentUser;
    expect(typeof member).toBe("function");
    await expect(member!("any-token")).resolves.toEqual({ user });
    expect("validateSession" in apkChallengeDependencies).toBe(false);
  });

  it("returns null when lib/session has no user", async () => {
    sessionMock.getCurrentUser.mockResolvedValue(null);
    const member = (apkChallengeDependencies as unknown as { getCurrentUser?: (token: string) => Promise<unknown> }).getCurrentUser;
    expect(typeof member).toBe("function");
    await expect(member!("any-token")).resolves.toBeNull();
  });
});

describe("6.2 challenge-dependencies.ts:11 session cookie name uses resolveSessionCookie", () => {
  it("takes sessionCookieName from resolveSessionCookie (a literal session_token fails)", () => {
    // The mock returns a name that no literal in the dependency can produce.
    expect(apkChallengeDependencies.sessionCookieName).toBe("resolved_cookie_name");
  });
});
