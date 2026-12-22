// @vitest-environment node
/**
 * The session cookie of `lib/account-adapter.ts`, the legacy-school way back,
 * for each value of NODE_ENV.
 *
 * Each case loads the module and the adapter package fresh. The cookie members
 * run for real and need no database.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real db package does not load in production without a database URL. It
// re-exports the query operators, so the stand-in passes them on.
vi.mock("@reading-advantage/db", async () => ({ ...(await import("drizzle-orm")), db: {} }));

vi.setConfig({ testTimeout: 30000 });

const TOKEN = "a".repeat(64);
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

/** The cookie fields that do not change with the value or the lifetime. */
function contract(secure: boolean) {
  return {
    name: "session_token",
    domain: null,
    path: "/",
    httpOnly: true,
    secure,
    sameSite: "Lax",
  };
}

/** Sets NODE_ENV, or removes it for `undefined`, and drops every loaded module. */
function setNodeEnv(value: string | undefined): void {
  vi.stubEnv("NODE_ENV", value);
  vi.resetModules();
}

/** Loads the adapter fresh and returns its sign-in cookie and its cleared cookie. */
async function cookies() {
  const { accountAdapter } = await import("./account-adapter");
  const set = await accountAdapter.setSessionCookie({
    token: TOKEN,
    expiresAt: new Date(Date.now() + SEVEN_DAYS_SECONDS * 1000).toISOString(),
  });
  const cleared = await accountAdapter.clearSessionCookie({});
  return { set: set.cookie, cleared: cleared.cookie };
}

/** The two cookies that the adapter must return for a `secure` flag. */
function expected(secure: boolean) {
  return {
    set: { ...contract(secure), value: TOKEN, maxAge: SEVEN_DAYS_SECONDS },
    cleared: { ...contract(secure), value: null, maxAge: 0 },
  };
}

describe("Sales account adapter session cookie for each NODE_ENV", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-01-01T00:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("production: the set and the cleared session_token are Secure with no Domain", async () => {
    setNodeEnv("production");

    expect(await cookies()).toEqual(expected(true));
  });

  it.each(["development", "test", undefined])(
    "NODE_ENV %o: the same cookies without Secure",
    async (value) => {
      setNodeEnv(value);

      expect(await cookies()).toEqual(expected(false));
    },
  );

  it.each(["", "staging"])(
    "NODE_ENV %o: uses the configured cookie policy for each environment value",
    async (value) => {
      setNodeEnv(value);

      expect(await cookies()).toEqual(expected(false));
    },
  );
});
