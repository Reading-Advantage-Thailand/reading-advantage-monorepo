/**
 * @jest-environment node
 */

/**
 * Start test of the two session wiring files for each value of NODE_ENV.
 *
 * `lib/account-adapter.ts` and `lib/apk/challenge-dependencies.ts` take the
 * production flag from the validated `lib/env.ts`. Each case loads the real
 * files fresh. The adapter package runs for real; the two spies only record the
 * flag that the files pass to it.
 */

jest.mock("@reading-advantage/auth/account-adapter", () => {
  const actual = jest.requireActual("@reading-advantage/auth/account-adapter");
  return {
    ...actual,
    createAccountAdapter: jest.fn(actual.createAccountAdapter),
    resolveSessionCookie: jest.fn(actual.resolveSessionCookie),
  };
});
jest.mock("@reading-advantage/db", () => ({ db: {} }));
jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@reading-advantage/domain", () => ({ createTenantDB: jest.fn() }));
jest.mock("@reading-advantage/domain/challenges", () => ({}));
jest.mock("@reading-advantage/game-cartridges", () => ({
  CARTRIDGE_CHALLENGE_CAPABILITIES: {},
  cartridgeLoaders: {},
}));

const INVALID_ENV = "[env] Invalid environment configuration";
const TOKEN = "a".repeat(64);
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;
const originalNodeEnv = process.env.NODE_ENV;

/** Sets or removes NODE_ENV and drops every loaded module. */
function setNodeEnv(value: string | undefined): void {
  if (value === undefined) {
    Reflect.deleteProperty(process.env, "NODE_ENV");
  } else {
    Reflect.set(process.env, "NODE_ENV", value);
  }
  jest.resetModules();
}

/** Loads both wiring files fresh and builds the adapter. */
async function startBoth() {
  const auth = await import("@reading-advantage/auth/account-adapter");
  const { getAccountAdapter } = await import("@/lib/account-adapter");
  const adapter = getAccountAdapter();
  const { apkChallengeDependencies } = await import("@/lib/apk/challenge-dependencies");
  const { env } = await import("@/lib/env");
  return { auth, adapter, apkChallengeDependencies, env };
}

/** The sign-in cookie that the adapter of a started app sets for a 7 day session. */
function sessionCookie(adapter: Awaited<ReturnType<typeof startBoth>>["adapter"]) {
  jest.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
  const { cookie } = adapter.setSessionCookie({
    token: TOKEN,
    expiresAt: new Date(Date.now() + SEVEN_DAYS_SECONDS * 1000).toISOString(),
  });
  jest.useRealTimers();
  return cookie;
}

describe("session wiring start for each NODE_ENV", () => {
  afterEach(() => {
    setNodeEnv(originalNodeEnv);
  });

  it("production: both files start with the production flag and the full cookie contract", async () => {
    setNodeEnv("production");

    const { auth, adapter, apkChallengeDependencies } = await startBoth();

    expect(auth.createAccountAdapter).toHaveBeenCalledWith(
      expect.objectContaining({ store: "local", production: true }),
    );
    expect(auth.resolveSessionCookie).toHaveBeenCalledWith("local", { production: true });
    expect(sessionCookie(adapter)).toEqual({
      name: "session_token",
      value: TOKEN,
      domain: null,
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      maxAge: SEVEN_DAYS_SECONDS,
    });
    expect(adapter.clearSessionCookie({}).cookie).toEqual({
      name: "session_token",
      value: null,
      domain: null,
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      maxAge: 0,
    });
    expect(apkChallengeDependencies.sessionCookieName).toBe("session_token");
  });

  it.each([
    ["development", "development"],
    ["test", "test"],
    [undefined, "development"],
  ])("NODE_ENV %p: both files start as %s with the production flag false", async (value, expected) => {
    setNodeEnv(value);

    const { auth, adapter, apkChallengeDependencies, env } = await startBoth();

    expect(env.NODE_ENV).toBe(expected);
    expect(auth.createAccountAdapter).toHaveBeenCalledWith(
      expect.objectContaining({ store: "local", production: false }),
    );
    expect(auth.resolveSessionCookie).toHaveBeenCalledWith("local", { production: false });
    expect(sessionCookie(adapter)).toEqual(
      expect.objectContaining({ name: "session_token", secure: false }),
    );
    expect(apkChallengeDependencies.sessionCookieName).toBe("session_token");
  });

  it.each(["", "staging"])("NODE_ENV %p: neither file starts", async (value) => {
    setNodeEnv(value);

    const { getAccountAdapter } = await import("@/lib/account-adapter");

    expect(() => getAccountAdapter()).toThrow(INVALID_ENV);
    await expect(import("@/lib/apk/challenge-dependencies")).rejects.toThrow(INVALID_ENV);
  });
});
