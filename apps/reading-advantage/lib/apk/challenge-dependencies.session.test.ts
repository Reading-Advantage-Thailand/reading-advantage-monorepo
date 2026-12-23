/** @jest-environment node */
/**
 * Phase 4, spec 6.1 `lib/apk/challenge-dependencies.ts:13`: the dependency member is renamed to `getCurrentUser`.
 */
const mockGetCurrentUser = jest.fn();
jest.mock("@/lib/session", () => ({ getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args) }));
jest.mock("@/lib/apk/to-user-context", () => ({ toUserContext: (user: unknown) => user }));
jest.mock("@reading-advantage/db", () => ({ db: { marker: "db" } }));
jest.mock("@reading-advantage/domain", () => ({ createTenantDB: jest.fn() }));
jest.mock("@reading-advantage/domain/challenges", () => ({
  createClassChallenge: jest.fn(), listClassChallenges: jest.fn(), listOwnedChallengeClasses: jest.fn(),
  listStudentChallengeClasses: jest.fn(), startClassChallengeRun: jest.fn(),
}));
jest.mock("@reading-advantage/game-cartridges", () => ({ CARTRIDGE_CHALLENGE_CAPABILITIES: {}, cartridgeLoaders: {} }));

import { apkChallengeDependencies } from "./challenge-dependencies";

type Member = (token: string) => Promise<unknown>;

describe("6.1 challenge-dependencies.ts:13 getCurrentUser dependency member", () => {
  it("exposes getCurrentUser, wraps the user in { user }, and has no validateSession member", async () => {
    const user = { id: "s1", role: "STUDENT", schoolId: "school-1" };
    mockGetCurrentUser.mockResolvedValue(user);
    const member = (apkChallengeDependencies as unknown as { getCurrentUser?: Member }).getCurrentUser;
    expect(typeof member).toBe("function");
    await expect(member!("any-token")).resolves.toEqual({ user });
    expect("validateSession" in apkChallengeDependencies).toBe(false);
  });

  it("returns null when lib/session has no user", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const member = (apkChallengeDependencies as unknown as { getCurrentUser?: Member }).getCurrentUser;
    expect(typeof member).toBe("function");
    await expect(member!("any-token")).resolves.toBeNull();
  });
});
